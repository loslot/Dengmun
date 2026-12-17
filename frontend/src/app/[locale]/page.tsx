import { notFound } from "next/navigation";
import SearchBox from "@/components/SearchBox";
import { getDict, isLocale } from "@/lib/i18n";

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div className="wrap">
      <section className="hero">
        <h1 className="rise" style={{ "--i": 0 } as React.CSSProperties}>{t.home.title}</h1>
        <p className="lead rise" style={{ "--i": 1 } as React.CSSProperties}>{t.home.lead}</p>
        <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
          <SearchBox locale={locale} t={t.home} />
        </div>
      </section>
      <section className="section">
        <h2>{t.home.flowTitle}</h2>
        <ol className="flow">
          {t.home.flow.map((s) => (
            <li key={s.t}>
              <strong>{s.t}</strong>
              <span className="muted">{s.d}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
