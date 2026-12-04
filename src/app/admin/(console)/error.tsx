"use client";

import { T } from "@/lib/i18n/T";
export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="grid place-items-center py-24 text-center">
      <div className="max-w-md">
        <h2 className="text-[24px] font-bold"><T>{"Something went wrong"}</T></h2>
        <p className="mt-2 text-[color:var(--muted)]"><T>{"The admin data could not be loaded. Please try again."}</T></p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-[var(--r-sm)] bg-[color:var(--brand)] px-5 py-2.5 text-[15px] font-semibold text-white hover:bg-[#1c3358]"
        >
          <T>{"Try again"}</T>
        </button>
      </div>
    </div>
  );
}
