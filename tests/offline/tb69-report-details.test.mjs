import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ids, reportReaders } from './helpers/report-readers.mjs';

const h = await reportReaders();
beforeEach(h.reset);
const stored = ['pending', 'under_review', 'approved', 'in_progress', 'resolved', 'rejected'];
const isPublic = status => ['approved', 'in_progress', 'resolved'].includes(status);

for (const status of stored) {
  test(`TB-69 public detail returns ${isPublic(status) ? '200' : '404'} for ${status}, even when signed in as owner`, async () => {
    const row = h.report({ status });
    for (const account of [undefined, ids.owner, ids.admin]) {
      h.login(account ?? null); assert.equal((await h.publicDetail(row.code)).status, isPublic(status) ? 200 : 404);
    }
  });
  test(`TB-69 owner/admin detail access and other-resident isolation for ${status}`, async () => {
    const row = h.report({ status });
    for (const account of [ids.owner, ids.admin]) {
      h.login(account); const response = await h.privateDetail(row.code); assert.equal(response.status, 200); assert.equal((await response.json()).id, row.code);
    }
    h.login(ids.other); assert.equal((await h.privateDetail(row.code)).status, 404);
  });
  test(`TB-69 assigned municipality access is restricted to public ${status} reports`, async () => {
    const row = h.report({ status, assignment: { municipalityId: 'm-beirut' } }); h.login(ids.staff);
    assert.equal((await h.privateDetail(row.code)).status, isPublic(status) ? 200 : 404);
    h.login(ids.foreign); assert.equal((await h.privateDetail(row.code)).status, 404);
  });
}
test('TB-69 private details require authentication before looking up a report', async () => {
  const row = h.report(); assert.equal((await h.privateDetail(row.code)).status, 401); assert.equal(h.state.queries.length, 0);
});
test('TB-69 expired/forged/deleted sessions cannot access owner details', async () => {
  const row = h.report();
  for (const token of [h.app.createToken(ids.owner, Date.now() - 1), `${h.app.createToken(ids.owner, Date.now() + 60000)}x`]) {
    h.state.cookie = token; assert.equal((await h.privateDetail(row.code)).status, 401);
  }
  h.login(); h.state.users.delete(ids.owner); assert.equal((await h.privateDetail(row.code)).status, 401);
});
test('TB-69 municipality reassignment/account unlinking immediately removes private-detail access', async () => {
  const row = h.report({ status: 'in_progress', assignment: { municipalityId: 'm-beirut' } }); h.login(ids.staff);
  assert.equal((await h.privateDetail(row.code)).status, 200);
  row.assignment.municipalityId = 'm-tripoli'; assert.equal((await h.privateDetail(row.code)).status, 404);
  row.assignment.municipalityId = 'm-beirut'; delete h.state.users.get(ids.staff).municipalityId;
  assert.equal((await h.privateDetail(row.code)).status, 404);
});
test('TB-69 changing an owner account to municipality does not bypass assignment guards', async () => {
  const row = h.report(); h.login(); h.state.users.get(ids.owner).role = 'municipality';
  h.state.users.get(ids.owner).municipalityId = 'm-beirut'; assert.equal((await h.privateDetail(row.code)).status, 404);
});
test('TB-69 missing and non-public ids use identical public 404 responses', async () => {
  const row = h.report(); const hidden = await h.publicDetail(row.code); const missing = await h.publicDetail('BE-999999');
  assert.equal(hidden.status, 404); assert.equal(missing.status, 404); assert.deepEqual(await hidden.json(), await missing.json());
});
test('TB-69 malformed/database-style ids are treated as literal codes without exposing data', async () => {
  h.report({ status: 'approved' }); h.login();
  for (const code of ['000000000000000000000001', '{"$ne":null}', 'BE-1001/../BE-1002', '']) {
    assert.equal((await h.publicDetail(code)).status, 404); assert.equal((await h.privateDetail(code)).status, 404);
  }
});
test('TB-69 public detail strips timeline, repair evidence, rejection, actors and raw storage ids', async () => {
  const row = h.report({ status: 'in_progress', evidence: h.evidence(), assignment: { municipalityId: 'm-beirut' } });
  const body = await (await h.publicDetail(row.code)).json();
  assert.equal(body.status, 'waiting_confirmation'); assert.deepEqual(body.history, []);
  for (const field of ['reporter', 'assignment', 'repairEvidence', 'rejectionReason', 'photoFileId', '_id', 'statusNote']) assert.equal(Object.hasOwn(body, field), false);
  assert.doesNotMatch(JSON.stringify(body), /Private |private-phone|Private repair/);
});
test('TB-69 owner details include safe history and rejection feedback without actor identities', async () => {
  const row = h.report({ status: 'rejected', rejection: { reason: 'Other', message: 'Clarify the street.', by: { name: 'Private admin' } } }); h.login();
  const body = await (await h.privateDetail(row.code)).json();
  assert.equal(body.rejectionReason, 'Other. Clarify the street.'); assert.equal(body.history[0].comment, 'Submitted');
  assert.equal(body.photoUrl, `/api/reports/${row.code}/photo`);
  assert.doesNotMatch(JSON.stringify(body), /Private |private-phone|photoFileId|"by"|"reporter"/);
});
test('TB-69 public details become inaccessible immediately after unpublication on a later request', async () => {
  const row = h.report({ status: 'approved' }); assert.equal((await h.publicDetail(row.code)).status, 200);
  row.status = 'under_review'; assert.equal((await h.publicDetail(row.code)).status, 404);
  h.login(); assert.equal((await h.privateDetail(row.code)).status, 200);
});
test('TB-69 Explore detail returns null for missing/private reports and only safe public data otherwise', async () => {
  const hidden = h.report(); assert.equal(await h.app.exploreDetail(hidden.code), null); assert.equal(await h.app.exploreDetail('BE-99999'), null);
  const row = h.report({ status: 'resolved', title: '  Repaired road  ', photoFileId: undefined });
  const body = structuredClone(await h.app.exploreDetail(row.code)); assert.equal(body.id, row.code); assert.equal(body.title, 'Repaired road'); assert.equal(body.imageUrl, null);
  assert.doesNotMatch(JSON.stringify(body), /Private |reporter|history|evidence|assignment/);
});
test('TB-69 browser clients choose the public or authenticated endpoint and encode the id', async () => {
  const row = h.report({ status: 'approved' }); h.login();
  assert.equal((await h.app.getPublicReport(row.code)).id, row.code); assert.equal((await h.app.getReport(row.code)).id, row.code);
  await assert.rejects(h.app.getPublicReport('BE-1001/extra?owner=other'), error => error.status === 404);
  assert.deepEqual(h.state.fetches.map(item => item.url), [`/api/public/reports/${row.code}`, `/api/reports/${row.code}`, '/api/public/reports/BE-1001%2Fextra%3Fowner%3Dother']);
  assert.ok(h.state.fetches.every(item => item.options.credentials === 'include'));
});
test('TB-69 a missing public report does not clear the browser session', async () => {
  await assert.rejects(h.app.getPublicReport('BE-99999'), error => error.status === 404); assert.equal(h.state.cleared, 0);
});
test('TB-69 an expired authenticated detail request clears the browser session and requests login', async () => {
  const row = h.report(); await assert.rejects(h.app.getReport(row.code), error => error.status === 401);
  assert.equal(h.state.cleared, 1); assert.deepEqual(h.state.redirects, ['/login']);
});
test('TB-69 storage failures are generic and reading never changes a report', async () => {
  const row = h.report({ status: 'approved' }); const before = structuredClone(h.state.rows);
  await h.publicDetail(row.code); assert.deepEqual(h.state.rows, before);
  h.state.failure = Error('private storage credentials'); const response = await h.publicDetail(row.code);
  assert.equal(response.status, 500); assert.deepEqual(await response.json(), { message: 'Something went wrong. Please try again.' });
});
