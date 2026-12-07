import { AddStaffForm, ChangeRoleButton, RemoveStaffButton } from "@/features/admin/components/StaffControls";
import { EmptyState, PageHeading, card } from "@/features/admin/components/ui";
import { listMunicipalities, listStaff } from "@/features/admin/data/admin.service";
import { T, UserName } from "@/lib/i18n/T";

/** Who may sign in as staff. Sign-in is Google only: an email added here gets its role. */
export default async function StaffPage() {
  const [staff, municipalities] = await Promise.all([listStaff(), listMunicipalities()]);
  return (
    <>
      <PageHeading
        title="Staff"
        description="Admins and municipality staff sign in with Google. Add their Google email here; the role applies the first time they sign in."
      />
      <section className={`${card} mb-6 p-5`}>
        <AddStaffForm municipalities={municipalities} />
      </section>
      {staff.length === 0 ? (
        <EmptyState title="No staff yet" text="Add the first staff member above." />
      ) : (
        <ul className="grid gap-3">
          {staff.map((s) => (
            <li key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <div>
                <p className="text-[15px] font-bold">
                  {s.name || s.email}
                  {s.username && <span className="ml-2 font-normal text-[color:var(--muted)]">@<UserName user={s} /></span>}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-[color:var(--muted)]">
                  <span>{s.email}</span>
                  <span>{s.role === "admin" ? <T>{"Admin (moderator)"}</T> : <T>{"Municipality staff"}</T>}</span>
                  {s.municipality && <span><T>{s.municipality}</T></span>}
                  <span>{s.joined ? <T>{"Signed in before"}</T> : <T>{"Not signed in yet"}</T>}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ChangeRoleButton id={s.id} email={s.email} role={s.role} municipalityId={s.municipalityId} municipalities={municipalities} />
                <RemoveStaffButton id={s.id} email={s.email} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
