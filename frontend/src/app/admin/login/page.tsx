"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, request } from "@/lib/api";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/admin/login", { method: "POST", body: JSON.stringify({ email, password }) });
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiError && err.code === "rate_limited" ? "Too many attempts. Wait a minute." : "Wrong e-mail or password.");
      setBusy(false);
    }
  }

  return (
    <div className="wrap page stack" style={{ maxWidth: 420 }}>
      <h1>Moderator sign in</h1>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="e">E-mail</label>
          <input id="e" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </div>
        <div className="field">
          <label htmlFor="p">Password</label>
          <input id="p" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {error && <p className="alert" role="alert">{error}</p>}
        <div><button className="btn btn-primary" disabled={busy}>{busy && <span className="spin" aria-hidden />}Sign in</button></div>
      </form>
    </div>
  );
}
