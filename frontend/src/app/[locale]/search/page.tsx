import { notFound, redirect } from "next/navigation";
import SearchBox from "@/components/SearchBox";
import { api, ApiError, type SearchResult } from "@/lib/api";
import { getDict, isLocale } from "@/lib/i18n";

export const metadata = { robots: { index: false } };

export default async function SearchPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q = "" } = await searchParams;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);

  let result: SearchResult | null = null;
  let failure = "";
  try {
    result = (await api.search(q)).result;
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    failure = e.code === "rate_limited" ? t.errors.rate_limited : t.search.invalid;
  }
  // The backend normalizes once; the result page lives at a stable, shareable URL.
  if (result) redirect(`/${locale}/check/${result.type}/${encodeURIComponent(result.normalized_value)}`);

  return (
    <div className="wrap page stack">
      <h1>{t.search.invalidTitle}</h1>
      <p className="alert" role="alert">{failure}</p>
      <SearchBox locale={locale} initial={q} t={t.home} />
    </div>
  );
}
