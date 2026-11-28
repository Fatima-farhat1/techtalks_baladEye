import { STATUS_META } from "../constants";
import { PUBLIC_REPORT_STATUSES } from "../types";

/** Status legend chip, bottom-left of the map (design: Approved / In Progress / Resolved). */
export function MapLegend() {
  return (
    <ul
      aria-label="Map legend"
      className="pointer-events-none absolute bottom-6 left-3 flex items-center gap-4 rounded-[var(--r-sm)] bg-[color:var(--surface)] px-3.5 py-2 text-[13px] font-medium [box-shadow:var(--shadow)]"
    >
      {PUBLIC_REPORT_STATUSES.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ backgroundColor: STATUS_META[s].color }}
          />
          {STATUS_META[s].label}
        </li>
      ))}
    </ul>
  );
}
