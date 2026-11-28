"use client";

/** Shown if loading the public reports throws (e.g. the database is down). */
export default function ReportsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto grid w-full max-w-[1280px] place-items-center px-4 py-24 text-center sm:px-6">
      <div role="alert" className="max-w-md">
        <h1 className="text-[28px] font-bold tracking-[-.01em]">
          We couldn&apos;t load the reports
        </h1>
        <p className="mt-2 text-[color:var(--muted)]">
          Something went wrong on our side. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-5 py-3 text-[15px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358]"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
