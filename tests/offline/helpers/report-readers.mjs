import * as crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSourceEntry } from './source-modules.mjs';
import { sessionStubs } from './session-stub.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const absolute = name => path.join(root, name);
const zod = createRequire(path.join(root, 'package.json'))('zod');
export const ids = { owner: '000000000000000000000001', other: '000000000000000000000002',
  admin: '000000000000000000000003', staff: '000000000000000000000004', foreign: '000000000000000000000005' };
const field = (row, key) => key.split('.').reduce((value, part) => value?.[part], row);
export function matches(row, query) {
  return Object.entries(query).every(([key, expected]) => {
    if (key === '$and') return expected.every(part => matches(row, part));
    if (key === '$or') return expected.some(part => matches(row, part));
    const actual = field(row, key);
    if (expected instanceof Date) return actual instanceof Date && actual.getTime() === expected.getTime();
    if (expected && typeof expected === 'object') {
      if ('$in' in expected) return expected.$in.includes(actual);
      if ('$ne' in expected) return actual !== expected.$ne;
      if ('$exists' in expected) return (actual !== undefined) === expected.$exists;
    }
    return actual === expected;
  });
}

/** Real read routes/services/auth/serializers/clients; only I/O is simulated. */
export async function reportReaders() {
  const state = {};
  const unexpectedWrite = () => { throw Error('Read operations must never write reports or photos.'); };
  const model = {
    find(query) {
      state.queries.push(structuredClone(query));
      return { sort: order => ({ lean: async () => {
        if (state.failure) throw state.failure;
        const [[key, direction]] = Object.entries(order);
        return structuredClone(state.rows.filter(row => state.ignoreListFilter || matches(row, query)).sort((a, b) =>
          (field(a, key) > field(b, key) ? 1 : field(a, key) < field(b, key) ? -1 : 0) * direction));
      } }) };
    },
    findOne(query) {
      state.queries.push(structuredClone(query));
      return { lean: async () => {
        if (state.failure) throw state.failure;
        return structuredClone(state.rows.find(row => matches(row, query)) ?? null);
      } };
    },
    create: unexpectedWrite, findOneAndUpdate: unexpectedWrite, deleteOne: unexpectedWrite,
  };
  const stubs = new Map([
  // Notification delivery, abuse limits and inbox counts are infrastructure; browser/API specs cover them.
  [path.resolve(root, 'src/server/services/notifications.ts'), { notifyNewReport: async () => {}, notifyReporter: async () => {}, notifyStaff: async () => {} }],
  [path.resolve(root, 'src/server/services/rate-limit.ts'), { enforceLimit: async () => {}, consume: async () => true, DAY: 86400000 }],
  [path.resolve(root, 'src/server/services/messages.ts'), { countOpenMessages: async () => 0 }],
    ['node:crypto', crypto], ['zod', zod], ['react', { cache: fn => fn }],
    ['mongoose', { isValidObjectId: value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) }],
    ['next/headers', { cookies: async () => ({ get: () => state.cookie ? { value: state.cookie } : undefined }) }],
    ...sessionStubs(root, () => state.cookie),
    ['lucide-react', Object.fromEntries(['Construction', 'Droplet', 'Lightbulb', 'Route', 'Trash2', 'Wrench'].map(name => [name, () => null]))],
    [absolute('src/server/db.ts'), { dbConnect: async () => { if (state.dbFailure) throw state.dbFailure; } }],
    [absolute('src/server/models/user.ts'), { UserModel: { findById: id => ({ lean: async () => state.users.get(id) ?? null }) } }],
    [absolute('src/server/models/report.ts'), { ReportModel: model }],
    [absolute('src/server/models/counter.ts'), { CounterModel: { findOneAndUpdate: unexpectedWrite } }],
    [absolute('src/server/storage/photos.ts'), { savePhoto: unexpectedWrite, deletePhoto: unexpectedWrite }],
    [absolute('src/lib/mock/reports.ts'), { MOCK_REPORTS: [] }],
    [absolute('src/lib/session.ts'), { clearSession: () => { state.cleared++; } }],
  ]);
  let app;
  const route = (handler, id, query = '') => handler(new Request(`http://localhost/api/reports/${id}${query}`), { params: Promise.resolve({ id }) });
  app = await loadSourceEntry({ root, stubs, globals: {
    Buffer, Response, Request, URL, URLSearchParams, Date, FormData, File,
    process: { env: { SESSION_SECRET: 'reader-offline-test-only', NEXT_PUBLIC_API_URL: '', NEXT_PUBLIC_USE_MOCKS: 'true' } },
    console: { error: (...args) => state.errors.push(args) },
    window: { location: { assign: destination => state.redirects.push(destination) } },
    fetch: async (url, options) => {
      state.fetches.push({ url, options });
      if (state.networkFailure) throw state.networkFailure;
      const parsed = new URL(url, 'http://localhost');
      if (parsed.pathname === '/api/public/reports') return app.publicListGET(new Request(parsed), { params: Promise.resolve({}) });
      const publicId = parsed.pathname.match(/^\/api\/public\/reports\/([^/]+)$/);
      if (publicId) return route(app.publicDetailGET, decodeURIComponent(publicId[1]));
      const privateId = parsed.pathname.match(/^\/api\/reports\/([^/]+)$/);
      if (privateId) return route(app.privateDetailGET, decodeURIComponent(privateId[1]));
      throw Error(`Unexpected request: ${url}`);
    },
  }, source: `
    export { GET as publicListGET, dynamic as listDynamic } from '@/app/api/public/reports/route';
    export { GET as publicDetailGET } from '@/app/api/public/reports/[id]/route';
    export { GET as privateDetailGET } from '@/app/api/reports/[id]/route';
    export { createToken } from '@/server/auth/token';
    export { getPublicReports, getPublicReport, getReport } from '@/lib/api/reports';
    export { getPublicReports as exploreReports, getPublicReportById as exploreDetail } from '@/features/reports/data/reports.service';
    export { historyEntry, HISTORY_EVENTS } from '@/server/domain/history';
    export { toResidentReport } from '@/server/serializers/resident';
    export { toAdminReport } from '@/server/serializers/admin';
    export { toPublicApiReport } from '@/server/serializers/public';
  ` });
  const reset = () => Object.assign(state, { rows: [], nextCode: 1000, queries: [], failure: null,
    dbFailure: null, ignoreListFilter: false, cookie: undefined, fetches: [], errors: [], redirects: [], cleared: 0, networkFailure: null,
    users: new Map(Object.entries(ids).map(([name, id]) => [id, { _id: id, fullName: `Private ${name}`,
      email: `${name}@readers.invalid`, role: ['staff', 'foreign'].includes(name) ? 'municipality' : name === 'admin' ? 'admin' : 'resident',
      municipalityId: name === 'staff' ? 'm-beirut' : name === 'foreign' ? 'm-tripoli' : undefined }])) });
  const report = (overrides = {}) => {
    const code = `BE-${++state.nextCode}`; const submittedAt = new Date('2026-12-01T09:00:00Z');
    const value = structuredClone({ _id: `internal-${code}`, code, reporter: { id: ids.owner, name: 'Private owner', phone: 'private-phone' },
      category: 'pothole', title: `Issue ${code}`, description: 'A deep pothole beside the school gate.',
      address: 'Main Street, Beirut', city: 'Beirut', latitude: 33.8938, longitude: 35.5018,
      photoFileId: '000000000000000000000010', status: 'pending', submittedAt,
      history: [app.historyEntry('submitted', 'pending', { at: submittedAt, by: { id: ids.owner, name: 'Private owner', role: 'resident' } })],
      ...overrides });
    state.rows.push(value); return value;
  };
  const evidence = (status = 'pending') => ({ status, photoFileId: '000000000000000000000011',
    comment: 'Private repair comment', submittedAt: new Date('2026-12-02T09:00:00Z'),
    submittedBy: { id: ids.staff, name: 'Private staff' },
    ...(status === 'pending' ? {} : { decision: { reason: 'Private decision', at: new Date('2026-12-02T10:00:00Z'), by: { id: ids.admin, name: 'Private admin' } } }) });
  reset();
  return { app, state, reset, report, evidence,
    login: (id = ids.owner) => { state.cookie = id ? app.createToken(id, Date.now() + 60_000) : undefined; },
    list: (query = '') => app.publicListGET(new Request(`http://localhost/api/public/reports${query}`), { params: Promise.resolve({}) }),
    publicDetail: id => route(app.publicDetailGET, id),
    privateDetail: id => route(app.privateDetailGET, id),
  };
}
