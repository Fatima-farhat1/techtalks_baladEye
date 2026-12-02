import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="mx-auto grid w-full max-w-[1280px] place-items-center px-4 py-24 text-center sm:px-6">
      <div className="max-w-md">
        <h1 className="text-[28px] font-bold tracking-[-.01em]">Report not found</h1>
        <p className="mt-2 text-[color:var(--muted)]">
          This report doesn&apos;t exist, or it isn&apos;t public.
        </p>
        <Link
          href="/explore"
          className="mt-6 inline-flex rounded-[var(--r-sm)] bg-[color:var(--brand)] px-5 py-3 text-[15px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358]"
        >
          Back to Explore Reports
        </Link>
      </div>
    </div>
  );
}
