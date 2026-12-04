/** Real input validation only: no database, server, or browser is needed. */
import { expect, test } from "@playwright/test";
import { progressBody } from "@/server/validation/progress";

test("accepts In Progress and an optional progress note", () => {
  expect(progressBody.parse({ status: "in_progress", note: "Crew scheduled for Thursday" })).toEqual({
    status: "in_progress",
    note: "Crew scheduled for Thursday",
  });
  expect(progressBody.parse({ status: "in_progress" })).toEqual({ status: "in_progress" });
});

test("trims the note and normalizes blank notes", () => {
  expect(progressBody.parse({ status: "in_progress", note: "  Work started  " }).note).toBe("Work started");
  for (const note of ["", "   ", "\n\t"]) {
    expect(progressBody.parse({ status: "in_progress", note }).note).toBeUndefined();
  }
});

test("accepts the screen's 200-character limit", () => {
  const note = "x".repeat(200);
  expect(progressBody.parse({ status: "in_progress", note: `  ${note}  ` }).note).toBe(note);
});

test("rejects notes beyond 200 characters", () => {
  const result = progressBody.safeParse({ status: "in_progress", note: "x".repeat(201) });
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.issues[0].message).toBe("Keep the progress note within 200 characters.");
});

test("rejects non-text notes", () => {
  for (const note of [null, 123, true, [], { text: "Work started" }]) {
    expect(progressBody.safeParse({ status: "in_progress", note }).success).toBe(false);
  }
});

test("cannot request resolution or another report status", () => {
  for (const status of ["resolved", "approved", "pending", "under_review", "rejected", "waiting_confirmation"]) {
    expect(progressBody.safeParse({ status }).success, status).toBe(false);
  }
});

test("requires a valid status and object body", () => {
  for (const body of [undefined, null, [], "in_progress", {}, { note: "Work started" }]) {
    expect(progressBody.safeParse(body).success).toBe(false);
  }
});

test("rejects malformed status values", () => {
  for (const status of [null, 1, true, ["in_progress"], { $ne: "resolved" }, "IN_PROGRESS", " in_progress "]) {
    expect(progressBody.safeParse({ status }).success).toBe(false);
  }
});

test("does not accept client-supplied ownership, identity, or history fields", () => {
  for (const extra of [
    { municipalityId: "m-other" },
    { assignment: { municipalityId: "m-other" } },
    { role: "admin" },
    { by: { id: "another-user" } },
    { history: [] },
  ]) {
    expect(progressBody.safeParse({ status: "in_progress", ...extra }).success).toBe(false);
  }
});
