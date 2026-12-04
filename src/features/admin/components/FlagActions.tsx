"use client";

import { useState } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { dismissFlagAction, unpublishFlaggedAction } from "../actions";
import { btn, ConfirmDialog } from "./ActionButtons";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

/** Moderation controls for one flag (TB-37). */
export function FlagActions({ flagId, reportTitle }: { flagId: string; reportTitle: string }) {
  const { t } = useLanguage();
  const [dialog, setDialog] = useState<null | "dismiss" | "unpublish">(null);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setDialog("dismiss")} className={btn.outline}>
          <Icon name="check" size={15} />
          <T>{"Dismiss flag"}</T>
        </button>
        <button type="button" onClick={() => setDialog("unpublish")} className={btn.reject}>
          <Icon name="flag" size={15} />
          <T>{"Unpublish report"}</T>
        </button>
      </div>
      <ConfirmDialog
        open={dialog === "dismiss"}
        onClose={() => setDialog(null)}
        title={t("Dismiss this flag?")}
        description={`“${reportTitle}” stays public. The flag is closed as not a problem.`}
        confirmLabel={t("Dismiss flag")}
        pendingLabel="Dismissing…"
        submit={() => dismissFlagAction(flagId, "Reviewed by moderator: no action needed.")}
      />
      <ConfirmDialog
        open={dialog === "unpublish"}
        onClose={() => setDialog(null)}
        title={t("Unpublish this report?")}
        description={`“${reportTitle}” is removed from the public map and moved back to Under review.`}
        confirmLabel={t("Unpublish report")}
        pendingLabel="Unpublishing…"
        tone="reject"
        submit={() => unpublishFlaggedAction(flagId, "Unpublished by moderator after resident flag.")}
      />
    </>
  );
}
