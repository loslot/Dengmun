"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, errorText, type Category } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import Turnstile from "./Turnstile";

const MAX_FILES = 3;

export default function ReportForm({ locale, t, categories, initialQ }: { locale: Locale; t: Dict; categories: Category[]; initialQ: string }) {
  const [q, setQ] = useState(initialQ);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [captcha, setCaptcha] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, MAX_FILES);
    setFiles(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) return setError(t.errors.validation_error);
    setBusy(true);
    setError("");
    try {
      const created = await api.createReport({
        q, category_id: categoryId, description,
        amount_lost: amount.trim() ? amount.trim() : null,
        captcha_token: captcha,
      });
      for (const f of files) await api.uploadEvidence(created.id, created.upload_token, f);
      setDone(q);
    } catch (err) {
      setError(errorText(t.errors, err));
    } finally {
      setBusy(false);
    }
  }

  if (done !== null) {
    return (
      <div className="success" role="status">
        <svg className="check" viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="30" /><path d="M20 33l8 8 17-18" /></svg>
        <h2>{t.report.doneTitle}</h2>
        <p className="muted">{t.report.doneText}</p>
        <Link className="btn" href={`/${locale}/search?q=${encodeURIComponent(done)}`}>{t.report.check}</Link>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="r-q">{t.report.target}</label>
        <input id="r-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.report.targetPh} required minLength={3} maxLength={300} autoComplete="off" />
      </div>

      <fieldset className="field">
        <legend>{t.report.category}</legend>
        <div className="pills">
          {categories.map((c) => (
            <label key={c.id} className="pill">
              <input type="radio" name="category" value={c.id} checked={categoryId === c.id} onChange={() => setCategoryId(c.id)} required />
              <span>{locale === "km" ? c.name_km : c.name_en}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="r-d">{t.report.description}</label>
        <textarea id="r-d" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} maxLength={2000} />
        <p className="help">{t.report.descriptionHelp}</p>
      </div>

      <div className="field">
        <label htmlFor="r-a">{t.report.amount}</label>
        <input id="r-a" className="input" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" maxLength={12} />
      </div>

      <div className="field">
        <span id="ev-l" style={{ fontWeight: 600 }}>{t.report.evidence}</span>
        {files.length < MAX_FILES && (
          <label className="drop">
            <input className="sr" type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} aria-labelledby="ev-l" />
            <strong>{t.report.add}</strong>
            <span className="help">{t.report.evidenceHelp}</span>
          </label>
        )}
        {files.length > 0 && (
          <div className="thumbs">
            {files.map((f, i) => (
              <div className="thumb" key={f.name + i}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previews[i]} alt="" />
                <button type="button" aria-label={t.report.remove} onClick={() => setFiles(files.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Turnstile onToken={setCaptcha} />
      {error && <p className="alert" role="alert">{error}</p>}
      <div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy && <span className="spin" aria-hidden />}
          {busy ? t.report.sending : t.report.submit}
        </button>
      </div>
    </form>
  );
}
