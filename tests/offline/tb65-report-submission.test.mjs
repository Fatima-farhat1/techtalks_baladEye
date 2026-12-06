import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { sessionStubs } from './helpers/session-stub.mjs';

// Real creation/visibility routes, session handling, validators, code generator,
// geo rules, services, and serializers. Only infrastructure is simulated.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const useProposal = process.env.TB65_USE_PROPOSAL === '1';
const ids = { resident: '000000000000000000000001', other: '000000000000000000000002',
  admin: '000000000000000000000003', staff: '000000000000000000000004' };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const jpeg = readFileSync(absolute('public/images/reports/pothole.jpg'));
let rows, photos, users, cookie, sequence, saved, removed, createCalls, counterCalls, referenceChecks, failures;
const errors = [];
const context = vm.createContext({ Response, Request, URL, URLSearchParams, FormData, File, Blob, Buffer, Date,
  process: { env: { SESSION_SECRET: 'tb65-offline-tests-only' } },
  console: { error: (...args) => errors.push(args) },
});
const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$and') return expected.every(part => matches(row, part));
    if (key === '$or') return expected.some(part => matches(row, part));
    const actual = field(row, key);
    if (expected && typeof expected === 'object') {
      if ('$in' in expected) return expected.$in.includes(actual);
      if ('$ne' in expected) return actual !== expected.$ne;
      if ('$exists' in expected) return expected.$exists === (actual !== undefined);
    }
    return actual === expected;
  });
}
const model = {
  async create(payload) {
    createCalls++;
    if (failures.createBefore) throw failures.createBefore;
    assert.ok(!rows.some(row => row.code === payload.code), 'report codes must be unique');
    const row = { _id: `stored-${createCalls}`, ...structuredClone(payload) };
    rows.push(row);
    if (failures.createAfter) throw failures.createAfter;
    return { toObject: () => {
      if (failures.toObject) throw failures.toObject;
      return structuredClone(row);
    } };
  },
  findOne: query => ({ lean: async () => structuredClone(rows.find(row => matches(row, query)) ?? null) }),
  find: query => ({ sort: order => ({ lean: async () => {
    const [[key, direction]] = Object.entries(order);
    return structuredClone(rows.filter(row => matches(row, query)).sort((a, b) =>
      (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction));
  } }) }),
  async exists(query) {
    referenceChecks++;
    if (failures.reference) throw failures.reference;
    return rows.some(row => matches(row, query));
  },
};
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:crypto', crypto], ['zod', zod],
  ['mongoose', { isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) }],
  ['react', { cache: fn => fn }],
  ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
  ['next/headers', { cookies: async () => ({ get: () => cookie ? { value: cookie } : undefined }) }],
  ...sessionStubs(root, () => cookie),
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/user.ts'), { UserModel: { findById: id => ({ lean: async () => users.get(id) ?? null }) } }],
  [absolute('src/server/models/report.ts'), { ReportModel: model }],
  [absolute('src/server/models/counter.ts'), { CounterModel: {
    async findOneAndUpdate(query, update, options) {
      counterCalls++;
      assert.equal(query._id, 'report'); assert.equal(update.$inc.seq, 1);
      assert.equal(options.upsert, true); assert.equal(options.returnDocument, 'after');
      if (failures.counterBefore) throw failures.counterBefore;
      const seq = ++sequence;
      if (failures.counterAfter) throw failures.counterAfter;
      return { _id: 'report', seq };
    },
  } }],
  [absolute('src/server/storage/photos.ts'), {
    async savePhoto(data, type) {
      if (failures.photoSave) throw failures.photoSave;
      const id = `photo-${++saved}`;
      photos.set(id, { data: Buffer.from(data), type });
      return id;
    },
    async deletePhoto(id) {
      if (failures.photoDelete) throw failures.photoDelete;
      removed.push(id); photos.delete(id);
    },
    async openPhoto(id) {
      const photo = photos.get(id);
      return photo ? { contentType: photo.type, length: photo.data.length,
        stream: new ReadableStream({ start(controller) { controller.enqueue(photo.data); controller.close(); } }) } : null;
    },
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
    const file = useProposal && key === absolute('src/server/services/reports.ts')
      ? absolute('proposals/tb65/reports.ts.proposed') : key;
    module = new vm.SourceTextModule(stripTypeScriptTypes(readFileSync(file, 'utf8'), { mode: 'transform' }), { context, identifier: key });
  }
  modules.set(key, module); return module;
}
const entry = new vm.SourceTextModule(`
  export { POST } from '@/app/api/reports/route';
  export { GET as detail } from '@/app/api/reports/[id]/route';
  export { GET as mine } from '@/app/api/reports/mine/route';
  export { GET as publicList } from '@/app/api/public/reports/route';
  export { GET as publicDetail } from '@/app/api/public/reports/[id]/route';
  export { GET as photo } from '@/app/api/reports/[id]/photo/route';
  export { createToken } from '@/server/auth/token';
`, { context, identifier: absolute('tb65-offline-entry.ts') });
await entry.link((specifier, referring) => load(specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
  : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`) : specifier));
await entry.evaluate();
const app = entry.namespace;
const login = id => { cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; };
function form(overrides = {}) {
  const fields = { category: 'potholes', description: 'A deep pothole beside the school gate.',
    latitude: '33.8938', longitude: '35.5018', address: '  Main Street, Beirut  ',
    photo: new File([png], 'original.png', { type: 'image/png' }), ...overrides };
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) body.append(key, value);
  return body;
}
const submit = (body = form(), headers) => app.POST(new Request('http://localhost/api/reports', {
  method: 'POST', body, headers,
}), { params: Promise.resolve({}) });
const get = (handler, code, search = '') => handler(new Request(`http://localhost/api/reports/${code ?? ''}${search}`),
  { params: Promise.resolve(code ? { id: code } : {}) });
async function created(body = form()) {
  const response = await submit(body); assert.equal(response.status, 201); return response.json();
}
beforeEach(() => {
  rows = []; photos = new Map(); sequence = 0; saved = 0; removed = []; createCalls = 0; counterCalls = 0; referenceChecks = 0; failures = {}; errors.length = 0;
  users = new Map(Object.entries(ids).map(([name, id]) => [id, { _id: id,
    fullName: name === 'resident' ? 'Actual Resident' : name, email: `${name}@test.invalid`,
    role: name === 'other' ? 'resident' : name === 'staff' ? 'municipality' : name }]));
  login(ids.resident);
});

test('TB-65 valid resident submission returns 201 and stores a private pending report', async () => {
  const body = await created();
  assert.equal(body.id, 'BE-1001'); assert.equal(body.code, 'BE-1001'); assert.equal(body.status, 'pending');
  assert.equal(body.category, 'potholes'); assert.equal(body.title, 'A deep pothole beside the school gate');
  assert.equal(body.address, 'Main Street, Beirut'); assert.equal(body.assignedToMunicipality, false);
  assert.equal(rows[0].category, 'pothole'); assert.equal(rows[0].city, 'Beirut');
  assert.deepEqual(rows[0].reporter, { id: ids.resident, name: 'Actual Resident' });
  assert.equal(rows[0].status, 'pending'); assert.equal(rows[0].assignment, undefined);
  assert.equal(rows[0].evidence, undefined); assert.equal(rows[0].photoFileId, 'photo-1');
  assert.deepEqual(photos.get('photo-1').data, png); assert.equal(photos.get('photo-1').type, 'image/png');
  assert.equal(createCalls, 1); assert.equal(counterCalls, 1); assert.equal(photos.size, 1);
});
test('TB-65 initial history and timestamp are generated by the server', async () => {
  const start = Date.now(); const body = await created();
  const history = rows[0].history;
  assert.equal(history.length, 1); assert.equal(history[0].event, 'submitted'); assert.equal(history[0].status, 'pending');
  assert.deepEqual(history[0].by, { id: ids.resident, name: 'Actual Resident', role: 'resident' });
  assert.equal(history[0].at.getTime(), rows[0].submittedAt.getTime());
  assert.ok(rows[0].submittedAt.getTime() >= start && rows[0].submittedAt.getTime() <= Date.now());
  assert.equal(body.history[0].comment, 'Submitted'); assert.equal(body.history[0].status, 'pending');
});
test('TB-65 successful responses do not expose internal ownership or storage fields', async () => {
  const body = await created();
  for (const key of ['_id', 'reporter', 'assignment', 'photoFileId', 'passwordHash']) assert.equal(Object.hasOwn(body, key), false);
  assert.equal(body.photoUrl, '/api/reports/BE-1001/photo');
});
test('TB-65 category names from both the UI and database remain supported', async () => {
  for (const [stored, ui] of [['pothole', 'potholes'], ['road', 'damaged_roads'], ['streetlight', 'broken_streetlights'],
    ['garbage', 'overflowing_garbage'], ['water', 'water_leaks'], ['other', 'other']]) {
    for (const category of new Set([stored, ui])) {
      const body = await created(form({ category })); assert.equal(body.category, ui); assert.equal(rows.at(-1).category, stored);
    }
  }
});
test('TB-65 description boundaries and line-break normalization match the current contract', async () => {
  for (const description of ['x'.repeat(20), 'x'.repeat(500), '  A pothole blocks traffic.\r\nPlease repair it.  ']) {
    const body = await created(form({ description }));
    assert.equal(body.description, description.replace(/\r\n/g, '\n').trim());
  }
});
test('TB-65 title comes from the first sentence or line and is limited to 70 characters', async () => {
  for (const [description, title] of [['Broken pavement. It blocks the road.', 'Broken pavement'],
    ['Broken pavement\nIt blocks the road.', 'Broken pavement'], ['x'.repeat(100), 'x'.repeat(70)]]) {
    assert.equal((await created(form({ description }))).title, title);
  }
});
test('TB-65 title fallback handles punctuation-leading descriptions', async () => {
  const description = '. A long enough description of the damage.';
  assert.equal((await created(form({ description }))).title, description.slice(0, 70));
});
test('TB-65 both supported original photo types reach storage unchanged', async () => {
  for (const [data, type] of [[png, 'image/png'], [jpeg, 'image/jpeg']]) {
    await created(form({ photo: new File([data], '../../untrusted.html', { type }) }));
    assert.deepEqual(photos.get(rows.at(-1).photoFileId).data, data);
    assert.equal(photos.get(rows.at(-1).photoFileId).type, type);
  }
});
test('TB-65 a signed-out caller cannot submit or create photo/counter records', async () => {
  login(); assert.equal((await submit()).status, 401);
  assert.equal(saved, 0); assert.equal(counterCalls, 0); assert.equal(createCalls, 0);
});
test('TB-65 municipality accounts cannot use the resident submission API', async () => {
  login(ids.staff); assert.equal((await submit()).status, 403);
  assert.equal(saved, 0); assert.equal(counterCalls, 0); assert.equal(createCalls, 0);
});
test('TB-65 admins can submit reports under their own identity', async () => {
  login(ids.admin); assert.equal((await submit()).status, 201);
  assert.equal(rows[0].reporter.id, ids.admin);
});
test('TB-65 expired and tampered session tokens cannot create reports', async () => {
  for (const value of [app.createToken(ids.resident, Date.now() - 1), `${app.createToken(ids.resident, Date.now() + 60_000)}x`, 'forged']) {
    cookie = value; assert.equal((await submit()).status, 401);
  }
  assert.equal(createCalls, 0); assert.equal(saved, 0);
});
test('TB-65 deleted accounts and changed roles invalidate submission access', async () => {
  users.get(ids.resident).role = 'municipality'; assert.equal((await submit()).status, 403);
  users.delete(ids.resident); assert.equal((await submit()).status, 401); assert.equal(saved, 0);
});
test('TB-65 authentication takes priority over malformed multipart', async () => {
  login(); assert.equal((await submit('{}', { 'content-type': 'application/json' })).status, 401);
});
test('TB-65 forged status, owner, code, assignment, history, and photo ID cannot override server values', async () => {
  const body = form({ status: 'approved', reporter: JSON.stringify({ id: ids.other }), reporterId: ids.other,
    code: 'BE-9999', title: 'Forged title', photoFileId: 'someone-elses-photo',
    assignment: JSON.stringify({ municipalityId: 'm-tripoli' }), municipalityId: 'm-tripoli',
    history: '[]', submittedAt: '2000-01-01', role: 'admin', city: 'Tripoli' });
  const result = await created(body);
  assert.equal(result.code, 'BE-1001'); assert.equal(result.status, 'pending');
  assert.equal(rows[0].reporter.id, ids.resident); assert.equal(rows[0].city, 'Beirut');
  assert.equal(rows[0].assignment, undefined); assert.equal(rows[0].history.length, 1);
  assert.equal(rows[0].photoFileId, 'photo-1'); assert.notEqual(rows[0].title, 'Forged title');
});
test('TB-65 a second resident is recorded using their own signed-in identity', async () => {
  login(ids.other); await created(form({ reporterId: ids.resident }));
  assert.equal(rows[0].reporter.id, ids.other);
});
for (const [name, overrides] of [
  ['missing category', { category: undefined }], ['unknown category', { category: 'alien' }],
  ['missing description', { description: undefined }], ['short description', { description: 'x'.repeat(19) }],
  ['long description', { description: 'x'.repeat(501) }], ['blank address', { address: '  ' }],
  ['long address', { address: 'x'.repeat(201) }], ['missing latitude', { latitude: undefined }],
  ['missing longitude', { longitude: undefined }], ['blank coordinate', { latitude: '' }],
  ['nonnumeric coordinate', { latitude: 'NaN' }], ['coordinate operator', { latitude: '{"$gt":0}' }],
  ['out-of-range latitude', { latitude: '100' }], ['out-of-range longitude', { longitude: '200' }],
  ['outside existing Lebanon bounds', { latitude: '48.8', longitude: '2.3' }],
]) {
  test(`TB-65 rejects ${name} without saving a photo, consuming a code, or creating a report`, async () => {
    assert.equal((await submit(form(overrides))).status, 400);
    assert.equal(saved, 0); assert.equal(counterCalls, 0); assert.equal(createCalls, 0);
  });
}
test('TB-65 the current bounding-box boundary and 200-character address remain accepted', async () => {
  const body = await created(form({ latitude: '34.69', longitude: '36.62', address: 'x'.repeat(200) }));
  assert.equal(body.latitude, 34.69); assert.equal(rows[0].city, 'Lebanon');
});
test('TB-65 missing, text, duplicate, and empty original photos are rejected', async () => {
  const duplicate = form(); duplicate.append('photo', new File([png], 'second.png', { type: 'image/png' }));
  for (const body of [form({ photo: undefined }), form({ photo: 'existing-file-id' }), duplicate,
    form({ photo: new File([], 'empty.png', { type: 'image/png' }) })]) assert.equal((await submit(body)).status, 400);
  assert.equal(saved, 0); assert.equal(counterCalls, 0);
});
test('TB-65 false image bytes and MIME mismatches are rejected', async () => {
  for (const [data, type] of [[png, 'image/jpeg'], [Buffer.from('<script>'), 'image/png'], [Buffer.from('GIF89a'), 'image/gif']]) {
    assert.equal((await submit(form({ photo: new File([data], 'photo.jpg', { type }) }))).status, 415);
  }
  assert.equal(saved, 0);
});
test('TB-65 oversized photos and oversized declared requests are rejected', async () => {
  assert.equal((await submit(form({ photo: new File([Buffer.alloc(4 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }) }))).status, 413);
  assert.equal((await submit(form(), { 'content-length': String(5 * 1024 * 1024) })).status, 413);
  assert.equal(saved, 0);
});
test('TB-65 non-multipart input is rejected without writes', async () => {
  assert.equal((await submit('{}', { 'content-type': 'application/json' })).status, 400);
  assert.equal(saved, 0); assert.equal(counterCalls, 0);
});
test('TB-65 newly created reports are in the reporter list and absent from public results', async () => {
  const body = await created();
  assert.deepEqual((await (await get(app.mine)).json()).map(row => row.id), [body.id]);
  assert.deepEqual(await (await get(app.publicList)).json(), []);
  assert.equal((await get(app.publicDetail, body.id)).status, 404);
  login(ids.other); assert.deepEqual(await (await get(app.mine)).json(), []);
});
test('TB-65 pending detail and original photo are private to reporter/admin', async () => {
  const body = await created();
  for (const id of [ids.resident, ids.admin]) {
    login(id); assert.equal((await get(app.detail, body.id)).status, 200);
    const photo = await get(app.photo, body.id); assert.equal(photo.status, 200);
    assert.equal(photo.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), png);
  }
  for (const id of [ids.other, ids.staff]) {
    login(id); assert.equal((await get(app.detail, body.id)).status, 404); assert.equal((await get(app.photo, body.id)).status, 404);
  }
  login(); assert.equal((await get(app.detail, body.id)).status, 401); assert.equal((await get(app.photo, body.id)).status, 404);
});
test('TB-65 separate concurrent submissions receive separate codes and photo references in simulated storage', async () => {
  const responses = await Promise.all(Array.from({ length: 8 }, () => submit()));
  assert.ok(responses.every(response => response.status === 201));
  const bodies = await Promise.all(responses.map(response => response.json()));
  assert.equal(new Set(bodies.map(body => body.code)).size, 8);
  assert.equal(new Set(rows.map(row => row.photoFileId)).size, 8);
  assert.equal(rows.length, 8); assert.equal(photos.size, 8);
});
test('TB-65 failed photo storage creates neither a report nor a counter increment', async () => {
  failures.photoSave = new Error('private photo connection detail'); const response = await submit();
  assert.equal(response.status, 500); assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.equal(rows.length, 0); assert.equal(counterCalls, 0); assert.equal(photos.size, 0);
});
test('TB-65 counter failures clean an unreferenced photo without creating a report', async () => {
  failures.counterBefore = new Error('counter unavailable'); assert.equal((await submit()).status, 500);
  assert.equal(rows.length, 0); assert.equal(photos.size, 0); assert.deepEqual(removed, ['photo-1']);
});
test('TB-65 report persistence failure returns 500 and cleans an unreferenced new photo', async () => {
  failures.createBefore = new Error('report unavailable'); assert.equal((await submit()).status, 500);
  assert.equal(rows.length, 0); assert.equal(photos.size, 0); assert.deepEqual(removed, ['photo-1']);
});
test('TB-65 a lost create acknowledgement preserves the committed report photo', async () => {
  failures.createAfter = new Error('report saved but acknowledgement lost');
  const response = await submit(); assert.equal(response.status, 500); assert.equal(rows.length, 1);
  assert.equal(photos.has(rows[0].photoFileId), true); assert.deepEqual(removed, []);
});
test('TB-65 serialization failure after persistence does not delete a referenced photo', async () => {
  failures.toObject = new Error('serialization failed'); assert.equal((await submit()).status, 500);
  assert.equal(rows.length, 1); assert.equal(photos.has(rows[0].photoFileId), true);
});
test('TB-65 uncertain reference lookup retains the photo and preserves the original error', async () => {
  failures.createBefore = new Error('create failed'); failures.reference = new Error('reference check unavailable');
  assert.equal((await submit()).status, 500); assert.equal(photos.size, 1); assert.deepEqual(removed, []);
  assert.ok(errors.some(args => String(args[0]).includes('Report photo cleanup')));
});
test('TB-65 failed photo deletion is logged without replacing the create error', async () => {
  failures.createBefore = new Error('create failed'); failures.photoDelete = new Error('cleanup failed');
  const response = await submit(); assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
  assert.ok(errors.some(args => String(args[0]).includes('Report photo cleanup')));
});
test('TB-65 cleanup of a failed second submission leaves the earlier report/photo intact', async () => {
  await created(); const previous = structuredClone(rows[0]);
  failures.createBefore = new Error('second create failed'); assert.equal((await submit()).status, 500);
  assert.equal(rows.length, 1); assert.deepEqual(rows[0], previous); assert.equal(photos.size, 1);
  assert.equal(photos.has(previous.photoFileId), true);
});
test('TB-65 consumed codes after a failed submission are not reused', async () => {
  failures.counterAfter = new Error('counter acknowledgement lost'); assert.equal((await submit()).status, 500);
  failures = {}; const body = await created(); assert.equal(body.code, 'BE-1002');
  assert.equal(rows.length, 1); assert.equal(photos.size, 1);
});
