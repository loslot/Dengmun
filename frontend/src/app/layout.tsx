import type { Metadata, Viewport } from "next";
import { Kantumruy_Pro } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const font = Kantumruy_Pro({ subsets: ["khmer", "latin"], variable: "--font", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ដឹងមុន · DengMun", template: "%s · DengMun" },
  description: "Check a phone number, bank account, page or link for scam reports before you pay.",
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f6f6" },
    { media: "(prefers-color-scheme: dark)", color: "#091113" },
  ],
};

// Runs before first paint so the page never flashes the wrong theme.
const themeScript = `(function(){try{var t=localStorage.getItem("dm-theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = (await headers()).get("x-locale") === "en" ? "en" : "km";
  return (
    <html lang={lang} className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
