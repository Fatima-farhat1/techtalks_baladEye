import Link from "next/link";
import { FOOTER_LINKS } from "@/lib/navigation";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-ink text-white">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo onDark />
            <p className="mt-5 max-w-xs text-sm font-normal leading-relaxed text-white/70">
              A community platform for documenting public infrastructure problems across Lebanon. Built by residents, reviewed by volunteer moderators.
            </p>
          </div>
          {Object.entries(FOOTER_LINKS).map(([group, links]) => (
            <nav key={group} aria-label={group}>
              <h2 className="text-small font-bold text-white">{group}</h2>
              <ul className="mt-4 space-y-3">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm font-normal text-white/70 hover:text-white">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-small font-normal text-white/60 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} BaladEye. Independent civic project, not affiliated with any municipality or ministry.</p>
          <div className="flex gap-5">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/contact" className="hover:text-white">Contact</Link>
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <span lang="ar" className="font-arabic">العربية</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
