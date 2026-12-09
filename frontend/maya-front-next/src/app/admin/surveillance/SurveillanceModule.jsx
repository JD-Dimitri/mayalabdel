"use client";

// Module SURVEILLANCE (espace admin) : organisé comme le module Gestion
// (onglets, panneaux, mêmes styles), avec ses propres rubriques :
// vue en direct, caméras, images, journal, paramètres, guide d'installation.
// Les images ne sont visibles que dans l'administration.

import { useCallback, useEffect, useState } from "react";
import { serif, pcmsStyleSheet } from "@/cms/components/ProductForm/formStyles";

const TABS = [
  ["direct", "Vue en direct"],
  ["cameras", "Caméras"],
  ["images", "Images"],
  ["journal", "Journal"],
  ["parametres", "Paramètres"],
  ["guide", "Guide d'installation"],
];

const css = `
  .sv-tabs { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:0 auto 28px; max-width:1040px; }
  .sv-tab { border:1px solid rgba(217,163,95,.35); background:transparent; color:rgba(244,199,124,.75); padding:8px 14px; font-size:15px; cursor:pointer; }
  .sv-tab[aria-selected=true] { background:#d9a35f; color:#0a0a0a; }
  .sv-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin-bottom:24px; }
  .sv-kpi { border:1px solid rgba(217,163,95,.2); padding:14px; }
  .sv-kpi b { display:block; color:#f4c77c; font-size:26px; font-weight:400; }
  .sv-kpi span { color:rgba(255,255,255,.5); font-size:12px; letter-spacing:.12em; text-transform:uppercase; }
  .sv-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:16px; }
  .sv-tile { border:1px solid rgba(217,163,95,.3); background:rgba(255,255,255,.02); }
  .sv-tile-img { aspect-ratio:16/9; background:#050505; display:flex; align-items:center; justify-content:center; color:rgba(255,255,255,.35); font-size:14px; overflow:hidden; }
  .sv-tile-img img { width:100%; height:100%; object-fit:cover; display:block; cursor:zoom-in; }
  .sv-tile-body { padding:10px 12px; }
  .sv-tile-name { color:#f4c77c; font-size:18px; margin:0; }
  .sv-badge { display:inline-block; padding:0 8px; border-radius:9999px; font-size:12px; letter-spacing:.06em; border:1px solid; margin-inline-start:6px; }
  .sv-on { color:#8fd19e; border-color:rgba(143,209,158,.6); } .sv-off { color:#f0a085; border-color:rgba(240,160,133,.6); } .sv-wait { color:rgba(244,199,124,.8); border-color:rgba(244,199,124,.5); }
  .sv-table { width:100%; border-collapse:collapse; font-size:15px; color:rgba(255,255,255,.85); }
  .sv-table th { text-align:left; color:rgba(217,163,95,.8); font-weight:400; font-size:12px; letter-spacing:.1em; text-transform:uppercase; padding:8px; border-bottom:1px solid rgba(217,163,95,.3); }
  .sv-table td { padding:8px; border-bottom:1px solid rgba(217,163,95,.1); vertical-align:top; }
  .sv-scroll { overflow-x:auto; }
  .sv-key { font-family:monospace; font-size:14px; color:#f4c77c; background:rgba(217,163,95,.08); border:1px dashed rgba(217,163,95,.5); padding:10px; word-break:break-all; }
  .sv-gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:8px; }
  .sv-gallery figure { margin:0; border:1px solid rgba(217,163,95,.2); }
  .sv-gallery img { width:100%; aspect-ratio:4/3; object-fit:cover; display:block; cursor:zoom-in; }
  .sv-gallery figcaption { font-size:12px; padding:4px 6px; color:rgba(255,255,255,.6); display:flex; gap:6px; align-items:center; }
  .sv-zoom { position:fixed; inset:0; background:rgba(0,0,0,.92); z-index:1400; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px; }
  .sv-zoom img { max-width:100%; max-height:85vh; object-fit:contain; border:1px solid rgba(217,163,95,.4); }
  .sv-guide h3 { color:#f4c77c; font-weight:400; letter-spacing:.08em; margin:22px 0 8px; }
  .sv-guide li { margin:4px 0; line-height:1.55; }
  .sv-guide code { color:#f4c77c; }
  @media (max-width:640px) { .sv-grid { grid-template-columns:1fr; } }
`;

function Field({ label, children }) {
  return (
    <label className="pcms-field" style={serif}>
      <span className="pcms-label">{label}</span>
      {children}
    </label>
  );
}

const imgUrl = (i) => `/api/admin/surveillance/image?cam=${encodeURIComponent(i.cameraId)}&f=${encodeURIComponent(i.file)}`;
const fmt = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium" }) : "—");
const badge = (status) => <span className={`sv-badge ${status === "en ligne" ? "sv-on" : status === "silencieuse" || status === "désactivée" ? "sv-off" : "sv-wait"}`}>{status}</span>;

export default function SurveillanceModule() {
  const [tab, setTab] = useState("direct");
  const [snap, setSnap] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [zoom, setZoom] = useState(null);
  const [keyShown, setKeyShown] = useState(null); // { id, key }
  const [tick, setTick] = useState(0);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/surveillance", { cache: "no-store" });
      if (res.status === 401) { window.location.href = "/admin/login?next=/admin/surveillance"; return; }
      setSnap(await res.json());
    } catch { setError("Chargement impossible."); }
  }, []);
  useEffect(() => { const t = setTimeout(reload, 0); return () => clearTimeout(t); }, [reload]);
  // Vue en direct : rafraîchissement automatique toutes les 15 s.
  useEffect(() => {
    if (tab !== "direct") return undefined;
    const t = setInterval(() => { setTick((n) => n + 1); reload(); }, 15000);
    return () => clearInterval(t);
  }, [tab, reload]);

  const run = async (action, payload, ok, password) => {
    setError(""); setNotice("");
    try {
      const res = await fetch("/api/admin/surveillance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, payload, password }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || "Action impossible."); return null; }
      if (ok) setNotice(ok);
      await reload();
      return d.result;
    } catch { setError("Action impossible (réseau)."); return null; }
  };

  if (!snap) return <p className="pcms-hint" style={{ ...serif, textAlign: "center" }}>Chargement…</p>;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const camName = (id) => snap.cameras.find((c) => c.id === id)?.name || "caméra supprimée";
  const online = snap.cameras.filter((c) => c.status === "en ligne").length;

  return (
    <div className="pcms-container">
      <style>{pcmsStyleSheet + css}</style>
      <div className="sv-tabs" role="tablist" style={serif}>
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className="sv-tab" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {error && <p className="pcms-error" style={serif}>{error}</p>}
      {notice && <p className="pcms-notice" style={serif}>{notice}</p>}
      {keyShown && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Connexion de la caméra « {camName(keyShown.id)} »</p>
          <p style={{ color: "#f0a085" }}>Clé secrète affichée UNE SEULE FOIS : copiez-la maintenant dans la configuration de la caméra. Elle n&apos;est conservée que sous forme chiffrée (hachage).</p>
          <p className="pcms-label">Adresse d&apos;envoi (HTTPS, méthode POST)</p>
          <div className="sv-key">{origin}/api/surveillance/ingest/{keyShown.id}</div>
          <p className="pcms-label" style={{ marginTop: 10 }}>Clé secrète</p>
          <div className="sv-key">{keyShown.key}</div>
          <p className="pcms-hint">En-tête recommandé : <code>Authorization: Bearer &lt;clé&gt;</code>. Pour une caméra qui ne sait pas envoyer d&apos;en-tête : <code>{`${origin}/api/surveillance/ingest/${keyShown.id}?key=<clé>`}</code>. Corps : l&apos;image JPEG (ou formulaire avec un fichier).</p>
          <p className="pcms-hint">Test depuis un ordinateur : <code>{`curl -X POST -H "Authorization: Bearer <clé>" -H "Content-Type: image/jpeg" --data-binary @photo.jpg ${origin}/api/surveillance/ingest/${keyShown.id}`}</code></p>
          <button type="button" className="pcms-btn" onClick={() => setKeyShown(null)}>J&apos;ai copié la clé</button>
        </section>
      )}

      {tab === "direct" && (
        <section className="pcms-panel" style={serif}>
          <div className="sv-kpis">
            <div className="sv-kpi"><b>{snap.cameras.length}</b><span>Caméras</span></div>
            <div className="sv-kpi"><b>{online}</b><span>En ligne</span></div>
            <div className="sv-kpi"><b>{snap.images.length}</b><span>Images conservées</span></div>
            <div className="sv-kpi"><b>{snap.images[0] ? fmt(snap.images[0].receivedAt) : "—"}</b><span>Dernière image</span></div>
          </div>
          {snap.cameras.length === 0 && <p className="pcms-hint">Aucune caméra pour l&apos;instant. Ajoutez-en une dans l&apos;onglet « Caméras » : chaque caméra reçoit son adresse d&apos;envoi et sa clé secrète. Voir le « Guide d&apos;installation ».</p>}
          <div className="sv-grid">
            {snap.cameras.map((c) => (
              <div key={c.id} className="sv-tile">
                <div className="sv-tile-img">
                  {c.lastImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`${imgUrl(c.lastImage)}&t=${tick}`} alt={`Dernière image — ${c.name}`} onClick={() => setZoom(c.lastImage)} />
                  ) : c.mode === "flux" && c.streamUrl ? <a className="pcms-btn" href={c.streamUrl} target="_blank" rel="noopener noreferrer">Ouvrir le direct ↗</a> : <span>En attente de la première image</span>}
                </div>
                <div className="sv-tile-body">
                  <p className="sv-tile-name">{c.name}{badge(c.status)}</p>
                  <p className="pcms-hint" style={{ margin: "4px 0 0" }}>{c.location || "emplacement non précisé"} · {c.lastImage ? `dernière image ${fmt(c.lastImage.receivedAt)}` : "aucune image"}</p>
                  {c.mode === "flux" && c.streamUrl && c.lastImage && <a className="pcms-btn gm-mini" style={{ marginTop: 6 }} href={c.streamUrl} target="_blank" rel="noopener noreferrer">Vidéo en direct ↗</a>}
                </div>
              </div>
            ))}
          </div>
          <p className="pcms-hint" style={{ marginTop: 12 }}>Actualisation automatique toutes les 15 secondes.</p>
        </section>
      )}

      {tab === "cameras" && <Cameras snap={snap} run={run} onKey={setKeyShown} />}

      {tab === "images" && <Images snap={snap} run={run} onZoom={setZoom} camName={camName} />}

      {tab === "journal" && (
        <section className="pcms-panel" style={serif}>
          <p className="pcms-panel-title">Journal</p>
          {snap.events.length === 0 ? <p className="pcms-hint">Aucun évènement.</p> : (
            <div className="sv-scroll"><table className="sv-table"><thead><tr><th>Date</th><th>Évènement</th><th>Caméra</th><th>Détail</th></tr></thead><tbody>
              {snap.events.map((e) => <tr key={e.id}><td>{fmt(e.at)}</td><td>{e.type}</td><td>{e.cameraId ? camName(e.cameraId) : "—"}</td><td>{e.detail}</td></tr>)}
            </tbody></table></div>
          )}
        </section>
      )}

      {tab === "parametres" && <SettingsPanel st={snap.settings} run={run} />}

      {tab === "guide" && <Guide origin={origin} />}

      {zoom && (
        <div className="sv-zoom" role="dialog" aria-modal="true" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imgUrl(zoom)} alt={`Image du ${fmt(zoom.receivedAt)}`} />
          <p style={{ ...serif, color: "#f4c77c" }}>{camName(zoom.cameraId)} · {fmt(zoom.receivedAt)} · <a href={imgUrl(zoom)} download style={{ color: "#d9a35f" }} onClick={(e) => e.stopPropagation()}>Télécharger</a></p>
        </div>
      )}
    </div>
  );
}

function BulkRemoval({kind,items,selected,setSelected,run}) {
  const [ids,setIds]=useState(null);const [password,setPassword]=useState("");const [phrase,setPhrase]=useState("");const [busy,setBusy]=useState(false);
  const remove=async()=>{setBusy(true);try{const r=await run("deleteSelection",{kind,ids,phrase},"Sélection supprimée.",password);if(r){setIds(null);setSelected([]);setPassword("");setPhrase("");}}finally{setBusy(false);}};
  return <>
    <div className="pcms-actions"><label className="pcms-checkbox-label"><input type="checkbox" checked={items.length>0&&items.every(i=>selected.includes(i.id))} onChange={e=>setSelected(e.target.checked?items.map(i=>i.id):[])}/>Tout sélectionner</label><button type="button" className="pcms-btn pcms-btn-danger" disabled={!selected.length} onClick={()=>setIds(items.filter(i=>selected.includes(i.id)).map(i=>i.id))}>Supprimer la sélection</button><button type="button" className="pcms-btn pcms-btn-danger" disabled={!items.length} onClick={()=>setIds(items.map(i=>i.id))}>Supprimer tout</button></div>
    {ids && <div className="pcms-panel" role="dialog" aria-label="Confirmer la suppression"><p>{ids.length} {kind==='cameras'?'caméra(s) et toutes leurs images':'image(s)'} seront définitivement supprimées.</p><div className="pcms-form-grid"><Field label="Saisissez je supprime tout"><input className="pcms-input" value={phrase} onChange={e=>setPhrase(e.target.value)}/></Field><Field label="Mot de passe administrateur"><input type="password" autoComplete="current-password" className="pcms-input" value={password} onChange={e=>setPassword(e.target.value)}/></Field></div><div className="pcms-actions"><button type="button" className="pcms-btn pcms-btn-danger" disabled={busy||!ids.length||phrase!=="je supprime tout"||!password} onClick={remove}>Confirmer la suppression</button><button type="button" className="pcms-btn" disabled={busy} onClick={()=>{setIds(null);setPassword("");setPhrase("");}}>Annuler</button></div></div>}
  </>;
}

function Cameras({ snap, run, onKey }) {
  const [selected,setSelected]=useState([]);
  const empty = { id: "", name: "", location: "", brand: "", mode: "envoi", streamUrl: "", expectedEveryMinutes: "60", note: "", active: true };
  const [f, setF] = useState(empty);
  const bind = (k) => ({ className: "pcms-input", value: f[k] ?? "", onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const save = async () => {
    const r = await run(f.id ? "updateCamera" : "createCamera", { ...f, id: f.id || undefined }, f.id ? "Caméra modifiée." : "Caméra ajoutée.");
    if (r && r.key) onKey(r);
    if (r) setF(empty);
  };
  return (
    <section className="pcms-panel" style={serif}>
      <p className="pcms-panel-title">Caméras</p>
      <BulkRemoval kind="cameras" items={snap.cameras} selected={selected} setSelected={setSelected} run={run}/>
      {snap.cameras.length > 0 && (
        <div className="sv-scroll"><table className="sv-table"><thead><tr><th>Caméra</th><th>Emplacement</th><th>Connexion</th><th>Statut</th><th>Images</th><th /></tr></thead><tbody>
          {snap.cameras.map((c) => (
            <tr key={c.id}>
              <td><label className="pcms-checkbox-label"><input type="checkbox" checked={selected.includes(c.id)} onChange={e=>setSelected(s=>e.target.checked?[...s,c.id]:s.filter(id=>id!==c.id))}/>{c.name}</label><div className="pcms-hint">{c.brand}</div></td>
              <td>{c.location}</td>
              <td>{c.mode === "envoi" ? `envoi d'images (attendu toutes les ${c.expectedEveryMinutes} min)` : "flux en direct"}{c.streamUrl && <div className="pcms-hint">flux : {c.streamUrl.replace(/\/\/[^@/]*@/, "//•••@").slice(0, 60)}</div>}</td>
              <td>{badge(c.status)}</td>
              <td>{c.imageCount}</td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button type="button" className="pcms-btn gm-mini" onClick={() => setF({ ...empty, ...c, expectedEveryMinutes: String(c.expectedEveryMinutes || 60) })}>Modifier</button>
                <button type="button" className="pcms-btn gm-mini" onClick={async () => { if (window.confirm("Créer une nouvelle clé ? L'ancienne cessera immédiatement de fonctionner : il faudra reconfigurer la caméra.")) { const r = await run("newCameraKey", { id: c.id }, "Nouvelle clé créée."); if (r) onKey(r); } }}>Nouvelle clé</button>
                <button type="button" className="pcms-btn gm-mini" onClick={() => run("updateCamera", { id: c.id, active: !c.active }, c.active ? "Caméra désactivée." : "Caméra réactivée.")}>{c.active ? "Désactiver" : "Réactiver"}</button>
                <button type="button" className="pcms-btn gm-mini" onClick={() => { const n = window.prompt(`Supprimer la caméra et TOUTES ses images. Saisissez son nom exact : ${c.name}`); if (n) run("deleteCamera", { id: c.id, confirm: n }, "Caméra supprimée."); }}>Supprimer</button>
              </td>
            </tr>
          ))}
        </tbody></table></div>
      )}
      <p className="pcms-section-title" style={{ marginTop: 20 }}>{f.id ? "Modifier la caméra" : "Ajouter une caméra"}</p>
      <div className="pcms-form-grid">
        <Field label="Nom"><input {...bind("name")} placeholder="ex. Rucher des Hauts — entrée" /></Field>
        <Field label="Emplacement"><input {...bind("location")} placeholder="ex. Rucher de la Plaine, côté forêt" /></Field>
        <Field label="Marque et modèle"><input {...bind("brand")} placeholder="à compléter après le choix du matériel" /></Field>
        <Field label="Mode de connexion"><select className="pcms-select" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="envoi">La caméra envoie ses images au site</option><option value="flux">Vidéo en direct (adresse de flux)</option></select></Field>
        <Field label="Adresse du flux en direct (https://…, facultatif)"><input {...bind("streamUrl")} placeholder="https://…" /></Field>
        <Field label="Image attendue au moins toutes les (minutes)"><input {...bind("expectedEveryMinutes")} inputMode="numeric" /></Field>
        <Field label="Note"><input {...bind("note")} /></Field>
      </div>
      <button type="button" className="pcms-btn pcms-btn-primary" onClick={save}>{f.id ? "Enregistrer" : "Ajouter la caméra"}</button>
      {f.id && <button type="button" className="pcms-btn" onClick={() => setF(empty)}>Annuler</button>}
      <p className="pcms-hint" style={{ marginTop: 10 }}>À l&apos;ajout, le site crée l&apos;adresse d&apos;envoi et la clé secrète de la caméra (affichée une seule fois). Une caméra sans image depuis deux fois l&apos;intervalle attendu passe « silencieuse ».</p>
    </section>
  );
}

function Images({ snap, run, onZoom, camName }) {
  const [cam, setCam] = useState("");
  const [sel, setSel] = useState(() => new Set());
  const list = snap.images.filter((i) => !cam || i.cameraId === cam);
  const toggle = (id) => setSel((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <section className="pcms-panel" style={serif}>
      <p className="pcms-panel-title">Images</p>
      <BulkRemoval kind="images" items={list} selected={[...sel]} setSelected={ids=>setSel(new Set(ids))} run={run}/>
      <div className="pcms-actions" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <select className="pcms-select" style={{ maxWidth: 280 }} value={cam} onChange={(e) => setCam(e.target.value)}><option value="">Toutes les caméras</option>{snap.cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <span className="pcms-hint">{list.length} image(s) · {sel.size} sélectionnée(s)</span>
        <button type="button" className="pcms-btn gm-mini" disabled={!sel.size} onClick={async () => { if (window.confirm(`Supprimer ${sel.size} image(s) ?`)) { const r = await run("deleteImages", { ids: [...sel] }, "Images supprimées."); if (r) setSel(new Set()); } }}>Supprimer la sélection</button>
      </div>
      {list.length === 0 ? <p className="pcms-hint">Aucune image reçue.</p> : (
        <div className="sv-gallery">
          {list.map((i) => (
            <figure key={i.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgUrl(i)} alt={`${camName(i.cameraId)} ${fmt(i.receivedAt)}`} loading="lazy" onClick={() => onZoom(i)} />
              <figcaption><input type="checkbox" checked={sel.has(i.id)} onChange={() => toggle(i.id)} aria-label="Sélectionner" />{fmt(i.receivedAt)}<br />{camName(i.cameraId)}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

function SettingsPanel({ st, run }) {
  const [f, setF] = useState({ retentionDays: String(st.retentionDays), maxImagesPerCamera: String(st.maxImagesPerCamera), offlineAfterMinutes: String(st.offlineAfterMinutes) });
  const bind = (k) => ({ className: "pcms-input", inputMode: "numeric", value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <section className="pcms-panel" style={serif}>
      <p className="pcms-panel-title">Paramètres</p>
      <div className="pcms-form-grid">
        <Field label="Conservation des images (jours)"><input {...bind("retentionDays")} /></Field>
        <Field label="Images conservées au maximum par caméra"><input {...bind("maxImagesPerCamera")} /></Field>
        <Field label="Délai par défaut avant « silencieuse » (minutes)"><input {...bind("offlineAfterMinutes")} /></Field>
      </div>
      <button type="button" className="pcms-btn pcms-btn-primary" onClick={() => run("updateSettings", f, "Paramètres enregistrés.")}>Enregistrer</button>
      <p className="pcms-hint" style={{ marginTop: 10 }}>Les images plus anciennes ou au-delà du maximum sont effacées automatiquement à chaque nouvelle image. Elles sont stockées hors du dossier public du site et ne sont visibles qu&apos;une fois connecté à l&apos;administration.</p>
    </section>
  );
}

function Guide({ origin }) {
  return (
    <section className="pcms-panel sv-guide" style={serif}>
      <p className="pcms-panel-title">Guide d&apos;installation</p>
      <p>Organisation : le propriétaire installe les caméras au rucher (La Réunion) ; l&apos;administrateur (Paris) crée chaque caméra ici et configure sa connexion à distance.</p>
      <h3>1. Critères pour choisir les caméras</h3>
      <ul>
        <li><b>Connexion au rucher</b> : sans box internet sur place, choisir une caméra <b>4G</b> (carte SIM) ou une caméra Wi-Fi reliée à un <b>routeur 4G</b>. Vérifier la couverture 4G exacte du rucher.</li>
        <li><b>Énergie</b> : panneau solaire + batterie si aucune prise ; prévoir l&apos;ensoleillement réel et les jours de pluie.</li>
        <li><b>Envoi d&apos;images vers un site web</b> (indispensable pour ce module) : la caméra doit savoir envoyer une photo à chaque détection ou à intervalle régulier par <b>HTTP(S) POST</b> (« HTTP notification / upload », « HTTP event », « webhook ») — à défaut par <b>FTP</b> (prévu en évolution). Vérifier ce point dans la fiche technique avant l&apos;achat.</li>
        <li><b>Vidéo en direct</b> (facultatif) : application du fabricant, ou adresse de flux (RTSP / ONVIF / HLS). Un flux RTSP n&apos;est pas lisible directement dans un navigateur : il faudra une passerelle (petit serveur) ou le service cloud du fabricant.</li>
        <li><b>Extérieur</b> : étanchéité IP66/IP67, vision de nuit, détection de personne (moins de fausses alertes dues aux abeilles et à la végétation), fixation antivol.</li>
        <li><b>Configuration à distance</b> : accès au réglage de la caméra depuis Paris (application ou portail du fabricant).</li>
      </ul>
      <h3>2. Sur place (propriétaire)</h3>
      <ul>
        <li>Installer la caméra, l&apos;alimentation et la connexion (SIM ou routeur 4G) ; vérifier la réception.</li>
        <li>Associer la caméra au compte du fabricant et partager l&apos;accès avec l&apos;administrateur.</li>
        <li>Envoyer à l&apos;administrateur : marque et modèle exacts, emplacement, photo de l&apos;installation.</li>
      </ul>
      <h3>3. À distance (administrateur)</h3>
      <ul>
        <li>Onglet « Caméras » → « Ajouter une caméra » : le site donne l&apos;<b>adresse d&apos;envoi</b> et la <b>clé secrète</b>.</li>
        <li>Dans le réglage de la caméra : envoi HTTP(S) POST vers <code>{origin}/api/surveillance/ingest/&lt;identifiant&gt;</code>, en-tête <code>Authorization: Bearer &lt;clé&gt;</code> (ou <code>?key=&lt;clé&gt;</code>), image JPEG.</li>
        <li>Vérifier dans « Vue en direct » l&apos;arrivée de la première image ; régler l&apos;intervalle attendu.</li>
      </ul>
      <h3>4. Sécurité</h3>
      <ul>
        <li>Une clé par caméra, affichée une seule fois, conservée chiffrée ; « Nouvelle clé » révoque l&apos;ancienne.</li>
        <li>Envois en HTTPS uniquement ; images stockées hors du dossier public, visibles seulement par l&apos;administrateur.</li>
        <li>Respect de la vie privée : filmer le rucher, pas la voie publique ni les terrains voisins ; signaler la vidéosurveillance par un panneau si le lieu est accessible.</li>
      </ul>
    </section>
  );
}
