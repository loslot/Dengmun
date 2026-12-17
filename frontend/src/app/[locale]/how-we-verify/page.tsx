import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? getDict(locale).verify.title : undefined };
}

export default async function VerifyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div className="wrap page stack">
      <h1>{t.verify.title}</h1>
      <div className="stack" style={{ maxWidth: "62ch" }}>
        {t.verify.blocks.map((b) => (
          <section key={b.t}>
            <h2 style={{ fontSize: "1.15rem" }}>{b.t}</h2>
            <p className="muted">{b.d}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
