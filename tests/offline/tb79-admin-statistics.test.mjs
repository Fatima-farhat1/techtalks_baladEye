import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { sessionStubs } from './helpers/session-stub.mjs';

// Run the real API, session authentication, and moderation service. Only database,
// cookie storage, and request caching are simulated. This is not a MongoDB test.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const plain = value => JSON.parse(JSON.stringify(value));
const errors = [];
const context = vm.createContext({
  Response, Request, Buffer, Date,
  process: { env: { SESSION_SECRET: 'tb79-offline-tests-only' } },
  console: { error: error => errors.push(error) },
});
const adminId = '000000000000000000000001';
const residentId = '000000000000000000000002';
const municipalityId = '000000000000000000000003';
const statuses = ['pending', 'under_review', 'approved', 'in_progress', 'resolved', 'rejected'];
let reports;
let flags;
let users;
let cookie;
let statisticsReads;
let storageFailure;

const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
const matches = (row, filter) => Object.entries(filter).every(([key, value]) => field(row, key) === value);
function readStorage() {
  statisticsReads++;
  if (storageFailure) throw storageFailure;
}
const reportModel = {
  async aggregate(pipeline) {
    readStorage();
    // Execute the supported aggregation against local records, rather than
    // supplying a precalculated service result.
    assert.equal(pipeline.length, 1);
    const group = pipeline[0].$group;
    assert.equal(group.n.$sum, 1);
    assert.equal(group._id, '$status');
    const counts = new Map();
    for (const row of reports) counts.set(row.status, (counts.get(row.status) ?? 0) + 1);
    return [...counts].map(([_id, n]) => ({ _id, n }));
  },
  async countDocuments(filter) {
    readStorage();
    return reports.filter(row => matches(row, filter)).length;
  },
};
const flagModel = {
  async countDocuments(filter) {
    readStorage();
    return flags.filter(row => matches(row, filter)).length;
  },
};
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto],
  ['mongoose', { isValidObjectId: value => /^[a-f0-9]{24}$/i.test(value) }],
  ['zod', zod],
  ['react', { cache: fn => fn }],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), {
    UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) },
  }],
  [absolute('src/server/models/report.ts'), { ReportModel: reportModel }],
  [absolute('src/server/models/flag.ts'), { FlagModel: flagModel }],
  [absolute('src/server/storage/photos.ts'), {
    deletePhoto: () => { throw new Error('Statistics must not delete photos.'); },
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
  export { GET } from '@/app/api/admin/overview/route';
  export { createToken } from '@/server/auth/token';
`, { context, identifier: absolute('tb79-offline-entry.ts') });
await entry.link((specifier, referring) => {
  const key = specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
    : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`)
    : specifier;
  return load(key);
});
await entry.evaluate();
const app = entry.namespace;
const login = id => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
const request = (search = '', headers = {}) => app.GET(
  new Request(`http://localhost/api/admin/overview${search}`, { headers }),
  { params: Promise.resolve({}) },
);
async function statistics(search = '') {
  const response = await request(search);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/json/);
  return response.json();
}
const zero = {
  total: 0, pending: 0, underReview: 0, approved: 0, inProgress: 0,
  resolved: 0, rejected: 0, awaitingReview: 0, openFlags: 0, pendingEvidence: 0, openMessages: 0,
};
beforeEach(() => {
  reports = [];
  flags = [];
  users = new Map([
    [adminId, { _id: adminId, role: 'admin', fullName: 'Admin', email: 'admin@test.invalid' }],
    [residentId, { _id: residentId, role: 'resident', fullName: 'Resident', email: 'resident@test.invalid' }],
    [municipalityId, { _id: municipalityId, role: 'municipality', fullName: 'Staff', email: 'staff@test.invalid' }],
  ]);
  statisticsReads = 0;
  storageFailure = undefined;
  errors.length = 0;
  login(adminId);
});

test('TB-79 empty data returns the complete numeric contract with zero counts', async () => {
  assert.deepEqual(await statistics(), zero);
});

test('TB-79 counts all six report statuses, including private reports', async () => {
  reports = statuses.flatMap((status, index) => Array.from({ length: index + 1 }, () => ({ status })));
  assert.deepEqual(await statistics(), {
    ...zero, total: 21, pending: 1, underReview: 2, approved: 3,
    inProgress: 4, resolved: 5, rejected: 6, awaitingReview: 3,
  });
});

test('TB-79 statuses absent from the data still return zero', async () => {
  reports = [{ status: 'resolved' }, { status: 'resolved' }];
  assert.deepEqual(await statistics(), { ...zero, total: 2, resolved: 2 });
});

test('TB-79 review queue counts only pending and under-review reports', async () => {
  reports = statuses.map(status => ({ status }));
  assert.equal((await statistics()).awaitingReview, 2);
});

test('TB-79 openFlags counts open flag records, excluding handled flags', async () => {
  flags = [
    { reportCode: 'BE-1', status: 'open', count: 7 },
    { reportCode: 'BE-1', status: 'open', count: 2 },
    { reportCode: 'BE-2', status: 'dismissed', count: 3 },
    { reportCode: 'BE-3', status: 'actioned', count: 4 },
  ];
  assert.equal((await statistics()).openFlags, 2);
});

test('TB-79 pending evidence counts only pending evidence on in-progress reports', async () => {
  reports = statuses.flatMap(status => ['pending', 'approved', 'rejected', undefined].map(evidenceStatus => ({
    status, evidence: evidenceStatus ? { status: evidenceStatus } : undefined,
  })));
  const body = await statistics();
  assert.equal(body.total, 24);
  assert.equal(body.inProgress, 4);
  assert.equal(body.pendingEvidence, 1);
  assert.equal(Object.hasOwn(body, 'waiting_confirmation'), false);
});

test('TB-79 subsequent requests reflect report decisions, flags, and evidence changes', async () => {
  reports = [{ status: 'pending' }];
  assert.equal((await statistics()).awaitingReview, 1);
  reports[0] = { status: 'in_progress', evidence: { status: 'pending' } };
  flags = [{ status: 'open' }];
  assert.deepEqual(await statistics(), { ...zero, total: 1, inProgress: 1, pendingEvidence: 1, openFlags: 1 });
  reports[0] = { status: 'resolved', evidence: { status: 'approved' } };
  flags[0].status = 'dismissed';
  assert.deepEqual(await statistics(), { ...zero, total: 1, resolved: 1 });
});

test('TB-79 statistics contain only counts, without report or account details', async () => {
  reports = [{ status: 'pending', reporter: { name: 'Private name', phone: 'private phone' }, description: 'private text' }];
  const body = await statistics();
  assert.deepEqual(Object.keys(body).sort(), Object.keys(zero).sort());
  assert.ok(Object.values(body).every(value => Number.isInteger(value) && value >= 0));
});

test('TB-79 signed-out callers receive 401 before statistics are queried', async () => {
  login();
  assert.equal((await request()).status, 401);
  assert.equal(statisticsReads, 0);
});

test('TB-79 resident and municipality accounts receive 403 before statistics are queried', async () => {
  for (const id of [residentId, municipalityId]) {
    login(id);
    assert.equal((await request()).status, 403);
  }
  assert.equal(statisticsReads, 0);
});

test('TB-79 expired and forged tokens cannot access statistics', async () => {
  for (const token of [app.createToken(adminId, Date.now() - 1), `${app.createToken(adminId, Date.now() + 60_000)}x`, 'forged']) {
    cookie = token;
    assert.equal((await request()).status, 401);
  }
  assert.equal(statisticsReads, 0);
});

test('TB-79 role changes and deleted accounts invalidate admin access', async () => {
  users.get(adminId).role = 'resident';
  assert.equal((await request()).status, 403);
  users.delete(adminId);
  assert.equal((await request()).status, 401);
  assert.equal(statisticsReads, 0);
});

test('TB-79 client role claims cannot grant access or filter global counts', async () => {
  login(residentId);
  assert.equal((await request('?role=admin', { 'x-role': 'admin' })).status, 403);
  assert.equal(statisticsReads, 0);
  login(adminId);
  reports = [{ status: 'pending' }, { status: 'resolved' }];
  assert.equal((await statistics('?status=resolved&municipalityId=m-beirut')).total, 2);
});

test('TB-79 failed storage returns a generic 500 rather than false zero statistics', async () => {
  storageFailure = new Error('private database connection detail');
  const response = await request();
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.ok(errors.length > 0);
});
