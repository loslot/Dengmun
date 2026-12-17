import Link from "next/link";
import type { Dict, Locale } from "@/lib/i18n";
import LocaleSwitch from "./LocaleSwitch";
import ThemeToggle from "./ThemeToggle";

export default function Header({ locale, t }: { locale: Locale; t: Dict }) {
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href={`/${locale}`} className="brand" aria-label={t.brand}>
          <span className="brand-mark" aria-hidden>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          {t.brand}
        </Link>
        <nav className="nav" aria-label="Main">
          <Link className="link hide-sm" href={`/${locale}/how-we-verify`}>{t.nav.verify}</Link>
          <Link className="link" href={`/${locale}/report`}>{t.nav.report}</Link>
          <LocaleSwitch locale={locale} label={t.nav.switchLang} />
          <ThemeToggle label={t.nav.theme} />
        </nav>
      </div>
    </header>
  );
}
