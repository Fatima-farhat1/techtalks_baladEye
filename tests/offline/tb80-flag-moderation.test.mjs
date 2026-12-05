import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { sessionStubs } from './helpers/session-stub.mjs';

// Exercise the real routes, signed-session authentication, validators, services,
// history builder, and serializers. Only infrastructure is simulated. This does
// not connect to MongoDB or prove database atomicity/transaction behavior.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const adminId = '000000000000000000000001';
const residentId = '000000000000000000000002';
const staffId = '000000000000000000000003';
const flagId = '100000000000000000000001';
const otherFlagId = '100000000000000000000002';
const missingFlagId = 'ffffffffffffffffffffffff';
const publicStatuses = ['approved', 'in_progress', 'resolved'];
let reports, flags, users, cookie, reads, writes, failures;
let transactionCalls, commits, retries, querySessions, rollbackCalls, beforeCommit;
const loggedErrors = [];
const context = vm.createContext({
  Response, Request, URL, URLSearchParams, Buffer, Date,
  process: { env: { SESSION_SECRET: 'tb80-offline-tests-only' } },
  console: { error: error => loggedErrors.push(error) },
});

const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    const actual = field(row, key);
    return expected && typeof expected === 'object' && '$in' in expected
      ? expected.$in.includes(actual) : actual === expected;
  });
}
function update(row, change) {
  for (const [key, value] of Object.entries(change)) {
    if (!key.startsWith('$')) row[key] = structuredClone(value);
  }
  for (const [key, value] of Object.entries(change.$set ?? {})) row[key] = structuredClone(value);
  for (const key of Object.keys(change.$unset ?? {})) delete row[key];
  for (const [key, value] of Object.entries(change.$push ?? {})) row[key].push(structuredClone(value));
}
function checkFailure(operation) {
  if (failures[operation]) throw failures[operation];
}
const records = (kind, session) => session ? session[kind] : kind === 'flags' ? flags : reports;
function existsQuery(kind, query) {
  let session;
  return {
    session(value) { session = value; return this; },
    then(resolve, reject) {
      return Promise.resolve().then(() => {
        reads++;
        querySessions.push({ operation: `${kind}.exists`, session });
        return records(kind, session).some(row => matches(row, query));
      }).then(resolve, reject);
    },
  };
}

// Simulate isolated transaction snapshots and retry a conflicting snapshot.
// This models the service boundary; real MongoDB guarantees need integration tests.
async function transaction(callback, options) {
  transactionCalls++;
  checkFailure('transactionStart');
  assert.equal(options.readConcern.level, 'snapshot');
  assert.equal(options.writeConcern.w, 'majority');
  for (let attempt = 0; attempt < 3; attempt++) {
    const previous = JSON.stringify({ reports, flags });
    const session = { reports: structuredClone(reports), flags: structuredClone(flags) };
    const result = await callback(session);
    if (beforeCommit) { const action = beforeCommit; beforeCommit = undefined; action(); }
    checkFailure('commit');
    if (JSON.stringify({ reports, flags }) !== previous) { retries++; continue; }
    reports = session.reports;
    flags = session.flags;
    commits++;
    return result;
  }
  throw new Error('Simulated transaction retries exhausted.');
}
const flagModel = {
  find(query) {
    return { sort(order) { return { lean: async () => {
      reads++;
      checkFailure('flagRead');
      const [[key, direction]] = Object.entries(order);
      return structuredClone(flags.filter(row => matches(row, query)).sort((a, b) =>
        (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction));
    } }; } };
  },
  findOneAndUpdate(query, change, options = {}) {
    return { lean: async () => {
      checkFailure('flagWrite');
      querySessions.push({ operation: 'flag.write', session: options.session });
      const row = records('flags', options.session).find(row => matches(row, query));
      if (!row) return null;
      update(row, change);
      writes.push('flag');
      return structuredClone(row);
    } };
  },
  exists: query => existsQuery('flags', query),
  async updateOne() {
    rollbackCalls++;
    throw new Error('Manual compensation must not run for transactional unpublishing.');
  },
};
const reportModel = {
  db: { transaction },
  findOneAndUpdate(query, change, options = {}) {
    return { lean: async () => {
      checkFailure('reportWrite');
      querySessions.push({ operation: 'report.write', session: options.session });
      const row = records('reports', options.session).find(row => matches(row, query));
      if (!row) return null;
      update(row, change);
      writes.push('report');
      return structuredClone(row);
    } };
  },
  exists: query => existsQuery('reports', query),
};
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto],
  ['mongoose', { isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) }],
  ['zod', zod],
  ['react', { cache: fn => fn }],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), {
    UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) },
  }],
  [absolute('src/server/models/flag.ts'), { FlagModel: flagModel }],
  [absolute('src/server/models/report.ts'), { ReportModel: reportModel }],
  [absolute('src/server/storage/photos.ts'), {
    deletePhoto: () => { throw new Error('Flag moderation must not delete photos.'); },
  }],
]);
const modules = new Map();
function load(key) {
  if (modules.has(key)) return modules.get(key);
  let module;
  if (stubs.has(key)) {
    const values = stubs.get(key);
    module = new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context, identifier: key });
  } else {
    module = new vm.SourceTextModule(
      stripTypeScriptTypes(readFileSync(key, 'utf8'), { mode: 'transform' }),
      { context, identifier: key },
    );
  }
  modules.set(key, module);
  return module;
}
const entry = new vm.SourceTextModule(`
  export { GET as list } from '@/app/api/admin/flags/route';
  export { POST as dismiss } from '@/app/api/admin/flags/[id]/dismiss/route';
  export { POST as unpublish } from '@/app/api/admin/flags/[id]/unpublish/route';
  export { createToken } from '@/server/auth/token';
`, { context, identifier: absolute('tb80-offline-entry.ts') });
await entry.link((specifier, referring) => load(
  specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
    : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`)
    : specifier,
));
await entry.evaluate();
const app = entry.namespace;
const login = id => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
function report(status = 'approved') {
  return {
    code: 'BE-2001', status, title: 'Road repair', history: [],
    assignment: { municipalityId: 'm-beirut' },
    evidence: { status: 'pending', photoFileId: 'stored-photo' },
  };
}
function flag(id = flagId, status = 'open', date = '2026-12-01T10:00:00Z') {
  return {
    _id: id, reportCode: 'BE-2001', reason: 'Wrong location', details: 'Please check the pin.',
    count: 2, flaggedAt: new Date(date), status,
    ...(status !== 'open' && { resolution: { note: 'Previously handled', at: new Date(date), by: { id: adminId, name: 'Admin' } } }),
  };
}
const list = (search = '') => app.list(new Request(`http://localhost/api/admin/flags${search}`), { params: Promise.resolve({}) });
const rawPost = (action, body, id = flagId) => app[action](
  new Request(`http://localhost/api/admin/flags/${id}/${action}`, { method: 'POST', body }),
  { params: Promise.resolve({ id }) },
);
const post = (action, body = {}, id = flagId) => rawPost(action, JSON.stringify(body), id);
beforeEach(() => {
  reports = [report()];
  flags = [flag()];
  users = new Map([
    [adminId, { _id: adminId, fullName: 'Actual Admin', role: 'admin', email: 'admin@test.invalid' }],
    [residentId, { _id: residentId, fullName: 'Resident', role: 'resident', email: 'resident@test.invalid' }],
    [staffId, { _id: staffId, fullName: 'Municipality Staff', role: 'municipality', email: 'staff@test.invalid' }],
  ]);
  reads = 0;
  writes = [];
  failures = {};
  transactionCalls = 0; commits = 0; retries = 0; querySessions = []; rollbackCalls = 0; beforeCommit = undefined;
  loggedErrors.length = 0;
  login(adminId);
});

test('TB-80 an empty flag list returns a JSON array', async () => {
  flags = [];
  const response = await list();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await response.json(), []);
});

test('TB-80 flags are newest first and serialized without internal fields', async () => {
  flags.push({ ...flag(otherFlagId, 'dismissed', '2026-12-02T10:00:00Z'), privateField: 'internal' });
  const response = await list();
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.map(row => row.id), [otherFlagId, flagId]);
  assert.deepEqual(body[1], {
    id: flagId, reportId: 'BE-2001', reason: 'Wrong location', details: 'Please check the pin.',
    count: 2, flaggedAt: '2026-12-01T10:00:00.000Z', status: 'open',
  });
  assert.equal(body[0].resolution.by, 'Admin');
  assert.equal(Object.hasOwn(body[0], '_id'), false);
  assert.equal(Object.hasOwn(body[0], 'privateField'), false);
  assert.equal(Object.hasOwn(body[0].resolution, 'id'), false);
});

test('TB-80 status filters support one value, comma lists, and repeated parameters', async () => {
  flags.push(flag(otherFlagId, 'dismissed'), flag(missingFlagId, 'actioned'));
  for (const [search, expected] of [
    ['?status=open', ['open']],
    ['?status=dismissed', ['dismissed']],
    ['?status=actioned', ['actioned']],
    ['?status=open,dismissed', ['open', 'dismissed']],
    ['?status=open&status=actioned', ['open', 'actioned']],
    ['?status=', ['open', 'dismissed', 'actioned']],
  ]) {
    const response = await list(search);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).map(row => row.status), expected);
  }
});

test('TB-80 unknown filter values return 400 before flag records are queried', async () => {
  for (const search of ['?status=resolved', '?status=open,invalid', '?status[$ne]=open&status=invalid']) {
    assert.equal((await list(search)).status, 400);
  }
  assert.equal(reads, 0);
  assert.deepEqual(writes, []);
});

test('TB-80 all three endpoints require login before accessing moderation data', async () => {
  login();
  for (const response of [await list(), await post('dismiss'), await post('unpublish')]) {
    assert.equal(response.status, 401);
  }
  assert.equal(reads, 0);
  assert.deepEqual(writes, []);
});

test('TB-80 resident and municipality accounts cannot list or moderate flags', async () => {
  for (const id of [residentId, staffId]) {
    login(id);
    for (const response of [await list(), await post('dismiss'), await post('unpublish')]) {
      assert.equal(response.status, 403);
    }
  }
  assert.equal(reads, 0);
  assert.deepEqual(writes, []);
});

test('TB-80 expired or forged session cookies cannot reach flag data', async () => {
  for (const value of [app.createToken(adminId, Date.now() - 1), `${app.createToken(adminId, Date.now() + 60_000)}x`, 'forged']) {
    cookie = value;
    assert.equal((await list()).status, 401);
    assert.equal((await post('dismiss')).status, 401);
    assert.equal((await post('unpublish')).status, 401);
  }
  assert.equal(reads, 0);
  assert.deepEqual(writes, []);
});

test('TB-80 changing or deleting an admin account invalidates moderation access', async () => {
  users.get(adminId).role = 'resident';
  assert.equal((await post('dismiss')).status, 403);
  users.delete(adminId);
  assert.equal((await post('unpublish')).status, 401);
  assert.deepEqual(writes, []);
});

test('TB-80 authentication takes priority over invalid filters and invalid JSON', async () => {
  login();
  assert.equal((await list('?status=invalid')).status, 401);
  assert.equal((await rawPost('dismiss', '{bad-json')).status, 401);
  assert.equal((await rawPost('unpublish', '{bad-json')).status, 401);
});

test('TB-80 both decisions reject malformed or missing JSON without writes', async () => {
  for (const action of ['dismiss', 'unpublish']) {
    for (const body of ['{bad-json', '']) assert.equal((await rawPost(action, body)).status, 400);
  }
  assert.deepEqual(writes, []);
});

test('TB-80 both decisions reject non-object bodies and non-text or oversized notes', async () => {
  for (const action of ['dismiss', 'unpublish']) {
    for (const body of [null, [], 12, 'text', { note: null }, { note: 12 }, { note: [] }, { note: {} }, { note: 'x'.repeat(501) }]) {
      assert.equal((await post(action, body)).status, 400);
    }
  }
  assert.deepEqual(writes, []);
});

test('TB-80 dismissing closes the flag and leaves the complete report unchanged', async () => {
  const before = structuredClone(reports);
  const response = await post('dismiss', { note: '  The location is correct.  ' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { message: 'Flag dismissed. The report stays public.' });
  assert.equal(flags[0].status, 'dismissed');
  assert.equal(flags[0].resolution.note, 'The location is correct.');
  assert.deepEqual(flags[0].resolution.by, { id: adminId, name: 'Actual Admin' });
  assert.ok(flags[0].resolution.at instanceof Date);
  assert.deepEqual(reports, before);
  assert.deepEqual(writes, ['flag']);
});

test('TB-80 a decision note may be omitted and defaults to empty text', async () => {
  assert.equal((await post('dismiss')).status, 200);
  assert.equal(flags[0].resolution.note, '');
});

test('TB-80 notes accept the existing 500-character limit after trimming', async () => {
  assert.equal((await post('unpublish', { note: `  ${'x'.repeat(500)}  ` })).status, 200);
  assert.equal(flags[0].resolution.note, 'x'.repeat(500));
});

test('TB-80 client-supplied identities and report codes cannot replace the real actor or target', async () => {
  const response = await post('unpublish', {
    note: 'Check again', reportCode: 'BE-9999', role: 'admin',
    by: { id: residentId, name: 'Forged Admin' }, status: 'resolved',
  });
  assert.equal(response.status, 200);
  assert.deepEqual(flags[0].resolution.by, { id: adminId, name: 'Actual Admin' });
  assert.deepEqual(reports[0].history[0].by, { id: adminId, name: 'Actual Admin', role: 'admin' });
  assert.equal(reports[0].code, 'BE-2001');
  assert.equal(reports[0].status, 'under_review');
});

test('TB-80 malformed and missing flag IDs return 404 without changing data', async () => {
  for (const action of ['dismiss', 'unpublish']) {
    for (const id of ['invalid', '', '0123456789abcdef0123456', missingFlagId]) {
      assert.equal((await post(action, {}, id)).status, 404);
    }
  }
  assert.deepEqual(writes, []);
});

test('TB-80 neither handled flag status can be moderated a second time', async () => {
  for (const status of ['dismissed', 'actioned']) {
    flags = [flag(flagId, status)];
    const before = structuredClone(flags);
    for (const action of ['dismiss', 'unpublish']) assert.equal((await post(action)).status, 409);
    assert.deepEqual(flags, before);
  }
  assert.deepEqual(writes, []);
});

test('TB-80 a repeated dismiss preserves the first decision and actor note', async () => {
  assert.equal((await post('dismiss', { note: 'First decision' })).status, 200);
  const before = structuredClone(flags);
  assert.equal((await post('dismiss', { note: 'Replacement' })).status, 409);
  assert.deepEqual(flags, before);
});

for (const status of publicStatuses) {
  test(`TB-80 unpublishing an ${status} report closes its flag and records admin history`, async () => {
    reports = [report(status)];
    const { assignment, evidence } = structuredClone(reports[0]);
    const response = await post('unpublish', { note: 'Needs review' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { message: 'Report unpublished and moved back to Under review.' });
    assert.equal(flags[0].status, 'actioned');
    assert.equal(flags[0].resolution.note, 'Needs review');
    assert.equal(reports[0].status, 'under_review');
    assert.equal(reports[0].history.length, 1);
    assert.equal(reports[0].history[0].event, 'unpublished');
    assert.equal(reports[0].history[0].status, 'under_review');
    assert.ok(reports[0].history[0].at instanceof Date);
    assert.match(reports[0].history[0].note, /Wrong location/);
    assert.deepEqual(reports[0].assignment, assignment);
    assert.deepEqual(reports[0].evidence, evidence);
    assert.deepEqual(writes, ['flag', 'report']);
  });
}

test('TB-80 private report statuses cannot be unpublished and their flags stay open', async () => {
  for (const status of ['pending', 'under_review', 'rejected']) {
    reports = [report(status)];
    const before = structuredClone(reports);
    assert.equal((await post('unpublish')).status, 409);
    assert.equal(flags[0].status, 'open');
    assert.equal(Object.hasOwn(flags[0], 'resolution'), false);
    assert.deepEqual(reports, before);
  }
});

test('TB-80 a flag pointing to a missing report returns 404 and is reopened', async () => {
  reports = [];
  assert.equal((await post('unpublish')).status, 404);
  assert.equal(flags[0].status, 'open');
  assert.equal(Object.hasOwn(flags[0], 'resolution'), false);
});

test('TB-80 a repeated unpublish cannot append another history entry', async () => {
  assert.equal((await post('unpublish')).status, 200);
  assert.equal((await post('unpublish')).status, 409);
  assert.equal(reports[0].history.length, 1);
});

test('TB-80 competing decisions on one flag have one winner in simulated storage', async () => {
  const responses = await Promise.all([post('dismiss'), post('unpublish')]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  assert.equal(flags[0].status, 'dismissed');
  assert.equal(reports[0].status, 'approved');
  assert.equal(reports[0].history.length, 0);
});

test('TB-80 a second flag cannot unpublish the same withdrawn report again', async () => {
  flags.push(flag(otherFlagId));
  assert.equal((await post('unpublish')).status, 200);
  assert.equal((await post('unpublish', {}, otherFlagId)).status, 409);
  assert.equal(flags[1].status, 'open');
  assert.equal(reports[0].history.length, 1);
});

test('TB-80 handled and open list filters reflect moderation decisions', async () => {
  flags.push(flag(otherFlagId));
  assert.equal((await post('dismiss')).status, 200);
  assert.deepEqual((await (await list('?status=open')).json()).map(row => row.id), [otherFlagId]);
  assert.deepEqual((await (await list('?status=dismissed')).json()).map(row => row.id), [flagId]);
});

test('TB-80 flag read failures return a generic 500 without internal storage details', async () => {
  failures.flagRead = new Error('private storage detail');
  const response = await list();
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.equal(loggedErrors.length, 1);
});

test('TB-80 a failed flag write does not modify the report', async () => {
  failures.flagWrite = new Error('private storage detail');
  const before = structuredClone(reports);
  const response = await post('unpublish');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.deepEqual(reports, before);
  assert.equal(flags[0].status, 'open');
  assert.deepEqual(writes, []);
});

test('TB-80 a report write failure aborts the flag decision without compensation', async () => {
  failures.reportWrite = new Error('private report storage detail');
  const before = structuredClone(reports);
  const response = await post('unpublish');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.deepEqual(reports, before);
  assert.equal(flags[0].status, 'open');
  assert.equal(Object.hasOwn(flags[0], 'resolution'), false);
  assert.deepEqual(writes, ['flag']); // Staged write; the transaction never committed.
  assert.equal(commits, 0);
  assert.equal(rollbackCalls, 0);
});

test('TB-80 a commit failure leaves both flag and report unchanged in simulated storage', async () => {
  failures.commit = new Error('commit failed before persistence');
  const before = structuredClone({ reports, flags });
  const response = await post('unpublish');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.deepEqual({ reports, flags }, before);
  assert.equal(commits, 0);
  assert.equal(rollbackCalls, 0);
});

test('TB-80 flag and report writes use the same explicit transaction session', async () => {
  assert.equal((await post('unpublish')).status, 200);
  const calls = querySessions.filter(call => call.operation.endsWith('.write'));
  assert.equal(calls.length, 2);
  assert.ok(calls[0].session);
  assert.equal(calls[0].session, calls[1].session);
  assert.equal(transactionCalls, 1);
  assert.equal(commits, 1);
});

test('TB-80 existence checks for missing flags and reports use the transaction session', async () => {
  flags = [];
  assert.equal((await post('unpublish')).status, 404);
  assert.ok(querySessions.find(call => call.operation === 'flags.exists').session);
  flags = [flag()]; reports = []; querySessions = [];
  assert.equal((await post('unpublish')).status, 404);
  const exists = querySessions.find(call => call.operation === 'reports.exists');
  const write = querySessions.find(call => call.operation === 'flag.write');
  assert.ok(exists.session); assert.equal(exists.session, write.session);
  assert.equal(flags[0].status, 'open');
});

test('TB-80 unsupported or unavailable transactions do not fall back to separate writes', async () => {
  failures.transactionStart = new Error('transactions unavailable');
  assert.equal((await post('unpublish')).status, 500);
  assert.deepEqual(writes, []);
  assert.equal(flags[0].status, 'open'); assert.equal(reports[0].status, 'approved');
});

test('TB-80 transaction conflict retry cannot overwrite a concurrent flag dismissal', async () => {
  beforeCommit = () => { flags[0].status = 'dismissed'; };
  assert.equal((await post('unpublish')).status, 409);
  assert.equal(retries, 1);
  assert.equal(commits, 0);
  assert.equal(flags[0].status, 'dismissed');
  assert.equal(reports[0].status, 'approved'); assert.equal(reports[0].history.length, 0);
});

test('TB-80 a retried transaction records exactly one successful report history entry', async () => {
  beforeCommit = () => { flags[0].details = 'Concurrent detail update'; };
  assert.equal((await post('unpublish')).status, 200);
  assert.equal(retries, 1); assert.equal(commits, 1);
  assert.equal(reports[0].history.length, 1);
  assert.equal(flags[0].details, 'Concurrent detail update');
});

test('TB-80 dismiss remains a single-document operation without a transaction', async () => {
  assert.equal((await post('dismiss')).status, 200);
  assert.equal(transactionCalls, 0);
  assert.equal(flags[0].status, 'dismissed');
});
