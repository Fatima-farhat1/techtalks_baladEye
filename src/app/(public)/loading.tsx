/** Shown at once while the next page is prepared, so a click never feels dead. */
export default function Loading() {
  const bar = "animate-pulse rounded-[var(--r-sm)] bg-[color:var(--sage)] motion-reduce:animate-none";
  return (
    // i18n-ignore: shown for a moment while the server renders; an aria-label must be a plain string here.
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6">
      <div className={`${bar} h-8 w-64`} />
      <div className={`${bar} mt-4 h-4 w-full max-w-xl`} />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className={`${bar} h-40`} />)}
      </div>
    </div>
  );
}
