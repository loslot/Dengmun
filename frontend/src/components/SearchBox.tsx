"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { detect, KINDS, type Kind } from "@/lib/detect";

type Props = {
  locale: string;
  initial?: string;
  t: { placeholder: string; search: string; hint: string; empty: string; types: Record<Kind, string> };
};

export default function SearchBox({ locale, initial = "", t }: Props) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [empty, setEmpty] = useState(false);
  const [pending, start] = useTransition();
  const kind = detect(q);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = q.trim();
    setEmpty(!value);
    if (value) start(() => router.push(`/${locale}/search?q=${encodeURIComponent(value)}`));
  }

  return (
    <form className="search" onSubmit={submit} role="search">
      <div className="search-field" data-err={empty ? "true" : undefined}>
        <label className="sr" htmlFor="q">{t.placeholder}</label>
        <input
          id="q"
          className="search-input"
          value={q}
          onChange={(e) => { setQ(e.target.value); setEmpty(false); }}
          placeholder={t.placeholder}
          inputMode="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby="q-hint"
        />
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending && <span className="spin" aria-hidden />}
          {t.search}
        </button>
      </div>
      <ul className="chips" aria-hidden>
        {KINDS.map((k) => (
          <li key={k} className="chip" data-on={kind === k ? "true" : undefined}>{t.types[k]}</li>
        ))}
      </ul>
      <p id="q-hint" className="hint" role={empty ? "alert" : undefined}>{empty ? t.empty : t.hint}</p>
    </form>
  );
}
