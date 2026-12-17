import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReportForm from "@/components/ReportForm";
import { api } from "@/lib/api";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? getDict(locale).report.title : undefined };
}

export default async function ReportPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q = "" } = await searchParams;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  const categories = await api.categories();
  return (
    <div className="wrap page stack">
      <h1>{t.report.title}</h1>
      <p className="muted">{t.report.lead}</p>
      <ReportForm locale={locale} t={t} categories={categories} initialQ={q} />
    </div>
  );
}
