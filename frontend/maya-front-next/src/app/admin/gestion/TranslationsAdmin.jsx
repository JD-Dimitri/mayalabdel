"use client";
// Onglet « 5. Traductions des fiches » de /admin/gestion (11/12/2026).
// La fiche se saisit une seule fois en français ; ici l'administrateur consulte, corrige,
// valide ou relance les traductions EN, AR, ZH, JA, KO, voit le taux réellement traduit
// par langue et les traductions devenues obsolètes après une modification du français.
// L'espace ADMIN reste en français.
import { useCallback, useEffect, useState } from "react";

const LANGS = [["en", "EN — Anglais"], ["ar", "AR — Arabe"], ["zh", "ZH — Chinois"], ["ja", "JA — Japonais"], ["ko", "KO — Coréen"]];
const SHORT = { fr: "FR", en: "EN", ar: "AR", zh: "ZH", ja: "JA", ko: "KO" };
const STATUS = {
  absente: ["Absente", "#e88"], automatique: ["Automatique", "#f4c77c"], "automatique-ancienne": ["Automatique (ancienne)", "#f4c77c"],
  corrigee: ["Traduite (à valider)", "#9cc9f5"], validee: ["Validée", "#8fd19e"], dictionnaire: ["Dictionnaire", "#8fd19e"],
  obsolete: ["Obsolète", "#e8a35f"], echec: ["Échec", "#e88"], conserve: ["Conservé", "rgba(245,240,232,.6)"],
};
const POLICY = {
  externe: "Traduction automatique autorisée",
  local: "Confidentiel (lieu ou accès du rucher) : jamais envoyé à un service externe — dictionnaire ou saisie manuelle",
  conserve: "Nom géographique officiel : conservé tel quel",
};
const css = `
  .tr-badge { display:inline-block; padding:2px 8px; border:1px solid currentColor; border-radius:999px; font-size:12px; white-space:nowrap; }
  .tr-pct { font-variant-numeric:tabular-nums; }
  .tr-field { border:1px solid rgba(217,163,95,.2); padding:12px; margin:0 0 12px; }
  .tr-field h4 { margin:0 0 6px; color:#f4c77c; font-weight:400; font-size:16px; }
  .tr-src { color:rgba(245,240,232,.75); white-space:pre-wrap; margin:4px 0 8px; }
  .tr-field textarea { width:100%; min-height:64px; background:#111; color:#f5f0e8; border:1px solid rgba(217,163,95,.35); padding:8px; font:inherit; }
  .tr-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-top:6px; }
  .tr-note { font-size:13px; color:rgba(245,240,232,.6); }
  .tr-obs { border-left:3px solid #e8a35f; padding:6px 10px; margin:6px 0; background:rgba(232,163,95,.08); }
  .tr-langs { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 16px; }
  .tr-preview { border:1px solid rgba(217,163,95,.3); padding:12px; margin:0 0 16px; }
  .tr-preview dt { color:rgba(217,163,95,.85); font-size:13px; } .tr-preview dd { margin:0 0 8px; white-space:pre-wrap; }
  @media (max-width: 700px) { .tr-table th:nth-child(n+3), .tr-table td:nth-child(n+3) { padding:4px; font-size:12px; } }
`;

function pctBadge(c) {
  if (!c) return "—";
  const color = c.pct === 100 && !c.toReview ? "#8fd19e" : c.pct >= 50 ? "#f4c77c" : "#e88";
  const title = `${c.translated}/${c.total} champs traduits · ${c.validated} validés${c.toReview ? ` · ${c.toReview} à revoir` : ""}`;
  return <span className="tr-badge tr-pct" style={{ color }} title={title}>{c.pct} %{c.toReview ? " ⚠" : ""}</span>;
}

async function api(method, dataset, body, id) {
  const url = method === "GET" ? `/api/admin/gestion/traductions?dataset=${dataset}${id ? `&id=${encodeURIComponent(id)}` : ""}` : "/api/admin/gestion/traductions";
  const res = await fetch(url, method === "GET" ? { cache: "no-store" } : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, ...body }) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || `Erreur ${res.status}`);
  return d;
}

export default function TranslationsAdmin({ dataset }) {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const [lang, setLang] = useState("en");
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState(false);

  const loadList = useCallback(() => { api("GET", dataset).then(setList).catch((e) => setError(e.message)); }, [dataset]);
  useEffect(() => { loadList(); }, [loadList]);
  const openFiche = async (id) => {
    setError(""); setNotice(""); setDrafts({});
    try { setOpen(await api("GET", dataset, null, id)); } catch (e) { setError(e.message); }
  };
  const act = async (action, payload, done) => {
    setBusy(`${action}:${payload.fieldId || ""}`); setError(""); setNotice("");
    try {
      const d = await api("POST", dataset, { action, payload: { ficheId: open.fiche.id, ...payload } });
      setOpen((o) => ({ ...o, ...d }));
      if (payload.fieldId) setDrafts((x) => { const y = { ...x }; delete y[`${payload.fieldId}|${payload.lang}`]; return y; });
      setNotice(done);
    } catch (e) { setError(e.message); }
    setBusy("");
  };

  if (open) {
    const r = open.report;
    const c = r.completeness[lang];
    return (
      <section className="pcms-panel">
        <style>{css}</style>
        <p className="pcms-panel-title">5. Traductions — {open.fiche.label}{open.fiche.published ? " (publiée)" : " (non publiée)"}</p>
        <div className="pcms-actions">
          <button type="button" className="pcms-btn" onClick={() => { setOpen(null); loadList(); }}>← Retour à la liste</button>
          {open.provider && <button type="button" className="pcms-btn" disabled={Boolean(busy)} onClick={() => act("translateMissing", {}, "Champs manquants traduits (dans la mesure du service).")}>{busy === "translateMissing:" ? "Traduction…" : "Traduire les champs manquants (5 langues)"}</button>}
          {open.provider && <button type="button" className="pcms-btn" disabled={Boolean(busy)} onClick={() => { if (window.confirm("Retraduire automatiquement toute la fiche ? Les corrections et validations manuelles sont conservées.")) act("translateFiche", {}, "Fiche retraduite ; corrections manuelles conservées."); }}>{busy === "translateFiche:" ? "Traduction…" : "Retraduire toute la fiche"}</button>}
        </div>
        <p className="pcms-hint">{open.provider ? `Service automatique : ${open.provider}` : "Traduction humaine : aucun logiciel de traduction n'est utilisé"} · dictionnaire métier : {open.dictionary} termes{open.quotaActive ? ` · quota du service atteint jusqu'au ${new Date(open.quotaUntil).toLocaleString("fr-FR")}` : ""}.</p>
        <div className="tr-langs" role="tablist">
          {LANGS.map(([l, label]) => <button key={l} type="button" role="tab" aria-selected={lang === l} className={`pcms-btn gm-mini${lang === l ? " is-on" : ""}`} onClick={() => setLang(l)}>{label} {pctBadge(r.completeness[l])}</button>)}
        </div>
        <p className="pcms-hint">{SHORT[lang]} : {c.translated}/{c.total} champs traduits · {c.validated} validés (ou dictionnaire){c.toReview ? ` · ${c.toReview} à revoir` : ""}. Le pourcentage compte les champs réellement traduits ; les noms officiels conservés ne sont pas comptés.</p>
        <div className="pcms-actions">
          <button type="button" className="pcms-btn gm-mini" onClick={() => setPreview(!preview)}>{preview ? "Masquer l'aperçu" : `Aperçu de la fiche en ${SHORT[lang]}`}</button>
          {["fr", ...LANGS.map(([l]) => l)].map((l) => <a key={l} className="pcms-btn gm-mini" href={`${l === "fr" ? "" : `/${l}`}/client/informations-gestion?apercu=1`} target="_blank" rel="noreferrer" title="Espace client tel que vu par les clients (fiches publiées)">Espace client {SHORT[l]} ↗</a>)}
        </div>
        {preview && (
          <dl className="tr-preview" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
            {r.fields.map((f) => <div key={f.id}><dt>{f.label}</dt><dd>{f.langs[lang].value}</dd></div>)}
          </dl>
        )}
        {error && <p className="pcms-error">{error}</p>}
        {notice && <p className="pcms-notice">{notice}</p>}
        {r.fields.map((f) => {
          const t = f.langs[lang];
          const k = `${f.id}|${lang}`;
          const draft = drafts[k] ?? (t.translated && f.policy !== "conserve" ? t.value : "");
          const [label, color] = STATUS[t.status] || [t.status, "#fff"];
          const manual = t.status === "corrigee" || t.status === "validee";
          const b = (a) => busy === `${a}:${f.id}`;
          return (
            <div key={f.id} className="tr-field">
              <h4>{f.label} <span className="tr-badge" style={{ color }}>{label}</span></h4>
              <p className="tr-note">{POLICY[f.policy]}</p>
              <p className="tr-src" lang="fr"><b>FR :</b> {f.source}</p>
              {f.policy === "conserve" ? null : (
                <>
                  {t.obsolete && (
                    <div className="tr-obs">
                      <p className="tr-note">Le texte français a changé. Ancienne correction (pour « {t.obsolete.oldSource} ») :</p>
                      <p dir="auto">{t.obsolete.t}</p>
                      <div className="tr-row">
                        <button type="button" className="pcms-btn gm-mini" onClick={() => setDrafts((x) => ({ ...x, [k]: t.obsolete.t }))}>Reprendre dans l&apos;éditeur</button>
                        <button type="button" className="pcms-btn gm-mini" onClick={() => act("dismissObsolete", { fieldId: f.id, lang }, "Ancienne correction ignorée.")}>Ignorer</button>
                      </div>
                    </div>
                  )}
                  <textarea aria-label={`${f.label} — ${SHORT[lang]}`} dir={lang === "ar" ? "rtl" : "ltr"} lang={lang} value={draft} placeholder="Traduction à saisir" onChange={(e) => setDrafts((x) => ({ ...x, [k]: e.target.value }))} />
                  {manual && t.proposal && t.proposal !== t.value && <p className="tr-note">Proposition automatique : <span dir="auto">{t.proposal}</span> <button type="button" className="pcms-link" style={{ background: "none", border: 0, color: "#d9a35f", textDecoration: "underline", cursor: "pointer" }} onClick={() => setDrafts((x) => ({ ...x, [k]: t.proposal }))}>reprendre</button></p>}
                  <div className="tr-row">
                    <button type="button" className="pcms-btn gm-mini" disabled={Boolean(busy) || !draft.trim()} onClick={() => act("save", { fieldId: f.id, lang, text: draft }, "Correction enregistrée (prioritaire).")}>{b("save") ? "…" : "Enregistrer la correction"}</button>
                    <button type="button" className="pcms-btn gm-mini pcms-btn-primary" disabled={Boolean(busy) || !draft.trim()} onClick={() => act("validate", { fieldId: f.id, lang, text: draft }, "Traduction validée.")}>{b("validate") ? "…" : "Valider"}</button>
                    {f.policy === "externe" && open.provider && <button type="button" className="pcms-btn gm-mini" disabled={Boolean(busy)} onClick={() => act("relaunch", { fieldId: f.id, lang }, manual ? "Nouvelle proposition automatique obtenue ; votre correction est conservée." : "Traduction relancée.")}>{b("relaunch") ? "…" : "Relancer"}</button>}
                    <button type="button" className="pcms-btn gm-mini" disabled={Boolean(busy)} title="Nom propre ou marque : le français est conservé dans cette langue" onClick={() => act("keepSource", { fieldId: f.id, lang }, "Texte français conservé et validé pour cette langue.")}>Garder tel quel</button>
                    {manual && <button type="button" className="pcms-btn gm-mini" disabled={Boolean(busy)} onClick={() => { if (window.confirm("Retirer la correction manuelle de ce champ ?")) act("resetManual", { fieldId: f.id, lang }, "Correction retirée."); }}>Retirer la correction</button>}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section className="pcms-panel">
      <style>{css}</style>
      <p className="pcms-panel-title">5. Traductions des fiches (FR → EN, AR, ZH, JA, KO)</p>
      <p className="pcms-hint">Les fiches se saisissent en français. Les traductions sont rédigées à la main (sans logiciel de traduction) ; ici, vous les relisez, corrigez et validez. Une correction validée est toujours prioritaire et n&apos;est jamais écrasée.</p>
      {list && <p className="pcms-hint">{list.provider ? `Service automatique : ${list.provider}` : "Traduction humaine : aucun logiciel de traduction n'est utilisé"} · dictionnaire métier : {list.dictionary} termes{list.quotaActive ? ` · quota atteint jusqu'au ${new Date(list.quotaUntil).toLocaleString("fr-FR")}` : ""}.</p>}
      {error && <p className="pcms-error">{error}</p>}
      {!list ? <p className="pcms-hint">Chargement…</p> : list.fiches.length === 0 ? <p className="pcms-hint">Aucune fiche.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table className="gm-table tr-table">
            <thead><tr><th>Fiche</th><th>État</th>{["fr", "en", "ar", "zh", "ja", "ko"].map((l) => <th key={l}>{SHORT[l]}</th>)}<th /></tr></thead>
            <tbody>
              {list.fiches.map((f) => (
                <tr key={f.id}>
                  <td>{f.label}</td>
                  <td>{f.published ? "Publiée" : "Non publiée"}</td>
                  {["fr", "en", "ar", "zh", "ja", "ko"].map((l) => <td key={l}>{pctBadge(f.completeness[l])}</td>)}
                  <td><button type="button" className="pcms-btn gm-mini" onClick={() => openFiche(f.id)}>Ouvrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
