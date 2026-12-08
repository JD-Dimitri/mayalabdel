"use client";
// Suppressions du module Gestion (V4, 08/12/2026).
//
//  - « Supprimer » : le serveur calcule d'abord le plan (dépendances,
//    conséquences) ; si un élément protège la donnée, la suppression est refusée
//    et la raison affichée ; sinon une confirmation explicite est demandée.
//  - « Tout supprimer » : comptage, conséquences, éléments protégés listés,
//    phrase exacte « je supprime tout » ET mot de passe administrateur, vérifiés
//    par le serveur. Les éléments protégés sont conservés.
// Toute suppression est journalisée dans l'historique (Administration → Historique).
import { useState } from "react";

const PHRASE = "je supprime tout";
export const KIND_LABELS = {
  site: ["point GPSGM", "points GPSGM"],
  observation: ["observation météo", "observations météo"],
  reading: ["relevé automatique", "relevés automatiques"],
  harvest: ["récolte", "récoltes"],
  variety: ["variété", "variétés"],
  fiche: ["fiche", "fiches"],
  document: ["analyse (PDF)", "analyses (PDF)"],
  image: ["image", "images"],
};

async function post(dataset, action, payload, extra = {}) {
  const res = await fetch("/api/admin/gestion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, action, payload, ...extra }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Opération refusée.");
  return data.result ?? data;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="pcms-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pcms-modal gm-del-modal">
        <div className="pcms-modal-head"><p className="pcms-section-title" style={{ margin: 0 }}>{title}</p><button type="button" className="pcms-modal-close" aria-label="Fermer" onClick={onClose}>×</button></div>
        <div className="pcms-code-scroll">{children}</div>
      </div>
    </div>
  );
}

/** Bouton « Supprimer » d'une ligne. ctx = { dataset, done(msg), fail(msg) }. */
export function DeleteButton({ kind, id, ctx, label = "Supprimer", className = "pcms-btn pcms-btn-danger gm-mini" }) {
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const open = async () => {
    setBusy(true); setErr("");
    try { setPlan(await post(ctx.dataset, "planDeletion", { kind, id })); } catch (e) { ctx.fail(e.message); }
    setBusy(false);
  };
  const confirm = async () => {
    setBusy(true); setErr("");
    try {
      const r = await post(ctx.dataset, "deleteItem", { kind, id });
      setPlan(null);
      ctx.done(`Supprimé : ${r.label}.`);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={open}>{label}</button>
      {plan && (
        <Modal title={`Supprimer — ${plan.label}`} onClose={() => setPlan(null)}>
          {plan.blockers.length > 0 ? (
            <>
              <p className="pcms-error" style={{ marginBottom: 10 }}>Suppression impossible pour le moment :</p>
              <ul className="gm-del-list">{plan.blockers.map((b) => <li key={b}>{b}</li>)}</ul>
              <div className="pcms-actions"><button type="button" className="pcms-btn" onClick={() => setPlan(null)}>Fermer</button></div>
            </>
          ) : (
            <>
              <p>Cette action est définitive. Seront supprimés :</p>
              <ul className="gm-del-list"><li>{KIND_LABELS[kind]?.[0]} « {plan.label} »</li>{plan.effects.map((e) => <li key={e}>{e}</li>)}</ul>
              {err && <p className="pcms-error">{err}</p>}
              <div className="pcms-actions">
                <button type="button" className="pcms-btn pcms-btn-danger" disabled={busy} onClick={confirm}>{busy ? "Suppression…" : "Confirmer la suppression"}</button>
                <button type="button" className="pcms-btn" onClick={() => setPlan(null)}>Annuler</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/** Bouton « Tout supprimer » d'une table. scope = "archived" pour les variétés archivées seulement. */
export function DeleteAllButton({ kind, ctx, scope, label = "Tout supprimer", disabled = false }) {
  const [plan, setPlan] = useState(null);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);
  const close = () => { setPlan(null); setPhrase(""); setPassword(""); setErr(""); setResult(null); };
  const open = async () => {
    setBusy(true);
    try { setPlan(await post(ctx.dataset, "planDeletion", { kind, all: true, scope })); } catch (e) { ctx.fail(e.message); }
    setBusy(false);
  };
  const ok = phrase.trim().toLowerCase() === PHRASE && password.length > 0 && plan?.deletable > 0;
  const confirm = async () => {
    setBusy(true); setErr("");
    try {
      const r = await post(ctx.dataset, "deleteAll", { kind, scope, phrase }, { password });
      setPassword("");
      setResult(r);
      ctx.done(`${r.deleted} ${KIND_LABELS[kind]?.[r.deleted > 1 ? 1 : 0]} supprimé(s)${r.blocked.length ? ` ; ${r.blocked.length} conservé(s) car protégé(s)` : ""}.`);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const [one, many] = KIND_LABELS[kind] || ["élément", "éléments"];
  const effects = plan ? [...new Set(plan.items.filter((x) => !x.blockers.length).flatMap((x) => x.effects))] : [];
  return (
    <>
      <button type="button" className="pcms-btn pcms-btn-danger gm-mini" disabled={busy || disabled} onClick={open}>{label}</button>
      {plan && (
        <Modal title={`Tout supprimer — ${many}${scope === "archived" ? " archivées" : ""}`} onClose={close}>
          {result ? (
            <>
              <p className="pcms-notice">{result.deleted} {result.deleted > 1 ? many : one} supprimé(s).</p>
              {result.blocked.length > 0 && <><p>Conservés (protégés) :</p><ul className="gm-del-list">{result.blocked.map((b) => <li key={b.label}><b>{b.label}</b> — {b.reasons.join(" ")}</li>)}</ul></>}
              <div className="pcms-actions"><button type="button" className="pcms-btn" onClick={close}>Fermer</button></div>
            </>
          ) : (
            <>
              <p><b>{plan.total}</b> {plan.total > 1 ? many : one} au total · <b>{plan.deletable}</b> supprimable(s) · <b>{plan.blocked.length}</b> protégé(s) (conservés).</p>
              {effects.length > 0 && <><p>Conséquences pour les éléments supprimés :</p><ul className="gm-del-list">{effects.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul></>}
              {plan.blocked.length > 0 && <><p>Éléments protégés, qui ne seront pas supprimés :</p><ul className="gm-del-list">{plan.blocked.slice(0, 30).map((b) => <li key={b.id}><b>{b.label}</b> — {b.blockers.join(" ")}</li>)}</ul></>}
              {plan.deletable > 0 ? (
                <>
                  <p className="pcms-error" style={{ margin: "12px 0 8px" }}>Action définitive. Pour confirmer, saisissez « {PHRASE} » puis votre mot de passe administrateur.</p>
                  <div className="pcms-form-grid">
                    <label className="pcms-field"><span className="pcms-label">Phrase de confirmation</span><input className="pcms-input" value={phrase} placeholder={PHRASE} autoComplete="off" onChange={(e) => setPhrase(e.target.value)} /></label>
                    <label className="pcms-field"><span className="pcms-label">Mot de passe administrateur</span><input className="pcms-input" type="password" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} /></label>
                  </div>
                  {err && <p className="pcms-error">{err}</p>}
                  <div className="pcms-actions">
                    <button type="button" className="pcms-btn pcms-btn-danger" disabled={!ok || busy} onClick={confirm}>{busy ? "Suppression…" : `Supprimer ${plan.deletable} ${plan.deletable > 1 ? many : one}`}</button>
                    <button type="button" className="pcms-btn" onClick={close}>Annuler</button>
                  </div>
                </>
              ) : <div className="pcms-actions"><button type="button" className="pcms-btn" onClick={close}>Fermer</button></div>}
            </>
          )}
        </Modal>
      )}
    </>
  );
}

export const deletionCss = `
  .gm-del-modal { width:min(720px,100%); }
  .gm-del-modal p { color:rgba(255,255,255,.85); }
  .gm-del-list { margin:6px 0 12px 20px; color:rgba(255,255,255,.8); display:grid; gap:4px; }
  .gm-del-list b { color:#f4c77c; font-weight:400; }
`;
