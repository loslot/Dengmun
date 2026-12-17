import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DisputeForm from "@/components/DisputeForm";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? getDict(locale).dispute.title : undefined };
}

export default async function DisputePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string }> }) {
  const { locale } = await params;
  const { q = "" } = await searchParams;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div className="wrap page stack">
      <h1>{t.dispute.title}</h1>
      <p className="muted">{t.dispute.lead}</p>
      <DisputeForm t={t} initialQ={q} />
    </div>
  );
}
