import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { compressPhoto } from '../../src/server/storage/compress.ts';
import { loadSourceEntry } from './helpers/source-modules.mjs';

// Actual submission -> validation -> report service -> stream storage -> photo GET.
// Sessions and MongoDB/GridFS persistence are simulated. No database/server is started.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const jpeg = readFileSync(absolute('public/images/reports/pothole.jpg'));
const storedPng = (await compressPhoto(png, 'image/png')).data;
const storedJpeg = (await compressPhoto(jpeg, 'image/jpeg')).data;
const resident = { id: 'resident-a', fullName: 'Resident A', role: 'resident' };
let reports, files, chunks, failures, user, sequence, nextId, downloadCalls, referenceChecks;
const errors = [];
class ObjectId {
  constructor(id = (++nextId).toString(16).padStart(24, '0')) { this.id = id; }
  toString() { return this.id; }
}
const db = { collection(name) {
  if (name === 'photos.files') return { deleteOne: async ({ _id }) => {
    if (failures.deleteFile) throw failures.deleteFile;
    return { deletedCount: files.delete(String(_id)) ? 1 : 0 };
  } };
  if (name === 'photos.chunks') return { deleteMany: async ({ files_id }) => {
    if (failures.deleteChunks) throw failures.deleteChunks;
    return { deletedCount: chunks.delete(String(files_id)) ? 1 : 0 };
  } };
  throw new Error(`Unexpected collection ${name}`);
} };
class GridFSBucket {
  constructor(connection, options) {
    assert.equal(connection, db); assert.equal(options.bucketName, 'photos');
  }
  openUploadStream(filename, { metadata }) {
    const id = new ObjectId();
    const upload = new Writable({
      write(data, _encoding, callback) {
        chunks.set(String(id), Buffer.concat([chunks.get(String(id)) ?? Buffer.alloc(0), Buffer.from(data)]));
        callback(failures.write);
      },
      final(callback) {
        if (!failures.final) files.set(String(id), { _id: id, filename, metadata, length: chunks.get(String(id)).length });
        callback(failures.final);
      },
    });
    upload.id = id;
    upload.abort = async () => { chunks.delete(String(id)); };
    return upload;
  }
  find({ _id }) { return { limit: () => ({ toArray: async () => {
    const file = files.get(String(_id)); return file ? [file] : [];
  } }) }; }
  openDownloadStream(id) {
    downloadCalls++;
    return Readable.from([chunks.get(String(id)) ?? Buffer.alloc(0)]);
  }
  async delete(id) {
    await db.collection('photos.files').deleteOne({ _id: id });
    await db.collection('photos.chunks').deleteMany({ files_id: id });
  }
}
const mongoose = { connection: { db }, mongo: { ObjectId, GridFSBucket },
  isValidObjectId: id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id) };
const ReportModel = {
  async create(payload) {
    if (failures.createBefore) throw failures.createBefore;
    const report = structuredClone(payload); reports.set(report.code, report);
    if (failures.createAfter) throw failures.createAfter;
    return { toObject: () => {
      if (failures.serialize) throw failures.serialize;
      return structuredClone(report);
    } };
  },
  findOne: ({ code }) => ({ lean: async () => reports.get(code) ?? null }),
  async exists({ photoFileId }) {
    referenceChecks++;
    if (failures.reference) throw failures.reference;
    return [...reports.values()].some(report => report.photoFileId === photoFileId);
  },
};
let app;
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['node:stream', { Readable }], ['node:stream/promises', { pipeline }],
  ['mongoose', { default: mongoose }], ['zod', zod],
  ['sharp', { default: sharp }],
  ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/auth/session.ts'), {
    getSessionUser: async () => user,
    requireUser: async role => {
      if (!user) throw new app.HttpError(401, 'Sign in.');
      if (role && user.role !== role) throw new app.HttpError(403, 'Not allowed.');
      return user;
    },
  }],
  [absolute('src/server/models/report.ts'), { ReportModel }],
  [absolute('src/server/models/counter.ts'), { CounterModel: {
    findOneAndUpdate: async () => ({ seq: ++sequence }),
  } }],
]);
app = await loadSourceEntry({ root, stubs, globals: { Buffer, Response, Request, FormData, File, Blob, Date,
  console: { error: (...args) => errors.push(args) } }, source: `
  export { POST } from '@/app/api/reports/route';
  export { GET } from '@/app/api/reports/[id]/photo/route';
  export { HttpError } from '@/server/http';
` });
function form(bytes = png, mime = 'image/png', filename = 'original.png') {
  const body = new FormData();
  for (const [key, value] of Object.entries({ category: 'potholes',
    description: 'A deep pothole beside the school gate.', latitude: '33.8938', longitude: '35.5018',
    address: 'Main Street, Beirut' })) body.append(key, value);
  body.append('photo', new File([bytes], filename, { type: mime }));
  return body;
}
const submit = (body = form(), headers) => app.POST(new Request('http://localhost/api/reports', {
  method: 'POST', body, headers,
}), { params: Promise.resolve({}) });
const getPhoto = code => app.GET(new Request(`http://localhost/api/reports/${code}/photo`),
  { params: Promise.resolve({ id: code }) });
async function created(body = form()) {
  const response = await submit(body); assert.equal(response.status, 201); return response.json();
}
beforeEach(() => {
  reports = new Map(); files = new Map(); chunks = new Map(); failures = {}; user = resident;
  sequence = 0; nextId = 0; downloadCalls = 0; referenceChecks = 0; errors.length = 0;
});

for (const [mime, bytes, extension] of [['image/png', png, 'jpg'], ['image/jpeg', jpeg, 'jpg']]) {
  test(`TB-66 ${mime} travels through compression to its linked stored-byte response`, async () => {
    const expected = await compressPhoto(bytes, mime);
    const body = await created(form(bytes, mime, '../../forged.html'));
    const report = reports.get(body.id); const file = files.get(report.photoFileId);
    assert.equal(file.filename, `photo.${extension}`); assert.equal(file.metadata.contentType, expected.type);
    assert.equal(file.length, expected.data.length); assert.deepEqual(chunks.get(report.photoFileId), expected.data);
    assert.ok(file.length > 0);
    assert.equal(body.photoUrl, `/api/reports/${body.id}/photo`); assert.equal(body.photoFileId, undefined);
    const photo = await getPhoto(body.id); assert.equal(photo.status, 200);
    assert.equal(photo.headers.get('content-type'), expected.type);
    assert.equal(photo.headers.get('content-length'), String(expected.data.length));
    assert.equal(photo.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(photo.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), expected.data);
  });
}

test('TB-66 exactly four MB is accepted and linked to its compressed photo', async () => {
  const bytes = Buffer.alloc(4 * 1024 * 1024); png.copy(bytes);
  const body = await created(form(bytes));
  const expected = await compressPhoto(bytes, 'image/png');
  assert.deepEqual(Buffer.from(await (await getPhoto(body.id)).arrayBuffer()), expected.data);
});
for (const [name, change, status] of [
  ['missing photo', body => body.delete('photo'), 400],
  ['text file ID instead of a file', body => body.set('photo', 'existing-file-id'), 400],
  ['empty photo', body => body.set('photo', new File([], 'empty.png', { type: 'image/png' })), 400],
  ['duplicate photos', body => body.append('photo', new File([png], 'second.png', { type: 'image/png' })), 400],
  ['MIME mismatch', body => body.set('photo', new File([png], 'false.jpg', { type: 'image/jpeg' })), 415],
  ['non-image content', body => body.set('photo', new File(['<script>'], 'false.png', { type: 'image/png' })), 415],
  ['unsupported GIF', body => body.set('photo', new File(['GIF89a'], 'photo.gif', { type: 'image/gif' })), 415],
  ['one byte above four MB', body => body.set('photo', new File([Buffer.alloc(4 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })), 413],
]) {
  test(`TB-66 ${name} stores no report, metadata or chunks`, async () => {
    const body = form(); change(body);
    assert.equal((await submit(body)).status, status);
    assert.equal(reports.size, 0); assert.equal(files.size, 0); assert.equal(chunks.size, 0);
  });
}
test('TB-66 oversized declared requests fail before parsing or storage', async () => {
  assert.equal((await submit(form(), { 'content-length': String(5 * 1024 * 1024) })).status, 413);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0); assert.equal(reports.size, 0);
});
test('TB-66 malformed multipart stores nothing', async () => {
  assert.equal((await submit('{}', { 'content-type': 'application/json' })).status, 400);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0); assert.equal(reports.size, 0);
});
test('TB-66 equal submitted filenames create independent report/file links', async () => {
  const first = await created(); const second = await created(form(jpeg, 'image/jpeg', 'original.png'));
  const firstId = reports.get(first.id).photoFileId; const secondId = reports.get(second.id).photoFileId;
  assert.notEqual(firstId, secondId); assert.equal(files.size, 2);
  assert.deepEqual(chunks.get(firstId), storedPng); assert.deepEqual(chunks.get(secondId), storedJpeg);
});
test('TB-66 a client-supplied file ID cannot attach another report photo', async () => {
  const first = await created(); const firstId = reports.get(first.id).photoFileId;
  const body = form(); body.append('photoFileId', firstId);
  const second = await created(body);
  assert.notEqual(reports.get(second.id).photoFileId, firstId);
});
test('TB-66 pending photos deny anonymous, other resident and municipality reads before streaming', async () => {
  const body = await created();
  for (const viewer of [null, { id: 'other', role: 'resident' },
    { id: 'staff', role: 'municipality', municipalityId: 'm-beirut' }]) {
    user = viewer; assert.equal((await getPhoto(body.id)).status, 404);
  }
  assert.equal(downloadCalls, 0);
});
test('TB-66 an admin can read a pending original photo with private headers', async () => {
  const body = await created(); user = { id: 'admin', role: 'admin' };
  const photo = await getPhoto(body.id); assert.equal(photo.status, 200);
  assert.equal(photo.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), storedPng);
});
for (const status of ['approved', 'in_progress', 'resolved']) {
  test(`TB-66 original photo is publicly readable while ${status}`, async () => {
    const body = await created(); reports.get(body.id).status = status; user = null;
    const photo = await getPhoto(body.id); assert.equal(photo.status, 200);
    assert.equal(photo.headers.get('cache-control'), 'public, max-age=60');
    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), storedPng);
  });
}
test('TB-66 withdrawing a public report denies subsequent photo requests', async () => {
  const body = await created(); reports.get(body.id).status = 'approved'; user = null;
  await (await getPhoto(body.id)).arrayBuffer();
  reports.get(body.id).status = 'under_review'; const calls = downloadCalls;
  assert.equal((await getPhoto(body.id)).status, 404); assert.equal(downloadCalls, calls);
  // Previously downloaded bytes/public cache are not revoked by this request check.
});
test('TB-66 missing report, missing link and missing file all produce 404', async () => {
  assert.equal((await getPhoto('BE-9999')).status, 404);
  const body = await created(); const report = reports.get(body.id); const id = report.photoFileId;
  report.photoFileId = undefined; assert.equal((await getPhoto(body.id)).status, 404);
  report.photoFileId = id; files.delete(id); assert.equal((await getPhoto(body.id)).status, 404);
  assert.equal(downloadCalls, 0);
});
test('TB-66 upload stream failure leaves no report or new file data', async () => {
  failures.write = new Error('Private chunk failure');
  const response = await submit(); assert.equal(response.status, 500);
  assert.doesNotMatch(JSON.stringify(await response.json()), /Private chunk/);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0); assert.equal(reports.size, 0);
});
test('TB-66 final metadata failure cleans streamed chunks before returning an error', async () => {
  failures.final = new Error('Metadata write failed');
  assert.equal((await submit()).status, 500);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0); assert.equal(reports.size, 0);
});
test('TB-66 report creation failure removes its unreferenced saved photo', async () => {
  failures.createBefore = new Error('Report insert failed');
  assert.equal((await submit()).status, 500);
  assert.equal(referenceChecks, 1); assert.equal(files.size, 0); assert.equal(chunks.size, 0);
});
for (const failure of ['createAfter', 'serialize']) {
  test(`TB-66 ${failure} after persistence preserves the linked photo`, async () => {
    failures[failure] = new Error('Failure after saved report');
    assert.equal((await submit()).status, 500); assert.equal(reports.size, 1);
    const [report] = reports.values();
    const photo = await getPhoto(report.code); assert.equal(photo.status, 200);
    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), storedPng);
    assert.equal(referenceChecks, 1);
  });
}
test('TB-66 uncertain reference lookup retains data and logs cleanup for review', async () => {
  failures.createBefore = new Error('Insert failed'); failures.reference = new Error('Lookup unavailable');
  assert.equal((await submit()).status, 500);
  assert.equal(files.size, 1); assert.equal(chunks.size, 1);
  assert.ok(errors.some(args => String(args[0]).includes('Report photo cleanup')));
});
test('TB-66 a failed second upload does not remove an earlier report photo', async () => {
  const body = await created(); const firstId = reports.get(body.id).photoFileId;
  failures.write = new Error('Second upload failed');
  assert.equal((await submit(form(jpeg, 'image/jpeg'))).status, 500);
  assert.equal(files.size, 1); assert.equal(chunks.size, 1);
  assert.deepEqual(chunks.get(firstId), storedPng);
});
