"use client";

import { TranslatedText } from "@/components/reports/TranslatedText";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { LocateFixed, MapPin, Minus, Plus, X } from "lucide-react";
import { ReportThumb } from "@/components/reports/ReportThumb";
import { buttonStyles, StatusBadge } from "@/components/ui";
import { CATEGORY_META, PUBLIC_STATUSES, STATUS_META } from "@/lib/constants";
import { } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report } from "@/types";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T, LocalDate } from "@/lib/i18n/T";

/**
 * PLACEHOLDER map that plots every report at its latitude/longitude (drag to pan, +/- to zoom).
 * Replace the body with the Google Maps component (@vis.gl/react-google-maps) and keep these props.
 */
export interface ReportsMapProps {
  reports: Report[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Small non-interactive version for the hero. */
  compact?: boolean;
  className?: string;
}

interface View { lat: number; lng: number; span: number } // span = degrees of latitude shown
const BEIRUT = { lat: 33.8938, lng: 35.5018 };

function fit(reports: Report[], aspect: number): View {
  if (!reports.length) return { ...BEIRUT, span: 0.12 };
  const lats = reports.map((r) => r.latitude);
  const lngs = reports.map((r) => r.longitude);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2,
    span: Math.max((maxLat - minLat) * 1.4, ((maxLng - minLng) * 1.4) / aspect, 0.01),
  };
}

export function ReportsMap({ reports, selectedId = null, onSelect, compact = false, className }: ReportsMapProps) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const justDragged = useRef(false);
  const [size, setSize] = useState({ w: 800, h: 520 });
  const [view, setView] = useState<View>(() => fit(reports, 1.5));
  const aspect = size.w / size.h;
  const lngSpan = view.span * aspect;
  const idsKey = reports.map((r) => r.id).join(",");
  const selected = reports.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 800, h: el.clientHeight || 520 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit the view to the visible reports whenever the set (or the box shape) changes, then
  // centre on a newly selected report. Adjusted while rendering, so no extra effect pass.
  const fitKey = `${idsKey}|${Math.round(aspect * 10)}`;
  const [fitted, setFitted] = useState<string | null>(null);
  if (fitted !== fitKey) {
    setFitted(fitKey);
    setView(fit(reports, aspect));
  }
  const [centred, setCentred] = useState<string | null>(null);
  if (centred !== selectedId) {
    setCentred(selectedId);
    if (selected) setView((v) => ({ ...v, lat: selected.latitude, lng: selected.longitude }));
  }

  function onPointerDown(e: ReactPointerEvent) {
    if (compact || e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY, view };
    let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      setView({
        ...start.view,
        lng: start.view.lng - (dx / size.w) * start.view.span * aspect,
        lat: start.view.lat + (dy / size.h) * start.view.span,
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      justDragged.current = moved;
      setTimeout(() => (justDragged.current = false), 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const zoom = (factor: number) => setView((v) => ({ ...v, span: Math.min(1.5, Math.max(0.002, v.span * factor)) }));
  const pos = (lat: number, lng: number) => ({
    left: `${((lng - (view.lng - lngSpan / 2)) / lngSpan) * 100}%`,
    top: `${((view.lat + view.span / 2 - lat) / view.span) * 100}%`,
  });
  const visible = reports.filter((r) => {
    const p = pos(r.latitude, r.longitude);
    const [x, y] = [parseFloat(p.left), parseFloat(p.top)];
    return x > -5 && x < 105 && y > -5 && y < 105;
  });

  return (
    <div
      ref={ref} role="group" aria-label={t("Map of public reports")}
      onPointerDown={onPointerDown}
      onClick={() => { if (justDragged.current) return; onSelect?.(null); }}
      className={cn("relative select-none overflow-hidden rounded-xl bg-[#EDEAE3]", !compact && "cursor-grab touch-none", className)}
    >
      <div
        className="absolute inset-0 bg-[linear-gradient(#fff_2px,transparent_2px),linear-gradient(90deg,#fff_2px,transparent_2px)] bg-[length:64px_64px] opacity-80"
        style={{ backgroundPosition: `${-(view.lng - lngSpan / 2) * (size.w / lngSpan)}px ${(view.lat + view.span / 2) * (size.h / view.span)}px` }}
        aria-hidden
      />

      {visible.map((r) => {
        const isSelected = r.id === selectedId;
        const pin = (
          <MapPin
            className={cn("stroke-white drop-shadow-md", STATUS_META[r.status].fill, isSelected ? "size-11" : "size-8")}
            strokeWidth={1.5} aria-hidden
          />
        );
        const style = { ...pos(r.latitude, r.longitude), zIndex: isSelected ? 20 : 10 };
        return compact ? (
          <span key={r.id} className="absolute -translate-x-1/2 -translate-y-full" style={style}>{pin}</span>
        ) : (
          <button
            key={r.id} type="button" style={style}
            aria-label={`${r.title}, ${STATUS_META[r.status].label}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onSelect?.(r.id); }}
            className="absolute -translate-x-1/2 -translate-y-full rounded-full hover:scale-110"
          >
            {pin}
          </button>
        );
      })}

      {!compact && (
        <>
          <div className="absolute bottom-3 left-3 hidden flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-white px-3 py-2 text-xs font-medium shadow sm:flex" onPointerDown={(e) => e.stopPropagation()}>
            {PUBLIC_STATUSES.map((s) => (
              <span key={s} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", STATUS_META[s].dot)} aria-hidden />{STATUS_META[s].label}</span>
            ))}
          </div>
          <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-lg bg-white shadow" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label={t("Show all reports")} onClick={() => setView(fit(reports, aspect))} className="p-2.5 hover:bg-paper"><LocateFixed className="size-4" aria-hidden /></button>
            <button type="button" aria-label={t("Zoom in")} onClick={() => zoom(0.5)} className="border-t border-line p-2.5 hover:bg-paper"><Plus className="size-4" aria-hidden /></button>
            <button type="button" aria-label={t("Zoom out")} onClick={() => zoom(2)} className="border-t border-line p-2.5 hover:bg-paper"><Minus className="size-4" aria-hidden /></button>
          </div>
          <span className="absolute right-3 top-3 rounded bg-white/80 px-2 py-0.5 text-[11px] text-muted"><T>{"Map preview"}</T></span>
        </>
      )}

      {!compact && selected && (
        <div
          className="absolute inset-x-3 top-3 z-30 overflow-hidden rounded-xl bg-white shadow-xl sm:inset-x-auto sm:right-3 sm:top-10 sm:w-80"
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
        >
          <ReportThumb report={selected} className="h-32 w-full rounded-none" />
          <button type="button" aria-label={t("Close preview")} onClick={() => onSelect?.(null)} className="absolute right-2 top-2 rounded-full bg-white p-1.5 shadow"><X className="size-4" aria-hidden /></button>
          <div className="p-4">
            <div className="flex items-center justify-between gap-2 text-small">
              <span className="font-semibold">{t(CATEGORY_META[selected.category].label)}</span>
              <StatusBadge status={selected.status} />
            </div>
            <p className="mt-1.5 font-bold">{selected.title}</p>
            <p className="mt-1 flex items-center gap-1 text-small font-normal text-muted"><MapPin className="size-3.5 shrink-0" aria-hidden /><TranslatedText reportId={selected.id} field="address">{selected.address}</TranslatedText> · <LocalDate iso={selected.submittedAt} /></p>
            <p className="mt-2 line-clamp-2 text-sm font-normal text-muted">{selected.description}</p>
            <Link href={`/explore/${selected.id}`} className={buttonStyles({ variant: "secondary", fullWidth: true, className: "mt-3" })}><T>{"View Details"}</T></Link>
          </div>
        </div>
      )}
    </div>
  );
}
