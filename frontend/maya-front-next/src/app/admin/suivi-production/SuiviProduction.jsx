"use client";

// V9 §032-§070 — Suivi de production (Admin, français). Identité MAYALABDEL : fond noir, titres blancs,
// doré discret. Consultation : champs noirs à texte blanc ; modification : champs blancs à texte noir ;
// intitulés obligatoires en gras (§004). Toutes les règles métier sont appliquées par le serveur.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

const API = "/api/admin/suivi-production";
const TABS = [
  ["dashboard", "Tableau de bord"],
  ["stock", "Stocks"],
  ["reseau", "Collaborateurs, partenaires, clients"],
  ["demandes", "Demandes et pré-réservations"],
  ["commandes", "Réservations, commandes, paiements"],
  ["expeditions", "Expéditions, livraisons, retours"],
  ["international", "International et prévisions"],
  ["devises", "Devises et taux de change"],
  ["banques", "Paramètres bancaires"],
  ["parametres", "Paramètres et historique"],
];
const FLAG_IMG = { FR: "fr", GB: "en", SA: "ar", CN: "zh", JP: "ja", KR: "ko" };
const DEC = { JPY: 0, KRW: 0, OMR: 3, KWD: 3 };
const fmt = (minor, cur) => {
  if (minor == null) return "—";
  const d = DEC[cur] ?? 2;
  const s = String(minor).replace("-", "");
  const neg = String(minor).startsWith("-");
  const whole = d ? s.padStart(d + 1, "0").slice(0, -d) : s;
  const frac = d ? s.padStart(d + 1, "0").slice(-d) : "";
  return `${neg ? "−" : ""}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${frac ? `,${frac}` : ""} ${cur}`;
};
const date = (v) => (v ? new Date(v).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");

async function api(vue, params = {}) {
  const q = new URLSearchParams({ vue, ...params });
  const r = await fetch(`${API}?${q}`, { cache: "no-store" });
  const j = await r.json().catch(() => ({ ok: false, error: "Réponse illisible." }));
  if (!j.ok) throw new Error(j.error || "Accès refusé.");
  return j.data;
}

async function act(action, payload, password) {
  const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, payload, password }) });
  const j = await r.json().catch(() => ({ ok: false, error: "Réponse illisible." }));
  if (!j.ok) throw Object.assign(new Error(j.error || "Opération refusée."), { code: j.code, duplicates: j.duplicates });
  return j.data;
}

function useView(vue, params, deps = []) {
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
export default function SuiviProduction() {
  const [tab, setTab] = useState("dashboard");
  const [focus, setFocus] = useState(null);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);
  const go = (t, f = null) => { setTab(t); setFocus(f); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <div className="sp">
      <style>{CSS}</style>
      <header className="sp-head">
        <p className="sp-kicker">Administration</p>
        <h1 className="sp-title">Suivi de production</h1>
        <p className="sp-sub">Pilotage commercial et international — Maya l&apos;abdel® · Since 2007</p>
      </header>
      <p className="sp-retour"><Link className="sp-btn" href="/admin/gestion">← Retour Gestion</Link></p>
      <nav className="sp-tabs" aria-label="Rubriques du suivi de production">
        {TABS.map(([id, label]) => <button key={id} type="button" className={`sp-tab${tab === id ? " is-on" : ""}`} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>{label}</button>)}
      </nav>
      <main className="sp-main">
        <OperationsBanner tick={tick} go={go} />
        {tab === "dashboard" && <Dashboard go={go} tick={tick} />}
        {tab === "stock" && <Stock tick={tick} refresh={refresh} focus={focus} />}
        {tab === "reseau" && <Reseau tick={tick} refresh={refresh} />}
        {tab === "demandes" && <Demandes tick={tick} refresh={refresh} />}
        {tab === "commandes" && <Commandes tick={tick} refresh={refresh} focus={focus} />}
        {tab === "expeditions" && <Expeditions tick={tick} refresh={refresh} />}
        {tab === "international" && <International tick={tick} go={go} />}
        {tab === "devises" && <Devises tick={tick} refresh={refresh} />}
        {tab === "banques" && <Banques tick={tick} refresh={refresh} />}
        {tab === "parametres" && <Parametres tick={tick} refresh={refresh} />}
      </main>
    </div>
  );
}

/** Verrou des opérations commerciales : visible partout tant qu'il est fermé. */
function OperationsBanner({ tick, go }) {
  const [s] = useView("etat", {}, [tick]);
  if (!s.data || s.data.operationsOpen) return null;
  return (
    <p className="sp-lock" role="status">
      Mode préparation : les réservations, commandes, paiements, expéditions et corrections de stock sont fermés tant que les conditions d&apos;ouverture ne sont pas remplies.
      Consultation, fiches, devises, coordonnées bancaires, synchronisation et création d&apos;articles depuis la Gestion restent disponibles.{" "}
      <button type="button" className="sp-link" onClick={() => go("parametres")}>Paramètres</button>
    </p>
  );
}

// ── Éléments communs ───────────────────────────────────────────────────────────────────

function Section({ title, children, note }) {
  return (
    <section className="sp-sec">
      <h2 className="sp-h2">{title}</h2>
      {note && <p className="sp-note">{note}</p>}
      {children}
    </section>
  );
}

function State({ s }) {
  if (s.loading && !s.data) return <p className="sp-muted">Chargement…</p>;
  if (s.error) return <p className="sp-err" role="alert">{s.error}</p>;
  return null;
}

function Empty({ children }) {
  return <p className="sp-muted">{children}</p>;
}

/** Formulaire d'édition : champs blancs à texte noir, libellés obligatoires en gras. */
function EditForm({ fields, submit, label = "Enregistrer", onDone, stepUp = false, initial = {} }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const values = {};
    for (const f of fields) {
      if (f.type === "checkbox") values[f.name] = fd.get(f.name) === "on";
      else if (f.multiple) values[f.name] = String(fd.get(f.name) || "").split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
      else values[f.name] = String(fd.get(f.name) ?? "").trim();
    }
    setBusy(true); setMsg("");
    try {
      await submit(values, stepUp ? String(fd.get("__password") || "") : undefined);
      setMsg("Enregistré."); setOpen(false); onDone?.();
    } catch (err) {
      setMsg(err.message + (Array.isArray(err.duplicates) ? ` (${err.duplicates.map((d) => `${d.last_name} ${d.first_name || ""} ${d.email || ""}`).join(" ; ")})` : ""));
    } finally { setBusy(false); }
  }
  if (!open) return (
    <div className="sp-actions">
      <button type="button" className="sp-btn" onClick={() => { setOpen(true); setMsg(""); }}>{label}</button>
      {msg && <span className="sp-ok" role="status">{msg}</span>}
    </div>
  );
  return (
    <form className="sp-form" onSubmit={onSubmit}>
      {fields.map((f) => (
        <label key={f.name} className={`sp-field${f.wide ? " is-wide" : ""}`}>
          <span className={f.required ? "sp-req" : ""}>{f.label}{f.required ? " *" : ""}</span>
          {f.type === "select" ? (
            <select name={f.name} required={f.required} defaultValue={initial[f.name] ?? f.default ?? ""}>
              {!f.required && <option value="">—</option>}
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          ) : f.type === "textarea" ? (
            <textarea name={f.name} required={f.required} rows={3} defaultValue={initial[f.name] ?? ""} />
          ) : f.type === "checkbox" ? (
            <input type="checkbox" name={f.name} required={f.required} defaultChecked={!!initial[f.name]} />
          ) : (
            <input name={f.name} type={f.type || "text"} required={f.required} defaultValue={initial[f.name] ?? f.default ?? ""} placeholder={f.placeholder} inputMode={f.inputMode} step={f.step} min={f.min} />
          )}
          {f.help && <small>{f.help}</small>}
        </label>
      ))}
      {stepUp && (
        <label className="sp-field is-wide">
          <span className="sp-req">Mot de passe administrateur (opération sensible) *</span>
          <input name="__password" type="password" required autoComplete="current-password" />
        </label>
      )}
      <div className="sp-actions is-wide">
        <button type="submit" className="sp-btn sp-btn--main" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
        <button type="button" className="sp-btn" onClick={() => { setOpen(false); setMsg(""); }}>Annuler</button>
        {msg && <span className="sp-err" role="alert">{msg}</span>}
      </div>
    </form>
  );
}

function Flag({ iso }) {
  if (!iso) return <span className="sp-flag sp-flag--txt" aria-hidden="true">—</span>;
  const img = FLAG_IMG[iso];
  return img
    // eslint-disable-next-line @next/next/no-img-element -- drapeau rond existant (14 px), même rendu que FlagLanguagePicker
    ? <span className="sp-flag"><img src={`/images/flags/${img}.png`} alt="" /></span>
    : <span className="sp-flag sp-flag--txt" title={iso}>{iso}</span>;
}

function Card({ label, value, onClick, hint }) {
  return (
    <button type="button" className="sp-card" onClick={onClick} disabled={!onClick}>
      <span className="sp-card-v">{value}</span>
      <span className="sp-card-l">{label}</span>
      {hint && <span className="sp-card-h">{hint}</span>}
    </button>
  );
}

function Table({ head, rows, empty = "Aucune donnée." }) {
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

// ── Tableau de bord (§033) ─────────────────────────────────────────────────────────────

function Dashboard({ go, tick }) {
  const [s] = useView("dashboard", {}, [tick]);
  const d = s.data;
  return (
    <>
      <State s={s} />
      {d && (
        <>
          <Section title="Réseau international">
            <div className="sp-cards">
              <Card label="Collaborateurs" value={d.collaborators} onClick={() => go("reseau")} />
              <Card label="Partenaires" value={d.partners} onClick={() => go("reseau")} />
              <Card label="Clients" value={d.clients} onClick={() => go("reseau")} />
              <Card label="Pays" value={d.countries} onClick={() => go("international")} />
              <Card label="Clients en attente" value={d.waiting} onClick={() => go("demandes")} />
              <Card label="Coffrets pré-réservés" value={d.prereservations} onClick={() => go("demandes")} hint="production future, hors stock" />
            </div>
          </Section>
          <Section title="Coffrets" note="Réservés et commandés sont distincts ; à expédier, expédiés, en cours de livraison et livrés sont des sous-ensembles des commandés payés : ils ne s'additionnent pas.">
            <div className="sp-cards">
              <Card label="Demandés (réservés + commandés)" value={d.boxes.requested} onClick={() => go("commandes")} />
              <Card label="Réservés (non payés)" value={d.boxes.reserved} onClick={() => go("commandes", { status: "reservee" })} />
              <Card label="Commandés (payés)" value={d.boxes.paid} onClick={() => go("commandes", { status: "payee" })} />
              <Card label="Disponibles" value={d.available} onClick={() => go("stock")} />
              <Card label="À expédier (payés)" value={d.boxes.toShip} onClick={() => go("expeditions")} />
              <Card label="Expédiés" value={d.boxes.shipped} onClick={() => go("expeditions")} hint="dont livrés" />
              <Card label="En cours de livraison" value={d.boxes.inTransit} onClick={() => go("expeditions")} />
              <Card label="Livrés" value={d.boxes.delivered} onClick={() => go("expeditions")} />
            </div>
          </Section>
          <Section title="Montants" note="Jamais additionnés entre devises. Les équivalents EUR sont figés au taux de l'enregistrement.">
            <div className="sp-cards">
              <Card label="Montants attendus" value={d.amounts.expected.length ? d.amounts.expected.map((a) => fmt(a.minor, a.currency)).join(" · ") : "—"} onClick={() => go("commandes")} />
              <Card label="Montants reçus (nets)" value={d.amounts.received.length ? d.amounts.received.map((a) => `${fmt(a.net, a.currency)} (${a.method})`).join(" · ") : "—"} onClick={() => go("commandes", { status: "payee" })} />
              <Card label="Équivalent EUR reçu" value={fmt(d.amounts.eurEquivalent.minor, "EUR")} hint={d.amounts.eurEquivalent.missing ? `${d.amounts.eurEquivalent.missing} paiement(s) sans équivalent EUR` : ""} />
            </div>
          </Section>
        </>
      )}
    </>
  );
}

// ── Stocks (§042-§045) ─────────────────────────────────────────────────────────────────

function Stock({ tick, refresh }) {
  const [s] = useView("stock", {}, [tick]);
  const [detail, setDetail] = useState(null);
  return (
    <>
      <GestionLink tick={tick} refresh={refresh} />
      <Section title="Stock centralisé" note="Disponible = commercialisable − réservés − vendus. Une pièce vendue non expédiée reste physiquement présente. Seule l'administration modifie le stock.">
        <State s={s} />
        {s.data && (
          <Table head={["Article", "Composition (bocaux de la Gestion)", "Millésime", "Lot", "Prix", "Commercialisable", "Réservés", "Vendus", "Disponibles", "À expédier", "Expédiés", "Livrés", "Pertes", "Quarantaine", ""]}
            empty="Aucun article en stock. Les articles se créent ci-dessus, à partir des récoltes publiées de la Gestion."
            rows={s.data.map((i) => (
              <tr key={i.id}>
                <td>{i.varietyLabel}{i.source !== "gestion" && <span className="sp-warn sp-small"> (ancien article sans lien Gestion)</span>}</td>
                <td className="sp-small">{i.composition?.length ? i.composition.map((c) => `${c.jarsPerUnit} × ${c.label}`).join(" + ") : "—"}</td><td>{i.vintage || "—"}</td><td>{i.lotRef || "—"}</td><td>{i.unitPriceMinor == null ? "non fixé" : fmt(i.unitPriceMinor, "EUR")}</td>
                <td>{i.total}</td>
                <td><button type="button" className="sp-link" onClick={() => setDetail({ item: i, statut: "reserves" })}>{i.reserved}</button></td>
                <td><button type="button" className="sp-link" onClick={() => setDetail({ item: i, statut: "vendus" })}>{i.sold}</button></td>
                <td><button type="button" className="sp-link" onClick={() => setDetail({ item: i, statut: "disponibles" })}>{i.available}</button></td>
                <td>{i.toShip}</td><td>{i.shipped}</td><td>{i.delivered}</td><td>{i.lost}</td><td>{i.quarantine}</td>
                <td><button type="button" className="sp-link" onClick={() => setDetail({ item: i, statut: "journal" })}>Journal</button></td>
              </tr>
            ))} />
        )}
      </Section>
      {detail && <StockDetail detail={detail} close={() => setDetail(null)} refresh={refresh} tick={tick} />}
    </>
  );
}

/** V9-03 — liaison Gestion → stock : lots (lignes de récolte), bocaux engagés, anomalies, création. */
function GestionLink({ tick, refresh }) {
  const [g, reload] = useView("gestion", {}, [tick]);
  const [msg, setMsg] = useState("");
  const d = g.data;
  const lotOptions = (d?.lots || []).filter((l) => l.status === "actif" && l.jarsFree > 0).map((l) => [l.lineId, `${l.varietyName} ${l.year || ""} R${l.harvestNumber || "?"} — ${l.jarsFree} bocal(aux) libre(s)`]);
  const STATUS = { actif: "publiée", non_publie: "fiche non publiée", retire: "retirée de la Gestion" };
  return (
    <Section title="Liaison avec la Gestion" note="La Gestion est la source de vérité des bocaux produits ; le Suivi de production, celle des mouvements commerciaux. Seules les récoltes dont la fiche est publiée sont commercialisables. Un coffret ou une collection se compose de bocaux, selon la composition saisie ici.">
      <State s={g} />
      {d && (
        <>
          <div className="sp-actions">
            <button type="button" className="sp-btn" onClick={async () => { setMsg("Synchronisation…"); try { const r = await act("gestion.sync", {}); setMsg(`Synchronisée : ${r.created} nouvelle(s) ligne(s), ${r.updated} modifiée(s), ${r.retired} retirée(s), ${r.openAnomalies} anomalie(s) ouverte(s).`); reload(); refresh(); } catch (e) { setMsg(e.message); } }}>Synchroniser maintenant</button>
            <span className="sp-small">{d.lastSuccess ? `Dernière synchronisation réussie : ${date(d.lastSuccess.finished_at)}` : "Jamais synchronisée"}{d.lastRun && d.lastRun.status !== "reussie" ? ` · dernière exécution : ${d.lastRun.status}` : ""}</span>
            {msg && <span className="sp-ok" role="status">{msg}</span>}
          </div>
          {d.anomalies.length > 0 && (
            <div className="sp-lock" role="alert">
              <strong>Anomalies de cohérence ({d.anomalies.length})</strong> — aucun article n&apos;est modifié automatiquement :
              <ul>{d.anomalies.map((a) => <li key={a.id}>{a.detail} <span className="sp-small">({date(a.at)})</span></li>)}</ul>
            </div>
          )}
          <Table head={["Variété", "Nom scientifique", "Récolte", "Bocaux produits (Gestion)", "Bocaux engagés", "Bocaux libres", "Fiche", "Codes"]}
            empty="Aucune ligne de récolte dans la Gestion."
            rows={d.lots.map((l) => (
              <tr key={l.lineId}><td>{l.varietyName}</td><td><em>{l.scientificName || "—"}</em></td><td>{l.year || "—"} R{l.harvestNumber || "?"}</td>
                <td>{l.jarsProduced}</td><td>{l.jarsCommitted}</td><td className={l.jarsFree < 0 ? "sp-err" : ""}>{l.jarsFree}</td>
                <td className={l.status === "actif" ? "" : "sp-warn"}>{STATUS[l.status]}</td><td>{l.codesDefinitive ? "définitifs" : "—"}</td></tr>
            ))} />
          <EditForm label="Créer un article depuis la Gestion" onDone={() => { reload(); refresh(); }} submit={(v) => act("stock.createFromGestion", {
            label: v.label, collection: v.collection, unit: v.unit, total: v.total, unitPrice: v.unitPrice, lotRef: v.lotRef,
            compositions: [1, 2, 3, 4].map((n) => ({ lineId: v[`line${n}`], jarsPerUnit: v[`jars${n}`] })).filter((c) => c.lineId),
          })} fields={[
            { name: "label", label: "Nom de l'article", help: "facultatif pour un seul miel (nom de la variété repris)", wide: true },
            { name: "unit", label: "Unité vendue", required: true, type: "select", options: [["coffret", "Coffret"], ["collection", "Collection"], ["bocal", "Bocal seul"]] },
            { name: "collection", label: "Collection" }, { name: "lotRef", label: "Référence de lot commercial" },
            { name: "line1", label: "Miel 1 (ligne de récolte)", required: true, type: "select", options: lotOptions }, { name: "jars1", label: "Bocaux du miel 1 par unité", required: true, type: "number", min: 1, step: 1, default: 1 },
            { name: "line2", label: "Miel 2 (facultatif)", type: "select", options: lotOptions }, { name: "jars2", label: "Bocaux du miel 2 par unité", type: "number", min: 1, step: 1 },
            { name: "line3", label: "Miel 3 (facultatif)", type: "select", options: lotOptions }, { name: "jars3", label: "Bocaux du miel 3 par unité", type: "number", min: 1, step: 1 },
            { name: "line4", label: "Miel 4 (facultatif)", type: "select", options: lotOptions }, { name: "jars4", label: "Bocaux du miel 4 par unité", type: "number", min: 1, step: 1 },
            { name: "total", label: "Unités à assembler", required: true, type: "number", min: 1, step: 1, help: "contrôlé contre les bocaux libres de chaque ligne" },
            { name: "unitPrice", label: "Prix de référence (EUR)", inputMode: "decimal", placeholder: "ex. 250.00", help: "laisser vide tant que le prix n'est pas validé" },
          ]} />
        </>
      )}
    </Section>
  );
}

function StockDetail({ detail, close, refresh, tick }) {
  const { item, statut } = detail;
  const isList = statut === "reserves" || statut === "vendus";
  const [s] = useView(isList ? "stock-detail" : "mouvements", isList ? { item: item.id, statut } : { item: item.id }, [tick]);
  const title = { reserves: "Réservés (non payés)", vendus: "Vendus (payés)", disponibles: "Disponibles", journal: "Journal des mouvements" }[statut];
  return (
    <Section title={`${item.varietyLabel} — ${title}`}>
      <div className="sp-actions"><button type="button" className="sp-btn" onClick={close}>Fermer</button></div>
      {statut === "disponibles" && (
        <>
          <dl className="sp-dl">
            <dt>Miel</dt><dd>{item.varietyLabel}</dd><dt>Millésime</dt><dd>{item.vintage || "—"}</dd><dt>Récolte</dt><dd>{item.harvestRef || "—"}</dd>
            <dt>Lot</dt><dd>{item.lotRef || "—"}</dd><dt>Quantité disponible</dt><dd>{item.available} {item.unit}(s)</dd>
          </dl>
          <EditForm label="Déclarer une perte" onDone={() => { refresh(); close(); }} submit={(v) => act("stock.loss", { itemId: item.id, ...v })} fields={[{ name: "qty", label: "Quantité", required: true, type: "number", min: 1, step: 1 }, { name: "reason", label: "Motif", required: true, wide: true }]} />
          <EditForm label="Corriger l'inventaire" onDone={() => { refresh(); close(); }} submit={(v) => act("stock.correct", { itemId: item.id, ...v })} fields={[{ name: "delta", label: "Variation (+ ou −)", required: true, type: "number", step: 1 }, { name: "reason", label: "Motif", required: true, wide: true }]} />
        </>
      )}
      {isList && <State s={s} />}
      {isList && s.data && (
        <Table head={["Pays", "Client", "Quantité", "E-mail", "Adresse d'expédition", "Collaborateur / partenaire", "Date", statut === "vendus" ? "Expédiés / livrés" : "Paiement", "Commande"]}
          rows={s.data.map((r) => (
            <tr key={r.line_id}>
              <td><Flag iso={r.destination_country || r.country} /> {r.destination_country || r.country || "—"}</td>
              <td>{r.last_name} {r.first_name}</td><td>{r.qty}</td><td>{r.email || "—"}</td><td>{r.shipping_address || "—"}</td>
              <td>{r.actor_name ? `${r.actor_name} (${r.actor_kind})` : "direct"}</td><td>{date(r.created_at)}</td>
              <td>{statut === "vendus" ? `${r.shipped_qty} / ${r.delivered_qty}` : r.declarations ? "virement signalé (à vérifier)" : r.instruction_status ? `instructions ${r.instruction_status}` : "en attente"}</td>
              <td>{r.ref}</td>
            </tr>
          ))} />
      )}
      {statut === "journal" && <State s={s} />}
      {statut === "journal" && s.data && (
        <Table head={["Date", "Type", "Quantité", "Référence", "Motif", "Auteur", "Avant (disp.)", "Après (disp.)"]}
          rows={s.data.map((m) => <tr key={m.id}><td>{date(m.at)}</td><td>{m.type}</td><td>{m.qty}</td><td>{m.reference || "—"}</td><td>{m.reason || "—"}</td><td>{m.actor}</td><td>{m.before.available}</td><td>{m.after.available}</td></tr>)} />
      )}
    </Section>
  );
}

// ── Réseau : collaborateurs, partenaires, clients (§035-§037) ──────────────────────────

function Reseau({ tick, refresh }) {
  const [actors] = useView("acteurs", {}, [tick]);
  const [clients] = useView("clients", {}, [tick]);
  const actorOptions = useMemo(() => (actors.data || []).map((a) => [a.id, `${a.last_name} ${a.first_name} (${a.kind})`]), [actors.data]);
  return (
    <>
      <Section title="Collaborateurs et partenaires" note="Chaque collaborateur ou partenaire dispose de son propre portefeuille ; il ne peut ni modifier le stock, ni confirmer un paiement, ni gérer les expéditions.">
        <State s={actors} />
        {actors.data && <Table head={["Catégorie", "Nom", "E-mail", "Téléphone", "Pays", "Ville", "Langue", "Statut"]} empty="Aucun collaborateur ni partenaire."
          rows={actors.data.map((a) => <tr key={a.id}><td>{a.kind}</td><td>{a.last_name} {a.first_name}</td><td>{a.email || "—"}</td><td>{a.phone || "—"}</td><td><Flag iso={a.country} /> {a.country || "—"}</td><td>{a.city || "—"}</td><td>{a.lang}</td><td>{a.status}</td></tr>)} />}
        <EditForm label="Ajouter un collaborateur ou un partenaire" onDone={refresh} submit={(v) => act("actor.create", v)} fields={[
          { name: "kind", label: "Catégorie", required: true, type: "select", options: [["collaborateur", "Collaborateur"], ["partenaire", "Partenaire"]] },
          { name: "lastName", label: "Nom", required: true }, { name: "firstName", label: "Prénom" }, { name: "email", label: "E-mail", type: "email" }, { name: "phone", label: "Téléphone (E.164)", placeholder: "+81…" },
          { name: "country", label: "Pays (ISO, ex. JP)" }, { name: "city", label: "Ville" }, { name: "shippingAddress", label: "Adresse d'expédition", type: "textarea", wide: true },
          { name: "lang", label: "Langue", type: "select", required: true, options: [["fr", "Français"], ["en", "English"], ["ar", "العربية"], ["zh", "中文"], ["ja", "日本語"], ["ko", "한국어"]] },
        ]} />
      </Section>
      <Section title="Clients" note="Un client peut avoir plusieurs commandes, collections et coffrets. Les doublons probables sont signalés avant création.">
        <State s={clients} />
        {clients.data && <Table head={["Catégorie", "Nom", "E-mail", "Téléphone", "Pays", "Ville", "Rattachement", "Commandes", "Créé le"]} empty="Aucun client."
          rows={clients.data.map((c) => <tr key={c.id}><td>{c.category}</td><td>{c.last_name} {c.first_name}</td><td>{c.email || "—"}</td><td>{c.phone || "—"}</td><td><Flag iso={c.country} /> {c.country || "—"}</td><td>{c.city || "—"}</td><td>{c.actor_name ? `${c.actor_name} (${c.actor_kind})` : "direct"}</td><td>{c.orders}</td><td>{date(c.created_at)}</td></tr>)} />}
        <EditForm label="Ajouter un client" onDone={refresh} submit={(v) => act("client.create", v)} fields={[
          { name: "category", label: "Catégorie", required: true, type: "select", options: [["direct", "Client direct"], ["vip", "Client VIP"], ["collaborateur", "Client d'un collaborateur"], ["partenaire", "Client d'un partenaire"]] },
          { name: "ownerActorId", label: "Collaborateur ou partenaire", type: "select", options: actorOptions, help: "obligatoire pour un client de collaborateur ou de partenaire" },
          { name: "lastName", label: "Nom", required: true }, { name: "firstName", label: "Prénom" }, { name: "email", label: "E-mail", type: "email" }, { name: "phone", label: "Téléphone (E.164)" },
          { name: "country", label: "Pays de résidence (ISO)" }, { name: "city", label: "Ville" }, { name: "shippingAddress", label: "Adresse d'expédition", type: "textarea", wide: true },
          { name: "lang", label: "Langue préférée", type: "select", required: true, options: [["fr", "Français"], ["en", "English"], ["ar", "العربية"], ["zh", "中文"], ["ja", "日本語"], ["ko", "한국어"]] },
          { name: "acceptDuplicate", label: "Homonyme vérifié : créer quand même", type: "checkbox" },
          { name: "notes", label: "Observations", type: "textarea", wide: true },
        ]} />
      </Section>
      <Comptes tick={tick} refresh={refresh} actors={actors.data || []} clients={clients.data || []} />
    </>
  );
}

// ── Comptes individuels (§071-§079) ─────────────────────────────────────────────────────

function Comptes({ tick, refresh, actors, clients }) {
  const [s] = useView("comptes", {}, [tick]);
  const d = s.data;
  const holders = [
    ...actors.map((a) => [`${a.kind}|${a.id}`, `${a.last_name} ${a.first_name} (${a.kind})${a.email ? "" : " — sans e-mail"}`]),
    ...clients.map((c) => [`client|${c.id}`, `${c.last_name} ${c.first_name} (client)${c.email ? "" : " — sans e-mail"}`]),
  ];
  const STATUS = { invite: "Invité", actif: "Actif", bloque: "Bloqué" };
  return (
    <Section title="Comptes individuels" note="Chaque personne choisit son propre mot de passe, puis confirme chaque connexion par un code envoyé à son adresse. Admin ne connaît jamais les mots de passe. L'accès à un coffret par code produit n'est pas concerné.">
      <State s={s} />
      {d && (
        <>
          <dl className="sp-dl">
            <dt>Espaces individuels</dt><dd>{d.open ? "Ouverts" : "Fermés (aucune connexion possible)"}</dd>
            <dt>Envoi d&apos;e-mails</dt><dd>{d.mailReady ? "Configuré" : "Non configuré"}</dd>
            <dt>Adresses</dt><dd>/acces-collaborateur ; /acces-partenaire ; /acces-espace-client</dd>
          </dl>
          <EditForm key={String(d.open)} label={d.open ? "Fermer les espaces individuels" : "Ouvrir les espaces individuels"} stepUp onDone={refresh} submit={(_v, password) => act("accounts.open", { value: !d.open }, password)} fields={[{ name: "confirm", label: d.open ? "Je confirme la fermeture (toutes les sessions sont déconnectées)" : "Je confirme l'ouverture des pages de connexion", required: true, type: "checkbox", wide: true }]} />
          <Table head={["Titulaire", "Catégorie", "E-mail", "Statut", "Dernière connexion", "Sessions", ""]} empty="Aucun compte."
            rows={d.accounts.map((a) => (
              <tr key={a.id}><td>{a.holder}</td><td>{a.role}</td><td>{a.email}</td><td>{STATUS[a.status]}</td><td>{date(a.last_login_at)}</td><td>{a.sessions}</td>
                <td>
                  <EditForm label={a.status === "bloque" ? "Débloquer" : "Bloquer"} stepUp onDone={refresh} submit={(_v, password) => act("account.block", { accountId: a.id, blocked: a.status !== "bloque" }, password)} fields={[]} />
                  {a.sessions > 0 && <EditForm label="Déconnecter" onDone={refresh} submit={() => act("account.revoke", { accountId: a.id })} fields={[]} />}
                </td></tr>
            ))} />
          {d.open && <EditForm label="Inviter une personne" stepUp onDone={refresh} submit={(v, password) => { const [role, subjectId] = v.holder.split("|"); return act("account.invite", { role, subjectId }, password); }} fields={[{ name: "holder", label: "Titulaire", required: true, type: "select", options: holders, help: "lien d'activation envoyé à l'adresse de la fiche, valable 72 h ; inviter de nouveau annule l'ancien lien" }]} />}
        </>
      )}
    </Section>
  );
}

// ── Demandes futures et pré-réservations (§039-§040) ───────────────────────────────────

function Demandes({ tick, refresh }) {
  const [wait] = useView("attente", {}, [tick]);
  const [pre] = useView("prereservations", {}, [tick]);
  const [clients] = useView("clients", {}, [tick]);
  const [stock] = useView("stock", {}, [tick]);
  const clientOptions = (clients.data || []).map((c) => [c.id, `${c.last_name} ${c.first_name} (${c.country || "—"})`]);
  const stockOptions = (stock.data || []).map((i) => [i.id, `${i.varietyLabel} ${i.vintage} ${i.lotRef} — ${i.available} disp.`]);
  return (
    <>
      <Section title="Clients en attente (récoltes futures)" note="Une demande future n'est pas une réservation sur un stock réel.">
        <State s={wait} />
        {wait.data && <Table head={["Client", "Pays", "Variété", "Collection", "Quantité", "Période", "Statut", "Observations"]} empty="Aucune demande future."
          rows={wait.data.map((w) => <tr key={w.id}><td>{w.last_name} {w.first_name}</td><td>{w.country || "—"}</td><td>{w.variety_label || "—"}</td><td>{w.collection || "—"}</td><td>{w.qty}</td><td>{w.period || "—"}</td><td>{w.status}</td><td>{w.notes || "—"}</td></tr>)} />}
        <EditForm label="Enregistrer une demande future" onDone={refresh} submit={(v) => act("waitlist.add", v)} fields={[
          { name: "clientId", label: "Client", required: true, type: "select", options: clientOptions }, { name: "varietyKey", label: "Variété recherchée" }, { name: "collection", label: "Collection recherchée" },
          { name: "qty", label: "Quantité souhaitée", required: true, type: "number", min: 1, step: 1 }, { name: "period", label: "Période" }, { name: "country", label: "Pays (ISO)" }, { name: "notes", label: "Observations", type: "textarea", wide: true },
        ]} />
      </Section>
      <Section title="Pré-réservations" note="Production future ou non disponible : aucun stock créé, aucune quantité garantie, jamais payée automatiquement.">
        <State s={pre} />
        {pre.data && <Table head={["Client", "Pays", "Variété", "Millésime", "Quantité", "Période", "Statut", "Créée le", ""]} empty="Aucune pré-réservation."
          rows={pre.data.map((p) => (
            <tr key={p.id}><td>{p.last_name} {p.first_name}</td><td>{p.country || "—"}</td><td>{p.variety_label}</td><td>{p.vintage || "—"}</td><td>{p.qty}</td><td>{p.period || "—"}</td><td>{p.status}</td><td>{date(p.created_at)}</td>
              <td>{p.status === "ouverte" && <EditForm label="Convertir en réservation" onDone={refresh} submit={(v) => act("prereservation.convert", { id: p.id, ...v })} fields={[{ name: "stockItemId", label: "Article de stock", required: true, type: "select", options: stockOptions }, { name: "qty", label: "Quantité", required: true, type: "number", min: 1, step: 1, default: p.qty }]} />}</td></tr>
          ))} />}
        <EditForm label="Enregistrer une pré-réservation" onDone={refresh} submit={(v) => act("prereservation.add", v)} fields={[
          { name: "clientId", label: "Client", required: true, type: "select", options: clientOptions }, { name: "varietyKey", label: "Variété", required: true }, { name: "collection", label: "Collection" }, { name: "vintage", label: "Millésime" },
          { name: "qty", label: "Quantité", required: true, type: "number", min: 1, step: 1 }, { name: "period", label: "Période" }, { name: "notes", label: "Observations", type: "textarea", wide: true },
        ]} />
      </Section>
    </>
  );
}

// ── Réservations, commandes et paiements (§034, §052-§067) ─────────────────────────────

function Commandes({ tick, refresh, focus }) {
  const [orders] = useView("commandes", {}, [tick]);
  const [clients] = useView("clients", {}, [tick]);
  const [stock] = useView("stock", {}, [tick]);
  const [open, setOpen] = useState(null);
  const status = focus?.status;
  const list = (orders.data || []).filter((o) => !status || o.status === status);
  return (
    <>
      <Section title={status === "payee" ? "Commandes (payées)" : status === "reservee" ? "Réservations (non payées)" : "Réservations et commandes"} note="Une demande de paiement ou une déclaration de virement ne constitue pas un paiement confirmé.">
        <State s={orders} />
        {orders.data && <Table head={["Référence", "Statut", "Client", "Pays", "Rattachement", "Coffrets", "Montant (EUR)", "Créée le", ""]} empty="Aucune commande."
          rows={list.map((o) => (
            <tr key={o.id}><td>{o.ref}</td><td>{o.status === "reservee" ? "RÉSERVÉE (NON PAYÉE)" : o.status === "payee" ? "COMMANDÉE (PAYÉE)" : "ANNULÉE"}</td><td>{o.last_name} {o.first_name}</td>
              <td><Flag iso={o.destination_country || o.client_country} /> {o.destination_country || o.client_country || "—"}</td><td>{o.actor_name || "direct"}</td><td>{o.qty}</td><td>{fmt(o.total_ref_minor, "EUR")}</td><td>{date(o.created_at)}</td>
              <td><button type="button" className="sp-link" onClick={() => setOpen(o.id)}>Ouvrir</button></td></tr>
          ))} />}
        <EditForm label="Nouvelle réservation" onDone={refresh} submit={(v) => act("order.reserve", { clientId: v.clientId, destinationCountry: v.destinationCountry, notes: v.notes, lines: [{ stockItemId: v.stockItemId, qty: v.qty }] })} fields={[
          { name: "clientId", label: "Client", required: true, type: "select", options: (clients.data || []).map((c) => [c.id, `${c.last_name} ${c.first_name} (${c.country || "—"})`]) },
          { name: "stockItemId", label: "Article", required: true, type: "select", options: (stock.data || []).map((i) => [i.id, `${i.varietyLabel} ${i.vintage} ${i.lotRef} — ${i.available} disp.`]) },
          { name: "qty", label: "Quantité", required: true, type: "number", min: 1, step: 1 }, { name: "destinationCountry", label: "Pays de destination (ISO)" }, { name: "notes", label: "Observations", type: "textarea", wide: true },
        ]} />
      </Section>
      {open && <Commande id={open} close={() => setOpen(null)} refresh={refresh} tick={tick} />}
    </>
  );
}

function Commande({ id, close, refresh, tick }) {
  const [s, reload] = useView("commande", { id }, [tick]);
  const [devises] = useView("parametres", {}, [tick]);
  const o = s.data;
  const done = () => { reload(); refresh(); };
  return (
    <Section title={o ? `Commande ${o.ref}` : "Commande"}>
      <div className="sp-actions"><button type="button" className="sp-btn" onClick={close}>Fermer</button></div>
      <State s={s} />
      {o && (
        <>
          <Table head={["Variété", "Millésime", "Lot", "Quantité", "Prix unitaire", "Expédiés", "Livrés", "Retournés / annulés"]}
            rows={o.lines.map((l) => <tr key={l.id}><td>{l.variety_label}</td><td>{l.vintage || "—"}</td><td>{l.lot_ref || "—"}</td><td>{l.qty}</td><td>{fmt(l.unit_price_minor, "EUR")}</td><td>{l.shipped_qty}</td><td>{l.delivered_qty}</td><td>{l.returned_qty}</td></tr>)} />
          <h3 className="sp-h3">Instructions de virement</h3>
          <Table head={["Référence de virement", "Montant demandé", "Taux figé", "Date du taux", "Fournisseur", "Générées le", "Expirent le", "Statut"]} empty="Aucune instruction générée."
            rows={o.instructions.map((i) => <tr key={i.id}><td className="sp-ltr">{i.transfer_ref}</td><td>{fmt(i.pay_amount_minor, i.pay_currency)}</td><td>{i.rate}</td><td>{i.rate_date}</td><td>{i.rate_provider}</td><td>{date(i.generated_at)}</td><td>{date(i.expires_at)}</td><td>{new Date(i.expires_at) < new Date() && i.status === "active" ? "expirée" : i.status}</td></tr>)} />
          {o.status === "reservee" && (
            <EditForm label="Générer les instructions de virement" onDone={done} submit={(v) => act("instructions.generate", { orderId: o.id, currency: v.currency })} fields={[
              { name: "currency", label: "Devise de paiement", required: true, type: "select", options: (devises.data?.acceptedCurrencies || ["EUR"]).map((c) => [c, c]) },
            ]} />
          )}
          <h3 className="sp-h3">Déclarations et paiements</h3>
          {o.declarations.length > 0 && <p className="sp-note">{o.declarations.length} virement(s) signalé(s) par le client — à vérifier sur le relevé bancaire.</p>}
          <Table head={["Mode", "Attendu", "Reçu", "Frais", "Net", "Écart", "Équivalent EUR", "Reçu le", "Référence bancaire", "Statut", ""]} empty="Aucun paiement enregistré."
            rows={o.payments.map((p) => (
              <tr key={p.id}><td>{p.method}</td><td>{fmt(p.expected_minor, p.expected_currency)}</td><td>{fmt(p.received_minor, p.received_currency)}</td><td>{fmt(p.fees_minor, p.received_currency)}</td><td>{fmt(p.net_minor, p.received_currency)}</td>
                <td className={p.received_currency !== p.expected_currency || p.gap_minor < 0 ? "sp-err" : ""}>{p.received_currency !== p.expected_currency ? "devise différente" : fmt(p.gap_minor, p.expected_currency)}</td>
                <td>{fmt(p.eur_equivalent_minor, "EUR")}</td><td>{p.received_at}</td><td>{p.bank_reference || "—"}</td><td>{p.status}{p.override_reason ? ` (motif : ${p.override_reason})` : ""}</td>
                <td>{o.status === "reservee" && p.status === "enregistre" && (
                  <EditForm label="Confirmer le paiement" onDone={done} submit={(v) => act("payment.confirm", { paymentId: p.id, overrideReason: v.overrideReason })} fields={[{ name: "overrideReason", label: "Motif si le montant est incomplet", wide: true, help: "laisser vide si le montant reçu est complet" }]} />
                )}</td></tr>
            ))} />
          {o.status !== "annulee" && (
            <>
              <EditForm label="Enregistrer un virement reçu" onDone={done} submit={(v) => act("payment.record", { ...v, method: "virement", orderId: o.id })} fields={[
                { name: "received", label: "Montant effectivement reçu", required: true, inputMode: "decimal" }, { name: "receivedCurrency", label: "Devise reçue (si différente)", placeholder: "ex. EUR" },
                { name: "fees", label: "Frais bancaires connus", inputMode: "decimal" }, { name: "bankRate", label: "Taux bancaire réel (si connu)" },
                { name: "receivedAt", label: "Date de réception", required: true, type: "date" }, { name: "bankReference", label: "Référence bancaire" }, { name: "notes", label: "Observations", type: "textarea", wide: true },
              ]} />
              <EditForm label="Enregistrer un paiement en espèces" onDone={done} submit={(v) => act("payment.record", { ...v, method: "especes", orderId: o.id })} fields={[
                { name: "currency", label: "Devise", required: true, placeholder: "ex. JPY" }, { name: "refRate", label: "Taux de référence EUR → devise", required: true, inputMode: "decimal" }, { name: "refRateDate", label: "Date du taux", required: true, type: "date" },
                { name: "received", label: "Montant reçu", required: true, inputMode: "decimal" }, { name: "receivedAt", label: "Date", required: true, type: "date" }, { name: "country", label: "Pays (ISO)" }, { name: "city", label: "Ville" },
                { name: "internalRef", label: "Référence interne" }, { name: "notes", label: "Observations (justificatif, plafonds et déclarations locales vérifiés)", type: "textarea", wide: true },
              ]} />
            </>
          )}
          {o.status === "reservee" && <EditForm label="Annuler la réservation" onDone={done} submit={(v) => act("order.cancel", { orderId: o.id, reason: v.reason })} fields={[{ name: "reason", label: "Motif de l'annulation validée", required: true, wide: true }]} />}
        </>
      )}
    </Section>
  );
}

// ── Expéditions, livraisons, retours (§048-§051) ───────────────────────────────────────

function Expeditions({ tick, refresh }) {
  const [ships] = useView("expeditions", {}, [tick]);
  const [rets] = useView("retours", {}, [tick]);
  const [orders] = useView("commandes", {}, [tick]);
  const [actors] = useView("acteurs", {}, [tick]);
  const [clients] = useView("clients", {}, [tick]);
  const [lines, setLines] = useState([]);
  const paid = (orders.data || []).filter((o) => o.status === "payee");
  useEffect(() => {
    let alive = true;
    Promise.all(paid.map((o) => api("commande", { id: o.id }).catch(() => null))).then((all) => {
      if (!alive) return;
      setLines(all.filter(Boolean).flatMap((o) => o.lines.map((l) => [l.id, `${o.ref} — ${o.last_name || ""} ${l.variety_label} (reste ${l.qty - l.shipped_qty - l.returned_qty})`])));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders.data]);
  const NEXT = { preparation: [["expedie", "Marquer expédiée"]], expedie: [["en_cours", "En cours de livraison"], ["livre", "Marquer livrée"]], en_cours: [["livre", "Marquer livrée"]] };
  return (
    <>
      <Section title="Expéditions et livraisons" note="Expédié n'est pas livré. Une expédition groupée conserve la liste des clients bénéficiaires.">
        <State s={ships} />
        {ships.data && <Table head={["Mode", "Destinataire", "Pays", "Coffrets", "Transporteur", "Référence colis", "Statut", "Préparée", "Expédiée", "Livrée", ""]} empty="Aucune expédition."
          rows={ships.data.map((s) => (
            <tr key={s.id}><td>{s.mode === "direct" ? "directe" : "groupée"}</td><td>{s.client_name || s.actor_name}</td><td><Flag iso={s.country} /> {s.country || "—"}</td><td>{s.qty}</td><td>{s.carrier || "—"}</td><td className="sp-ltr">{s.tracking_ref || "—"}</td><td>{s.status}</td><td>{date(s.prepared_at)}</td><td>{date(s.shipped_at)}</td><td>{date(s.delivered_at)}</td>
              <td>{(NEXT[s.status] || []).map(([st, l]) => <EditForm key={st} label={l} onDone={refresh} submit={(v) => act("shipment.advance", { id: s.id, status: st, ...v })} fields={st === "expedie" ? [{ name: "carrier", label: "Transporteur" }, { name: "trackingRef", label: "Référence de colis" }] : []} />)}</td></tr>
          ))} />}
        <EditForm label="Préparer une expédition" onDone={refresh} submit={(v) => act("shipment.create", { mode: v.mode, recipientClientId: v.recipientClientId || undefined, recipientActorId: v.recipientActorId || undefined, carrier: v.carrier, trackingRef: v.trackingRef, notes: v.notes, lines: [{ orderLineId: v.orderLineId, qty: v.qty }] })} fields={[
          { name: "mode", label: "Mode", required: true, type: "select", options: [["direct", "Directe au client"], ["groupe", "Groupée au collaborateur ou partenaire"]] },
          { name: "recipientClientId", label: "Client (mode direct)", type: "select", options: (clients.data || []).map((c) => [c.id, `${c.last_name} ${c.first_name}`]) },
          { name: "recipientActorId", label: "Collaborateur ou partenaire (mode groupé)", type: "select", options: (actors.data || []).map((a) => [a.id, `${a.last_name} (${a.kind})`]) },
          { name: "orderLineId", label: "Ligne de commande payée", required: true, type: "select", options: lines },
          { name: "qty", label: "Quantité (expédition partielle possible)", required: true, type: "number", min: 1, step: 1 },
          { name: "carrier", label: "Transporteur" }, { name: "trackingRef", label: "Référence de colis" }, { name: "notes", label: "Observations", type: "textarea", wide: true },
        ]} />
      </Section>
      <Section title="Retours et annulations" note="Formulaire simple. Un miel retourné n'est jamais réintégré automatiquement : décision de l'administration (règles applicables aux produits alimentaires).">
        <State s={rets} />
        {rets.data && <Table head={["Type", "Commande", "Variété", "Quantité", "Motif", "État du produit", "Décision", "Date", ""]} empty="Aucun retour ni annulation."
          rows={rets.data.map((r) => (
            <tr key={r.id}><td>{r.kind}</td><td>{r.ref}</td><td>{r.variety_label}</td><td>{r.qty}</td><td>{r.reason}</td><td>{r.product_state || "—"}</td><td>{r.decision}</td><td>{date(r.created_at)}</td>
              <td>{r.decision === "en_attente" && <>
                <EditForm label="Réintégrer au stock" onDone={refresh} submit={(v) => act("return.decide", { id: r.id, reintegrate: true, reason: v.reason })} fields={[{ name: "reason", label: "Motif", required: true, wide: true }]} />
                <EditForm label="Ne pas réintégrer" onDone={refresh} submit={(v) => act("return.decide", { id: r.id, reintegrate: false, reason: v.reason })} fields={[{ name: "reason", label: "Motif", required: true, wide: true }]} />
              </>}</td></tr>
          ))} />}
        <EditForm label="Enregistrer un retour ou une annulation" onDone={refresh} submit={(v) => act("return.record", v)} fields={[
          { name: "kind", label: "Type", required: true, type: "select", options: [["retour", "Retour (pièce livrée)"], ["annulation", "Annulation (pièce payée non expédiée)"]] },
          { name: "orderLineId", label: "Ligne de commande", required: true, type: "select", options: lines }, { name: "qty", label: "Quantité", required: true, type: "number", min: 1, step: 1 },
          { name: "reason", label: "Motif", required: true, wide: true }, { name: "productState", label: "État du produit" }, { name: "notes", label: "Observations (remboursement éventuel)", type: "textarea", wide: true },
        ]} />
      </Section>
    </>
  );
}

// ── International et prévisions (§041, §046-§047) ──────────────────────────────────────

function International({ tick }) {
  const [countries] = useView("pays", {}, [tick]);
  const [fc] = useView("previsions", {}, [tick]);
  const [sel, setSel] = useState(null);
  const [clients] = useView("clients", {}, [tick]);
  return (
    <>
      <Section title="Statistiques par pays" note="Pays de destination de la commande, à défaut pays de résidence. Aucune nationalité n'est déduite.">
        <State s={countries} />
        {countries.data && <Table head={["Pays", "Clients", "Collaborateurs", "Partenaires", "En attente", "Pré-réservés", "Réservés", "Payés", "À expédier", "Expédiés", "En cours", "Livrés", "Attendu", "Reçu"]} empty="Aucun pays."
          rows={countries.data.map((c) => (
            <tr key={c.country}><td><button type="button" className="sp-link" onClick={() => setSel(c.country)}><Flag iso={c.country} /> {c.country}</button></td>
              <td>{c.clients}</td><td>{c.collaborators}</td><td>{c.partners}</td><td>{c.waiting}</td><td>{c.prereservations}</td><td>{c.boxes.reserved}</td><td>{c.boxes.paid}</td><td>{c.boxes.toShip}</td><td>{c.boxes.shipped}</td><td>{c.boxes.inTransit}</td><td>{c.boxes.delivered}</td>
              <td>{c.amounts.expected.map((a) => fmt(a.minor, a.currency)).join(" · ") || "—"}</td><td>{c.amounts.received.map((a) => fmt(a.net, a.currency)).join(" · ") || "—"}</td></tr>
          ))} />}
        {sel && clients.data && (
          <>
            <h3 className="sp-h3">Clients — {sel}</h3>
            <Table head={["Nom", "E-mail", "Téléphone", "Adresse d'expédition", "Rattachement", "Commandes"]} empty="Aucun client résidant dans ce pays."
              rows={clients.data.filter((c) => c.country === sel).map((c) => <tr key={c.id}><td>{c.last_name} {c.first_name}</td><td>{c.email || "—"}</td><td>{c.phone || "—"}</td><td>{c.shipping_address || "—"}</td><td>{c.actor_name ? `${c.actor_name} (${c.actor_kind})` : "direct"}</td><td>{c.orders}</td></tr>)} />
          </>
        )}
      </Section>
      <Section title="Prévisions de production" note="Demande non satisfaite = max(0, demande ouverte − disponible), par variété, sans compensation. Une prévision n'est jamais une récolte garantie.">
        <State s={fc} />
        {fc.data && <Table head={["Variété", "Demande ouverte", "Disponible", "Déjà affecté", "Demande non satisfaite"]} empty="Aucune demande future ouverte."
          rows={fc.data.map((f) => <tr key={f.varietyKey}><td>{f.varietyLabel}</td><td>{f.demand}</td><td>{f.available}</td><td>{f.assigned}</td><td>{f.unmet}</td></tr>)} />}
      </Section>
    </>
  );
}

// ── Devises et taux de change (§055-§059, §069) ────────────────────────────────────────

function Devises({ tick, refresh }) {
  const [s] = useView("devises", {}, [tick]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const d = s.data;
  const rows = (d?.currencies || []).filter((c) => !q || `${c.code} ${c.name} ${c.territories.map((t) => t.name).join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Section title="Devises et taux de change" note="« Taux de change du jour » uniquement si la date effective est celle du jour ; sinon « Dernier taux disponible » avec sa date réelle. Aucun taux fictif.">
        <State s={s} />
        {d && (
          <>
            <div className="sp-actions">
              <input className="sp-search" type="search" placeholder="Rechercher une devise ou un pays" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
              <button type="button" className="sp-btn" onClick={async () => { setMsg("Actualisation…"); try { const r = await act("fx.refresh", {}); setMsg(r.map((x) => `${x.provider} : ${x.ok ? `${x.saved.length} taux (${x.effectiveDate})` : `échec (${x.error})`}`).join(" · ")); refresh(); } catch (e) { setMsg(e.message); } }}>Actualiser maintenant</button>
              {msg && <span className="sp-ok" role="status">{msg}</span>}
            </div>
            <Table head={["", "Pays ou territoire", "Devise", "Code ISO", "EUR → devise", "Devise → EUR", "Date", "Heure (UTC)", "Fournisseur", "Statut", ""]}
              rows={rows.map((c) => (
                <tr key={c.code}>
                  <td>{c.territories.slice(0, 2).map((t) => <Flag key={t.iso} iso={t.iso} />)}</td><td>{c.territories.map((t) => t.name).join(", ") || "—"}</td><td>{c.name}</td><td className="sp-ltr">{c.code}</td>
                  <td className="sp-ltr">{c.rate || "—"}</td><td className="sp-ltr">{c.inverse || "—"}</td><td>{c.effectiveDate || "—"}</td><td>{c.effectiveTime || "—"}</td><td>{c.provider || "—"}</td>
                  <td className={c.status === "perime" || c.status === "absent" ? "sp-err" : c.status === "dernier" ? "sp-warn" : ""}>{c.active ? c.label : "désactivée"}</td>
                  <td>{c.code !== "EUR" && <EditForm label={c.active ? "Désactiver" : "Activer"} stepUp onDone={refresh} submit={(_v, password) => act("currency.toggle", { code: c.code, active: !c.active }, password)} fields={[]} />}</td>
                </tr>
              ))} />
            <p className="sp-note">Fournisseurs : {d.providers.map((p) => <a key={p.id} href={p.attribution.url} target="_blank" rel="noopener noreferrer" className="sp-a">{p.attribution.text}</a>).reduce((a, b) => [a, " · ", b])}. Ancienneté maximale acceptée : {d.maxAgeHours} h. Le taux d&apos;une API n&apos;est pas le taux bancaire réellement appliqué.</p>
            <h3 className="sp-h3">Dernières actualisations</h3>
            <Table head={["Date", "Fournisseur", "Résultat", "Détail"]} empty="Aucune actualisation."
              rows={d.lastFetches.map((f, i) => <tr key={i}><td>{date(f.at)}</td><td>{f.provider}</td><td>{f.ok ? "réussie" : "échec"}</td><td className="sp-small">{f.detail}</td></tr>)} />
            <EditForm label="Saisir un taux manuellement" stepUp onDone={refresh} submit={(v, password) => act("fx.manual", v, password)} fields={[
              { name: "quote", label: "Devise (ISO)", required: true }, { name: "rate", label: "Taux EUR → devise", required: true, inputMode: "decimal" },
              { name: "effectiveDate", label: "Date effective", required: true, type: "date" }, { name: "source", label: "Source du taux (banque, publication officielle…)", required: true, wide: true },
            ]} />
            <EditForm label="Ajouter une devise" stepUp onDone={refresh} submit={(v, password) => act("currency.add", { code: v.code, name: v.name, decimals: v.decimals, territories: v.iso ? [{ iso: v.iso.toUpperCase(), name: v.territory || v.iso }] : [] }, password)} fields={[
              { name: "code", label: "Code ISO 4217", required: true }, { name: "name", label: "Nom", required: true }, { name: "decimals", label: "Décimales (ISO 4217)", required: true, type: "number", min: 0, step: 1 },
              { name: "iso", label: "Pays (ISO 3166-1)" }, { name: "territory", label: "Nom du pays ou territoire" },
            ]} />
          </>
        )}
      </Section>
    </>
  );
}

// ── Coordonnées bancaires internationales (§062-§063) ──────────────────────────────────

function Banques({ tick, refresh }) {
  const [s] = useView("banques", {}, [tick]);
  return (
    <Section title="Paramètres bancaires internationaux" note="Aucune coordonnée n'est inventée : elles sont renseignées ici par l'administration. Sans configuration compatible, le client est orienté vers la Correspondance privée. Chaque modification exige le mot de passe et est journalisée.">
      <State s={s} />
      {s.data && <Table head={["Libellé", "Titulaire", "Banque", "Pays de la banque", "IBAN", "Compte", "BIC / SWIFT", "Devises", "Pays", "Priorité", "Statut", "Modifiée le"]} empty="Aucune configuration bancaire : aucune instruction de virement ne peut être générée."
        rows={s.data.map((b) => <tr key={b.id}><td>{b.label}</td><td>{b.holder}</td><td>{b.bank_name}</td><td>{b.bank_country}</td><td className="sp-ltr">{b.ibanMasked || "—"}</td><td className="sp-ltr">{b.accountMasked || "—"}</td><td className="sp-ltr">{b.bic || "—"}</td><td>{b.currencies.join(", ")}</td><td>{b.countries.length ? b.countries.join(", ") : "tous"}</td><td>{b.priority}</td><td>{b.status}</td><td>{date(b.updated_at)}</td></tr>)} />}
      <EditForm label="Ajouter une configuration bancaire" stepUp onDone={refresh} submit={(v, password) => act("bank.save", { ...v, priority: v.priority }, password)} fields={[
        { name: "label", label: "Libellé interne", required: true }, { name: "holder", label: "Titulaire", required: true }, { name: "bankName", label: "Banque", required: true }, { name: "bankCountry", label: "Pays de la banque (ISO)", required: true },
        { name: "iban", label: "IBAN (si applicable)" }, { name: "accountNumber", label: "Numéro de compte (pays sans IBAN)" }, { name: "bic", label: "BIC / SWIFT" }, { name: "localCode", label: "Code bancaire local" },
        { name: "intermediary", label: "Banque intermédiaire", type: "textarea", wide: true }, { name: "bankAddress", label: "Adresse de la banque", type: "textarea", wide: true },
        { name: "currencies", label: "Devises acceptées", required: true, multiple: true, placeholder: "EUR, USD, JPY" }, { name: "countries", label: "Pays concernés (vide = tous)", multiple: true, placeholder: "JP, KR" },
        { name: "priority", label: "Priorité (plus petit = prioritaire)", type: "number", step: 1, default: 100 }, { name: "instructions", label: "Instructions au client", type: "textarea", wide: true },
        { name: "status", label: "Statut", required: true, type: "select", options: [["inactif", "Inactif"], ["actif", "Actif"]] },
      ]} />
    </Section>
  );
}

// ── Paramètres commerciaux et historique ───────────────────────────────────────────────

function Parametres({ tick, refresh }) {
  const [s] = useView("parametres", {}, [tick]);
  const [oc] = useView("ouverture", {}, [tick]);
  const [j] = useView("journal", {}, [tick]);
  return (
    <>
      <Section title="Paramètres commerciaux" note="Les conditions par pays (frais d'expédition, douane, restrictions) ne sont pas inventées : à renseigner quand elles sont validées. Une devise ou une langue disponible n'ouvre pas un marché.">
        <State s={s} />
        {s.data && (
          <dl className="sp-dl">
            <dt>Opérations commerciales</dt><dd>{s.data.operationsOpen ? "Ouvertes" : "Fermées (mode préparation)"}</dd>
            <dt>Devise de référence</dt><dd>EUR</dd>
            <dt>Devises acceptées</dt><dd>{s.data.acceptedCurrencies.join(", ")}</dd>
            <dt>Validité des instructions de virement</dt><dd>{s.data.instructionValidityHours} h</dd>
            <dt>Ancienneté maximale d&apos;un taux</dt><dd>{s.data.maxAgeHours} h</dd>
          </dl>
        )}
        {oc.data && (
          <>
            <h3 className="sp-h3">Conditions d&apos;ouverture des opérations commerciales</h3>
            <p className="sp-note">Le mot de passe ne suffit pas : l&apos;ouverture est refusée par le serveur tant qu&apos;une condition manque.</p>
            <Table head={["", "Condition", "État"]} rows={oc.data.checks.map((c) => <tr key={c.key}><td className={c.ok ? "sp-ok" : "sp-err"}>{c.ok ? "✓" : "✗"}</td><td>{c.label}</td><td className="sp-small">{c.detail}</td></tr>)} />
          </>
        )}
        <EditForm label="Valider les conditions commerciales" stepUp onDone={refresh} submit={(v, password) => act("conditions.validate", { value: v.confirm === true }, password)} fields={[{ name: "confirm", label: "Prix, pays ouverts, délais de paiement et d'expédition renseignés et validés (décocher pour retirer la validation)", type: "checkbox", wide: true }]} />
        {s.data && (s.data.operationsOpen || oc.data?.ready) && <EditForm label={s.data.operationsOpen ? "Fermer les opérations commerciales" : "Ouvrir les opérations commerciales"} stepUp onDone={refresh} submit={(_v, password) => act("settings.set", { key: "commerce.operationsOuvertes", value: !s.data.operationsOpen }, password)} fields={[{ name: "confirm", label: s.data.operationsOpen ? "Je confirme la fermeture" : "Je confirme que le stock est relié aux récoltes validées de la Gestion", required: true, type: "checkbox", wide: true }]} />}
        <EditForm label="Modifier la validité des instructions" stepUp onDone={refresh} submit={(v, password) => act("settings.set", { key: "payments.instructionValidityHours", value: Number(v.value) }, password)} fields={[{ name: "value", label: "Heures (1 à 720)", required: true, type: "number", min: 1, step: 1 }]} />
        <EditForm label="Modifier l'ancienneté maximale des taux" stepUp onDone={refresh} submit={(v, password) => act("settings.set", { key: "fx.maxAgeHours", value: Number(v.value) }, password)} fields={[{ name: "value", label: "Heures (24 à 720)", required: true, type: "number", min: 24, step: 1 }]} />
        <EditForm label="Modifier les devises acceptées" stepUp onDone={refresh} submit={(v, password) => act("settings.set", { key: "payments.acceptedCurrencies", value: v.value }, password)} fields={[{ name: "value", label: "Codes ISO", required: true, multiple: true, placeholder: "EUR, USD, JPY" }]} />
      </Section>
      <Section title="Historique">
        <State s={j} />
        {j.data && <Table head={["Date", "Auteur", "Action", "Objet", "Détail"]} empty="Aucune opération."
          rows={j.data.map((a) => <tr key={a.id}><td>{date(a.at)}</td><td>{a.actor}</td><td>{a.action}</td><td>{a.entity}</td><td className="sp-small">{a.detail_json}</td></tr>)} />}
      </Section>
    </>
  );
}

const CSS = `
.sp { min-height:100vh; background:#0a0a0a; color:#fff; padding:56px 16px 72px; font-family:var(--font-cormorant), Georgia, serif; }
.sp-head { text-align:center; margin-bottom:28px; }
.sp-kicker { color:rgba(244,199,124,.55); font-size:16px; letter-spacing:.45em; text-transform:uppercase; margin:0 0 12px; }
.sp-title { color:#fff; font-size:clamp(30px, 7vw, 52px); letter-spacing:.14em; font-weight:300; margin:0 0 8px; text-transform:uppercase; }
.sp-sub { color:rgba(244,199,124,.6); font-style:italic; margin:0; font-size:15px; }
.sp-retour { text-align:center; margin:0 0 22px; }
.sp-retour a { display:inline-flex; align-items:center; text-decoration:none; }
.sp-tabs { display:flex; flex-wrap:wrap; gap:6px; justify-content:center; max-width:1200px; margin:0 auto 26px; }
.sp-tab { min-height:44px; padding:0 14px; background:transparent; color:rgba(255,255,255,.75); border:1px solid rgba(217,163,95,.25); font:inherit; font-size:15px; cursor:pointer; }
.sp-tab:hover { color:#fff; border-color:rgba(217,163,95,.6); }
.sp-tab.is-on { color:#000; background:#d9a35f; border-color:#d9a35f; }
.sp-main { max-width:1200px; margin:0 auto; }
.sp-sec { border-top:1px solid rgba(217,163,95,.18); padding:22px 0 26px; }
.sp-h2 { color:#fff; font-weight:400; font-size:22px; letter-spacing:.08em; margin:0 0 8px; text-transform:uppercase; }
.sp-h3 { color:#fff; font-weight:400; font-size:17px; letter-spacing:.06em; margin:22px 0 8px; }
.sp-note { color:rgba(244,199,124,.7); font-style:italic; font-size:14px; line-height:1.5; margin:0 0 14px; }
.sp-muted { color:rgba(255,255,255,.5); font-style:italic; }
.sp-err { color:#f0907a; }
.sp-warn { color:#f4c77c; }
.sp-ok { color:#9fd49f; font-size:14px; }
.sp-lock ul { margin:8px 0 0; padding-inline-start:20px; }
.sp-lock { border:1px solid rgba(217,163,95,.45); background:#0d0d0d; color:#f4c77c; font-style:italic; font-size:14px; line-height:1.55; padding:12px 14px; margin:0 0 18px; }
.sp-small { font-size:12px; color:rgba(255,255,255,.6); max-width:360px; overflow-wrap:anywhere; }
.sp-ltr { direction:ltr; unicode-bidi:isolate; font-variant-numeric:tabular-nums; }
.sp-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(170px, 1fr)); gap:10px; }
.sp-card { display:flex; flex-direction:column; gap:4px; text-align:left; padding:14px; background:#000; color:#fff; border:1px solid rgba(217,163,95,.28); font:inherit; cursor:pointer; min-height:92px; }
.sp-card:disabled { cursor:default; }
.sp-card:not(:disabled):hover { border-color:#d9a35f; }
.sp-card-v { font-size:24px; color:#fff; overflow-wrap:anywhere; }
.sp-card-l { font-size:14px; color:#f4c77c; letter-spacing:.04em; }
.sp-card-h { font-size:12px; color:rgba(255,255,255,.5); font-style:italic; }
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
.sp-field { display:flex; flex-direction:column; gap:4px; font-size:14px; color:rgba(255,255,255,.8); }
.sp-field.is-wide, .sp-actions.is-wide { grid-column:1 / -1; }
.sp-field .sp-req { font-weight:700; color:#fff; }
.sp-field input:not([type=checkbox]), .sp-field select, .sp-field textarea { min-height:44px; padding:6px 10px; background:#fff; color:#000; border:1px solid #d9a35f; font:inherit; font-size:15px; width:100%; box-sizing:border-box; }
.sp-field input[type=checkbox] { width:22px; height:22px; accent-color:#d9a35f; }
.sp-field small { color:rgba(255,255,255,.55); font-style:italic; }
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
