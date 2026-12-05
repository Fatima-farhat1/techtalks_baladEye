import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, test } from 'node:test';
import { ReportModel as SchemaModel } from '../../src/server/models/report.ts';
import { loadSourceEntry } from './helpers/source-modules.mjs';
import { ids, matches, reportReaders } from './helpers/report-readers.mjs';

const h = await reportReaders();
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = name => path.join(root, name);
const state = {};
const set = (object, key, value, remove = false) => {
  const parts = key.split('.'); const leaf = parts.pop();
  const parent = parts.reduce((value, part) => value[part] ??= {}, object);
  if (remove) delete parent[leaf]; else parent[leaf] = structuredClone(value);
};
function apply(object, update) {
  for (const [key, value] of Object.entries(update.$set ?? {})) set(object, key, value);
  for (const key of Object.keys(update.$unset ?? {})) set(object, key, undefined, true);
  for (const [key, value] of Object.entries(update.$push ?? {})) object[key].push(structuredClone(value));
  for (const [key, value] of Object.entries(update)) if (!key.startsWith('$')) set(object, key, value);
  return structuredClone(object);
}
const exists = (rows, query) => {
  const value = rows.some(row => matches(row, query)) ? { _id: 'exists' } : null;
  return { then: (resolve, reject) => Promise.resolve(value).then(resolve, reject), session() { return this; } };
};
const update = (rows, query, change) => ({ lean: async () => {
  if (state.failWrite) throw Error('Simulated storage failure');
  const row = rows.find(row => matches(row, query)); return row ? apply(row, change) : null;
} });
const model = {
  create: async input => {
    const row = structuredClone(input); state.rows.push(row); return { toObject: () => structuredClone(row) };
  },
  findOne: query => ({ lean: async () => structuredClone(state.rows.find(row => matches(row, query)) ?? null) }),
  findOneAndUpdate: (query, change) => update(state.rows, query, change),
  exists: query => exists(state.rows, query),
  db: { transaction: async work => {
    const before = structuredClone({ rows: state.rows, flags: state.flags });
    try { return await work({ testOnly: true }); }
    catch (error) { Object.assign(state, before); throw error; }
  } },
};
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  ['zod', createRequire(path.join(root, 'package.json'))('zod')],
  ['mongoose', { isValidObjectId: value => /^[a-f0-9]{24}$/i.test(value) }],
  [absolute('src/server/db.ts'), { dbConnect: async () => {} }],
  [absolute('src/server/models/report.ts'), { ReportModel: model }],
  [absolute('src/server/models/counter.ts'), { CounterModel: { findOneAndUpdate: async () => ({ seq: ++state.counter }) } }],
  [absolute('src/server/models/flag.ts'), { FlagModel: {
    findOneAndUpdate: (query, change) => update(state.flags, query, change), exists: query => exists(state.flags, query),
  } }],
  [absolute('src/server/storage/photos.ts'), { savePhoto: async () => `photo-${++state.photos}`, deletePhoto: async () => {} }],
]);
const writes = await loadSourceEntry({ root, stubs, globals: { Date, Buffer, Response, Request, console }, source: `
  export { createReport } from '@/server/services/reports';
  export { approveReport, rejectReport, assignMunicipality, approveEvidence, rejectEvidence, unpublishFlaggedReport } from '@/server/services/moderation';
  export { updateRepairProgress } from '@/server/services/repair-progress';
  export { submitRepairEvidence } from '@/server/services/repair-evidence';
` });
const owner = { id: ids.owner, fullName: 'Private owner', role: 'resident', email: 'owner@history.invalid' };
const admin = { id: ids.admin, name: 'Private admin' };
const staff = { id: ids.staff, fullName: 'Private staff', role: 'municipality', municipalityId: 'm-beirut', email: 'staff@history.invalid' };
const photo = { data: Buffer.from('storage boundary is simulated'), type: 'image/jpeg' };
const submit = () => writes.createReport(owner, { category: 'pothole', description: 'A deep pothole next to the school gate.',
  latitude: 33.8938, longitude: 35.5018, address: 'Main Street, Beirut' }, photo);
const row = code => state.rows.find(row => row.code === code);
async function working() { const report = await submit(); await writes.approveReport(report.code, admin); await writes.assignMunicipality(report.code, 'm-beirut', admin); return report.code; }
beforeEach(() => { h.reset(); Object.assign(state, { rows: [], flags: [], counter: 0, photos: 0, failWrite: false }); });

test('TB-70 history factory records default time and retains explicit time/note/actor', () => {
  const before = Date.now(); const entry = h.app.historyEntry('submitted', 'pending');
  assert.ok(entry.at.getTime() >= before && entry.at.getTime() <= Date.now());
  const at = new Date('2026-12-04T08:00:00Z'); const by = { id: ids.staff, name: 'Private staff', role: 'municipality' };
  const explicit = h.app.historyEntry('progress', 'in_progress', { at, by, note: 'Crew on site.' });
  assert.equal(explicit.at, at); assert.deepEqual(structuredClone(explicit.by), by); assert.equal(explicit.note, 'Crew on site.');
});
const cases = [
  ['submitted', 'pending', 'pending', 'Submitted', 'Pending'], ['approved', 'approved', 'approved', 'Published', 'Approved'],
  ['rejected', 'rejected', 'rejected', 'Rejected', 'Rejected'], ['assigned', 'in_progress', 'in_progress', 'Assigned to the municipality', 'In progress'],
  ['progress', 'in_progress', 'in_progress', 'Progress update', 'Progress update'],
  ['evidence_submitted', 'in_progress', 'waiting_confirmation', 'Repair evidence submitted', 'Evidence submitted'],
  ['evidence_rejected', 'in_progress', 'in_progress', 'Repair evidence rejected', 'Evidence rejected'],
  ['resolved', 'resolved', 'resolved', 'Repair confirmed', 'Resolved'], ['unpublished', 'under_review', 'under_review', 'Back under review', 'Under review'],
];
for (const [event, status, display, comment, label] of cases) {
  test(`TB-70 ${event} renders resident/admin history without disclosing actor objects`, () => {
    const report = h.report({ status, history: [h.app.historyEntry(event, status, { at: new Date('2026-12-04T08:00:00Z'), by: { id: ids.admin, name: 'Private admin' } })] });
    const resident = structuredClone(h.app.toResidentReport(report)); const adminView = structuredClone(h.app.toAdminReport(report));
    assert.equal(resident.history[0].status, display); assert.equal(resident.history[0].comment, comment);
    assert.equal(resident.history[0].date, '2026-12-04T08:00:00.000Z'); assert.equal(adminView.history[0].label, label);
    assert.equal(adminView.history[0].at, resident.history[0].date);
    assert.equal(Object.hasOwn(resident.history[0], 'by'), false); assert.equal(Object.hasOwn(adminView.history[0], 'by'), false);
  });
}
test('TB-70 serializers preserve stored event order, retain notes and leave source history unchanged', () => {
  const history = cases.map(([event, status], i) => h.app.historyEntry(event, status, { at: new Date(1700000000000 + i * 1000), note: `Step ${i}` }));
  const report = h.report({ history }); const before = structuredClone(report);
  const resident = structuredClone(h.app.toResidentReport(report)); const adminView = structuredClone(h.app.toAdminReport(report));
  assert.deepEqual(resident.history.map(item => item.comment), cases.map((_, i) => `Step ${i}`));
  assert.deepEqual(adminView.history.map(item => item.note), resident.history.map(item => item.comment)); assert.deepEqual(report, before);
  assert.deepEqual(structuredClone(h.app.toPublicApiReport(report).history), []);
});
test('TB-70 real Mongoose schema accepts all nine events and rejects storing waiting_confirmation', async () => {
  const { _id, ...fixture } = h.report();
  const history = cases.map(([event, status]) => h.app.historyEntry(event, status));
  await new SchemaModel({ ...fixture, history }).validate();
  const invalid = new SchemaModel({ ...fixture, status: 'waiting_confirmation', history: [h.app.historyEntry('progress', 'waiting_confirmation')] });
  await assert.rejects(invalid.validate(), error => !!error.errors.status && !!error.errors['history.0.status']);
});
test('TB-70 real Mongoose schema rejects unknown events and missing time/status', async () => {
  const { _id, ...fixture } = h.report();
  for (const entry of [{ event: 'made_up', status: 'pending', at: new Date() }, { event: 'submitted', status: 'pending' }, { event: 'submitted', at: new Date() }]) {
    await assert.rejects(new SchemaModel({ ...fixture, history: [entry] }).validate(), error => error.name === 'ValidationError');
  }
});
test('TB-70 actual services append a complete repair/resubmission history without storing a display state', async () => {
  const code = await working();
  await writes.updateRepairProgress(code, { status: 'in_progress', note: 'Crew on site.' }, staff);
  await writes.submitRepairEvidence(code, { comment: 'First repair.' }, photo, staff);
  assert.equal(row(code).status, 'in_progress'); assert.equal(h.app.toResidentReport(row(code)).status, 'waiting_confirmation');
  await writes.rejectEvidence(code, { reason: 'Repair looks incomplete', message: 'Finish the edge.' }, admin);
  await writes.updateRepairProgress(code, { status: 'in_progress', note: 'Finishing the edge.' }, staff);
  await writes.submitRepairEvidence(code, { comment: 'Edge finished.' }, photo, staff);
  await writes.approveEvidence(code, admin);
  const report = row(code); assert.equal(report.status, 'resolved');
  assert.deepEqual(report.history.map(item => item.event), ['submitted', 'approved', 'assigned', 'progress', 'evidence_submitted', 'evidence_rejected', 'progress', 'evidence_submitted', 'resolved']);
  assert.ok(report.history.every(item => item.status !== 'waiting_confirmation' && item.at instanceof Date));
  assert.deepEqual(report.history.map(item => item.by.role), ['resident', 'admin', 'admin', 'municipality', 'municipality', 'admin', 'municipality', 'municipality', 'admin']);
  assert.equal(report.history[3].note, 'Crew on site.'); assert.equal(report.history[7].note, 'Edge finished.');
});
test('TB-70 rejected reports append one rejection event and repeated decisions do not append', async () => {
  const report = await submit(); await writes.rejectReport(report.code, { reason: 'Other', message: 'Clarify the address.' }, admin);
  assert.deepEqual(row(report.code).history.map(item => item.event), ['submitted', 'rejected']);
  await assert.rejects(writes.approveReport(report.code, admin), error => error.status === 409);
  assert.equal(row(report.code).history.length, 2);
});
test('TB-70 failed progress writes do not append history or change the report', async () => {
  const code = await working(); const before = structuredClone(row(code)); state.failWrite = true;
  await assert.rejects(writes.updateRepairProgress(code, { status: 'in_progress', note: 'Crew on site.' }, staff), /Simulated storage failure/);
  assert.deepEqual(row(code), before);
});
test('TB-70 pending evidence blocks progress and duplicate submissions without extra history', async () => {
  const code = await working(); await writes.submitRepairEvidence(code, { comment: 'Repaired.' }, photo, staff); const before = structuredClone(row(code));
  await assert.rejects(writes.updateRepairProgress(code, { status: 'in_progress', note: 'Another update.' }, staff), error => error.status === 409);
  await assert.rejects(writes.submitRepairEvidence(code, { comment: 'Duplicate.' }, photo, staff), error => error.status === 409);
  assert.deepEqual(row(code), before);
});
test('TB-70 unpublish records under_review once and retained prior history remains intact', async () => {
  const code = await working(); const flagId = 'aaaaaaaaaaaaaaaaaaaaaaaa'; state.flags.push({ _id: flagId, reportCode: code, status: 'open', reason: 'Wrong location' });
  const before = structuredClone(row(code).history); await writes.unpublishFlaggedReport(flagId, 'Review the location.', admin);
  assert.equal(row(code).status, 'under_review'); assert.deepEqual(row(code).history.slice(0, -1), before);
  assert.equal(row(code).history.at(-1).event, 'unpublished'); assert.equal(row(code).history.at(-1).note, 'Unpublished after flag: Wrong location');
  assert.equal(state.flags[0].resolution.note, 'Review the location.');
  await assert.rejects(writes.unpublishFlaggedReport(flagId, 'Again', admin), error => error.status === 409);
  assert.equal(row(code).history.length, before.length + 1);
});
