// @ts-ignore Next.js handles CSS imports at build time.
import "@/app/baladeye.css";

/** Loads the design tokens for the admin login and console. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="text-[color:var(--ink)]">{children}</div>;
}
