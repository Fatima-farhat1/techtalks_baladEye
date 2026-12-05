export default function AdminLoading() {
  const bar = "animate-pulse rounded-[var(--r)] bg-[color:var(--sage)] motion-reduce:animate-none";
  return (
    // i18n-ignore: shown for a moment while the server renders; an aria-label must be a plain string here.
    <div role="status" aria-label="Loading" className="grid gap-4">
      <div className={`${bar} h-9 w-64`} />
      <div className={`${bar} h-32`} />
      <div className={`${bar} h-32`} />
      <div className={`${bar} h-32`} />
    </div>
  );
}
