import { notFound } from "next/navigation";
import Header from "@/components/Header";
import { getDict, isLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <>
      <Header locale={locale} t={t} />
      <main>{children}</main>
      <footer className="site-footer">
        <div className="wrap">
          <span>{t.brand}</span>
          <span>{t.footer}</span>
        </div>
      </footer>
    </>
  );
}
