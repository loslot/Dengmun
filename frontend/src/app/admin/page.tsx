"use client";
import { useCallback, useEffect, useState } from "react";
import { ApiError, request } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";

type Report = { id: number; identifier_type: string; identifier_value: string; category_en: string; category_km: string; description: string; amount_lost: string | null; status: string; confirmed: boolean; reporter: string; evidence_ids: number[]; created_at: string };
type Dispute = { id: number; identifier_value: string; message: string; contact: string; status: string; resolution: string | null; created_at: string };
type Ident = { id: number; type: string; value: string; report_count: number; status: string };
type LogRow = { id: number; admin: string; action: string; target_type: string; target_id: number; reason: string | null; created_at: string };

const send = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

function fail(e: unknown): string {
  if (e instanceof ApiError && e.status === 401) { window.location.href = "/admin/login"; return ""; }
  return e instanceof ApiError ? e.code.replaceAll("_", " ") : "error";
}

function Reports() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [items, setItems] = useState<Report[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setItems(await request<Report[]>(`/admin/reports?status=${status}`)); } catch (e) { setErr(fail(e)); }
  }, [status]);
  useEffect(() => { setItems(null); load(); }, [load]);

  async function act(id: number, body: { action: string; confirm?: boolean; reason?: string }) {
    setErr("");
    try { await request(`/admin/reports/${id}`, send("PATCH", body)); setItems((xs) => xs?.filter((x) => x.id !== id) ?? null); } catch (e) { setErr(fail(e)); }
  }

  return (
    <div className="stack">
      <div className="row">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <button key={s} className="tab" aria-selected={status === s} onClick={() => setStatus(s)}>{s}</button>
        ))}
      </div>
      {err && <p className="alert" role="alert">{err}</p>}
      {items?.length === 0 && <p className="muted">Nothing here.</p>}
      {items?.map((r) => <ReportCard key={r.id} r={r} onAct={act} />)}
    </div>
  );
}

function ReportCard({ r, onAct }: { r: Report; onAct: (id: number, b: { action: string; confirm?: boolean; reason?: string }) => void }) {
  const [reason, setReason] = useState("");
  return (
    <article className="card stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b className="mono">{r.identifier_value}</b>
        <span className="muted">#{r.id} · {r.category_en} · {when(r.created_at)}</span>
      </div>
      <p style={{ whiteSpace: "pre-wrap" }}>{r.description}</p>
      <p className="muted">Reporter {r.reporter}{r.amount_lost ? ` · lost $${r.amount_lost}` : ""}{r.confirmed ? " · confirmed" : ""}</p>
      {r.evidence_ids.length > 0 && (
        <div className="row">
          {r.evidence_ids.map((id) => (
            <a key={id} href={`/api/v1/admin/evidence/${id}`} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="evidence" src={`/api/v1/admin/evidence/${id}`} alt={`Evidence ${id}`} />
            </a>
          ))}
        </div>
      )}
      {r.status === "pending" && (
        <div className="row">
          <button className="btn btn-primary" onClick={() => onAct(r.id, { action: "approve" })}>Approve</button>
          <button className="btn" disabled={r.evidence_ids.length === 0} onClick={() => onAct(r.id, { action: "approve", confirm: true })}>Approve and confirm</button>
          <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Reason (required to reject)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          <button className="btn btn-danger" disabled={!reason.trim()} onClick={() => onAct(r.id, { action: "reject", reason })}>Reject</button>
        </div>
      )}
    </article>
  );
}

function Disputes() {
  const [items, setItems] = useState<Dispute[] | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setItems(await request<Dispute[]>("/admin/disputes?status=open")); } catch (e) { setErr(fail(e)); } }, []);
  useEffect(() => { load(); }, [load]);

  async function resolve(id: number, status: "upheld" | "dismissed") {
    setErr("");
    try { await request(`/admin/disputes/${id}`, send("PATCH", { status, resolution: notes[id] ?? "" })); load(); } catch (e) { setErr(fail(e)); }
  }
  return (
    <div className="stack">
      {err && <p className="alert" role="alert">{err}</p>}
      {items?.length === 0 && <p className="muted">No open disputes.</p>}
      {items?.map((d) => (
        <article key={d.id} className="card stack">
          <div className="row" style={{ justifyContent: "space-between" }}><b className="mono">{d.identifier_value}</b><span className="muted">#{d.id} · {when(d.created_at)}</span></div>
          <p style={{ whiteSpace: "pre-wrap" }}>{d.message}</p>
          <p className="muted">Contact: {d.contact}</p>
          <input className="input" placeholder="Outcome shown publicly (min 5 characters)" value={notes[d.id] ?? ""} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} maxLength={500} />
          <div className="row">
            <button className="btn btn-primary" disabled={(notes[d.id] ?? "").trim().length < 5} onClick={() => resolve(d.id, "upheld")}>Upheld (listing was wrong)</button>
            <button className="btn" disabled={(notes[d.id] ?? "").trim().length < 5} onClick={() => resolve(d.id, "dismissed")}>Dismiss</button>
          </div>
        </article>
      ))}
      <p className="help muted">If you uphold a dispute, also reject or remove the wrong reports. Reports are only changed from the Reports tab.</p>
    </div>
  );
}

function Merge() {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Ident[]>([]);
  const [source, setSource] = useState<Ident | null>(null);
  const [target, setTarget] = useState<Ident | null>(null);
  const [msg, setMsg] = useState("");

  async function search(e: React.FormEvent) {
    e.preventDefault();
    try { setFound(await request<Ident[]>(`/admin/identifiers?q=${encodeURIComponent(q)}`)); } catch (er) { setMsg(fail(er)); }
  }
  async function merge() {
    if (!source || !target) return;
    try { await request("/admin/identifiers/merge", send("POST", { source_id: source.id, target_id: target.id })); setMsg(`Merged #${source.id} into #${target.id}.`); setSource(null); setTarget(null); setFound([]); } catch (er) { setMsg(fail(er)); }
  }
  return (
    <div className="stack">
      <form className="row" onSubmit={search}>
        <input className="input" style={{ flex: 1 }} placeholder="Search identifiers (2+ characters)" value={q} onChange={(e) => setQ(e.target.value)} minLength={2} required />
        <button className="btn">Search</button>
      </form>
      {msg && <p className="notice" role="status">{msg}</p>}
      {found.map((i) => (
        <div key={i.id} className="card row" style={{ justifyContent: "space-between" }}>
          <span><b className="mono">{i.value}</b> <span className="muted">#{i.id} · {i.type} · {i.report_count} reports · {i.status}</span></span>
          <span className="row"><button className="btn" onClick={() => setSource(i)}>Merge from</button><button className="btn" onClick={() => setTarget(i)}>Merge into</button></span>
        </div>
      ))}
      {(source || target) && (
        <div className="card stack">
          <p>From: <b className="mono">{source?.value ?? "—"}</b> → Into: <b className="mono">{target?.value ?? "—"}</b></p>
          <div><button className="btn btn-primary" disabled={!source || !target || source.id === target.id} onClick={merge}>Merge (cannot be undone)</button></div>
        </div>
      )}
    </div>
  );
}

function Log() {
  const [rows, setRows] = useState<LogRow[]>([]);
  useEffect(() => { request<LogRow[]>("/admin/moderation-log").then(setRows).catch(fail); }, []);
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="table">
        <thead><tr><th>When</th><th>Moderator</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>{when(r.created_at)}</td><td>{r.admin}</td><td>{r.action}</td><td>{r.target_type} #{r.target_id}</td><td>{r.reason}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const TABS = { reports: "Reports", disputes: "Disputes", merge: "Merge", log: "Audit log" } as const;

export default function AdminHome() {
  const [tab, setTab] = useState<keyof typeof TABS>("reports");
  async function logout() { await request("/admin/logout", { method: "POST" }).catch(() => {}); window.location.href = "/admin/login"; }
  return (
    <div className="wrap page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>Moderation</h1>
        <div className="row"><ThemeToggle label="Switch light or dark mode" /><button className="btn" onClick={logout}>Sign out</button></div>
      </div>
      <div className="tabs" role="tablist">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => (
          <button key={k} className="tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{TABS[k]}</button>
        ))}
      </div>
      {tab === "reports" && <Reports />}
      {tab === "disputes" && <Disputes />}
      {tab === "merge" && <Merge />}
      {tab === "log" && <Log />}
    </div>
  );
}
