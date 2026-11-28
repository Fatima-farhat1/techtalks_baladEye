import type { SVGProps } from "react";
import { ICON_MARKUP, type IconName } from "../lib/icons";
import type { ReportCategory } from "../types";

export type { IconName };

/** Stroke icon from the template's icon set. Markup is static and trusted. */
export function Icon({
  name,
  size = 16,
  ...rest
}: { name: IconName; size?: number } & Omit<
  SVGProps<SVGSVGElement>,
  "name" | "dangerouslySetInnerHTML"
>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
      dangerouslySetInnerHTML={{ __html: ICON_MARKUP[name] ?? "" }}
    />
  );
}

export function CategoryIcon({
  category,
  size,
  ...rest
}: { category: ReportCategory; size?: number } & Omit<
  SVGProps<SVGSVGElement>,
  "name" | "dangerouslySetInnerHTML"
>) {
  return <Icon name={category} size={size} {...rest} />;
}
