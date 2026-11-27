import type { ReportRecord } from "../types";
import { MOCK_REPORT_RECORDS } from "./mock-reports";

/**
 * MOCK persistence. One process-wide, mutable copy of the report records,
 * shared by the public pages AND the admin dashboard so an admin decision
 * (approve / reject / assign / resolve) is visible on /reports straight away.
 *
 * It lives on globalThis so Next.js dev reloads and separate route bundles
 * share the same data. Data resets when the server restarts.
 * DELETE this file when the real database is connected.
 */
const g = globalThis as unknown as { __baladeyeRecords?: ReportRecord[] };

export function getRecordStore(): ReportRecord[] {
  g.__baladeyeRecords ??= structuredClone(MOCK_REPORT_RECORDS);
  return g.__baladeyeRecords;
}
