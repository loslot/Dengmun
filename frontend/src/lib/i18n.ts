import en from "@/messages/en.json";
import km from "@/messages/km.json";

export const locales = ["km", "en"] as const;
export type Locale = (typeof locales)[number];
export type Dict = typeof en;

export const isLocale = (v: string): v is Locale => (locales as readonly string[]).includes(v);
export const getDict = (l: Locale): Dict => (l === "km" ? km : en);

export function formatDate(iso: string | null, locale: Locale): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-GB", { dateStyle: "medium" }).format(new Date(iso));
}

/** "facebook:shop" -> "facebook.com/shop" for display; canonical values stay in URLs and the API. */
export function prettyIdentifier(value: string): string {
  if (value.startsWith("facebook:")) return `facebook.com/${value.slice(9)}`;
  if (value.startsWith("telegram:")) return `t.me/${value.slice(9)}`;
  return value;
}
