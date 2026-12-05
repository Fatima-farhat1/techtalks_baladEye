import { ApiError, apiFetch } from "./client";

/**
 * Served by this app (src/app/api/reports/[id]):
 *   GET /reports/:id/ratings                          -> RatingSummary (public; `mine` only for the reporter)
 *   PUT /reports/:id/rating { stars: 1-5, comment? }  -> RatingSummary
 *       Only the resident who filed the report, only once it is resolved with approved
 *       repair evidence, and only once: a rating is final (409 afterwards).
 * Never returns who wrote a rating.
 */
export interface PublicRating { stars: number; comment?: string; at: string }
export interface RatingSummary { average: number; count: number; mine: PublicRating | null; recent: PublicRating[] }

/** `_userKey` is unused: the server knows who is signed in from the session cookie. */
export function getRatings(reportId: string, _userKey?: string): Promise<RatingSummary> {
  return apiFetch(`/reports/${encodeURIComponent(reportId)}/ratings`);
}

export function submitRating(reportId: string, _userKey: string, input: { stars: number; comment?: string }): Promise<RatingSummary> {
  return apiFetch(`/reports/${encodeURIComponent(reportId)}/rating`, { method: "PUT", json: input });
}

/**
 *   GET /reports/:id/rating -> { eligible, reason? }  (the reporter only; others get 403)
 * null = the signed-in resident did not file this report, so they can't rate it.
 */
export async function getRatingEligibility(reportId: string): Promise<{ eligible: boolean; reason?: string } | null> {
  try {
    return await apiFetch(`/reports/${encodeURIComponent(reportId)}/rating`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return null;
    throw error;
  }
}
