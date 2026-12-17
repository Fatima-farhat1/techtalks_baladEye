/**
 * Button classes for the admin console. Kept out of the "use client" files so server pages
 * can use them too: a server component that imports a plain value from a client file gets
 * `undefined`, which left those links unstyled.
 */
export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-4 py-2 text-[14px] font-semibold text-[color:var(--on-brand)] hover:bg-[#1c3358] disabled:cursor-not-allowed disabled:opacity-60",
  approve:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--green)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#186a3c] disabled:cursor-not-allowed disabled:opacity-60",
  reject:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[#EFC3BF] bg-[color:var(--surface)] px-4 py-2 text-[14px] font-semibold text-[color:var(--red)] hover:bg-[color:var(--red-soft)] disabled:cursor-not-allowed disabled:opacity-60",
  rejectSolid:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--red)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#a52d24] disabled:cursor-not-allowed disabled:opacity-60",
  outline:
    "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] border border-[color:var(--line)] bg-[color:var(--surface)] px-4 py-2 text-[14px] font-semibold text-[color:var(--ink)] hover:border-[color:var(--ink)] disabled:cursor-not-allowed disabled:opacity-60",
  cta: "inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-[color:var(--terra)] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#c94d22] disabled:cursor-not-allowed disabled:opacity-60",
};
