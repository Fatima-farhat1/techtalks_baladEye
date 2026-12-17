"use client";

import Link from "next/link";
import { FOOTER_LINKS } from "@/lib/navigation";
import { Logo } from "./Logo";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/lib/i18n/T";

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="bg-ink text-white">
      <div className="container-page py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo onDark />
            <p className="mt-5 max-w-xs text-sm font-normal leading-relaxed text-white/70">
              <T>{"A community platform for documenting public infrastructure problems across Lebanon. Built by residents, reviewed by volunteer moderators."}</T>
            </p>
          </div>
          {Object.entries(FOOTER_LINKS).map(([group, links]) => (
            <nav key={group} aria-label={t(group)}>
              <h2 className="text-small font-bold text-white">{t(group)}</h2>
              <ul className="mt-4 space-y-3">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm font-normal text-white/70 hover:text-white">{t(link.label)}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-small font-normal text-white/60 md:flex-row md:items-center md:justify-between">
          <p>
            {/* i18n-ignore: copyright line */}
            © {new Date().getFullYear()} BaladEye. <T>{"Independent civic project, not affiliated with any municipality or ministry."}</T>
          </p>
          <div className="flex gap-5">
            <Link href="/about" className="hover:text-white"><T>{"About"}</T></Link>
            <Link href="/contact" className="hover:text-white"><T>{"Contact"}</T></Link>
            <Link href="/privacy" className="hover:text-white"><T>{"Privacy Policy"}</T></Link>
            <span lang="ar" className="font-arabic">العربية</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
