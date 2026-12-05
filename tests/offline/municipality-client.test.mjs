import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

// Exercise the existing real-API client branch without a browser, network, or DB.
const root = fileURLToPath(new URL('../../', import.meta.url));
const absolute = relative => path.resolve(root, relative);
let calls, response, fetchError, loggedOut, redirected;
const result = { id: 'BE-2001', status: 'waiting_confirmation', repairEvidence: { status: 'pending' } };
const context = vm.createContext({ Response, FormData, File, Buffer,
  process: { env: { NEXT_PUBLIC_MUNICIPALITY_MOCKS: 'false' } },
  setTimeout: () => { throw new Error('Real API mode must not wait for sample data.'); },
  window: { location: { assign: url => { redirected = url; } } },
  fetch: async (url, options) => {
    calls.push({ url, options });
    if (fetchError) throw fetchError;
    return response;
  },
});
const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
  [absolute('src/lib/session.ts'), { clearSession: () => { loggedOut++; } }],
  [absolute('src/lib/api/reports.ts'), { store: [], find: () => { throw new Error('Sample lookup must not run.'); }, byNewest: () => 0 }],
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
const entry = load(absolute('src/lib/api/municipality.ts'));
await entry.link((specifier, referring) => load(specifier.startsWith('@/') ? absolute(`src/${specifier.slice(2)}.ts`)
  : path.resolve(path.dirname(referring.identifier), `${specifier}.ts`)));
await entry.evaluate();
const app = entry.namespace;
beforeEach(() => {
  calls = []; response = Response.json(result); fetchError = undefined; loggedOut = 0; redirected = undefined;
});
test('municipality client real mode reads assigned reports with the session cookie', async () => {
  response = Response.json([result]);
  assert.deepEqual(await app.getAssignedReports(), [result]);
  assert.equal(calls[0].url, '/api/municipality/reports');
  assert.equal(calls[0].options.method, 'GET'); assert.equal(calls[0].options.credentials, 'include');
});
test('municipality client real mode reads assigned report details', async () => {
  assert.deepEqual(await app.getAssignedReport('BE-2001'), result);
  assert.equal(calls[0].url, '/api/reports/BE-2001');
});
test('municipality client sends progress as PATCH JSON to the existing API', async () => {
  await app.updateProgress('BE-2001', 'in_progress', 'Crew on site');
  assert.equal(calls[0].url, '/api/reports/BE-2001/status');
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].options.body), { status: 'in_progress', note: 'Crew on site' });
});
test('municipality client sends after-repair photos as multipart with credentials', async () => {
  const photo = new File([Buffer.from([0x89, 0x50])], 'after.png', { type: 'image/png' });
  assert.deepEqual(await app.submitRepairEvidence('BE-2001', { photo, comment: 'Repair done' }), result);
  const { url, options } = calls[0];
  assert.equal(url, '/api/reports/BE-2001/repair-evidence'); assert.equal(options.method, 'POST');
  assert.equal(options.credentials, 'include'); assert.equal(options.headers, undefined);
  assert.equal(options.body.getAll('photo').length, 1);
  assert.equal(options.body.get('photo').name, 'after.png'); assert.equal(options.body.get('comment'), 'Repair done');
  assert.equal(options.body.has('status'), false); assert.equal(options.body.has('municipalityId'), false);
});
test('municipality client omits an absent optional repair comment', async () => {
  await app.submitRepairEvidence('BE-2001', { photo: new File(['png'], 'after.png') });
  assert.equal(calls[0].options.body.has('comment'), false);
});
test('municipality client surfaces validation and access errors from the API', async () => {
  for (const status of [400, 403, 404, 409, 413, 415, 500]) {
    response = Response.json({ message: 'Server message' }, { status });
    await assert.rejects(app.getAssignedReport('BE-2001'), error => error.status === status && error.message === 'Server message');
  }
  assert.equal(loggedOut, 0);
});
test('municipality client expires its browser session after a 401 response', async () => {
  response = Response.json({ message: 'Please log in' }, { status: 401 });
  await assert.rejects(app.getAssignedReports(), error => error.status === 401);
  assert.equal(loggedOut, 1); assert.equal(redirected, '/login');
});
test('municipality client reports network errors without pretending a submission succeeded', async () => {
  fetchError = new Error('Network down');
  await assert.rejects(app.submitRepairEvidence('BE-2001', { photo: new File(['png'], 'after.png') }),
    error => error.status === 0 && /Check your connection/.test(error.message));
});
