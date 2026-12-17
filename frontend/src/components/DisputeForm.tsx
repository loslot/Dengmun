"use client";
import { useState } from "react";
import { api, errorText } from "@/lib/api";
import type { Dict } from "@/lib/i18n";
import Turnstile from "./Turnstile";

export default function DisputeForm({ t, initialQ }: { t: Dict; initialQ: string }) {
  const [q, setQ] = useState(initialQ);
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [captcha, setCaptcha] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.createDispute({ q, message, contact, captcha_token: captcha });
      setDone(true);
    } catch (err) {
      setError(errorText(t.errors, err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="success" role="status">
        <svg className="check" viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="30" /><path d="M20 33l8 8 17-18" /></svg>
        <h2>{t.dispute.doneTitle}</h2>
        <p className="muted">{t.dispute.doneText}</p>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="d-q">{t.dispute.target}</label>
        <input id="d-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} required minLength={3} maxLength={300} autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="d-m">{t.dispute.message}</label>
        <textarea id="d-m" className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} required minLength={10} maxLength={2000} />
      </div>
      <div className="field">
        <label htmlFor="d-c">{t.dispute.contact}</label>
        <input id="d-c" className="input" value={contact} onChange={(e) => setContact(e.target.value)} required minLength={3} maxLength={200} autoComplete="off" />
      </div>
      <Turnstile onToken={setCaptcha} />
      {error && <p className="alert" role="alert">{error}</p>}
      <div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy && <span className="spin" aria-hidden />}
          {busy ? t.dispute.sending : t.dispute.submit}
        </button>
      </div>
    </form>
  );
}
