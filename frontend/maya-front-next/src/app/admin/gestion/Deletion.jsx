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
import { useMemo, useState } from "react";

const PHRASE = "je supprime tout";
export const KIND_LABELS = {
  spaceBlock: ["bloc client", "blocs client"],
  spaceImage: ["image client", "images client", "f"],
  site: ["point GPSGM", "points GPSGM"],
  observation: ["observation météo", "observations météo", "f"],
  reading: ["relevé automatique", "relevés automatiques"],
  harvest: ["récolte", "récoltes", "f"],
  variety: ["variété", "variétés", "f"],
  fiche: ["fiche", "fiches", "f"],
  document: ["analyse (PDF)", "analyses (PDF)", "f"],
  image: ["image", "images", "f"],
  series: ["série de codes", "séries de codes", "f"],
  instance: ["code produit", "codes produit"],
};
// Accord du participe : « 1 récolte sélectionnée », « 3 points sélectionnés ».
const agree = (kind, base, n) => `${base}${KIND_LABELS[kind]?.[2] === "f" ? "e" : ""}${n > 1 ? "s" : ""}`;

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

/** Remise à zéro volontaire de Gestion, distincte des suppressions protégées par rubrique. */
export function ResetInformationButton({ctx}) {
  const [plan,setPlan]=useState(null);
  const [phrase,setPhrase]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const close=()=>{if(!busy){setPlan(null);setPhrase("");setPassword("");setError("");}};
  const open=async()=>{setBusy(true);try{setPlan(await post(ctx.dataset,"planReset",{}));}catch(e){ctx.fail(e.message);}finally{setBusy(false);}};
  const confirm=async()=>{
    setBusy(true);setError("");
    try {const r=await post(ctx.dataset,"resetInformation",{phrase,revision:plan.revision},{password});setPlan(null);setPhrase("");setPassword("");ctx.done(`${r.deleted} informations supprimées. Gestion est vide. Une archive de restauration a été conservée.`);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  return <>
    <button type="button" className="pcms-btn gm-reset-information" disabled={busy} onClick={open}>Supprimer les informations</button>
    {plan && <Modal title="Remettre Gestion à zéro" onClose={close}>
      <p>Cette action retire toutes les informations de Gestion, y compris les codes déjà utilisés. Les accès clients associés seront fermés immédiatement.</p>
      <ul className="gm-del-list">{plan.items.filter(i=>i.count).map(i=><li key={i.key}>{i.label} : {i.count}</li>)}</ul>
      <p>Une archive de restauration est créée avant la suppression. Les paramètres, l’historique, les fichiers PDF et les images d’origine sont conservés. Les autres espaces d’administration ne sont pas effacés.</p>
      <div className="pcms-form-grid">
        <label className="pcms-field"><span className="pcms-label">Saisissez « supprimer les informations »</span><input className="pcms-input" autoComplete="off" value={phrase} onChange={e=>setPhrase(e.target.value)} /></label>
        <label className="pcms-field"><span className="pcms-label">Mot de passe administrateur</span><input type="password" className="pcms-input" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} /></label>
      </div>
      {error && <p className="pcms-error" role="alert">{error}</p>}
      <div className="pcms-actions"><button type="button" className="pcms-btn gm-reset-information" disabled={busy || phrase!=="supprimer les informations" || !password || !plan.total} onClick={confirm}>{busy?"Suppression…":"Confirmer la remise à zéro"}</button><button type="button" className="pcms-btn" disabled={busy} onClick={close}>Annuler</button></div>
    </Modal>}
  </>;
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
export function DeleteAllButton({ kind, ctx, scope, harvestId, seriesId, label = "Tout supprimer", disabled = false }) {
  const [plan, setPlan] = useState(null);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);
  const close = () => { setPlan(null); setPhrase(""); setPassword(""); setErr(""); setResult(null); };
  const open = async () => {
    setBusy(true);
    try { setPlan(await post(ctx.dataset, "planDeletion", { kind, all: true, scope, harvestId, seriesId })); } catch (e) { ctx.fail(e.message); }
    setBusy(false);
  };
  const ok = phrase.trim().toLowerCase() === PHRASE && password.length > 0 && plan?.deletable > 0;
  const confirm = async () => {
    setBusy(true); setErr("");
    try {
      const r = await post(ctx.dataset, "deleteAll", { kind, scope, harvestId, seriesId, phrase }, { password });
      setPassword("");
      setResult(r);
      ctx.done(`${r.deleted} ${KIND_LABELS[kind]?.[r.deleted > 1 ? 1 : 0]} ${agree(kind, "supprimé", r.deleted)}${r.blocked.length ? ` ; ${r.blocked.length} conservé(s) car protégé(s)` : ""}.`);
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
              {result.backup && <p className="pcms-hint">Sauvegarde vérifiée avant suppression : {result.backup}. Les fichiers supprimés (PDF, images) sont mis de côté dans data/sauvegardes-gestion/fichiers-supprimes.</p>}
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

/**
 * V5 §14 — sélection multiple d'une table : identifiants visibles → cases à cocher, compteur,
 * tout sélectionner / désélectionner. La sélection ignore les identifiants qui ont disparu.
 */
export function useSelection(ids) {
  const [raw, setRaw] = useState(() => new Set());
  const key = ids.join("|");
  const sel = useMemo(() => { const live = new Set(ids); return new Set([...raw].filter((x) => live.has(x))); }, [raw, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const allOn = ids.length > 0 && ids.every((id) => sel.has(id));
  return {
    sel, count: sel.size, ids: [...sel], allOn,
    has: (id) => sel.has(id),
    toggle: (id) => setRaw((o) => { const n = new Set([...o].filter((x) => ids.includes(x))); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    all: () => setRaw(new Set(ids)),
    none: () => setRaw(new Set()),
  };
}

/** Case « sélectionner cette ligne » (libellé accessible). */
export function RowCheck({ s, id, label }) {
  return <input type="checkbox" className="gm-rowcheck" aria-label={`Sélectionner ${label}`} checked={s.has(id)} onChange={() => s.toggle(id)} />;
}

/** Même sélection et mêmes contrôles pour chaque collection du tableau de bord. */
export function InformationCollections({snap,ctx}) {
  const collections=[['site',snap.harvestSites],['observation',snap.observations],['reading',snap.weatherReadings],['harvest',snap.harvests],['variety',snap.varieties],['fiche',snap.fiches],['document',snap.documents],['series',snap.series]];
  return <details className="gm-box"><summary className="pcms-section-title">Supprimer des informations par rubrique</summary>{collections.map(([kind,items])=><Collection key={kind} kind={kind} items={items || []} ctx={ctx} />)}</details>;
}
export function Collection({kind,items,ctx}) {
  const selection=useSelection(items.map(i=>i.id));
  return <details className="pcms-item"><summary>{KIND_LABELS[kind]?.[1]} ({items.length})</summary><SelectionBar kind={kind} s={selection} total={items.length} ctx={ctx} /><div className="gm-collection-list">{items.map(i=>{const label=i.name || (typeof i.title==='string'?i.title:i.title?.fr) || i.alt || i.commercialReference || i.date || (i.number?`Récolte ${i.number}`:i.id);return <div key={i.id} className="pcms-item-line"><label className="pcms-checkbox-label"><RowCheck s={selection} id={i.id} label={label}/><span>{label}</span></label><DeleteButton kind={kind} id={i.id} ctx={ctx}/></div>;})}</div></details>;
}

/** Barre de sélection : tout sélectionner, désélectionner, compteur, « Supprimer la sélection », « Tout supprimer ». */
export function SelectionBar({ kind, s, total, ctx, allProps, noAll = false, children }) {
  const [one, many] = KIND_LABELS[kind] || ["élément", "éléments"];
  return (
    <div className="gm-selbar" role="group" aria-label={`Sélection — ${many}`}>
      <label className="pcms-checkbox-label"><input type="checkbox" checked={s.allOn} disabled={!total} onChange={() => (s.allOn ? s.none() : s.all())} />Tout sélectionner</label>
      <button type="button" className="pcms-btn gm-mini" disabled={!s.count} onClick={s.none}>Désélectionner</button>
      <span className="gm-selcount" role="status">{s.count} {s.count > 1 ? many : one} {agree(kind, "sélectionné", s.count)} sur {total}</span>
      <DeleteSelectionButton kind={kind} ids={s.ids} ctx={{ ...ctx, done: (m) => { s.none(); ctx.done(m); } }} />
      {children}
      {total > 0 && !noAll && <DeleteAllButton kind={kind} ctx={ctx} {...(allProps || {})} />}
    </div>
  );
}

/** « Supprimer la sélection » : plan serveur (supprimables, protégés et raisons, conséquences) ; mot de passe au-delà d'un élément. */
export function DeleteSelectionButton({ kind, ids, ctx, label = "Supprimer la sélection" }) {
  const [plan, setPlan] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);
  const close = () => { setPlan(null); setPassword(""); setErr(""); setResult(null); };
  const open = async () => {
    setBusy(true);
    try { setPlan(await post(ctx.dataset, "planDeletion", { kind, ids })); } catch (e) { ctx.fail(e.message); }
    setBusy(false);
  };
  const needPw = ids.length > 1;
  const ok = plan?.deletable > 0 && (!needPw || password.length > 0);
  const confirm = async () => {
    setBusy(true); setErr("");
    try {
      const r = await post(ctx.dataset, "deleteMany", { kind, ids }, needPw ? { password } : {});
      setPassword(""); setResult(r);
      ctx.done(`${r.deleted} ${KIND_LABELS[kind]?.[r.deleted > 1 ? 1 : 0]} ${agree(kind, "supprimé", r.deleted)}${r.blocked.length ? ` ; ${r.blocked.length} conservé(s) car protégé(s)` : ""}.`);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const [one, many] = KIND_LABELS[kind] || ["élément", "éléments"];
  const ok_items = plan ? plan.items.filter((x) => !x.blockers.length) : [];
  const effects = [...new Set(ok_items.flatMap((x) => x.effects))];
  return (
    <>
      <button type="button" className="pcms-btn pcms-btn-danger gm-mini" disabled={busy || !ids.length} onClick={open}>{label}{ids.length ? ` (${ids.length})` : ""}</button>
      {plan && (
        <Modal title={`Supprimer la sélection — ${ids.length} ${ids.length > 1 ? many : one}`} onClose={close}>
          {result ? (
            <>
              <p className="pcms-notice">{result.deleted} {result.deleted > 1 ? many : one} supprimé(s).</p>
              {result.blocked.length > 0 && <><p>Conservés (protégés) :</p><ul className="gm-del-list">{result.blocked.map((b, i) => <li key={i}><b>{b.label}</b> — {b.reasons.join(" ")}</li>)}</ul></>}
              <div className="pcms-actions"><button type="button" className="pcms-btn" onClick={close}>Fermer</button></div>
            </>
          ) : (
            <>
              <p><b>{plan.deletable}</b> supprimable(s) · <b>{plan.blocked.length}</b> protégé(s), conservé(s).</p>
              {ok_items.length > 0 && <><p>Éléments supprimés :</p><ul className="gm-del-list">{ok_items.slice(0, 40).map((x) => <li key={x.id}>{x.label}</li>)}{ok_items.length > 40 && <li>… et {ok_items.length - 40} autre(s)</li>}</ul></>}
              {effects.length > 0 && <><p>Conséquences :</p><ul className="gm-del-list">{effects.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul></>}
              {plan.blocked.length > 0 && <><p>Dépendances bloquantes (à traiter d&apos;abord, élément par élément) :</p><ul className="gm-del-list">{plan.blocked.slice(0, 30).map((b) => <li key={b.id}><b>{b.label}</b> — {b.blockers.join(" ")}</li>)}</ul></>}
              {plan.deletable > 0 ? (
                <>
                  <p className="pcms-error" style={{ margin: "12px 0 8px" }}>Action définitive{needPw ? " : saisissez votre mot de passe administrateur pour confirmer." : "."}</p>
                  {needPw && <label className="pcms-field"><span className="pcms-label">Mot de passe administrateur</span><input className="pcms-input" type="password" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} /></label>}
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
  .gm-selbar { display:flex; flex-wrap:wrap; gap:8px 12px; align-items:center; margin:8px 0 10px; padding:8px 10px; border:1px solid rgba(217,163,95,.35); background:#000; }
  .gm-selcount { color:#fff; font-size:14px; }
  .gm-rowcheck { width:18px; height:18px; accent-color:#d9a35f; }
  .gm-del-modal { width:min(720px,100%); }
  .gm-del-modal p { color:rgba(255,255,255,.85); }
  .gm-del-list { margin:6px 0 12px 20px; color:rgba(255,255,255,.8); display:grid; gap:4px; }
  .gm-del-list b { color:#f4c77c; font-weight:400; }
`;
