import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StatusBadge from "@/components/StatusBadge";
import { api, ApiError, type SearchResult } from "@/lib/api";
import { formatDate, getDict, isLocale, prettyIdentifier } from "@/lib/i18n";

type P = { params: Promise<{ locale: string; type: string; value: string }> };

const safeDecode = (v: string) => {
  try { return decodeURIComponent(v); } catch { return v; }
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { value } = await params;
  return { title: prettyIdentifier(safeDecode(value)) };
}

export default async function CheckPage({ params }: P) {
  const { locale, type, value: raw } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  const value = safeDecode(raw);

  let r: SearchResult;
  try {
    r = await api.identifier(type, value);
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) notFound();
    throw e;
  }

  const q = encodeURIComponent(r.normalized_value);
  const policeUrl = process.env.NEXT_PUBLIC_POLICE_REPORT_URL;

  return (
    <div className="wrap page stack">
      <div>
        <StatusBadge status={r.status} label={t.status[r.status]} />
        <h1 className="ident">{prettyIdentifier(r.normalized_value)}</h1>
      </div>

      {r.found ? (
        <>
          <p style={{ fontSize: "1.2rem", fontWeight: 600 }}>{t.result.summary.replace("{n}", String(r.report_count))}</p>
          <div className="meta">
            <span>{t.result.first}: <b>{formatDate(r.first_reported_at, locale)}</b></span>
            <span>{t.result.last}: <b>{formatDate(r.last_reported_at, locale)}</b></span>
          </div>

          <section className="card stack" aria-labelledby="cats">
            <h2 id="cats" style={{ fontSize: "1.05rem" }}>{t.result.categories}</h2>
            {r.categories.map((c) => (
              <div className="cat-row" key={c.id}>
                <div className="cat-top">
                  <span>{locale === "km" ? c.name_km : c.name_en}</span>
                  <b className="mono">{c.count}</b>
                </div>
                <div className="bar"><span style={{ "--w": `${Math.round((c.count / r.report_count) * 100)}%` } as React.CSSProperties} /></div>
              </div>
            ))}
          </section>

          {r.dispute?.status === "open" && <p className="notice" role="status">{t.result.disputeOpen}</p>}
          {r.dispute?.note && (
            <p className="notice" role="status"><b>{t.result.disputeOutcome}:</b> {r.dispute.note}</p>
          )}
        </>
      ) : (
        <p className="notice quiet">{t.result.none}</p>
      )}

      <div className="actions">
        <Link className="btn btn-primary" href={`/${locale}/report?q=${q}`}>{t.result.report}</Link>
        {r.found && <Link className="btn" href={`/${locale}/dispute?q=${q}`}>{t.result.dispute}</Link>}
        {policeUrl && <a className="btn" href={policeUrl} target="_blank" rel="noopener noreferrer">{t.result.police}</a>}
      </div>
      <p className="muted" style={{ fontSize: "0.9rem" }}>{t.result.note}</p>
    </div>
  );
}
