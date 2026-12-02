import { apiFetch, USE_MOCKS, wait } from "./client";

/**
 * API CONTRACT (to confirm with backend):
 *   GET /reports/:id/ratings          -> RatingSummary (public; `mine` only when logged in)
 *   PUT /reports/:id/rating { stars: 1-5, comment? } -> RatingSummary
 *       Only for "resolved" reports, one rating per user (a second PUT edits it).
 *       The backend should also decide who may rate (e.g. only the reporter).
 * Never return other users' emails/ids in `recent`.
 * Mock mode keeps ratings in this browser's localStorage.
 */
export interface PublicRating { stars: number; comment?: string; at: string }
export interface RatingSummary { average: number; count: number; mine: PublicRating | null; recent: PublicRating[] }

interface Stored extends PublicRating { userKey: string }

const KEY = "baladeye.mock-ratings";
const seed = (...stars: number[]): Stored[] =>
  stars.map((s, i) => ({ userKey: `seed-${i}`, stars: s, at: `2026-11-${10 + i}T10:00:00+02:00` }));
const SEED: Record<string, Stored[]> = {
  "r-1006": seed(5, 4, 5), "r-1007": seed(4, 4), "r-1204": seed(3, 4, 5, 4), "r-1303": seed(5),
  "r-1404": seed(4, 5), "r-1504": seed(4), "r-1604": seed(5, 5, 4), "1450": seed(4, 5), "1445": seed(5),
};

let store: Record<string, Stored[]> | null = null;
function load(): Record<string, Stored[]> {
  if (store) return store;
  try {
    store = JSON.parse(localStorage.getItem(KEY) ?? "") as Record<string, Stored[]>;
  } catch {
    store = structuredClone(SEED);
  }
  return store!;
}
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage unavailable */ }
};

function summarize(list: Stored[], userKey?: string): RatingSummary {
  const strip = ({ stars, comment, at }: Stored): PublicRating => ({ stars, comment, at });
  const sum = list.reduce((n, r) => n + r.stars, 0);
  const mine = userKey ? list.find((r) => r.userKey === userKey) : undefined;
  return {
    average: list.length ? sum / list.length : 0,
    count: list.length,
    mine: mine ? strip(mine) : null,
    recent: list.filter((r) => r.comment).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3).map(strip),
  };
}

export async function getRatings(reportId: string, userKey?: string): Promise<RatingSummary> {
  if (!USE_MOCKS) return apiFetch(`/reports/${reportId}/ratings`);
  await wait(300);
  return summarize(load()[reportId] ?? [], userKey);
}

export async function submitRating(reportId: string, userKey: string, input: { stars: number; comment?: string }): Promise<RatingSummary> {
  if (!USE_MOCKS) return apiFetch(`/reports/${reportId}/rating`, { method: "PUT", json: input });
  await wait(500);
  const all = load();
  const list = (all[reportId] ??= []);
  const entry: Stored = { userKey, stars: input.stars, comment: input.comment || undefined, at: new Date().toISOString() };
  const i = list.findIndex((r) => r.userKey === userKey);
  if (i >= 0) list[i] = entry; else list.push(entry);
  save();
  return summarize(list, userKey);
}