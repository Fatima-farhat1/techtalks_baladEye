import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { beforeEach, test } from 'node:test';
import vm from 'node:vm';
import sharp from 'sharp';
import { compressPhoto } from '../../src/server/storage/compress.ts';

// Real compression and Node streams; GridFS persistence remains simulated.
// Proposal mode is explicit so a review result cannot be mistaken for installed code.
const root = process.cwd();
const proposal = process.env.PHOTO_COMPRESSION_USE_PROPOSAL === '1';
const file = proposal ? 'proposals/photo-compression/photos.ts.proposed' : 'src/server/storage/photos.ts';
const jpeg = readFileSync(path.join(root, 'public/images/reports/pothole.jpg'));
let files, chunks, nextId, opened, failures;
class ObjectId {
  constructor(id = (++nextId).toString(16).padStart(24, '0')) { this.id = id; }
  toString() { return this.id; }
}
const db = { collection(name) { return name === 'photos.files'
  ? { deleteOne: async ({ _id }) => ({ deletedCount: files.delete(String(_id)) ? 1 : 0 }) }
  : { deleteMany: async ({ files_id }) => ({ deletedCount: chunks.delete(String(files_id)) ? 1 : 0 }) };
} };
class GridFSBucket {
  openUploadStream(filename, { metadata }) {
    opened++; const id = new ObjectId();
    const stream = new Writable({
      write(data, _encoding, callback) {
        chunks.set(String(id), Buffer.from(data)); callback(failures.write);
      },
      final(callback) {
        files.set(String(id), { filename, metadata, length: chunks.get(String(id)).length }); callback();
      },
    });
    stream.id = id; stream.abort = async () => { chunks.delete(String(id)); }; return stream;
  }
  find({ _id }) { return { limit: () => ({ toArray: async () => files.has(String(_id)) ? [files.get(String(_id))] : [] }) }; }
  openDownloadStream(id) { return Readable.from([chunks.get(String(id))]); }
}
const mongoose = { connection: { db }, mongo: { ObjectId, GridFSBucket }, isValidObjectId: value => /^[a-f0-9]{24}$/.test(value) };
const context = vm.createContext({ Buffer, console });
const entry = new vm.SourceTextModule(stripTypeScriptTypes(readFileSync(path.join(root, file), 'utf8'), { mode: 'transform' }), { context });
const stubs = new Map([
  ['node:stream', { Readable }], ['node:stream/promises', { pipeline }],
  ['mongoose', { default: mongoose }], ['./compress', { compressPhoto }],
]);
await entry.link(specifier => {
  if (!stubs.has(specifier)) throw Error(`Unexpected import ${specifier}`);
  const values = stubs.get(specifier);
  return new vm.SyntheticModule(Object.keys(values), function () {
    for (const [key, value] of Object.entries(values)) this.setExport(key, value);
  }, { context });
});
await entry.evaluate(); const app = entry.namespace;
beforeEach(() => { files = new Map(); chunks = new Map(); nextId = 0; opened = 0; failures = {}; });

test('shared saver stores the smaller JPEG bytes and correct metadata', async () => {
  const id = await app.savePhoto(jpeg, 'image/jpeg');
  assert.ok(chunks.get(id).length < jpeg.length);
  assert.equal(files.get(id).length, chunks.get(id).length);
  assert.equal(files.get(id).filename, 'photo.jpg'); assert.equal(files.get(id).metadata.contentType, 'image/jpeg');
  assert.equal((await sharp(chunks.get(id)).metadata()).format, 'jpeg');
});
test('opaque PNG conversion stores a matching JPEG filename and MIME', async () => {
  const input = await sharp(jpeg).png({ compressionLevel: 0 }).toBuffer();
  const id = await app.savePhoto(input, 'image/png');
  assert.ok(chunks.get(id).length < input.length);
  assert.equal(files.get(id).filename, 'photo.jpg'); assert.equal(files.get(id).metadata.contentType, 'image/jpeg');
  assert.equal((await sharp(chunks.get(id)).metadata()).format, 'jpeg');
});
test('transparent photos are flattened and stored without metadata', async () => {
  const input = await sharp({ create: { width: 200, height: 200, channels: 4, background: '#ff000066' } }).png({ compressionLevel: 0 }).toBuffer();
  const id = await app.savePhoto(input, 'image/png');
  assert.equal(files.get(id).filename, 'photo.jpg'); assert.equal(files.get(id).metadata.contentType, 'image/jpeg');
  assert.equal((await sharp(chunks.get(id)).metadata()).hasAlpha, false);
});
test('stored compressed bytes can be streamed back without a second transformation', async () => {
  const id = await app.savePhoto(jpeg, 'image/jpeg'); const photo = await app.openPhoto(id);
  const read = Buffer.from(await new Response(photo.stream).arrayBuffer());
  assert.deepEqual(read, chunks.get(id)); assert.equal(photo.length, read.length); assert.equal(photo.contentType, 'image/jpeg');
});
test('unreadable input is rejected before an upload stream or stored ID is created', async () => {
  await assert.rejects(app.savePhoto(Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'), { status: 415 });
  assert.equal(opened, 0); assert.equal(files.size, 0); assert.equal(chunks.size, 0);
});
test('a failed compressed upload retains the approved partial-data cleanup behavior', async () => {
  const failure = new Error('Injected chunk error'); failures.write = failure;
  await assert.rejects(app.savePhoto(jpeg, 'image/jpeg'), error => error === failure);
  assert.equal(files.size, 0); assert.equal(chunks.size, 0);
});
test('a failed second upload preserves the earlier compressed photo', async () => {
  const first = await app.savePhoto(jpeg, 'image/jpeg'); const bytes = Buffer.from(chunks.get(first));
  failures.write = new Error('Second upload failed');
  await assert.rejects(app.savePhoto(jpeg, 'image/jpeg'), /Second upload failed/);
  assert.equal(files.size, 1); assert.equal(chunks.size, 1); assert.deepEqual(chunks.get(first), bytes);
});
