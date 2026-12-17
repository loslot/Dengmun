export type Kind = "phone" | "account" | "url" | "handle";
export const KINDS: Kind[] = ["phone", "account", "url", "handle"];

const KH = "០១២៣៤៥៦៧៨៩";

/** Light client-side hint for the live chips. The backend is the source of truth for normalization. */
export function detect(raw: string): Kind | null {
  const q = raw.trim().toLowerCase();
  if (!q) return null;
  if (/^@[a-z0-9_.]{2,}/.test(q) || /(t\.me|telegram\.me|facebook\.com|fb\.com)\//.test(q)) return "handle";
  const digits = q.replace(/[\s\-.()]/g, "").replace(/[០-៩]/g, (d) => String(KH.indexOf(d)));
  if (/^\+?\d{6,20}$/.test(digits)) {
    const phone = digits.startsWith("+") || digits.startsWith("855") || (digits.startsWith("0") && digits.length <= 10);
    return phone ? "phone" : "account";
  }
  if (/^https?:\/\//.test(q) || /\.[a-z]{2,}(\/|$)/.test(q)) return "url";
  return null;
}
