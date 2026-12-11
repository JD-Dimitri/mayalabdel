"use client";
import { Collection } from "./Deletion";
// Onglet « Espace client » de /admin/gestion (06/12).
// - « Voir l'espace client » : la page publique /client/informations-gestion.
// - « Modifier l'espace » : message d'accueil (6 langues, traduction automatique
//   depuis le français), images, informations supplémentaires (pour tous les
//   clients ou pour une récolte précise). Toute modification met l'espace
//   « À envoyer ».
// - « Envoyer au(x) client(s) » : choix des codes puis fenêtre d'envoi (une ou
//   plusieurs adresses). Chaque client reçoit son code et le lien de l'espace ;
//   il y saisit son code et accède aux informations de ses miels.
import { useEffect, useState } from "react";
import { CLIENT_LANGS } from "@/lib/gestion/i18n.mjs";

const STATUS = {
  brouillon: { label: "Brouillon", color: "rgba(245,240,232,.6)" },
  "a-envoyer": { label: "À envoyer", color: "#f4c77c" },
  envoye: { label: "Envoyé", color: "#8fd19e" },
};
const LANG_LABEL = Object.fromEntries(CLIENT_LANGS.map((l) => [l.code, l.label]));
const emptyBlock = () => ({ id: "", harvestId: "", title: {}, text: {} });

async function translateAll(fr) {
  const out = {};
  for (const l of ["en", "ar", "zh", "ja", "ko"]) {
    const res = await fetch("/api/admin/gestion/traduire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: fr, targetLang: l }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.translatedText) throw new Error(d.error || `Traduction impossible (${LANG_LABEL[l]}).`);
    out[l] = d.translatedText;
  }
  return out;
}

function LangText({ label, value, onChange, rows = 3, max = 3000 }) {
  const [lang, setLang] = useState("fr");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const auto = async () => {
    if (!value.fr) return setErr("Écrivez d'abord le texte en français.");
    setBusy(true); setErr("");
    try { onChange({ ...value, ...(await translateAll(value.fr)) }); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="gm-langtext">
      <div className="gm-langtext-head">
        <b>{label}</b>
        <span className="gm-langtext-tabs">
          {CLIENT_LANGS.map((l) => (
            <button key={l.code} type="button" className={`pcms-btn gm-mini${lang === l.code ? " is-on" : ""}`} onClick={() => setLang(l.code)} title={l.label}>
              {l.code.toUpperCase()}{l.code !== "fr" && value[l.code] ? " ✓" : ""}
            </button>
          ))}
          <button type="button" className="pcms-btn gm-mini" disabled={busy} onClick={auto}>{busy ? "Traduction…" : "Traduire depuis le français"}</button>
        </span>
      </div>
      {rows > 1
        ? <textarea className="pcms-input" rows={rows} maxLength={max} dir={lang === "ar" ? "rtl" : "ltr"} value={value[lang] || ""} placeholder={lang === "fr" ? "Texte en français" : `${LANG_LABEL[lang]} — vide : le français est affiché`} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
        : <input className="pcms-input" maxLength={max} dir={lang === "ar" ? "rtl" : "ltr"} value={value[lang] || ""} placeholder={lang === "fr" ? "Titre en français" : `${LANG_LABEL[lang]} — vide : le français est affiché`} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />}
      {err && <p className="pcms-error">{err}</p>}
    </div>
  );
}

function harvestName(snap, id) {
  const h = snap.harvests.find((x) => x.id === id);
  const y = h && snap.years.find((x) => x.id === h.yearId);
  return h ? `${y?.year} · récolte n° ${h.number}` : "";
}

function CodePicker({ snap, dataset, onPick, onCancel }) {
  const usable = snap.series.filter((s) => s.status !== "remplacee");
  const [seriesId, setSeriesId] = useState(usable[0]?.id || "");
  const [detail, setDetail] = useState(null);
  const [sel, setSel] = useState(() => new Set());
  const [error, setError] = useState("");
  useEffect(() => {
    if (!seriesId) return undefined;
    let live = true;
    fetch(`/api/admin/gestion?dataset=${dataset}&view=series&id=${seriesId}`).then((r) => r.json().then((d) => ({ ok: r.ok, d }))).then(({ ok, d }) => {
      if (!live) return;
      if (!ok) setError(d.error || "Chargement impossible."); else { setDetail(d); setSel(new Set()); }
    }).catch(() => live && setError("Chargement impossible."));
    return () => { live = false; };
  }, [dataset, seriesId]);
  const list = (detail?.instances || []).filter((i) => i.status !== "annule");
  const toggle = (id) => setSel((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const firstFree = (n) => setSel(new Set(list.filter((i) => !i.clientEmail && i.status !== "distribue").slice(0, n).map((i) => i.id)));
  const seriesLabel = (s) => {
    const v = snap.varieties.find((x) => x.id === s.varietyId);
    return `${harvestName(snap, s.harvestId)} · ${v?.name || "?"}`;
  };
  if (!usable.length) return <p className="pcms-hint">Aucun code n&apos;existe encore : créez d&apos;abord une récolte et ses codes (onglet Années & récoltes).</p>;
  return (
    <div className="gm-codepick">
      <div className="gm-weather-row">
        <select className="pcms-select" value={seriesId} onChange={(e) => setSeriesId(e.target.value)}>
          {usable.map((s) => <option key={s.id} value={s.id}>{seriesLabel(s)}</option>)}
        </select>
        <button type="button" className="pcms-btn gm-mini" onClick={() => firstFree(1)}>1 code libre</button>
        <button type="button" className="pcms-btn gm-mini" onClick={() => firstFree(5)}>5 codes libres</button>
        <button type="button" className="pcms-btn gm-mini" onClick={() => setSel(new Set())}>Aucun</button>
      </div>
      {error && <p className="pcms-error">{error}</p>}
      <div className="gm-codepick-list">
        {list.map((i) => (
          <label key={i.id} className={sel.has(i.id) ? "is-on" : ""}>
            <input type="checkbox" checked={sel.has(i.id)} onChange={() => toggle(i.id)} />
            <span dir="ltr">{i.commercialReference}</span>
            <small>{i.clientEmail ? `envoyé à ${i.clientEmail}` : i.status === "distribue" ? "distribué" : "libre"}{i.usedAt ? " · utilisé" : ""}</small>
          </label>
        ))}
      </div>
      <p style={{ marginTop: 10 }}>
        <button type="button" className="pcms-btn pcms-btn-primary" disabled={!sel.size} onClick={() => onPick(list.filter((i) => sel.has(i.id)), detail)}>Continuer avec {sel.size} code{sel.size > 1 ? "s" : ""}</button>
        <button type="button" className="pcms-btn" onClick={onCancel}>Annuler</button>
      </p>
    </div>
  );
}

export default function ClientSpaceAdmin({ snap, dataset, run, openMail, del }) {
  const sp = snap.clientSpace || { status: "brouillon", welcome: {}, images: [], blocks: [] };
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [welcome, setWelcome] = useState(sp.welcome || {});
  const [blocks, setBlocks] = useState(sp.blocks || []);
  const [alts, setAlts] = useState({});
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const st = STATUS[sp.status] || STATUS.brouillon;
  const startEdit = () => { setWelcome(sp.welcome || {}); setBlocks(sp.blocks || []); setAlts({}); setEditing(true); setMsg(null); };
  const save = async () => {
    setBusy(true);
    const r = await run("saveClientSpace", { welcome, blocks: blocks.map((b) => ({ ...b, harvestId: b.harvestId || null })), imageAlts: alts }, "Espace client enregistré : il est maintenant « À envoyer ».");
    setBusy(false);
    if (r) setEditing(false);
  };
  const upload = async (files) => {
    setBusy(true); setMsg(null);
    for (const f of files) {
      const fd = new FormData();
      fd.append("dataset", dataset); fd.append("varietyId", "espace-client"); fd.append("file", f); fd.append("alt", "");
      const res = await fetch("/api/admin/gestion/images", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ ok: false, text: d.error || `Image refusée : ${f.name}` }); break; }
    }
    await run("saveClientSpace", {}, "Image(s) ajoutée(s) : l'espace est « À envoyer ».");
    setBusy(false);
  };
  const setBlock = (k, patch) => setBlocks((bs) => bs.map((b, i) => (i === k ? { ...b, ...patch } : b)));

  return (
    <section className="pcms-panel" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>
      <p className="pcms-panel-title">Espace client</p>
      {del && !editing && <><Collection kind="spaceBlock" items={sp.blocks} ctx={del}/><Collection kind="spaceImage" items={sp.images} ctx={del}/></>}
      <p className="gm-weather-help">L&apos;espace client <b>/client/informations-gestion</b> est la page où le client saisit son code et voit les informations de ses miels. Ici, vous pouvez <b>le modifier</b> (accueil, images, informations supplémentaires) puis <b>l&apos;envoyer à un ou plusieurs clients</b> : chacun reçoit son code et le lien.</p>
      <div className="gm-weather-row">
        <span className="gm-pill" style={{ color: st.color, borderColor: st.color }}>{st.label}{sp.status === "envoye" && sp.sentAt ? ` le ${new Date(sp.sentAt).toLocaleString("fr-FR")}` : ""}{sp.status === "a-envoyer" && sp.updatedAt ? ` (modifié le ${new Date(sp.updatedAt).toLocaleString("fr-FR")})` : ""}</span>
        <a className="pcms-btn" href="/client/informations-gestion" target="_blank" rel="noopener noreferrer">Voir l&apos;espace client</a>
        {/* Référentiel V2 §21 : l'espace client est modifiable depuis Gestion par l'administrateur. */}
        <button type="button" className="pcms-btn" onClick={editing ? () => setEditing(false) : startEdit}>{editing ? "Fermer sans enregistrer" : "Modifier l'espace"}</button>
        <a className="pcms-btn" href="/client/informations-gestion?apercu=1" target="_blank" rel="noopener noreferrer">Aperçu administrateur (fiches publiées)</a>
        <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => { setPicking(true); setMsg(null); }}>{sp.status === "a-envoyer" ? "Envoyer au(x) client(s) — à envoyer" : "Envoyer au(x) client(s)"}</button>
      </div>
      {msg && <p className={msg.ok ? "pcms-notice" : "pcms-error"}>{msg.text}</p>}

      {picking && (
        <div className="gm-box">
          <p className="pcms-section-title">1. Choisissez le ou les codes à envoyer</p>
          <p className="pcms-hint">Ensuite, saisissez l&apos;adresse du client ou des clients. Avec plusieurs adresses, vous pouvez donner un code différent à chaque client.</p>
          <CodePicker snap={snap} dataset={dataset} onCancel={() => setPicking(false)} onPick={(items, detail) => { setPicking(false); openMail(items, detail); }} />
        </div>
      )}

      {editing && (
        <div className="gm-box">
          <LangText label="Message d'accueil (affiché après la saisie du code)" value={welcome} onChange={setWelcome} rows={4} />
          <p className="pcms-section-title" style={{ marginTop: 16 }}>Images de l&apos;espace client ({sp.images.length}/12)</p>
          <div className="gm-space-images">
            {sp.images.map((img) => (
              <figure key={img.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/gestion/images?dataset=${dataset}&f=${encodeURIComponent(img.file)}`} alt={img.alt} />
                <input className="pcms-input" value={alts[img.id] ?? img.alt} placeholder="Légende" onChange={(e) => setAlts((a) => ({ ...a, [img.id]: e.target.value }))} />
                <button type="button" className="pcms-btn gm-mini" disabled={busy} onClick={() => { if (window.confirm("Retirer cette image ?")) run("removeSpaceImage", { imageId: img.id }, "Image retirée."); }}>Retirer</button>
              </figure>
            ))}
          </div>
          <label className="pcms-btn gm-mini" style={{ display: "inline-block", marginTop: 8 }}>
            Ajouter une image (JPEG, PNG, WebP — 8 Mo)
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busy} onChange={(e) => { const f = [...e.target.files]; e.target.value = ""; if (f.length) upload(f); }} />
          </label>

          <p className="pcms-section-title" style={{ marginTop: 16 }}>Informations supplémentaires</p>
          {blocks.map((b, k) => (
            <div key={b.id || k} className="gm-space-block">
              <div className="gm-weather-row">
                <select className="pcms-select" value={b.harvestId || ""} onChange={(e) => setBlock(k, { harvestId: e.target.value })}>
                  <option value="">Pour tous les clients</option>
                  {snap.harvests.map((h) => <option key={h.id} value={h.id}>Seulement : {harvestName(snap, h.id)}</option>)}
                </select>
                <button type="button" className="pcms-btn gm-mini" onClick={() => setBlocks((bs) => bs.filter((_, i) => i !== k))}>Supprimer ce bloc</button>
              </div>
              <LangText label="Titre" value={b.title || {}} onChange={(v) => setBlock(k, { title: v })} rows={1} max={160} />
              <LangText label="Texte" value={b.text || {}} onChange={(v) => setBlock(k, { text: v })} rows={4} max={4000} />
            </div>
          ))}
          <button type="button" className="pcms-btn gm-mini" onClick={() => setBlocks((bs) => [...bs, emptyBlock()])}>Ajouter une information</button>
          <p style={{ marginTop: 16 }}>
            <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy} onClick={save}>{busy ? "Enregistrement…" : "Enregistrer l'espace"}</button>
          </p>
        </div>
      )}

      {!editing && (sp.blocks.length > 0 || sp.images.length > 0 || Object.keys(sp.welcome || {}).length > 0) && (
        <div className="gm-box">
          <p className="pcms-section-title">Contenu actuel</p>
          {sp.welcome?.fr && <p style={{ whiteSpace: "pre-wrap" }}>{sp.welcome.fr}</p>}
          <p className="pcms-hint">{sp.images.length} image(s) · {sp.blocks.length} information(s) supplémentaire(s){sp.blocks.some((b) => b.harvestId) ? " (dont certaines réservées à une récolte)" : ""} · langues : {["fr", "en", "ar", "zh", "ja", "ko"].filter((l) => sp.welcome?.[l]).map((l) => l.toUpperCase()).join(", ") || "—"}</p>
        </div>
      )}
    </section>
  );
}
