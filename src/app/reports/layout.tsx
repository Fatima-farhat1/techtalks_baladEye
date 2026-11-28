import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore Reports | BaladEye",
  description:
    "Browse publicly approved infrastructure reports across Lebanon on an interactive map.",
};

export default function ReportsLayout({ children }: LayoutProps<"/reports">) {
  return <>{children}</>;
}
