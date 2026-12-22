"use client";

// Éléments communs au Suivi de production et aux rapports de GESTION (V10-04) : lecture de l'API,
// tableaux, cartes, drapeaux et feuille de style « sp ».
import { useCallback, useEffect, useState } from "react";

export const API = "/api/admin/suivi-production";
const FLAG_IMG = { FR: "fr", GB: "en", SA: "ar", CN: "zh", JP: "ja", KR: "ko" };
const DEC = { JPY: 0, KRW: 0, OMR: 3, KWD: 3 };
export const fmt = (minor, cur) => {
  if (minor == null) return "—";
  const d = DEC[cur] ?? 2;
  const s = String(minor).replace("-", "");
  const neg = String(minor).startsWith("-");
  const whole = d ? s.padStart(d + 1, "0").slice(0, -d) : s;
  const frac = d ? s.padStart(d + 1, "0").slice(-d) : "";
  return `${neg ? "−" : ""}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${frac ? `,${frac}` : ""} ${cur}`;
};
export const date = (v) => (v ? new Date(v).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");

export async function api(vue, params = {}) {
  const q = new URLSearchParams({ vue, ...params });
  const r = await fetch(`${API}?${q}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({ ok: false, error: "Réponse illisible." }));
  if (!j.ok) throw new Error(j.error || "Accès refusé.");
  return j.data;
}

export function useView(vue, params, deps = []) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(params || {});
  useEffect(() => {
    let alive = true;
    api(vue, JSON.parse(key))
      .then((data) => { if (alive) setState({ data, error: "", loading: false }); })
      .catch((e) => { if (alive) setState({ data: null, error: e.message, loading: false }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue, key, nonce, ...deps]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return [state, reload];
}

export function Section({ title, children, note }) {
  return (
    <section className="sp-sec">
      <h2 className="sp-h2">{title}</h2>
      {note && <p className="sp-note">{note}</p>}
      {children}
    </section>
  );
}

export function State({ s }) {
  if (s.loading && !s.data) return <p className="sp-muted">Chargement…</p>;
  if (s.error) return <p className="sp-err" role="alert">{s.error}</p>;
  return null;
}

export function Empty({ children }) {
  return <p className="sp-muted">{children}</p>;
}

export function Flag({ iso }) {
  if (!iso) return <span className="sp-flag sp-flag--txt" aria-hidden="true">—</span>;
  const img = FLAG_IMG[iso];
  return img
    // eslint-disable-next-line @next/next/no-img-element -- drapeau rond existant (14 px), même rendu que FlagLanguagePicker
    ? <span className="sp-flag"><img src={`/images/flags/${img}.png`} alt="" /></span>
    : <span className="sp-flag sp-flag--txt" title={iso}>{iso}</span>;
}

export function Card({ label, value, onClick, hint }) {
  return (
    <button type="button" className="sp-card" onClick={onClick} disabled={!onClick}>
      <span className="sp-card-v">{value}</span>
      <span className="sp-card-l">{label}</span>
      {hint && <span className="sp-card-h">{hint}</span>}
    </button>
  );
}

export function Table({ head, rows, empty = "Aucune donnée." }) {
  if (!rows?.length) return <Empty>{empty}</Empty>;
  return (
    <div className="sp-scroll" role="region" aria-label="Tableau" tabIndex={0}>
      <table className="sp-table">
        <thead><tr>{head.map((h, i) => <th key={`${i}-${h}`} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

export const CSS = `
.sp { min-height:100vh; background:#0a0a0a; color:#fff; padding:56px 16px 72px; font-family:var(--font-cormorant), Georgia, serif; }
.sp-head { text-align:center; margin-bottom:28px; }
.sp-kicker { color:rgba(244,199,124,.55); font-size:16px; letter-spacing:.45em; text-transform:uppercase; margin:0 0 12px; }
.sp-title { color:#fff; font-size:clamp(30px, 7vw, 52px); letter-spacing:.14em; font-weight:300; margin:0 0 8px; text-transform:uppercase; }
.sp-sub { color:rgba(244,199,124,.6); font-style:italic; margin:0; font-size:15px; }
.sp-retour { text-align:center; margin:0 0 22px; }
.sp-retour a { display:inline-flex; align-items:center; text-decoration:none; }
.sp-tabs { display:flex; flex-wrap:wrap; gap:6px; justify-content:center; max-width:1200px; margin:0 auto 26px; }
.sp-tab { min-height:44px; padding:0 14px; background:transparent; color:#fff; border:1px solid rgba(217,163,95,.25); font:inherit; font-size:15px; cursor:pointer; }
.sp-tab:hover { color:#fff; border-color:rgba(217,163,95,.6); }
.sp-tab.is-on { color:#000; background:#d9a35f; border-color:#d9a35f; }
.sp-main { max-width:1200px; margin:0 auto; }
.sp-sec { border-top:1px solid rgba(217,163,95,.18); padding:22px 0 26px; }
.sp-h2 { color:#fff; font-weight:400; font-size:22px; letter-spacing:.08em; margin:0 0 8px; text-transform:uppercase; }
.sp-h3 { color:#fff; font-weight:400; font-size:17px; letter-spacing:.06em; margin:22px 0 8px; }
.sp-note { color:rgba(244,199,124,.7); font-style:italic; font-size:14px; line-height:1.5; margin:0 0 14px; }
.sp-muted { color:#fff; font-style:italic; }
.sp-err { color:#f0907a; }
.sp-warn { color:#f4c77c; }
.sp-ok { color:#9fd49f; font-size:14px; }
.sp-lock ul { margin:8px 0 0; padding-inline-start:20px; }
.sp-lock { border:1px solid rgba(217,163,95,.45); background:#0d0d0d; color:#f4c77c; font-style:italic; font-size:14px; line-height:1.55; padding:12px 14px; margin:0 0 18px; }
.sp-small { font-size:12px; color:#fff; max-width:360px; overflow-wrap:anywhere; }
.sp-ltr { direction:ltr; unicode-bidi:isolate; font-variant-numeric:tabular-nums; }
.sp-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(170px, 1fr)); gap:10px; }
.sp-card { display:flex; flex-direction:column; gap:4px; text-align:left; padding:14px; background:#000; color:#fff; border:1px solid rgba(217,163,95,.28); font:inherit; cursor:pointer; min-height:92px; }
.sp-card:disabled { cursor:default; }
.sp-card:not(:disabled):hover { border-color:#d9a35f; }
.sp-card-v { font-size:24px; color:#fff; overflow-wrap:anywhere; }
.sp-card-l { font-size:14px; color:#f4c77c; letter-spacing:.04em; }
.sp-card-h { font-size:12px; color:#fff; font-style:italic; }
.sp-scroll { overflow-x:auto; border:1px solid rgba(217,163,95,.15); margin:0 0 12px; -webkit-overflow-scrolling:touch; }
.sp-table { width:100%; border-collapse:collapse; font-size:14px; }
.sp-table th { position:sticky; top:0; background:#111; color:#f4c77c; font-weight:400; text-align:left; padding:8px 10px; white-space:nowrap; border-bottom:1px solid rgba(217,163,95,.3); }
.sp-table td { padding:8px 10px; border-bottom:1px solid rgba(255,255,255,.06); vertical-align:top; color:#fff; background:#000; }
.sp-link { background:none; border:0; color:#f4c77c; font:inherit; cursor:pointer; text-decoration:underline; text-underline-offset:3px; min-height:32px; padding:0 2px; display:inline-flex; align-items:center; gap:6px; }
.sp-a { color:#f4c77c; }
.sp-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:10px 0; }
.sp-btn { min-height:44px; padding:0 16px; background:transparent; color:#f4c77c; border:1px solid rgba(217,163,95,.6); font:inherit; font-size:15px; cursor:pointer; }
.sp-btn:hover { color:#fff; border-color:#d9a35f; }
.sp-btn--main { background:#d9a35f; color:#000; border-color:#d9a35f; }
.sp-btn:disabled { opacity:.5; cursor:default; }
.sp-table .sp-btn, .sp-table .sp-link { white-space:nowrap; }
.sp-table td:nth-child(n) { overflow-wrap:normal; }
.sp-search { min-height:44px; padding:0 12px; background:#000; color:#fff; border:1px solid rgba(217,163,95,.35); font:inherit; flex:1 1 220px; }
.sp-form { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:12px 14px; padding:16px; margin:10px 0; border:1px solid rgba(217,163,95,.35); background:#0d0d0d; }
.sp-field { display:flex; flex-direction:column; gap:4px; font-size:14px; color:#fff; }
.sp-field.is-wide, .sp-actions.is-wide { grid-column:1 / -1; }
.sp-field .sp-req { font-weight:700; color:#fff; }
.sp-field input:not([type=checkbox]), .sp-field select, .sp-field textarea { min-height:44px; padding:6px 10px; background:#fff; color:#000; border:1px solid #d9a35f; font:inherit; font-size:15px; width:100%; box-sizing:border-box; }
.sp-field input[type=checkbox] { width:22px; height:22px; accent-color:#d9a35f; }
.sp-field small { color:#fff; font-style:italic; }
.sp-dl { display:grid; grid-template-columns:minmax(140px, 260px) 1fr; gap:6px 14px; margin:0 0 12px; }
.sp-dl dt { color:#f4c77c; }
.sp-dl dd { margin:0; color:#fff; background:#000; }
.sp-flag { display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; border-radius:9999px; overflow:hidden; border:1px solid rgba(217,163,95,.8); background:#000; vertical-align:middle; margin-inline-end:4px; }
.sp-flag img { width:100%; height:100%; object-fit:cover; border-radius:9999px; display:block; }
.sp-flag--txt { font-size:8px; color:#f4c77c; letter-spacing:0; font-family:Georgia, serif; }
@media (max-width: 600px) {
  .sp { padding:78px 10px 60px; }
  .sp-tab { flex:1 1 calc(50% - 6px); font-size:14px; line-height:1.25; padding:6px 8px; }
  .sp-dl { grid-template-columns:1fr; }
}
@media (max-width: 360px) {
  .sp-tab { flex:1 1 100%; }
  .sp-dl { grid-template-columns:1fr; }
}
`;
