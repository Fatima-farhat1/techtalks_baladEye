"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/features/reports/components/Icon";
import { addStaffAction, changeStaffRoleAction, removeStaffAction } from "../actions";
import type { Municipality } from "../types";
import { btn, ConfirmDialog } from "./ActionButtons";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

const field =
  "h-10 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-3 text-[14px] outline-0 focus:border-[color:var(--info)]";

/** Adds an email as staff: that Google account gets the role when it signs in. */
export function AddStaffForm({ municipalities }: { municipalities: Municipality[] }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("municipality");
  const [municipalityId, setMunicipalityId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const r = await addStaffAction({ email, role, ...(role === "municipality" && { municipalityId }) });
      if (r.ok) {
        toast("success", r.message);
        setEmail("");
      } else {
        setError(r.error);
        toast("error", r.error);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-2.5">
      <label htmlFor="staff-email" className="grid gap-1 text-[13px] font-semibold">
        <T>{"Google email"}</T>
        <input id="staff-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("name@gmail.com")} className={`${field} min-w-[260px]`} />
      </label>
      <label htmlFor="staff-role" className="grid gap-1 text-[13px] font-semibold">
        <T>{"Role"}</T>
        <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
          <option value="municipality">{t("Municipality staff")}</option>
          <option value="admin">{t("Admin (moderator)")}</option>
        </select>
      </label>
      {role === "municipality" && (
        <label htmlFor="staff-municipality" className="grid gap-1 text-[13px] font-semibold">
          <T>{"Municipality"}</T>
          <select id="staff-municipality" value={municipalityId} onChange={(e) => setMunicipalityId(e.target.value)} className={`${field} min-w-[220px]`}>
            <option value="">{t("Select municipality")}</option>
            {municipalities.map((m) => <option key={m.id} value={m.id}>{t(m.name)}</option>)}
          </select>
        </label>
      )}
      <button type="submit" disabled={pending} className={btn.primary}>
        <Icon name="plus" size={15} />
        {pending ? t("Adding…") : t("Add staff")}
      </button>
      {error && <p role="alert" className="basis-full text-[13.5px] font-medium text-[color:var(--red)]">{t(error)}</p>}
    </form>
  );
}

/** "Remove" for one staff member. */
export function RemoveStaffButton({ id, email }: { id: string; email: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn.reject}>
        <T>{"Remove"}</T>
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        tone="reject"
        title={t("Remove this staff member?")}
        description={t("{email} loses staff access at once. If they have signed in before, they keep a resident account.").replace("{email}", email)}
        confirmLabel={t("Remove")}
        pendingLabel={t("Removing…")}
        submit={() => removeStaffAction(id)}
      />
    </>
  );
}

/** "Change role" for one staff member: admin <-> municipality staff, or another municipality. */
export function ChangeRoleButton({
  id,
  email,
  role: currentRole,
  municipalityId: currentMunicipality,
  municipalities,
}: {
  id: string;
  email: string;
  role: "admin" | "municipality";
  municipalityId?: string;
  municipalities: Municipality[];
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<string>(currentRole);
  const [municipalityId, setMunicipalityId] = useState(currentMunicipality ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function show() {
    setRole(currentRole);
    setMunicipalityId(currentMunicipality ?? "");
    setError(null);
    setOpen(true);
  }
  function save() {
    setError(null);
    start(async () => {
      const r = await changeStaffRoleAction(id, { role, ...(role === "municipality" && { municipalityId }) });
      if (r.ok) {
        toast("success", r.message);
        setOpen(false);
      } else setError(r.error);
    });
  }

  return (
    <>
      <button type="button" onClick={show} className={btn.outline}>
        <T>{"Change role"}</T>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("Change role")} description={email} busy={pending}>
        <div className="grid gap-3">
          <label htmlFor={`role-${id}`} className="grid gap-1 text-[13px] font-semibold">
            <T>{"Role"}</T>
            <select id={`role-${id}`} value={role} onChange={(e) => setRole(e.target.value)} className={field}>
              <option value="municipality">{t("Municipality staff")}</option>
              <option value="admin">{t("Admin (moderator)")}</option>
            </select>
          </label>
          {role === "municipality" && (
            <label htmlFor={`municipality-${id}`} className="grid gap-1 text-[13px] font-semibold">
              <T>{"Municipality"}</T>
              <select id={`municipality-${id}`} value={municipalityId} onChange={(e) => setMunicipalityId(e.target.value)} className={field}>
                <option value="">{t("Select municipality")}</option>
                {municipalities.map((m) => <option key={m.id} value={m.id}>{t(m.name)}</option>)}
              </select>
            </label>
          )}
        </div>
        {error && <p role="alert" className="mt-3 text-[13.5px] font-medium text-[color:var(--red)]">{t(error)}</p>}
        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" onClick={() => setOpen(false)} disabled={pending} className={btn.outline}>
            <T>{"Cancel"}</T>
          </button>
          <button type="button" onClick={save} disabled={pending} className={btn.primary}>
            {pending ? t("Saving…") : t("Save role")}
          </button>
        </div>
      </Modal>
    </>
  );
}
