import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import { test } from 'node:test';
import { sessionStubs } from './helpers/session-stub.mjs';

// Executes the existing application source. Only infrastructure is replaced:
// MongoDB, Next's cookie store, React's request cache, and photo byte storage.
// This is a logic check, NOT a MongoDB/Next.js integration or browser test.
const root = fileURLToPath(new URL('../../', import.meta.url));
// Load only Zod's local validator, not Playwright or any reporter/telemetry runner.
const localZod = createRequire(path.join(root, 'package.json'))('zod');
process.env.SESSION_SECRET = 'tb77-local-checks-only';
const context = vm.createContext({ console, Response, Request, Buffer, process, Date });
const modules = new Map();
const users = new Map();
let cookie;
let reports = [];
const idA = '000000000000000000000001';
const idB = '000000000000000000000002';
const residentId = '000000000000000000000003';
const adminId = '000000000000000000000004';
const unlinkedId = '000000000000000000000005';
for (const [id, role, municipalityId] of [
  [idA, 'municipality', 'm-beirut'], [idB, 'municipality', 'm-tripoli'],
  [residentId, 'resident'], [adminId, 'admin'], [unlinkedId, 'municipality'],
]) users.set(id, { _id: id, fullName: 'Test User', email: `${id}@test.invalid`, role, municipalityId });

const field = (object, key) => key.split('.').reduce((value, part) => value?.[part], object);
function matches(object, query) {
  return Object.entries(query).every(([key, value]) => {
    if (key === '$and') return value.every(part => matches(object, part));
    if (key === '$or') return value.some(part => matches(object, part));
    const actual = field(object, key);
    if (value && typeof value === 'object' && '$in' in value) return value.$in.includes(actual);
    if (value && typeof value === 'object' && '$ne' in value) return actual !== value.$ne;
    return actual === value;
  });
}
const model = {
  find(query) {
    let rows = reports.filter(report => matches(report, query));
    return { sort(order) {
      const [[key, direction]] = Object.entries(order);
      rows.sort((a, b) => (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction);
      return { lean: async () => rows };
    } };
  },
  findOne: query => ({ lean: async () => reports.find(report => matches(report, query)) ?? null }),
  findOneAndUpdate: (query, update) => ({ lean: async () => {
    const index = reports.findIndex(report => matches(report, query));
    if (index < 0) return null;
    const current = reports[index];
    reports[index] = { ...current, ...update.$set, history: [...current.history, update.$push.history] };
    return reports[index];
  } }),
};
const absolute = relative => path.resolve(root, relative);
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto],
  ['mongoose', { isValidObjectId: value => /^[a-f0-9]{24}$/.test(value) }],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  ['react', { cache: fn => fn }],
  ['zod', localZod],
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), { UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) } }],
  [absolute('src/server/models/report.ts'), { ReportModel: model }],
  [absolute('src/server/domain/codes.ts'), { nextReportCode: () => { throw Error('Unused'); } }],
  [absolute('src/server/domain/geo.ts'), { cityFromCoordinates: () => { throw Error('Unused'); } }],
  [absolute('src/server/storage/photos.ts'), { deletePhoto: () => { throw Error('Unused'); }, savePhoto: () => { throw Error('Unused'); } }],
  [absolute('src/server/storage/respond.ts'), { photoResponse: async (_id, isPublic) => new Response(new Uint8Array([255, 216, 255]), {
    headers: { 'content-type': 'image/jpeg', 'cache-control': isPublic ? 'public, max-age=60' : 'private, no-store' },
  }) }],
]);
function load(key) {
  if (modules.has(key)) return modules.get(key);
  let module;
  if (stubs.has(key)) {
    const values = stubs.get(key);
    module = new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context, identifier: key });
  } else {
    const source = stripTypeScriptTypes(readFileSync(key, 'utf8'), { mode: 'transform' });
    module = new vm.SourceTextModule(source, { context, identifier: key });
  }
  modules.set(key, module);
  return module;
}
const entry = new vm.SourceTextModule(`
  export { GET as list } from '@/app/api/municipality/reports/route';
  export { GET as detail } from '@/app/api/reports/[id]/route';
  export { GET as evidence } from '@/app/api/reports/[id]/evidence-photo/route';
  export { createToken } from '@/server/auth/token';
  export { canViewReport, canViewEvidencePhoto } from '@/server/domain/access';
  export { progressBody } from '@/server/validation/progress';
  export { planProgressUpdate } from '@/server/domain/repair-progress';
  export { updateRepairProgress } from '@/server/services/repair-progress';
  export { PATCH as progress } from '@/app/api/reports/[id]/status/route';
`, { context, identifier: absolute('tb77-check-entry.ts') });
await entry.link((specifier, referring) => {
  let key = specifier;
  if (specifier.startsWith('@/')) key = absolute(`src/${specifier.slice(2)}.ts`);
  else if (specifier.startsWith('.')) key = path.resolve(path.dirname(referring.identifier), `${specifier}.ts`);
  return load(key);
});
await entry.evaluate();
const app = entry.namespace;
const login = id => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
const call = (handler, id, search = '') => handler(new Request(`http://localhost/api/test${search}`), { params: Promise.resolve(id ? { id } : {}) });
function report(code, status = 'in_progress', municipalityId = 'm-beirut', date = '2026-11-20') {
  return {
    code, status, submittedAt: new Date(date), category: 'pothole', title: code,
    description: 'A sufficiently detailed test report.', address: 'Test street', latitude: 33.89, longitude: 35.5,
    reporter: { id: residentId, name: 'Private Reporter', phone: 'private-test-value' },
    assignment: municipalityId ? { municipalityId } : undefined,
    history: [{ event: 'submitted', status: 'pending', at: new Date(date) }],
    evidence: { status: 'pending', photoFileId: 'photo-test', comment: 'Repaired', submittedAt: new Date(date) },
  };
}

test('signed-out callers receive 401', async () => { login(); assert.equal((await call(app.list)).status, 401); });
test('resident callers receive 403', async () => { login(residentId); assert.equal((await call(app.list)).status, 403); });
test('admin callers cannot use the municipality-only list', async () => { login(adminId); assert.equal((await call(app.list)).status, 403); });
test('municipality accounts without a municipality receive 403', async () => { login(unlinkedId); assert.equal((await call(app.list)).status, 403); });
test('expired and tampered session tokens are rejected', async () => {
  cookie = app.createToken(idA, Date.now() - 1); assert.equal((await call(app.list)).status, 401);
  cookie = `${app.createToken(idA, Date.now() + 60_000)}x`; assert.equal((await call(app.list)).status, 401);
});
test('only own public-status assignments are listed, newest first', async () => {
  reports = [report('old', 'resolved'), report('new', 'in_progress', 'm-beirut', '2026-11-22'),
    report('approved', 'approved', 'm-beirut', '2026-11-21'), report('other', 'in_progress', 'm-tripoli'),
    ...['pending', 'under_review', 'rejected'].map(status => report(status, status)), report('unassigned', 'approved', null)];
  login(idA); const response = await call(app.list); assert.equal(response.status, 200);
  const body = await response.json(); assert.deepEqual(body.map(row => row.id), ['new', 'approved', 'old']);
  assert.equal(body[0].status, 'waiting_confirmation');
});
test('second municipality receives only its own assignment', async () => {
  login(idB); assert.deepEqual((await (await call(app.list)).json()).map(row => row.id), ['other']);
});
test('a forged municipality query parameter cannot change the account scope', async () => {
  login(idA); const body = await (await call(app.list, undefined, '?municipalityId=m-tripoli')).json();
  assert.equal(body.some(row => row.id === 'other'), false); assert.equal(body.length, 3);
});
test('an empty municipality list returns an empty array', async () => {
  reports = []; login(idA); const response = await call(app.list); assert.equal(response.status, 200); assert.deepEqual(await response.json(), []);
});
test('report detail is available to the assigned municipality without reporter identity', async () => {
  reports = [report('BE-TEST')]; login(idA); const response = await call(app.detail, 'BE-TEST');
  assert.equal(response.status, 200); const body = await response.json();
  assert.equal(body.id, 'BE-TEST'); assert.equal(body.status, 'waiting_confirmation');
  for (const privateField of ['reporter', 'reporterId', 'passwordHash', 'assignment']) assert.equal(Object.hasOwn(body, privateField), false);
});
test('other and unlinked municipalities get 404 for report details and pending evidence', async () => {
  for (const id of [idB, unlinkedId]) {
    login(id); assert.equal((await call(app.detail, 'BE-TEST')).status, 404); assert.equal((await call(app.evidence, 'BE-TEST')).status, 404);
  }
});
test('anonymous users cannot retrieve private detail or pending evidence', async () => {
  login(); assert.equal((await call(app.detail, 'BE-TEST')).status, 401); assert.equal((await call(app.evidence, 'BE-TEST')).status, 404);
});
test('assigned municipality can access pending evidence through the route', async () => {
  login(idA); const response = await call(app.evidence, 'BE-TEST'); assert.equal(response.status, 200);
});
test('private status hides detail and evidence despite an old assignment', async () => {
  login(idA);
  for (const status of ['pending', 'under_review', 'rejected']) {
    reports[0].status = status;
    assert.equal((await call(app.detail, 'BE-TEST')).status, 404);
    assert.equal((await call(app.evidence, 'BE-TEST')).status, 404);
  }
});
test('reporters and administrators retain access to private reports', async () => {
  for (const id of [residentId, adminId]) { login(id); assert.equal((await call(app.detail, 'BE-TEST')).status, 200); }
});
test('missing reports return 404', async () => {
  login(idA); assert.equal((await call(app.detail, 'missing')).status, 404); assert.equal((await call(app.evidence, 'missing')).status, 404);
});
test('access matrix enforces municipality and status for all stored statuses', () => {
  for (const status of ['pending', 'under_review', 'approved', 'in_progress', 'resolved', 'rejected']) {
    const row = report('matrix', status);
    assert.equal(Boolean(app.canViewReport(row, { id: idA, role: 'municipality', municipalityId: 'm-beirut' })), ['approved', 'in_progress', 'resolved'].includes(status));
    assert.equal(Boolean(app.canViewReport(row, { id: idB, role: 'municipality', municipalityId: 'm-tripoli' })), false);
    assert.equal(Boolean(app.canViewEvidencePhoto(row, null)), false);
  }
});

// Additional direct-source TB-78 checks using only Node's built-in test runner.
// Database writes are represented by an injected local store. No HTTP server,
// browser, Playwright package, or real database is started.
const staff = { id: idA, email: 'staff@test.invalid', fullName: 'Municipality Staff', role: 'municipality', municipalityId: 'm-beirut' };
const progressInput = { status: 'in_progress', note: 'Crew cleared the site' };
function progressReport(status = 'in_progress') {
  const row = report('BE-2001', status);
  delete row.evidence;
  return row;
}
function progressStore(initial) {
  let current = initial;
  const reads = [];
  const writes = [];
  const store = {
    async findAssigned(code, municipalityId) { reads.push({ code, municipalityId }); return current; },
    async applyProgress(plan) {
      writes.push(plan);
      if (!current) return null;
      current = { ...current, status: plan.update.$set.status, history: [...current.history, plan.update.$push.history] };
      return current;
    },
  };
  return { store, reads, writes, current: () => current };
}

test('TB-78 real validator trims notes and accepts the existing 200-character limit', () => {
  assert.equal(app.progressBody.parse({ ...progressInput, note: '  Crew cleared the site  ' }).note, progressInput.note);
  assert.equal(app.progressBody.parse({ ...progressInput, note: 'x'.repeat(200) }).note.length, 200);
  assert.equal(app.progressBody.parse({ status: 'in_progress' }).note, undefined);
});

test('TB-78 real validator rejects invalid statuses, oversized notes, and forged ownership', () => {
  for (const status of ['resolved', 'approved', 'pending', 'under_review', 'rejected', 'waiting_confirmation', null, { $ne: 'resolved' }]) {
    assert.equal(app.progressBody.safeParse({ ...progressInput, status }).success, false);
  }
  for (const note of [123, null, true, [], {}, 'x'.repeat(201)]) {
    assert.equal(app.progressBody.safeParse({ ...progressInput, note }).success, false);
  }
  for (const extra of [{ municipalityId: 'm-tripoli' }, { role: 'admin' }, { history: [] }, { assignment: {} }, { by: { id: idB } }]) {
    assert.equal(app.progressBody.safeParse({ ...progressInput, ...extra }).success, false);
  }
});

test('TB-78 only linked municipality staff can reach the persistence boundary', async () => {
  for (const [user, status] of [[null, 401], [{ ...staff, role: 'resident' }, 403], [{ ...staff, role: 'admin' }, 403], [{ ...staff, municipalityId: undefined }, 403]]) {
    const fake = progressStore(progressReport());
    await assert.rejects(app.updateRepairProgress('BE-2001', progressInput, user, fake.store), { status });
    assert.equal(fake.reads.length, 0); assert.equal(fake.writes.length, 0);
  }
});

test('TB-78 hides missing, unassigned, foreign and private reports without writing', async () => {
  const foreign = progressReport(); foreign.assignment.municipalityId = 'm-tripoli';
  const unassigned = progressReport(); delete unassigned.assignment;
  for (const row of [null, foreign, unassigned, ...['pending', 'under_review', 'rejected'].map(progressReport)]) {
    const fake = progressStore(row);
    await assert.rejects(app.updateRepairProgress('BE-2001', progressInput, staff, fake.store), { status: 404 });
    assert.equal(fake.writes.length, 0);
  }
});

test('TB-78 records ongoing work while preserving status and municipality assignment', async () => {
  const original = progressReport(); const before = JSON.stringify(original);
  const fake = progressStore(original);
  const updated = await app.updateRepairProgress('BE-2001', progressInput, staff, fake.store);
  assert.equal(updated.status, 'in_progress'); assert.equal(updated.assignment.municipalityId, 'm-beirut');
  assert.equal(updated.history.at(-1).event, 'progress'); assert.equal(updated.history.at(-1).note, progressInput.note);
  assert.equal(updated.history.at(-1).by.id, staff.id); assert.equal(updated.history.at(-1).by.role, 'municipality');
  assert.equal(updated.history.at(-1).at instanceof Date, true);
  assert.equal(fake.writes[0].filter.status, 'in_progress');
  assert.equal(fake.writes[0].filter['assignment.municipalityId'], 'm-beirut');
  assert.equal(fake.writes[0].filter['evidence.status'].$ne, 'pending');
  assert.equal(JSON.stringify(original), before);
});

test('TB-78 rejects empty status-only updates once work is in progress', async () => {
  for (const note of [undefined, '', '  ', '\n\t']) {
    const fake = progressStore(progressReport());
    await assert.rejects(app.updateRepairProgress('BE-2001', { status: 'in_progress', note }, staff, fake.store), { status: 400 });
    assert.equal(fake.writes.length, 0);
  }
});

test('TB-78 keeps the approved-report start contract compatible with the existing screen', async () => {
  const fake = progressStore(progressReport('approved'));
  const updated = await app.updateRepairProgress('BE-2001', { status: 'in_progress' }, staff, fake.store);
  assert.equal(fake.writes[0].filter.status, 'approved'); assert.equal(updated.status, 'in_progress');
});

test('TB-78 blocks progress after resolution or during evidence review', async () => {
  const pending = progressReport(); pending.evidence = { status: 'pending' };
  for (const row of [progressReport('resolved'), pending]) {
    const fake = progressStore(row);
    await assert.rejects(app.updateRepairProgress('BE-2001', progressInput, staff, fake.store), { status: 409 });
    assert.equal(fake.writes.length, 0);
  }
});

test('TB-78 retains consecutive meaningful notes without resolving the report', async () => {
  const fake = progressStore(progressReport());
  await app.updateRepairProgress('BE-2001', progressInput, staff, fake.store);
  const updated = await app.updateRepairProgress('BE-2001', { ...progressInput, note: 'Patching is underway' }, staff, fake.store);
  assert.equal(fake.writes.length, 2); assert.equal(updated.history.length, 3);
  assert.equal(updated.status, 'in_progress');
  assert.equal(updated.history.at(-2).note, progressInput.note); assert.equal(updated.history.at(-1).note, 'Patching is underway');
});

test('TB-78 conflicting writes do not retry or expose withdrawn/reassigned reports', async () => {
  const foreign = progressReport(); foreign.assignment.municipalityId = 'm-tripoli';
  for (const [latest, status] of [[null, 404], [foreign, 404], [progressReport('under_review'), 404], [progressReport(), 409]]) {
    let reads = 0; let writes = 0;
    const store = { findAssigned: async () => ++reads === 1 ? progressReport() : latest, applyProgress: async () => { writes++; return null; } };
    await assert.rejects(app.updateRepairProgress('BE-2001', progressInput, staff, store), { status });
    assert.equal(reads, 2); assert.equal(writes, 1);
  }
});

async function patchProgress(code, body) {
  const request = new Request(`http://localhost/api/reports/${code}/status`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  return app.progress(request, { params: Promise.resolve({ id: code }) });
}

test('TB-78 actual PATCH adapter enforces login, role and linked municipality', async () => {
  reports = [progressReport()];
  for (const [id, status] of [[undefined, 401], [residentId, 403], [adminId, 403], [unlinkedId, 403]]) {
    login(id); assert.equal((await patchProgress('BE-2001', progressInput)).status, status);
  }
  assert.equal(reports[0].history.length, 1);
});

test('TB-78 actual PATCH adapter validates, records history and serializes safely', async () => {
  reports = [progressReport()]; login(idA);
  const response = await patchProgress('BE-2001', { ...progressInput, note: '  Site cleared  ' });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'in_progress'); assert.equal(body.history.at(-1).comment, 'Site cleared');
  assert.equal(Object.hasOwn(body, 'reporter'), false);
  assert.equal(reports[0].history.at(-1).by.id, idA);
  assert.equal(reports[0].assignment.municipalityId, 'm-beirut');
});

test('TB-78 actual PATCH adapter rejects foreign access and pending verification', async () => {
  reports = [progressReport()]; login(idB);
  assert.equal((await patchProgress('BE-2001', progressInput)).status, 404);
  login(idA); reports[0].evidence = { status: 'pending' };
  assert.equal((await patchProgress('BE-2001', progressInput)).status, 409);
  assert.equal(reports[0].history.length, 1);
});

test('TB-78 actual PATCH adapter rejects forged fields, bad IDs and invalid JSON', async () => {
  reports = [progressReport()]; login(idA);
  for (const body of [{ status: 'resolved' }, { ...progressInput, municipalityId: 'm-tripoli' }, { ...progressInput, note: 'x'.repeat(201) }, { status: 'in_progress' }]) {
    assert.equal((await patchProgress('BE-2001', body)).status, 400);
  }
  assert.equal((await patchProgress('invalid-id', progressInput)).status, 400);
  const request = new Request('http://localhost/api/reports/BE-2001/status', { method: 'PATCH', body: '{bad-json' });
  assert.equal((await app.progress(request, { params: Promise.resolve({ id: 'BE-2001' }) })).status, 400);
  assert.equal(reports[0].history.length, 1);
});

test('TB-78 actual PATCH adapter preserves successive notes and blocks resolved updates', async () => {
  reports = [progressReport()]; login(idA);
  assert.equal((await patchProgress('BE-2001', progressInput)).status, 200);
  assert.equal((await patchProgress('BE-2001', { ...progressInput, note: 'Patching underway' })).status, 200);
  assert.equal(reports[0].history.length, 3); assert.equal(reports[0].status, 'in_progress');
  reports[0].status = 'resolved';
  assert.equal((await patchProgress('BE-2001', progressInput)).status, 409);
  assert.equal(reports[0].history.length, 3);
});
