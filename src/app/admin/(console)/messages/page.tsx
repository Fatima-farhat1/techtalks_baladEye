import Link from "next/link";
import { Icon } from "@/features/reports/components/Icon";
import { MessageActions } from "@/features/admin/components/MessageActions";
import { EmptyState, PageHeading, Tabs, card } from "@/features/admin/components/ui";
import { listMessages } from "@/features/admin/data/admin.service";
import { T, Trans, LocalDate } from "@/lib/i18n/T";

/** Contact-form messages and misuse reports sent from the public site. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "handled" ? "handled" : "open";
  const [open, handled] = await Promise.all([listMessages("open"), listMessages("handled")]);
  const messages = tab === "open" ? open : handled;

  return (
    <>
      <PageHeading
        title="Messages"
        description="Messages from the Contact page and reports from the Report misuse page. A misuse report that names a public report also flags it."
      />
      <Tabs
        basePath="/admin/messages"
        active={tab}
        tabs={[
          { key: "open", label: "Open", count: open.length },
          { key: "handled", label: "Handled", count: handled.length },
        ]}
      />
      {messages.length === 0 ? (
        <EmptyState title="No messages" text={tab === "open" ? "Nothing new from the public site." : "Handled messages appear here."} />
      ) : (
        <ul className="grid gap-4">
          {messages.map((m) => (
            <li key={m.id} className={`${card} p-5`}>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--bg)] px-2.5 py-1">
                  <Icon name={m.kind === "misuse" ? "flag" : "mail"} size={13} />
                  {m.kind === "misuse" ? <T>{"Misuse report"}</T> : <T>{"Contact"}</T>}
                </span>
                <span className="text-[color:var(--muted)]"><LocalDate iso={m.createdAt} kind="datetime" /></span>
              </p>
              <h3 className="mt-2 text-[17px] font-bold leading-snug"><T>{m.subject}</T></h3>
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-[color:var(--muted)]">
                {m.name && <span>{m.name}</span>}
                {m.email ? <a href={`mailto:${m.email}`} className="hover:underline">{m.email}</a> : <span><T>{"No email given"}</T></span>}
                {m.reportCode && (
                  <Link href={`/admin/reviews/${m.reportCode}`} className="font-mono hover:underline">#{m.reportCode}</Link>
                )}
              </p>
              <p className="mt-3 whitespace-pre-line rounded-[var(--r-sm)] bg-[color:var(--bg)] px-3 py-2.5 text-[14px] text-[color:var(--neutral-ink)]">
                {m.body}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[color:var(--line)] pt-4">
                {m.status === "open" ? (
                  <MessageActions messageId={m.id} subject={m.subject} />
                ) : (
                  m.handled && (
                    <p className="text-[13px] text-[color:var(--muted)]">
                      <Trans text="Handled by {name}" parts={{ name: m.handled.by }} /> · <LocalDate iso={m.handled.at} kind="datetime" />
                    </p>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
