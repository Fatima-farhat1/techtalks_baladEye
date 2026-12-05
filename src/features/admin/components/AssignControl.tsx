"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { assignMunicipalityAction } from "../actions";
import type { Municipality } from "../types";
import { btn } from "./ActionButtons";
import { useToast } from "./Toast";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, Tx } from "@/lib/i18n/T";

/** Municipality picker + Assign button for one approved report (TB-34). */
export function AssignControl({
  reportId,
  municipalities,
  suggestedId,
}: {
  reportId: string;
  municipalities: Municipality[];
  suggestedId: string;
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [value, setValue] = useState(suggestedId);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const missing = touched && !value;

  function assign() {
    setTouched(true);
    setError(null);
    if (!value) return;
    start(async () => {
      const r = await assignMunicipalityAction(reportId, value);
      if (r.ok) toast("success", r.message);
      else {
        setError(r.error);
        toast("error", r.error);
      }
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative">
          <span className="sr-only"><T>{"Municipality"}</T></span>
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={pending}
            aria-invalid={missing}
            className={`h-10 min-w-[220px] cursor-pointer appearance-none rounded-[var(--r-sm)] border bg-[color:var(--surface)] pl-3 pr-9 text-[14px] outline-0 focus:border-[color:var(--info)] ${
              missing ? "border-[color:var(--red)]" : "border-[color:var(--line)]"
            }`}
          >
            <option value=""><T>{"Select municipality"}</T></option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>
                {t(m.name)}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={16} className="pointer-events-none absolute right-3 top-3 text-[color:var(--muted)]" />
        </label>
        <button type="button" onClick={assign} disabled={pending} className={btn.primary}>
          {pending ? (
            <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
          ) : (
            <Icon name="building" size={15} />
          )}
          {pending ? t("Assigning…") : t("Assign")}
        </button>
      </div>
      {missing && <p className="mt-1.5 text-[13px] font-medium text-[color:var(--red)]"><T>{"Choose a municipality first."}</T></p>}
      {error && !missing && (
        <p role="alert" className="mt-1.5 text-[13px] font-medium text-[color:var(--red)]">
          <Tx>{error}</Tx>
        </p>
      )}
    </div>
  );
}
