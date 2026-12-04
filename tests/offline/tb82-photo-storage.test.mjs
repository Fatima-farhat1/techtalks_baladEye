import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import sharp from 'sharp';
import { compressPhoto } from '../../src/server/storage/compress.ts';

// Real Node streams + application upload/storage/response/access code. GridFS,
// report lookup, and session lookup are simulated; this does not test MongoDB.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
const zod = createRequire(path.join(root, 'package.json'))('zod');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const jpeg = readFileSync(absolute('public/images/reports/pothole.jpg'));
const storedPng = (await compressPhoto(png, 'image/png')).data;
let files, chunks, failures, nextId, bucketCalls, downloadCalls, abortCalls, cleanupCalls, report, user;
const errors = [];
class ObjectId {
  constructor(id = (++nextId).toString(16).padStart(24, '0')) {
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new Error('Invalid object id');
    this.value = id;
  }
  toString() { return this.value; }
}
const db = {
  collection(name) {
    if (failures.collection) throw failures.collection;
    if (name === 'photos.files') return { deleteOne: async query => {
      cleanupCalls.push({ collection: name, id: String(query._id) });
      if (failures.deleteFile) throw failures.deleteFile;
      return { deletedCount: files.delete(String(query._id)) ? 1 : 0 };
    } };
    if (name === 'photos.chunks') return { deleteMany: async query => {
      const id = String(query.files_id.$eq ?? query.files_id);
      cleanupCalls.push({ collection: name, id });
      if (failures.deleteChunks) throw failures.deleteChunks;
      return { deletedCount: chunks.delete(id) ? 1 : 0 };
    } };
    throw new Error(`Unexpected collection ${name}`);
  },
};
class GridFSBucket {
  constructor(connection, options) { assert.equal(connection, db); assert.equal(options.bucketName, 'photos'); bucketCalls++; }
  openUploadStream(filename, options) {
    const id = new ObjectId();
    let ending = false;
    const upload = new Writable({
      write(data, _encoding, callback) {
        chunks.set(String(id), Buffer.concat([chunks.get(String(id)) ?? Buffer.alloc(0), Buffer.from(data)]));
        callback(failures.write ?? undefined);
      },
      final(callback) {
        ending = true;
        if (!failures.final || failures.commitThenError) files.set(String(id), {
          _id: id, filename, metadata: options.metadata, length: chunks.get(String(id))?.length ?? 0,
        });
        callback(failures.final ?? undefined);
      },
    });
    upload.id = id;
    upload.abort = async () => {
      abortCalls++;
      if (ending) throw new Error('Cannot abort a stream that has already completed');
      if (failures.abort) throw failures.abort;
      chunks.delete(String(id));
    };
    return upload;
  }
  find(query) { return { limit: limit => {
    assert.equal(limit, 1);
    return { toArray: async () => {
      if (failures.find) throw failures.find;
      const file = files.get(String(query._id));
      return file ? [file] : [];
    } };
  } }; }
  openDownloadStream(id) {
    downloadCalls++;
    return Readable.from([chunks.get(String(id)) ?? Buffer.alloc(0)]);
  }
  async delete(id) {
    const deleted = await db.collection('photos.files').deleteOne({ _id: id });
    await db.collection('photos.chunks').deleteMany({ files_id: id });
    if (!deleted.deletedCount) throw new Error('File not found');
  }
}
const mongoose = { connection: { db }, mongo: { GridFSBucket, ObjectId },
  isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) };
const context = vm.createContext({ Buffer, Response, Request, FormData, File, Blob, Date,
  console: { error: (...args) => errors.push(args) } });
const stubs = new Map([
  ['node:stream', { Readable }], ['node:stream/promises', { pipeline }],
  ['mongoose', { default: mongoose }], ['zod', zod],
  ['sharp', { default: sharp }],
  ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/auth/session.ts'), { getSessionUser: async () => user }],
  [absolute('src/server/services/reports.ts'), { findReport: async code => report?.code === code ? report : null }],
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
    module = new vm.SourceTextModule(stripTypeScriptTypes(readFileSync(key, 'utf8'), { mode: 'transform' }), { context, identifier: key });
  }
  modules.set(key, module);
  return module;
}
const entry = new vm.SourceTextModule(`
  export { savePhoto, openPhoto, deletePhoto } from '@/server/storage/photos';
  export { readPhoto, readUploadForm } from '@/server/storage/upload';
  export { photoResponse } from '@/server/storage/respond';
  export { GET } from '@/app/api/reports/[id]/evidence-photo/route';
`, { context, identifier: absolute('tb82-storage-entry.ts') });
await entry.link((specifier, referring) => load(specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
  : specifier.startsWith('.') ? path.resolve(path.dirname(referring.identifier), `${specifier}.ts`) : specifier));
await entry.evaluate();
const app = entry.namespace;
const staff = { id: 'staff', role: 'municipality', municipalityId: 'm-beirut' };
const body = (bytes = png, type = 'image/png', name = 'after.png') => {
  const form = new FormData(); form.append('photo', new File([bytes], name, { type })); return form;
};
const get = () => app.GET(new Request('http://localhost/api/reports/BE-2001/evidence-photo'), { params: Promise.resolve({ id: 'BE-2001' }) });
async function storedEvidence(status = 'pending', reportStatus = 'in_progress') {
  const id = await app.savePhoto(png, 'image/png');
  report = { code: 'BE-2001', status: reportStatus, reporter: { id: 'reporter' },
    assignment: { municipalityId: 'm-beirut' }, evidence: { photoFileId: id, status } };
  return id;
}
beforeEach(() => {
  files = new Map(); chunks = new Map(); failures = {}; nextId = 0;
  bucketCalls = 0; downloadCalls = 0; abortCalls = 0; cleanupCalls = []; report = null; user = staff;
  mongoose.connection.db = db; errors.length = 0;
});

for (const [type, bytes, filename] of [['image/png', png, 'photo.png'], ['image/jpeg', jpeg, 'photo.jpg']]) {
  test(`TB-82 compresses ${type} and streams its exact stored bytes with generated metadata`, async () => {
    const expected = await compressPhoto(bytes, type);
    const checked = await app.readPhoto(body(bytes, type, '../../forged.html'));
    const id = await app.savePhoto(checked.data, checked.type);
    assert.match(id, /^[a-f0-9]{24}$/);
    assert.equal(files.get(id).filename, filename);
    assert.equal(files.get(id).metadata.contentType, type);
    const photo = await app.openPhoto(id);
    assert.equal(photo.length, expected.data.length); assert.equal(photo.contentType, expected.type);
    assert.ok(photo.length <= bytes.length);
    assert.deepEqual(Buffer.from(await new Response(photo.stream).arrayBuffer()), expected.data);
    assert.equal(abortCalls, 0); assert.equal(cleanupCalls.length, 0);
  });
}

test('TB-82 equal filenames still receive independent file IDs', async () => {
  const first = await app.savePhoto(png, 'image/png'); const second = await app.savePhoto(png, 'image/png');
  assert.notEqual(first, second); assert.equal(files.size, 2);
});
test('TB-82 validation accepts the four MB boundary and rejects one byte over it', async () => {
  const max = Buffer.alloc(4 * 1024 * 1024); png.copy(max);
  assert.equal((await app.readPhoto(body(max))).data.length, max.length);
  await assert.rejects(app.readPhoto(body(Buffer.concat([max, Buffer.alloc(1)]))), { status: 413 });
  assert.equal(bucketCalls, 0);
});
test('TB-82 missing, duplicate, text, or empty photo fields fail before storage', async () => {
  const duplicate = body(); duplicate.append('photo', new File([png], 'second.png', { type: 'image/png' }));
  const text = new FormData(); text.append('photo', 'an-existing-file-id');
  for (const form of [new FormData(), duplicate, text, body(Buffer.alloc(0))]) await assert.rejects(app.readPhoto(form), { status: 400 });
  assert.equal(bucketCalls, 0);
});
test('TB-82 unsupported MIME, mismatched MIME, and false image signatures are rejected', async () => {
  for (const form of [body(png, 'image/jpeg'), body(Buffer.from('GIF89a'), 'image/gif'), body(Buffer.from('<script>'), 'image/png')]) {
    await assert.rejects(app.readPhoto(form), { status: 415 });
  }
  assert.equal(bucketCalls, 0);
});
test('TB-82 invalid multipart and oversized declared requests fail before storage', async () => {
  await assert.rejects(app.readUploadForm(new Request('http://localhost', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })), { status: 400 });
  await assert.rejects(app.readUploadForm(new Request('http://localhost', { method: 'POST', body: body(), headers: { 'content-length': String(5 * 1024 * 1024) } })), { status: 413 });
  assert.equal(bucketCalls, 0);
});
test('TB-82 malformed stored IDs return no photo without creating a bucket', async () => {
  for (const id of ['', 'invalid', '../file', '0123456789abcdef0123456']) assert.equal(await app.openPhoto(id), null);
  assert.equal(bucketCalls, 0);
});
test('TB-82 a valid but missing stored ID returns no photo without a download', async () => {
  assert.equal(await app.openPhoto('ffffffffffffffffffffffff'), null);
  assert.equal(downloadCalls, 0);
});
test('TB-82 an unconnected database fails before a file can be created', async () => {
  mongoose.connection.db = undefined;
  await assert.rejects(app.savePhoto(png, 'image/png'), /Database is not connected/);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0);
});
test('TB-82 private responses set exact type, size, nosniff, and no-store headers', async () => {
  const id = await storedEvidence();
  const response = await app.photoResponse(id, false);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(response.headers.get('content-length'), String(storedPng.length));
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), storedPng);
});
test('TB-82 missing file responses become a safe 404', async () => {
  await assert.rejects(app.photoResponse('ffffffffffffffffffffffff', false), { status: 404 });
});
test('TB-82 anonymous and foreign accounts cannot trigger a pending photo download', async () => {
  await storedEvidence();
  for (const viewer of [null, { id: 'other', role: 'resident' }, { id: 'foreign', role: 'municipality', municipalityId: 'm-tripoli' }]) {
    user = viewer; assert.equal((await get()).status, 404);
  }
  assert.equal(downloadCalls, 0);
});
test('TB-82 reporter, assigned staff, and admin receive private pending photo streams', async () => {
  await storedEvidence();
  for (const viewer of [staff, { id: 'reporter', role: 'resident' }, { id: 'admin', role: 'admin' }]) {
    user = viewer; const response = await get(); assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), storedPng);
  }
});
test('TB-82 approved evidence is public only while its report is public', async () => {
  await storedEvidence('approved', 'resolved'); user = null;
  const response = await get(); assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60'); await response.arrayBuffer();
  report.status = 'under_review'; assert.equal((await get()).status, 404);
});
test('TB-82 rejected evidence stays private', async () => {
  await storedEvidence('rejected'); user = null; assert.equal((await get()).status, 404);
});
test('TB-82 explicitly deleting a stored photo removes its metadata and chunks', async () => {
  const id = await app.savePhoto(png, 'image/png'); await app.deletePhoto(id);
  assert.equal(files.has(id), false); assert.equal(chunks.has(id), false);
});

test('TB-82 a mid-stream write failure cleans partial chunks and preserves the original error', async () => {
  const error = new Error('chunk insert failed'); failures.write = error;
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(chunks.size, 0); assert.equal(files.size, 0); assert.equal(abortCalls, 1);
});
test('TB-82 a final metadata failure still cleans chunks when abort is no longer allowed', async () => {
  const error = new Error('metadata insert failed'); failures.final = error;
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(chunks.size, 0); assert.equal(files.size, 0);
});
test('TB-82 a lost final acknowledgement cleans the unreferenced file and chunks', async () => {
  const error = new Error('metadata acknowledgement lost'); failures.final = error; failures.commitThenError = true;
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0);
});
test('TB-82 explicit cleanup works when abort fails', async () => {
  failures.write = new Error('upload failed'); failures.abort = new Error('abort failed');
  await assert.rejects(app.savePhoto(png, 'image/png'), /upload failed/);
  assert.equal(chunks.size, 0); assert.equal(files.size, 0);
});
test('TB-82 metadata cleanup failure does not block chunk cleanup or mask the upload error', async () => {
  const error = new Error('upload failed'); failures.final = error; failures.commitThenError = true;
  failures.deleteFile = new Error('metadata cleanup failed');
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(chunks.size, 0); assert.equal(files.size, 1); assert.equal(errors.length, 1);
});
test('TB-82 chunk cleanup failure is logged while preserving the upload error', async () => {
  const error = new Error('upload failed'); failures.final = error; failures.deleteChunks = new Error('chunk cleanup failed');
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(chunks.size, 1); assert.equal(errors.length, 1);
});
test('TB-82 synchronous cleanup failures cannot replace the original upload error', async () => {
  const error = new Error('upload failed'); failures.final = error; failures.collection = new Error('collection unavailable');
  await assert.rejects(app.savePhoto(png, 'image/png'), caught => caught === error);
  assert.equal(errors.length, 2);
});
test('TB-82 cleaning a failed upload leaves earlier stored evidence untouched', async () => {
  const previous = await app.savePhoto(png, 'image/png');
  failures.final = new Error('second upload failed');
  await assert.rejects(app.savePhoto(jpeg, 'image/jpeg'), /second upload failed/);
  assert.equal(files.size, 1); assert.equal(chunks.size, 1);
  assert.equal(files.has(previous), true); assert.deepEqual(chunks.get(previous), storedPng);
});
