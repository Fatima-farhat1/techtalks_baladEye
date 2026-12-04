"use client";

import { useState } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { markMessageHandledAction } from "../actions";
import { btn, ConfirmDialog } from "./ActionButtons";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

/** "Mark handled" for one contact message or misuse report. */
export function MessageActions({ messageId, subject }: { messageId: string; subject: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn.outline}>
        <Icon name="check" size={15} />
        <T>{"Mark handled"}</T>
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("Mark this message as handled?")}
        description={`“${subject}” moves to the Handled tab.`}
        confirmLabel={t("Mark handled")}
        pendingLabel="Saving…"
        submit={() => markMessageHandledAction(messageId)}
      />
    </>
  );
}
