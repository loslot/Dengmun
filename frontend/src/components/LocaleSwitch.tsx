"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function LocaleSwitch({ locale, label }: { locale: string; label: string }) {
  const path = usePathname();
  const next = locale === "km" ? "en" : "km";
  return (
    <Link className="icon-btn text" href={path.replace(/^\/(km|en)/, `/${next}`)} lang={next} hrefLang={next}>
      {label}
    </Link>
  );
}
