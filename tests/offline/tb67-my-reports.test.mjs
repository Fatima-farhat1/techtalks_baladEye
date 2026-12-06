import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadSourceEntry } from './helpers/source-modules.mjs';
import { sessionStubs } from './helpers/session-stub.mjs';

// Actual list route, session/token handling, filters, service, serializer and browser
// client. MongoDB, cookies, request caching and fetch transport are simulated.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const ids = { resident: '000000000000000000000001', other: '000000000000000000000002',
  admin: '000000000000000000000003', staff: '000000000000000000000004' };
let rows, users, cookie, nextCode, queries, failure, fetches, cleared, redirects, networkFailure;
const errors = [];
const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$and') return expected.every(part => matches(row, part));
    if (key === '$or') return expected.some(part => matches(row, part));
    const actual = field(row, key);
    if (expected && typeof expected === 'object') {
      if ('$in' in expected) return expected.$in.includes(actual);
      if ('$ne' in expected) return actual !== expected.$ne;
    }
    return actual === expected;
  });
}
const ReportModel = { find(query) {
  queries.push(structuredClone(query));
  return { sort: order => ({ lean: async () => {
    if (failure) throw failure;
    const [[key, direction]] = Object.entries(order);
    return structuredClone(rows.filter(row => matches(row, query)).sort((a, b) =>
      (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction));
  } }) };
} };
const unexpectedWrite = async () => { throw Error('My Reports must not write records or photos.'); };
let app;
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto], ['zod', zod], ['react', { cache: fn => fn }],
  ['mongoose', { isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) }],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), { UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) } }],
  [absolute('src/server/models/report.ts'), { ReportModel }],
  [absolute('src/server/models/counter.ts'), { CounterModel: { findOneAndUpdate: unexpectedWrite } }],
  [absolute('src/server/storage/photos.ts'), { savePhoto: unexpectedWrite, deletePhoto: unexpectedWrite }],
  [absolute('src/lib/mock/reports.ts'), { MOCK_REPORTS: [] }],
  [absolute('src/lib/session.ts'), { clearSession: () => { cleared++; } }],
]);
app = await loadSourceEntry({ root, stubs, globals: {
  Buffer, Response, Request, URL, URLSearchParams, Date, FormData, File,
  process: { env: { SESSION_SECRET: 'tb67-offline-test-only', NEXT_PUBLIC_API_URL: '', NEXT_PUBLIC_USE_MOCKS: 'true' } },
  console: { error: (...args) => errors.push(args) },
  window: { location: { assign: destination => redirects.push(destination) } },
  fetch: async (url, options) => {
    fetches.push({ url, options });
    if (networkFailure) throw networkFailure;
    return app.GET(new Request(`http://localhost${url}`), { params: Promise.resolve({}) });
  },
}, source: `
  export { GET } from '@/app/api/reports/mine/route';
  export { createToken } from '@/server/auth/token';
  export { getMyReports } from '@/lib/api/reports';
` });
const login = (id = ids.resident) => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
const get = (query = '') => app.GET(new Request(`http://localhost/api/reports/mine${query}`), { params: Promise.resolve({}) });
async function list(query = '') {
  const response = await get(query); assert.equal(response.status, 200); return response.json();
}
function report(overrides = {}) {
  const code = `BE-${++nextCode}`; const submittedAt = new Date('2026-12-01T09:00:00Z');
  const row = { _id: `internal-${code}`, code, reporter: { id: ids.resident, name: 'Private reporter', phone: 'private-phone' },
    category: 'pothole', title: `Issue ${code}`, description: 'A deep pothole beside the school gate.',
    address: 'Main Street, Beirut', city: 'Beirut', latitude: 33.8938, longitude: 35.5018,
    photoFileId: '000000000000000000000010', status: 'pending', submittedAt,
    history: [{ event: 'submitted', status: 'pending', at: submittedAt, by: { id: ids.resident, name: 'Private reporter', role: 'resident' } }],
    ...overrides };
  rows.push(row); return row;
}
const evidence = (status = 'pending') => ({ status, photoFileId: '000000000000000000000011',
  comment: 'Repair photographed', submittedAt: new Date('2026-12-02T09:00:00Z'),
  submittedBy: { id: ids.staff, name: 'Private staff' },
  ...(status === 'rejected' ? { decision: { reason: 'Incomplete', message: 'Please finish the patch.',
    by: { id: ids.admin, name: 'Private admin' }, at: new Date('2026-12-02T10:00:00Z') } } : {}) });
function states() {
  return [
    report({ status: 'pending' }), report({ status: 'under_review' }), report({ status: 'approved' }),
    report({ status: 'in_progress' }), report({ status: 'in_progress', evidence: evidence('pending') }),
    report({ status: 'in_progress', evidence: evidence('rejected') }), report({ status: 'resolved' }),
    report({ status: 'rejected', rejection: { reason: 'Duplicate report', message: 'Already reported.', by: { id: ids.admin } } }),
  ];
}
beforeEach(() => {
  rows = []; users = new Map(Object.entries(ids).map(([name, id]) => [id, { _id: id,
    fullName: name, email: `${name}@tb67.invalid`, role: name === 'other' ? 'resident' : name === 'staff' ? 'municipality' : name }]));
  nextCode = 1000; queries = []; failure = null; fetches = []; cleared = 0; redirects = []; networkFailure = null;
  errors.length = 0; login();
});

test('TB-67 empty accounts receive an empty array', async () => {
  report({ reporter: { id: ids.other, name: 'Another resident' } });
  assert.deepEqual(await list(), []);
});
test('TB-67 list includes the resident private and public reports and excludes every other owner', async () => {
  const own = states();
  for (const status of ['pending', 'under_review', 'approved', 'in_progress', 'resolved', 'rejected']) {
    report({ status, reporter: { id: ids.other, name: 'Foreign owner' } });
  }
  assert.deepEqual((await list()).map(row => row.id).sort(), own.map(row => row.code).sort());
});
test('TB-67 switching accounts changes ownership even when reports have the same title', async () => {
  const first = report({ title: 'Same title' });
  const second = report({ title: 'Same title', reporter: { id: ids.other, name: 'Another resident' } });
  assert.deepEqual((await list()).map(row => row.id), [first.code]); login(ids.other);
  assert.deepEqual((await list()).map(row => row.id), [second.code]);
});
test('TB-67 reports are returned newest first regardless of insertion order', async () => {
  const middle = report({ submittedAt: new Date('2026-12-02T09:00:00Z') });
  const older = report({ submittedAt: new Date('2026-12-01T09:00:00Z') });
  const newer = report({ submittedAt: new Date('2026-12-03T09:00:00Z') });
  assert.deepEqual((await list()).map(row => row.id), [newer.code, middle.code, older.code]);
});
for (const [name, token] of [
  ['signed out', () => undefined], ['malformed session', () => 'bad-session'],
  ['forged session', () => `${app.createToken(ids.resident, Date.now() + 60_000)}x`],
  ['expired session', () => app.createToken(ids.resident, Date.now() - 1)],
  ['invalid account ID', () => app.createToken('not-an-object-id', Date.now() + 60_000)],
  ['missing account', () => app.createToken('ffffffffffffffffffffffff', Date.now() + 60_000)],
]) {
  test(`TB-67 ${name} returns 401 before listing reports`, async () => {
    report(); cookie = token(); assert.equal((await get()).status, 401); assert.equal(queries.length, 0);
  });
}
test('TB-67 municipality staff cannot use the resident list', async () => {
  report(); login(ids.staff); assert.equal((await get()).status, 403); assert.equal(queries.length, 0);
});
test('TB-67 admins can list only their own reports', async () => {
  report();
  const own = report({ reporter: { id: ids.admin, name: 'Admin' } });
  login(ids.admin); assert.deepEqual((await list()).map(row => row.id), [own.code]);
});
test('TB-67 account deletion invalidates a previously valid resident session', async () => {
  report(); users.delete(ids.resident); assert.equal((await get()).status, 401); assert.equal(queries.length, 0);
});
test('TB-67 account role is reread rather than trusted from an older login', async () => {
  report(); users.get(ids.resident).role = 'municipality'; assert.equal((await get()).status, 403); assert.equal(queries.length, 0);
});
for (const status of ['pending', 'under_review', 'approved', 'in_progress', 'waiting_confirmation', 'resolved', 'rejected']) {
  test(`TB-67 ${status} filter returns the correct owned reports`, async () => {
    const all = states();
    report({ status: status === 'waiting_confirmation' ? 'in_progress' : status,
      evidence: status === 'waiting_confirmation' ? evidence() : undefined, reporter: { id: ids.other, name: 'Other' } });
    const expected = all.filter(row => (row.status === 'in_progress' && row.evidence?.status === 'pending' ? 'waiting_confirmation' : row.status) === status);
    const result = await list(`?status=${status}`);
    assert.deepEqual(result.map(row => row.id).sort(), expected.map(row => row.code).sort());
    assert.ok(result.every(row => row.status === status));
  });
}
for (const [stored, ui] of [['pothole', 'potholes'], ['road', 'damaged_roads'], ['streetlight', 'broken_streetlights'],
  ['garbage', 'overflowing_garbage'], ['water', 'water_leaks'], ['other', 'other']]) {
  test(`TB-67 ${stored} category accepts stored and UI names without leaking other owners`, async () => {
    const own = report({ category: stored }); report({ category: stored, reporter: { id: ids.other, name: 'Other' } });
    for (const category of [stored, ui]) {
      const result = await list(`?category=${category}`);
      assert.deepEqual(result.map(row => row.id), [own.code]); assert.equal(result[0].category, ui);
    }
  });
}
test('TB-67 category and multiple status filters intersect while repeated values form a union', async () => {
  const pending = report(); const approved = report({ status: 'approved' });
  report({ status: 'resolved' }); report({ category: 'water', status: 'approved' });
  report({ reporter: { id: ids.other, name: 'Other' }, status: 'approved' });
  for (const query of ['?category=potholes&status=pending,approved', '?category=pothole&status=pending&status=approved']) {
    assert.deepEqual((await list(query)).map(row => row.id).sort(), [pending.code, approved.code].sort());
  }
});
test('TB-67 repeated category aliases do not duplicate a report', async () => {
  const own = report();
  assert.deepEqual((await list('?category=pothole,potholes&category=pothole')).map(row => row.id), [own.code]);
});
test('TB-67 a valid filter with no owned matches returns an empty array', async () => {
  report(); report({ category: 'water', reporter: { id: ids.other, name: 'Other' } });
  assert.deepEqual(await list('?category=water_leaks'), []);
});
for (const query of ['?status=unknown', '?status=pending,resolved,bogus', '?category=unknown',
  '?category=pothole,aliens', '?status=%7B%22%24ne%22%3Anull%7D', '?category=%24where']) {
  test(`TB-67 invalid filter ${query} fails before the report query`, async () => {
    report(); assert.equal((await get(query)).status, 400); assert.equal(queries.length, 0);
  });
}
test('TB-67 blank filters retain the existing unfiltered behavior', async () => {
  const own = report(); assert.deepEqual((await list('?status=,%20&category=,%20')).map(row => row.id), [own.code]);
});
test('TB-67 identity and database-style query parameters cannot change the selected owner', async () => {
  const own = report(); report({ reporter: { id: ids.other, name: 'Other' } });
  const result = await list(`?userId=${ids.other}&reporter.id=${ids.other}&reporter[$ne]=null&status[$ne]=pending`);
  assert.deepEqual(result.map(row => row.id), [own.code]);
});
test('TB-67 serializer returns display data and strips internal actor/storage/database fields', async () => {
  const own = report({ assignment: { municipalityId: 'm-beirut', by: { id: ids.admin, name: 'Private admin' } },
    passwordHash: 'must-not-leak', rating: { by: ids.resident, stars: 5 } });
  const [body] = await list();
  assert.equal(body.id, own.code); assert.equal(body.photoUrl, `/api/reports/${own.code}/photo`);
  assert.equal(body.assignedToMunicipality, true); assert.equal(body.history[0].comment, 'Submitted');
  for (const key of ['_id', 'reporter', 'assignment', 'photoFileId', 'passwordHash', 'rating']) assert.equal(Object.hasOwn(body, key), false);
  for (const key of ['event', 'by', 'at']) assert.equal(Object.hasOwn(body.history[0], key), false);
  assert.doesNotMatch(JSON.stringify(body), /Private reporter|Private admin|private-phone|must-not-leak/);
});
test('TB-67 rejection feedback remains available to the submitting resident', async () => {
  report({ status: 'rejected', rejection: { reason: 'Other', message: 'Please clarify the address.', by: { id: ids.admin } } });
  assert.equal((await list())[0].rejectionReason, 'Other. Please clarify the address.');
});
test('TB-67 pending and rejected evidence show their correct resident states and feedback', async () => {
  const pending = report({ status: 'in_progress', evidence: evidence() });
  const rejected = report({ status: 'in_progress', evidence: evidence('rejected') });
  const result = await list();
  assert.equal(result.find(row => row.id === pending.code).status, 'waiting_confirmation');
  const correction = result.find(row => row.id === rejected.code);
  assert.equal(correction.status, 'in_progress'); assert.equal(correction.repairEvidence.feedback, 'Please finish the patch.');
  for (const body of result) {
    assert.match(body.repairEvidence.photoUrl, /^\/api\/reports\/BE-\d+\/evidence-photo\?v=/);
    assert.equal(body.repairEvidence.submittedBy, undefined); assert.equal(body.repairEvidence.decision, undefined);
  }
});
test('TB-67 a second request reflects changed data without mutating stored records', async () => {
  const own = report(); const snapshot = structuredClone(rows); await list(); assert.deepEqual(rows, snapshot);
  own.status = 'approved'; const second = report({ submittedAt: new Date('2026-12-03T10:00:00Z') });
  const result = await list(); assert.deepEqual(result.map(row => row.id), [second.code, own.code]);
  assert.equal(result[1].status, 'approved');
});
test('TB-67 database failure returns a generic error without private details', async () => {
  report(); failure = new Error('private MongoDB URI and storage details');
  const response = await get(); assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
});
test('TB-67 browser client uses the real resident list with cookies even when the mock flag is true', async () => {
  const own = report(); const result = await app.getMyReports();
  assert.deepEqual(result.map(row => row.id), [own.code]);
  assert.equal(fetches.length, 1); assert.equal(fetches[0].url, '/api/reports/mine');
  assert.equal(fetches[0].options.method, 'GET'); assert.equal(fetches[0].options.credentials, 'include');
  assert.equal(fetches[0].options.body, undefined);
});
test('TB-67 browser client clears an expired session and redirects to login', async () => {
  login(null); await assert.rejects(app.getMyReports(), { status: 401 });
  assert.equal(cleared, 1); assert.deepEqual(redirects, ['/login']);
});
test('TB-67 a forbidden client request preserves the session without redirecting', async () => {
  login(ids.staff); await assert.rejects(app.getMyReports(), { status: 403 });
  assert.equal(cleared, 0); assert.deepEqual(redirects, []);
});
test('TB-67 client distinguishes a connection failure from a server failure', async () => {
  networkFailure = new Error('transport unavailable'); await assert.rejects(app.getMyReports(), { status: 0 });
  networkFailure = null; failure = new Error('database failed'); await assert.rejects(app.getMyReports(), { status: 500 });
  assert.equal(cleared, 0); assert.deepEqual(redirects, []);
});
