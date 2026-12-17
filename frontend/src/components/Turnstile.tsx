"use client";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: object) => string; remove: (id: string) => void };
    onTurnstileLoad?: () => void;
  }
}

/** Cloudflare Turnstile. Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY is empty (development). */
export default function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!key || !ref.current) return;
    let id: string | undefined;
    const mount = () => {
      if (ref.current && window.turnstile) id = window.turnstile.render(ref.current, { sitekey: key, callback: onToken, theme: "auto" });
    };
    if (window.turnstile) mount();
    else {
      window.onTurnstileLoad = mount;
      if (!document.getElementById("cf-turnstile")) {
        const s = document.createElement("script");
        s.id = "cf-turnstile";
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad";
        s.async = true;
        document.head.appendChild(s);
      }
    }
    return () => { if (id) window.turnstile?.remove(id); };
  }, [key, onToken]);

  return key ? <div ref={ref} /> : null;
}
