"use client";

import { useState } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { markMessageHandledAction } from "../actions";
import { btn, ConfirmDialog } from "./ActionButtons";

/** "Mark handled" for one contact message or misuse report. */
export function MessageActions({ messageId, subject }: { messageId: string; subject: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn.outline}>
        <Icon name="check" size={15} />
        Mark handled
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Mark this message as handled?"
        description={`“${subject}” moves to the Handled tab.`}
        confirmLabel="Mark handled"
        pendingLabel="Saving…"
        submit={() => markMessageHandledAction(messageId)}
      />
    </>
  );
}
