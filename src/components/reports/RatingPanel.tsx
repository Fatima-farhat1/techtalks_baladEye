"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Button, Card, CardTitle, ErrorMessage, Notice, Textarea } from "@/components/ui";
import { getRatingEligibility, getRatings, submitRating, type RatingSummary } from "@/lib/api/ratings";
import { } from "@/lib/format";
import { fetchCurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { BeforeAfter } from "./BeforeAfter";
import type { User } from "@/types";

/** Admins can report and rate like residents. */
const isResident = (role?: string) => role === "resident" || role === "admin";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Trans, Tx, LocalDate } from "@/lib/i18n/T";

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
  const { t } = useLanguage();
  const [hover, setHover] = useState(0);
  return (
    <div role="radiogroup" aria-label={t("Your rating")} className="flex gap-1" onMouseLeave={() => setHover(0)}>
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
  const { t } = useLanguage();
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
      <CardTitle><T>{"Repair rating"}</T></CardTitle>
      <BeforeAfter reportId={reportId} />
      {loadError ? (
        <p className="mt-3 text-sm font-normal text-muted">{loadError}</p>
      ) : !summary ? (
        <p className="mt-3 text-sm font-normal text-muted"><T>{"Loading ratings…"}</T></p>
      ) : (
        <>
          <div className="mt-3 flex items-center gap-3">
            <Stars value={summary.average} className="size-5" />
            <p className="text-sm font-semibold">
              {summary.count ? `${summary.average.toFixed(1)} · ${summary.count} rating${summary.count === 1 ? "" : "s"}` : t("No ratings yet")}
            </p>
          </div>
          {summary.recent.length > 0 && (
            <ul className="mt-4 space-y-3 border-t border-line pt-4">
              {summary.recent.map((r) => (
                <li key={r.at} className="text-sm">
                  <div className="flex items-center gap-2">
                    <Stars value={r.stars} className="size-3.5" />
                    <span className="text-small font-normal text-muted"><LocalDate iso={r.at} /></span>
                  </div>
                  <p className="mt-0.5 font-normal text-muted">{r.comment}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 border-t border-line pt-4">
            {isResident(user?.role) && summary.mine ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold"><T>{"Your rating"}</T></p>
                <Stars value={summary.mine.stars} className="size-5" />
                {summary.mine.comment && <p className="text-sm font-normal text-muted">{summary.mine.comment}</p>}
                {saved && <Notice title={t("Thanks, your rating was saved.")} />}
              </div>
            ) : isResident(user?.role) && eligibility === undefined ? (
              <p className="text-sm font-normal text-muted"><T>{"Loading…"}</T></p>
            ) : isResident(user?.role) && eligibility === null ? (
              <p className="text-small font-normal text-muted"><T>{"Only the resident who reported this can rate the repair."}</T></p>
            ) : isResident(user?.role) && eligibility && !eligibility.eligible ? (
              <p className="text-small font-normal text-muted"><Tx>{eligibility.reason}</Tx></p>
            ) : isResident(user?.role) ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold"><T>{"How was the repair?"}</T></p>
                <StarInput value={stars} onChange={(n) => { setStars(n); setSaved(false); }} />
                <Textarea label={t("Comment (optional)")} rows={3} maxLength={300} value={comment} onChange={(e) => setComment(e.target.value)} counter={{ current: comment.length, max: 300 }} />
                {error && <ErrorMessage title={t("We couldn't save your rating.")} message={error} />}
                <Button variant="secondary" loading={saving} onClick={save}><T>{"Submit rating"}</T></Button>
              </div>
            ) : user ? (
              <p className="text-small font-normal text-muted"><T>{"Only residents can rate a repair."}</T></p>
            ) : (
              <p className="text-sm font-normal text-muted">
                <Trans text="{login} to rate this repair." parts={{ login: <Link href="/login" className="font-semibold text-link hover:underline"><T>{"Log in"}</T></Link> }} />
              </p>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
