import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ids, reportReaders } from './helpers/report-readers.mjs';

const h = await reportReaders();
beforeEach(h.reset);
async function list(query = '') { const response = await h.list(query); assert.equal(response.status, 200); return response.json(); }
const codes = rows => rows.map(row => row.id).sort();
const publicKeys = ['id', 'code', 'category', 'title', 'description', 'address', 'latitude', 'longitude', 'photoUrl', 'status', 'submittedAt', 'history'].sort();

test('TB-68 anonymous callers receive an empty public list when no reports exist', async () => {
  assert.equal(h.app.listDynamic, 'force-dynamic'); assert.deepEqual(await list(), []);
});
test('TB-68 unfiltered list includes all public states and never unpublished reports', async () => {
  for (const status of ['pending', 'under_review', 'rejected']) h.report({ status });
  const visible = ['approved', 'in_progress', 'resolved'].map(status => h.report({ status }));
  const waiting = h.report({ status: 'in_progress', evidence: h.evidence() });
  assert.deepEqual(codes(await list()), [...visible, waiting].map(row => row.code).sort());
});
for (const [stored, pending, display] of [['approved', false, 'approved'], ['in_progress', false, 'in_progress'],
  ['in_progress', true, 'waiting_confirmation'], ['resolved', false, 'resolved']]) {
  test(`TB-68 ${display} is filtered using the stored status and evidence state`, async () => {
    const wanted = h.report({ status: stored, ...(pending ? { evidence: h.evidence() } : {}) });
    h.report({ status: stored === 'in_progress' ? 'in_progress' : 'pending', ...(pending ? {} : { evidence: h.evidence() }) });
    const body = await list(`?status=${display}`);
    assert.deepEqual(codes(body), [wanted.code]); assert.equal(body[0].status, display);
  });
}
test('TB-68 rejected evidence remains publicly in progress', async () => {
  const row = h.report({ status: 'in_progress', evidence: h.evidence('rejected') });
  assert.deepEqual(codes(await list('?status=in_progress')), [row.code]);
  assert.deepEqual(await list('?status=waiting_confirmation'), []);
});
test('TB-68 newest-first ordering uses submission time rather than insertion order', async () => {
  const middle = h.report({ status: 'approved', submittedAt: new Date('2026-12-02T09:00:00Z') });
  const old = h.report({ status: 'approved' });
  const newest = h.report({ status: 'resolved', submittedAt: new Date('2026-12-03T09:00:00Z') });
  assert.deepEqual((await list()).map(row => row.id), [newest.code, middle.code, old.code]);
});
for (const [stored, ui] of [['pothole', 'potholes'], ['road', 'damaged_roads'], ['streetlight', 'broken_streetlights'],
  ['garbage', 'overflowing_garbage'], ['water', 'water_leaks'], ['other', 'other']]) {
  test(`TB-68 ${stored} accepts both category spellings without returning private records`, async () => {
    const row = h.report({ status: 'approved', category: stored }); h.report({ category: stored });
    h.report({ status: 'resolved', category: stored === 'water' ? 'road' : 'water' });
    for (const category of [stored, ui]) {
      const body = await list(`?category=${category}`); assert.deepEqual(codes(body), [row.code]); assert.equal(body[0].category, ui);
    }
  });
}
test('TB-68 repeated/comma statuses form a union intersected with category filters', async () => {
  const a = h.report({ status: 'approved' }); const b = h.report({ status: 'resolved' });
  h.report({ status: 'in_progress' }); h.report({ status: 'resolved', category: 'water' });
  for (const query of ['?status=approved,resolved&category=potholes', '?status=approved&status=resolved&category=pothole']) {
    assert.deepEqual(codes(await list(query)), [a.code, b.code]);
  }
});
for (const query of ['?status=pending', '?status=under_review', '?status=rejected', '?status=approved,pending',
  '?status=bogus', '?category=aliens', '?category=pothole,aliens', '?status=%7B%22%24ne%22%3Anull%7D']) {
  test(`TB-68 invalid/private filter ${query} is rejected before listing reports`, async () => {
    h.report(); assert.equal((await h.list(query)).status, 400); assert.equal(h.state.queries.length, 0);
  });
}
test('TB-68 unknown database-style parameters cannot broaden public visibility', async () => {
  const row = h.report({ status: 'approved' }); h.report({ reporter: { id: ids.other, name: 'Private other' } });
  assert.deepEqual(codes(await list('?status[$ne]=approved&reporter.id=other&includePrivate=true')), [row.code]);
});
test('TB-68 blank filters and duplicate aliases retain unfiltered/nonduplicating behavior', async () => {
  const row = h.report({ status: 'approved' });
  assert.deepEqual(codes(await list('?status=,%20&category=,%20')), [row.code]);
  assert.deepEqual(codes(await list('?category=pothole,potholes&category=pothole')), [row.code]);
});
test('TB-68 public output is an explicit allow-list, including an empty history', async () => {
  const row = h.report({ status: 'resolved', assignment: { municipalityId: 'm-beirut', by: { name: 'Private admin' } },
    evidence: h.evidence('approved'), rejection: { reason: 'Private reason' }, passwordHash: 'private-hash' });
  const [body] = await list(); assert.deepEqual(Object.keys(body).sort(), publicKeys); assert.deepEqual(body.history, []);
  assert.equal(body.photoUrl, `/api/reports/${row.code}/photo`);
  assert.doesNotMatch(JSON.stringify(body), /Private |private-phone|private-hash|photoFileId|repairEvidence|assignment|rejection/);
});
test('TB-68 reports without photos omit the photo URL', async () => {
  h.report({ status: 'approved', photoFileId: undefined }); assert.equal((await list())[0].photoUrl, undefined);
});
test('TB-68 reads do not mutate records and later requests reflect publication/unpublication', async () => {
  const row = h.report(); const before = structuredClone(h.state.rows); await list(); assert.deepEqual(h.state.rows, before);
  row.status = 'approved'; assert.deepEqual(codes(await list()), [row.code]);
  row.status = 'under_review'; assert.deepEqual(await list(), []);
});
test('TB-68 storage failure returns a generic response without internal details', async () => {
  h.state.failure = Error('private MongoDB credentials'); const response = await h.list();
  assert.equal(response.status, 500); assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
});
test('TB-68 existing browser client uses the real public route even when sample-data mode is enabled', async () => {
  const row = h.report({ status: 'approved' }); assert.deepEqual(codes(await h.app.getPublicReports()), [row.code]);
  assert.equal(h.state.fetches[0].url, '/api/public/reports'); assert.equal(h.state.fetches[0].options.credentials, 'include');
});
test('TB-68 Explore service independently filters private records and strips private fields', async () => {
  h.state.ignoreListFilter = true;
  for (const status of ['pending', 'under_review', 'rejected']) h.report({ status });
  const row = h.report({ status: 'in_progress', evidence: h.evidence() });
  const body = structuredClone(await h.app.exploreReports()); assert.deepEqual(codes(body), [row.code]);
  assert.equal(body[0].status, 'in_progress'); assert.equal(body[0].locationName, 'Main Street');
  assert.deepEqual(Object.keys(body[0]).sort(), ['id', 'category', 'title', 'description', 'imageUrl', 'latitude', 'longitude', 'locationName', 'city', 'status', 'submittedAt'].sort());
  assert.doesNotMatch(JSON.stringify(body), /Private |private-phone|history|evidence/);
});
