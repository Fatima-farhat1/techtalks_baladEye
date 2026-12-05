import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { sessionStubs } from './helpers/session-stub.mjs';

// Run application code, including multipart parsing and photo-byte validation.
// Only database/cookie/photo infrastructure is replaced. No MongoDB is started.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const ids = { staff: '000000000000000000000001', foreign: '000000000000000000000002',
  resident: '000000000000000000000003', admin: '000000000000000000000004', unlinked: '000000000000000000000005' };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let rows, users, cookie, photos, saved, removed, writes, failures, beforeApply, saveBarrier;
const errors = [];
const context = vm.createContext({ Response, Request, URL, URLSearchParams, FormData, File, Blob, Buffer, Date,
  process: { env: { SESSION_SECRET: 'tb81-offline-tests-only' } },
  console: { error: (...args) => errors.push(args) },
});
const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$and') return expected.every(part => matches(row, part));
    if (key === '$or') return expected.some(part => matches(row, part));
    const actual = field(row, key);
    if (expected instanceof Date) return actual instanceof Date && actual.getTime() === expected.getTime();
    if (expected && typeof expected === 'object') {
      if ('$in' in expected) return expected.$in.includes(actual);
      if ('$ne' in expected) return expected.$ne !== actual;
      if ('$exists' in expected) return expected.$exists === (actual !== undefined);
    }
    return actual === expected;
  });
}
function set(row, key, value) {
  const parts = key.split('.');
  const last = parts.pop();
  let target = row;
  for (const part of parts) target = target[part] ??= {};
  target[last] = structuredClone(value);
}
const model = {
  findOne: query => ({ lean: async () => {
    if (failures.read) throw failures.read;
    return structuredClone(rows.find(row => matches(row, query)) ?? null);
  } }),
  find: query => ({ sort: order => ({ lean: async () => {
    const [[key, direction]] = Object.entries(order);
    return structuredClone(rows.filter(row => matches(row, query)).sort((a, b) =>
      (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction));
  } }) }),
  findOneAndUpdate: (query, change) => ({ lean: async () => {
    if (beforeApply) { const action = beforeApply; beforeApply = undefined; action(); }
    if (failures.applyBefore) throw failures.applyBefore;
    const row = rows.find(row => matches(row, query));
    if (!row) return null;
    for (const [key, value] of Object.entries(change.$set ?? {})) set(row, key, value);
    for (const [key, value] of Object.entries(change.$push ?? {})) row[key].push(structuredClone(value));
    writes++;
    if (failures.applyAfter) throw failures.applyAfter;
    return structuredClone(row);
  } }),
  exists: async query => {
    if (failures.reference && Object.hasOwn(query, 'evidence.photoFileId')) throw failures.reference;
    return rows.some(row => matches(row, query));
  },
};
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto], ['zod', zod],
  // The shared size constant imports display-only icons; keep real constants and validation.
  ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
  ['mongoose', { isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) }],
  ['react', { cache: fn => fn }],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), { UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) } }],
  [absolute('src/server/models/report.ts'), { ReportModel: model }],
  [absolute('src/server/models/flag.ts'), { FlagModel: { aggregate: async () => [] } }],
  [absolute('src/server/domain/codes.ts'), { nextReportCode: () => { throw new Error('Not used'); } }],
  [absolute('src/server/domain/geo.ts'), { cityFromCoordinates: () => { throw new Error('Not used'); } }],
  [absolute('src/server/storage/photos.ts'), {
    savePhoto: async (data, type) => {
      if (failures.save) throw failures.save;
      const id = `uploaded-${++saved}`;
      photos.set(id, { data: Buffer.from(data), type });
      if (saveBarrier) await saveBarrier();
      return id;
    },
    deletePhoto: async id => {
      if (failures.remove) throw failures.remove;
      removed.push(id); photos.delete(id);
    },
  }],
  [absolute('src/server/storage/respond.ts'), { photoResponse: async (id, isPublic) => {
    const photo = photos.get(id);
    return photo ? new Response(photo.data, { headers: { 'content-type': photo.type,
      'cache-control': isPublic ? 'public, max-age=60' : 'private, no-store' } }) : new Response(null, { status: 404 });
  } }],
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
  } else module = new vm.SourceTextModule(stripTypeScriptTypes(readFileSync(key, 'utf8'), { mode: 'transform' }), { context, identifier: key });
  modules.set(key, module);
  return module;
}
const entry = new vm.SourceTextModule(`
  export { POST } from '@/app/api/reports/[id]/repair-evidence/route';
  export { GET as evidencePhoto } from '@/app/api/reports/[id]/evidence-photo/route';
  export { createToken } from '@/server/auth/token';
  export { approveEvidence, rejectEvidence, listEvidenceRequests } from '@/server/services/moderation';
  export { toPublicApiReport } from '@/server/serializers/public';
  export { repairEvidenceBody } from '@/server/validation/evidence';
`, { context, identifier: absolute('tb81-offline-entry.ts') });
await entry.link((specifier, referring) => load(specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
  : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`) : specifier));
await entry.evaluate();
const app = entry.namespace;
const login = id => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
const actor = { id: ids.admin, name: 'Actual Admin' };
function report(status = 'in_progress') {
  return { code: 'BE-2001', status, category: 'pothole', title: 'Road repair', description: 'A report needing repair.',
    address: 'Test Street', city: 'Beirut', latitude: 33.89, longitude: 35.5,
    reporter: { id: ids.resident, name: 'Private Reporter', phone: 'private phone' },
    assignment: { municipalityId: 'm-beirut', at: new Date('2026-12-01'), by: actor },
    history: [{ event: 'submitted', status: 'pending', at: new Date('2026-12-01') }], submittedAt: new Date('2026-12-01') };
}
function rejectedEvidence() {
  const old = { status: 'rejected', photoFileId: 'old-photo', comment: 'Earlier repair', submittedAt: new Date('2026-12-01'),
    submittedBy: { id: ids.staff, name: 'Staff' }, decision: { reason: 'Incomplete', at: new Date(), by: actor } };
  photos.set(old.photoFileId, { data: png, type: 'image/png' });
  return old;
}
function form(comment = 'Repair finished') {
  const body = new FormData();
  body.append('photo', new File([png], 'after.png', { type: 'image/png' }));
  if (comment !== undefined) body.append('comment', comment);
  return body;
}
const submit = (body = form(), code = 'BE-2001', headers) => app.POST(
  new Request(`http://localhost/api/reports/${code}/repair-evidence`, { method: 'POST', body, headers }),
  { params: Promise.resolve({ id: code }) },
);
const getPhoto = () => app.evidencePhoto(new Request('http://localhost/api/reports/BE-2001/evidence-photo'),
  { params: Promise.resolve({ id: 'BE-2001' }) });
beforeEach(() => {
  users = new Map(Object.entries(ids).map(([name, id]) => [id, { _id: id, fullName: name === 'staff' ? 'Actual Staff' : name,
    email: `${name}@test.invalid`, role: ['staff', 'foreign', 'unlinked'].includes(name) ? 'municipality' : name,
    municipalityId: name === 'staff' ? 'm-beirut' : name === 'foreign' ? 'm-tripoli' : undefined }]));
  rows = [report()]; photos = new Map(); saved = 0; removed = []; writes = 0; failures = {}; beforeApply = undefined; saveBarrier = undefined; errors.length = 0;
  login(ids.staff);
});

test('TB-81 submission stores pending evidence and history without resolving the report', async () => {
  const response = await submit(form('  Patching is complete.  '));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'waiting_confirmation');
  assert.equal(body.repairEvidence.status, 'pending');
  assert.equal(body.repairEvidence.comment, 'Patching is complete.');
  assert.equal(rows[0].status, 'in_progress');
  assert.equal(rows[0].history.at(-1).event, 'evidence_submitted');
  assert.equal(rows[0].history.at(-1).status, 'in_progress');
  assert.deepEqual(rows[0].history.at(-1).by, { id: ids.staff, name: 'Actual Staff', role: 'municipality' });
  assert.deepEqual(rows[0].evidence.submittedBy, { id: ids.staff, name: 'Actual Staff' });
  assert.equal(rows[0].history.at(-1).at.getTime(), rows[0].evidence.submittedAt.getTime());
  assert.equal(Object.hasOwn(body, 'reporter'), false);
  assert.equal(Object.hasOwn(body, 'assignment'), false);
  assert.equal(Object.hasOwn(body.repairEvidence, 'decision'), false);
  assert.equal(saved, 1); assert.equal(writes, 1); assert.equal(photos.size, 1);
});

test('TB-81 comments are optional and accept the 300-character limit after trimming', async () => {
  const noComment = form(); noComment.delete('comment');
  assert.equal((await submit(noComment)).status, 200);
  assert.equal(rows[0].evidence.comment, '');
  rows = [report()];
  assert.equal((await submit(form(`  ${'x'.repeat(300)}  `))).status, 200);
  assert.equal(rows[0].evidence.comment.length, 300);
});

test('TB-81 signed-out, resident, admin, and unlinked accounts cannot submit', async () => {
  for (const [id, status] of [[undefined, 401], [ids.resident, 403], [ids.admin, 403], [ids.unlinked, 403]]) {
    login(id); assert.equal((await submit()).status, status);
  }
  assert.equal(saved, 0); assert.equal(writes, 0);
});

test('TB-81 expired, tampered, demoted, and deleted staff sessions are rejected', async () => {
  cookie = app.createToken(ids.staff, Date.now() - 1); assert.equal((await submit()).status, 401);
  cookie = `${app.createToken(ids.staff, Date.now() + 60_000)}x`; assert.equal((await submit()).status, 401);
  login(ids.staff); users.get(ids.staff).role = 'resident'; assert.equal((await submit()).status, 403);
  users.delete(ids.staff); assert.equal((await submit()).status, 401);
  assert.equal(saved, 0);
});

test('TB-81 foreign, unassigned, missing, and private reports are hidden before storing a photo', async () => {
  login(ids.foreign); assert.equal((await submit()).status, 404); login(ids.staff);
  delete rows[0].assignment; assert.equal((await submit()).status, 404);
  rows = []; assert.equal((await submit()).status, 404);
  for (const status of ['pending', 'under_review', 'rejected']) {
    rows = [report(status)]; assert.equal((await submit()).status, 404);
  }
  assert.equal(saved, 0); assert.equal(writes, 0);
});

test('TB-81 approved or resolved reports and already-pending evidence cannot accept submissions', async () => {
  for (const status of ['approved', 'resolved']) { rows = [report(status)]; assert.equal((await submit()).status, 409); }
  rows = [report()]; rows[0].evidence = { ...rejectedEvidence(), status: 'pending' };
  assert.equal((await submit()).status, 409);
  rows[0].evidence.status = 'approved'; assert.equal((await submit()).status, 409);
  assert.equal(saved, 0); assert.equal(writes, 0);
});

test('TB-81 invalid report codes are rejected before storing files', async () => {
  for (const code of ['invalid', 'BE-no', 'BE-1-other']) assert.equal((await submit(form(), code)).status, 400);
  assert.equal(saved, 0);
});

test('TB-81 unexpected fields, duplicate comments, and oversized comments are rejected', async () => {
  for (const key of ['photoFileId', 'status', 'municipalityId', 'submittedBy', 'role', 'history']) {
    const body = form(); body.append(key, 'forged'); assert.equal((await submit(body)).status, 400);
  }
  const duplicate = form(); duplicate.append('comment', 'second'); assert.equal((await submit(duplicate)).status, 400);
  assert.equal((await submit(form('x'.repeat(301)))).status, 400);
  const fileComment = form(); fileComment.set('comment', new File([png], 'comment.png')); assert.equal((await submit(fileComment)).status, 400);
  assert.equal(saved, 0);
});

test('TB-81 the real server validator rejects forged metadata and invalid comment types', () => {
  for (const input of [{ comment: null }, { comment: 1 }, { status: 'resolved' }, { photoFileId: 'another-photo' }]) {
    assert.equal(app.repairEvidenceBody.safeParse(input).success, false);
  }
});

test('TB-81 missing, duplicate, text, and empty photo fields are rejected', async () => {
  const bodies = [new FormData(), form(), form(), form()];
  bodies[1].append('photo', new File([png], 'second.png', { type: 'image/png' }));
  bodies[2].set('photo', 'stored-file-id');
  bodies[3].set('photo', new File([], 'empty.png', { type: 'image/png' }));
  for (const body of bodies) assert.equal((await submit(body)).status, 400);
  assert.equal(saved, 0);
});

test('TB-81 JPG/PNG upload validation checks bytes, MIME, and the existing four MB limit', async () => {
  for (const [data, type, status] of [[Buffer.from('not an image'), 'image/png', 415], [png, 'image/jpeg', 415],
    [Buffer.from([0xff, 0xd8, 0xff, 0x00]), 'image/jpeg', 200], [Buffer.alloc(4 * 1024 * 1024 + 1), 'image/png', 413]]) {
    rows = [report()];
    const body = form(); body.set('photo', new File([data], 'after.jpg', { type }));
    assert.equal((await submit(body)).status, status);
  }
  assert.equal(saved, 1);
});

test('TB-81 invalid multipart bodies and oversized declared requests are rejected', async () => {
  assert.equal((await submit('{bad-json', 'BE-2001', { 'content-type': 'application/json' })).status, 400);
  assert.equal((await submit(form(), 'BE-2001', { 'content-length': String(5 * 1024 * 1024) })).status, 413);
  assert.equal(saved, 0);
});

test('TB-81 a second submission while pending cannot overwrite evidence or history', async () => {
  assert.equal((await submit()).status, 200);
  const before = structuredClone(rows);
  assert.equal((await submit(form('Overwrite'))).status, 409);
  assert.deepEqual(rows, before); assert.equal(saved, 1);
});

test('TB-81 pending evidence is in the existing admin review queue', async () => {
  assert.equal((await submit()).status, 200);
  const queue = await app.listEvidenceRequests('pending');
  assert.equal(queue.length, 1); assert.equal(queue[0].id, 'BE-2001');
  assert.equal(queue[0].evidence.status, 'pending');
});

test('TB-81 pending photos remain private but reporter, assigned staff, and admin can read them', async () => {
  assert.equal((await submit()).status, 200);
  for (const id of [ids.staff, ids.resident, ids.admin]) {
    login(id); const response = await getPhoto(); assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  }
  for (const id of [undefined, ids.foreign, ids.unlinked]) { login(id); assert.equal((await getPhoto()).status, 404); }
  const publicReport = app.toPublicApiReport(rows[0]);
  assert.equal(Object.hasOwn(publicReport, 'repairEvidence'), false);
  assert.equal(Object.hasOwn(publicReport, 'reporter'), false);
});

test('TB-81 the existing admin approval resolves the report and publishes the photo', async () => {
  assert.equal((await submit()).status, 200);
  await app.approveEvidence('BE-2001', actor);
  assert.equal(rows[0].status, 'resolved'); assert.equal(rows[0].evidence.status, 'approved');
  login(); const response = await getPhoto(); assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60');
});

test('TB-81 admin rejection allows resubmission and replaces rejected evidence cleanly', async () => {
  assert.equal((await submit()).status, 200);
  const oldPhoto = rows[0].evidence.photoFileId;
  await app.rejectEvidence('BE-2001', { reason: 'Repair looks incomplete', message: '' }, actor);
  assert.equal(rows[0].status, 'in_progress'); assert.equal(rows[0].evidence.status, 'rejected');
  assert.equal((await submit(form('Repair corrected'))).status, 200);
  assert.equal(rows[0].evidence.status, 'pending'); assert.equal(rows[0].evidence.comment, 'Repair corrected');
  assert.equal(Object.hasOwn(rows[0].evidence, 'decision'), false);
  assert.equal(photos.has(oldPhoto), false); assert.equal(photos.size, 1);
  assert.equal(rows[0].history.filter(entry => entry.event === 'evidence_submitted').length, 2);
});

test('TB-81 competing uploads keep one submission and remove the unused new photo in simulated storage', async () => {
  // Force both requests to finish their initial read and save before either write.
  let release;
  let arrivals = 0;
  const ready = new Promise(resolve => { release = resolve; });
  saveBarrier = async () => { if (++arrivals === 2) release(); await ready; };
  const responses = await Promise.all([submit(form('First')), submit(form('Second'))]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  assert.equal(writes, 1); assert.equal(photos.size, 1); assert.equal(removed.length, 1);
  assert.equal(photos.has(rows[0].evidence.photoFileId), true);
});

test('TB-81 reassignment and withdrawal during upload cannot change the report', async () => {
  for (const change of [() => { rows[0].assignment.municipalityId = 'm-tripoli'; }, () => { rows[0].status = 'under_review'; }, () => { rows = []; }]) {
    rows = [report()]; beforeApply = change;
    assert.equal((await submit()).status, 404);
    assert.equal(photos.size, 0);
  }
  assert.equal(writes, 0);
});

test('TB-81 resolution during upload returns conflict and cleans the unreferenced photo', async () => {
  beforeApply = () => { rows[0].status = 'resolved'; };
  assert.equal((await submit()).status, 409);
  assert.equal(rows[0].status, 'resolved'); assert.equal(photos.size, 0); assert.equal(writes, 0);
});

test('TB-81 rejected-evidence version guards prevent overwriting a newer rejection', async () => {
  rows[0].evidence = rejectedEvidence();
  beforeApply = () => { rows[0].evidence = { ...rows[0].evidence, photoFileId: 'newer-photo', submittedAt: new Date() }; };
  assert.equal((await submit()).status, 409);
  assert.equal(rows[0].evidence.photoFileId, 'newer-photo'); assert.equal(writes, 0);
  assert.equal(photos.has('uploaded-1'), false);
});

test('TB-81 storage read and photo-save failures do not update the report', async () => {
  failures.read = new Error('private read failure'); assert.equal((await submit()).status, 500);
  failures = { save: new Error('private upload failure') }; const response = await submit();
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.equal(writes, 0); assert.equal(photos.size, 0);
});

test('TB-81 a report write failure removes an unreferenced new photo', async () => {
  failures.applyBefore = new Error('private write failure');
  assert.equal((await submit()).status, 500);
  assert.equal(photos.size, 0); assert.deepEqual(removed, ['uploaded-1']);
  assert.equal(rows[0].evidence, undefined); assert.equal(writes, 0);
});

test('TB-81 a lost write acknowledgement never deletes a committed evidence photo', async () => {
  failures.applyAfter = new Error('write acknowledgement lost');
  assert.equal((await submit()).status, 500);
  assert.equal(rows[0].evidence.status, 'pending'); assert.equal(photos.size, 1); assert.deepEqual(removed, []);
  failures = {}; assert.equal((await getPhoto()).status, 200);
  assert.equal((await submit()).status, 409);
});

test('TB-81 uncertain cleanup lookup retains the photo rather than risking a dangling reference', async () => {
  failures = { applyBefore: new Error('write failed'), reference: new Error('lookup failed') };
  assert.equal((await submit()).status, 500);
  assert.equal(photos.size, 1); assert.deepEqual(removed, []); assert.ok(errors.length > 0);
});

test('TB-81 cleanup failure does not mask the submission error', async () => {
  failures = { applyBefore: new Error('write failed'), remove: new Error('delete failed') };
  const response = await submit(); assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.equal(photos.size, 1); assert.equal(rows[0].evidence, undefined);
});

test('TB-81 failure to clean an older rejected photo does not undo a valid new submission', async () => {
  rows[0].evidence = rejectedEvidence(); failures.remove = new Error('delete failed');
  assert.equal((await submit()).status, 200);
  assert.equal(rows[0].evidence.status, 'pending'); assert.equal(rows[0].evidence.photoFileId, 'uploaded-1');
  assert.equal(photos.has('uploaded-1'), true); assert.ok(errors.length > 0);
});

test('TB-81 returning a report to review hides its pending photo from the municipality', async () => {
  assert.equal((await submit()).status, 200); rows[0].status = 'under_review';
  assert.equal((await getPhoto()).status, 404);
  login(ids.admin); assert.equal((await getPhoto()).status, 200);
});
