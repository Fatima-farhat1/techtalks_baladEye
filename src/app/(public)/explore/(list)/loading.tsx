/** Skeleton shown while the reports are being fetched on the server. */
export default function Loading() {
  const bar = "animate-pulse rounded-[var(--r-sm)] bg-[color:var(--sage)] motion-reduce:animate-none";
  return (
    // i18n-ignore: shown for a moment while the server renders; an aria-label must be a plain string here.
    <div role="status" aria-label="Loading reports">
      <div className="border-b border-[color:var(--line)] bg-[color:var(--surface)]">
        <div className="mx-auto flex max-w-[1280px] gap-3 px-4 py-3 sm:px-6">
          <div className={`${bar} h-11 w-[300px]`} />
          <div className={`${bar} hidden h-11 w-[180px] sm:block`} />
          <div className={`${bar} hidden h-11 w-[190px] md:block`} />
        </div>
      </div>
      <div className="grid grid-cols-1 bg-[color:var(--surface)] lg:h-[560px] lg:grid-cols-[400px_minmax(0,1fr)]">
        <div className="hidden content-start gap-3 p-4 lg:grid">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`${bar} h-[78px]`} />
          ))}
        </div>
        <div className="h-[440px] animate-pulse bg-[color:var(--sage)] motion-reduce:animate-none lg:h-auto" />
      </div>
    </div>
  );
}
