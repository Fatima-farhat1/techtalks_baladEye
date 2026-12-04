"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Button, Card, CardTitle, ErrorMessage, Notice, Textarea } from "@/components/ui";
import { getRatingEligibility, getRatings, submitRating, type RatingSummary } from "@/lib/api/ratings";
import { formatDate } from "@/lib/format";
import { fetchCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { User } from "@/types";

export function Stars({ value, className = "size-4" }: { value: number; className?: string }) {
  return (
    <span className="flex" role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={cn(className, n <= Math.round(value) ? "fill-status-progress text-status-progress" : "fill-line text-line")} />
      ))}
    </span>
  );
}

function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div role="radiogroup" aria-label="Your rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} className="rounded p-0.5"
        >
          <Star aria-hidden className={cn("size-8", n <= (hover || value) ? "fill-status-progress text-status-progress" : "fill-line text-line")} />
        </button>
      ))}
    </div>
  );
}

/**
 * Rating summary for a RESOLVED report. Only the resident who filed it can rate, once
 * (the server rules of TB-85/86); everyone else sees the summary.
 */
export function RatingPanel({ reportId }: { reportId: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // undefined = still checking; null = not the reporter.
  const [eligibility, setEligibility] = useState<{ eligible: boolean; reason?: string } | null | undefined>(undefined);

  useEffect(() => {
    void (async () => {
      // Who is signed in comes from the server: a stale browser copy must not offer the form.
      const u = await fetchCurrentUser();
      setUser(u);
      getRatings(reportId, u?.email)
        .then((s) => {
          setSummary(s);
          if (s.mine) { setStars(s.mine.stars); setComment(s.mine.comment ?? ""); }
        })
        .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load ratings."));
      if (u?.role === "resident") getRatingEligibility(reportId).then(setEligibility).catch(() => setEligibility(null));
    })();
  }, [reportId]);

  async function save() {
    if (!user) return;
    if (stars < 1) { setError("Choose a star rating from 1 to 5."); return; }
    setSaving(true); setError(null); setSaved(false);
    try {
      setSummary(await submitRating(reportId, user.email, { stars, comment: comment.trim() || undefined }));
      setEligibility({ eligible: false, reason: "You already rated this repair." });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="h-fit">
      <CardTitle>Repair rating</CardTitle>
      {loadError ? (
        <p className="mt-3 text-sm font-normal text-muted">{loadError}</p>
      ) : !summary ? (
        <p className="mt-3 text-sm font-normal text-muted">Loading ratings…</p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Stars value={summary.average} className="size-5" />
            <p className="text-sm font-semibold">
              {summary.count ? `${summary.average.toFixed(1)} · ${summary.count} rating${summary.count === 1 ? "" : "s"}` : "No ratings yet"}
            </p>
          </div>
          {summary.recent.length > 0 && (
            <ul className="mt-4 space-y-3 border-t border-line pt-4">
              {summary.recent.map((r) => (
                <li key={r.at} className="text-sm">
                  <div className="flex items-center gap-2">
                    <Stars value={r.stars} className="size-3.5" />
                    <span className="text-small font-normal text-muted">{formatDate(r.at)}</span>
                  </div>
                  <p className="mt-0.5 font-normal text-muted">{r.comment}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 border-t border-line pt-4">
            {user?.role === "resident" && summary.mine ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Your rating</p>
                <Stars value={summary.mine.stars} className="size-5" />
                {summary.mine.comment && <p className="text-sm font-normal text-muted">{summary.mine.comment}</p>}
                {saved && <Notice title="Thanks, your rating was saved." />}
              </div>
            ) : user?.role === "resident" && eligibility === undefined ? (
              <p className="text-sm font-normal text-muted">Loading…</p>
            ) : user?.role === "resident" && eligibility === null ? (
              <p className="text-small font-normal text-muted">Only the resident who reported this can rate the repair.</p>
            ) : user?.role === "resident" && eligibility && !eligibility.eligible ? (
              <p className="text-small font-normal text-muted">{eligibility.reason}</p>
            ) : user?.role === "resident" ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold">How was the repair?</p>
                <StarInput value={stars} onChange={(n) => { setStars(n); setSaved(false); }} />
                <Textarea label="Comment (optional)" rows={3} maxLength={300} value={comment} onChange={(e) => setComment(e.target.value)} counter={{ current: comment.length, max: 300 }} />
                {error && <ErrorMessage title="We couldn't save your rating." message={error} />}
                <Button variant="secondary" loading={saving} onClick={save}>Submit rating</Button>
              </div>
            ) : user ? (
              <p className="text-small font-normal text-muted">Only residents can rate a repair.</p>
            ) : (
              <p className="text-sm font-normal text-muted">
                <Link href="/login" className="font-semibold text-link hover:underline">Log in</Link> to rate this repair.
              </p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
