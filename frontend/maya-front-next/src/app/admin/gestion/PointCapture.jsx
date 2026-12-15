"use client";
// Captage de position en parallèle sur deux cartes : Windy (météo) et
// Google Maps (satellite, relief ou plan), synchronisées (même centre, même zoom).
//
// Les cartes intégrées ne transmettent pas leurs clics (sécurité des navigateurs).
// Une couche de captage transparente posée sur chaque carte convertit donc la
// position du clic en point GPS (projection Web Mercator, la même que celle des
// deux cartes). Glisser déplace les deux cartes ; la molette ou − / + zoome.
// Le « mode navigation libre » rend la main aux cartes elles-mêmes.
//
// Chaque clic (ou adresse / point GPS saisi) ajoute une ligne au tableau :
// point GPS, adresse approximative, relief dans un rayon de 1 km, climat des
// 12 derniers mois et itinéraire à pied. « Enregistrer ce point » le range dans
// les lieux de récolte : relief et climat suivent alors chaque récolte faite à
// ce point jusque dans l'espace client (sans le point GPS exact).
import { useCallback, useEffect, useRef, useState } from "react";

const TILE = 256;
const MIN_Z = 5, MAX_Z = 17;
// La carte Windy intégrée ne dépasse pas le zoom 11 (vérifié : même cadrage que
// Google Maps jusqu'à 11, figée au-delà) : sa projection utilise donc son propre zoom.
const WINDY_MAX_Z = 11;
function project(lat, lon, z) {
  const s = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lon + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
}
function unproject(x, y, z) {
  const s = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / s;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lon: (x / s) * 360 - 180 };
}
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const DIRS = { N: "nord", NE: "nord-est", E: "est", SE: "sud-est", S: "sud", SO: "sud-ouest", O: "ouest", NO: "nord-ouest" };
const KIND = { plat: "plat", vallonne: "vallonné", pentu: "pentu", escarpe: "escarpé" };
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const walkingUrl = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;

function windySrc(c, z) {
  const q = new URLSearchParams({ type: "map", location: "coordinates", metricRain: "mm", metricTemp: "°C", metricWind: "km/h", zoom: String(z), overlay: "wind", product: "ecmwf", level: "surface", lat: String(r6(c.lat)), lon: String(r6(c.lon)) });
  return `https://embed.windy.com/embed.html?${q.toString()}`;
}
function googleSrc(c, z, layer) {
  return `https://maps.google.com/maps?ll=${r6(c.lat)},${r6(c.lon)}&z=${z}&t=${layer}&output=embed`;
}

export function reliefText(r) {
  if (!r) return "—";
  return `${r.altitudeM} m · ${r.minM}–${r.maxM} m sur 1 km (dénivelé ${r.dropM} m) · pente ${r.slopePct} % (${r.slopeDeg}°), terrain ${KIND[r.kind] || "?"}${r.exposure ? `, versant ${DIRS[r.exposure]}` : ""}`;
}
export function climateText(c) {
  if (!c) return "—";
  return `${c.annualMeanC} °C en moyenne (${MONTHS[c.coolestMonth - 1]} ${c.coolestC} °C, ${MONTHS[c.warmestMonth - 1]} ${c.warmestC} °C) · ${c.annualRainMm ?? "?"} mm de pluie par an${c.wettestMonth ? ` (plus arrosé : ${MONTHS[c.wettestMonth - 1]}, plus sec : ${MONTHS[c.driestMonth - 1]})` : ""}`;
}

function CaptureMap({ title, src, nonce, center, zoom, points, active, capture, onPick, onPinClick, onPan, onZoom }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  // Décalage de glissement, remis à zéro dès que le centre ou le zoom change.
  const viewKey = `${center.lat},${center.lon},${zoom}`;
  const [offKey, setOffKey] = useState(viewKey);
  if (offKey !== viewKey) { setOffKey(viewKey); setOff({ x: 0, y: 0 }); }
  const c = project(center.lat, center.lon, zoom);
  const toPx = (p) => { const q = project(p.lat, p.lon, zoom); return { x: q.x - c.x + size.w / 2 + off.x, y: q.y - c.y + size.h / 2 + off.y }; };
  const down = (e) => {
    if (!capture) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 6) d.moved = true;
    if (d.moved) setOff({ x: dx, y: dy });
  };
  const up = (e) => {
    const d = drag.current; drag.current = null; if (!d) return;
    const rect = box.current.getBoundingClientRect();
    if (d.moved) {
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      onPan(unproject(c.x - dx, c.y - dy, zoom));
    } else {
      const px = e.clientX - rect.left - rect.width / 2, py = e.clientY - rect.top - rect.height / 2;
      const p = unproject(c.x + px, c.y + py, zoom);
      onPick({ lat: r6(p.lat), lon: r6(p.lon) });
    }
  };
  const wheel = useRef(0);
  const onWheel = (e) => {
    if (!capture) return;
    const t = Date.now(); if (t - wheel.current < 350) return; wheel.current = t;
    onZoom(e.deltaY < 0 ? 1 : -1);
  };
  return (
    <div className="gm-capmap">
      <div className="gm-capmap-title">{title}</div>
      <div ref={box} className="gm-capmap-box">
        <iframe key={`${src}|${nonce}`} title={title} src={src} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
          style={{ transform: `translate(${off.x}px, ${off.y}px)` }} />
        <div className={`gm-capmap-layer${capture ? " is-on" : ""}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setOff({ x: 0, y: 0 }); }} onWheel={onWheel}>
          {capture && size.w > 0 && points.map((p, i) => {
            const q = toPx(p);
            if (q.x < -20 || q.y < -20 || q.x > size.w + 20 || q.y > size.h + 20) return null;
            return (
              <span
                key={i}
                className={`gm-capmap-pin${p === active ? " is-active" : ""}`}
                style={{ left: q.x, top: q.y }}
                title={`${p.lat}, ${p.lon}`}
                onClick={(e) => { e.stopPropagation(); onPinClick?.(i); }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {i + 1}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function PointCapture({ dataset, initialLat, initialLon, onSaved, onActive }) {
  const [center, setCenter] = useState({ lat: initialLat, lon: initialLon });
  // Recentre quand le lieu de récolte choisi change (sans effacer les points captés).
  const initKey = `${initialLat},${initialLon}`;
  const [seenInit, setSeenInit] = useState(initKey);
  if (seenInit !== initKey) { setSeenInit(initKey); setCenter({ lat: initialLat, lon: initialLon }); }
  const [zoom, setZoom] = useState(14);
  const [layer, setLayer] = useState("k");   // k satellite, p relief, m plan
  const [capture, setCapture] = useState(true);
  const [nonce, setNonce] = useState(0);
  const [rows, setRows] = useState([]);       // points captés (session)
  const [active, setActive] = useState(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState({ terrain: "", foret: "", humidite: "", precision: "" });

  useEffect(() => { onActive?.(active); }, [active, onActive]);

  const post = async (body) => {
    const res = await fetch("/api/admin/gestion/terrain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, ...body }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || "Service indisponible.");
    return d;
  };
  const analyse = useCallback(async (pt, label = "") => {
    const row = { lat: pt.lat, lon: pt.lon, label, loading: true, id: `${pt.lat},${pt.lon},${Date.now()}` };
    setRows((rs) => [row, ...rs].slice(0, 12));
    setActive(row);
    try {
      const d = await post({ mode: "analyse", lat: pt.lat, lon: pt.lon });
      const done = { ...row, ...d.point, label, loading: false };
      setRows((rs) => rs.map((x) => (x.id === row.id ? done : x)));
      setActive((a) => (a && a.id === row.id ? done : a));
    } catch (e) {
      setRows((rs) => rs.map((x) => (x.id === row.id ? { ...x, loading: false, error: e.message } : x)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset]);

  const search = async () => {
    setBusy(true); setMsg(null); setResults([]);
    try {
      const d = await post({ mode: "search", q });
      if (!d.results.length) setMsg({ ok: false, text: "Aucun lieu trouvé : précisez la commune, ou saisissez directement le point GPS (ex. -21.1234, 55.5678)." });
      else if (d.results.length === 1 || d.results[0].gps) choose(d.results[0]);
      else setResults(d.results);
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  };
  const choose = (r) => {
    setResults([]);
    setCenter({ lat: r.lat, lon: r.lon });
    analyse({ lat: r.lat, lon: r.lon }, r.gps ? "" : r.label);
  };
  const save = async (row) => {
    const name = window.prompt("Nom du lieu de récolte (ex. Rucher des Hauts) :", row.label ? row.label.split(",")[0] : "");
    if (name === null) return;
    setBusy(true); setMsg(null);
    try {
      const d = await post({ mode: "save", lat: row.lat, lon: row.lon, name, address: row.label || row.address || "" });
      setRows((rs) => rs.map((x) => (x.id === row.id ? { ...x, savedSiteId: d.site.id, savedName: d.site.name } : x)));
      setMsg({ ok: true, text: `Lieu « ${d.site.name} » enregistré avec son relief et son climat. Les récoltes faites à ce point les afficheront dans l'espace client.` });
      onSaved?.(d.site);
    } catch (e) { setMsg({ ok: false, text: e.message }); }
    setBusy(false);
  };
  // V9.1-04 (§033, §040) — CAPTAGE SUR PLACE : position actuelle du téléphone, haute précision,
  // précision affichée telle que fournie par l'appareil, jamais de position inventée.
  const [locating, setLocating] = useState(false);
  const [offsite, setOffsite] = useState(false);
  const searchRef = useRef(null);
  const myPosition = () => {
    if (locating) return; // double clic
    if (typeof window !== "undefined" && !window.isSecureContext) return setMsg({ ok: false, text: "La localisation exige une connexion sécurisée (HTTPS)." });
    if (!navigator.geolocation) return setMsg({ ok: false, text: "Localisation indisponible sur cet appareil : utilisez le captage hors lieu de récolte." });
    setOffsite(false); setLocating(true);
    setMsg({ ok: true, text: "Localisation du téléphone en cours… Acceptez la demande d'autorisation si elle s'affiche." });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const acc = Number.isFinite(p.coords.accuracy) ? Math.round(p.coords.accuracy) : null;
        const pt = { lat: r6(p.coords.latitude), lon: r6(p.coords.longitude) };
        setCenter(pt); setZoom((z) => Math.max(z, 17)); setNonce((n) => n + 1);
        analyse(pt, `Capté sur place${acc !== null ? ` (précision ± ${acc} m)` : ""}`);
        if (acc !== null) setInfo((v) => ({ ...v, precision: `± ${acc} m (téléphone)` }));
        setMsg(acc !== null && acc > 50
          ? { ok: false, text: `Point capté, mais précision faible (± ${acc} m). Placez-vous à découvert et recaptez si besoin.` }
          : { ok: true, text: `Point capté sur place${acc !== null ? ` (précision ± ${acc} m)` : ""}. Le relief et le climat se remplissent ; vérifiez puis « Enregistrer ce point ».` });
      },
      (err) => {
        setLocating(false);
        const text = err?.code === 1 ? "Localisation refusée : autorisez la position pour ce site dans les réglages du navigateur, puis recommencez."
          : err?.code === 3 ? "Délai dépassé : le GPS n'a pas répondu. Vérifiez qu'il est activé et recommencez."
          : "Position indisponible (GPS désactivé ou signal insuffisant).";
        setMsg({ ok: false, text });
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };
  // CAPTAGE HORS LIEU DE RÉCOLTE (§032) : recherche, coordonnées ou clic sur la carte ; la position
  // du téléphone n'est jamais utilisée dans ce mode.
  const startOffsite = () => {
    setOffsite(true);
    if (!capture) { setCapture(true); setNonce((n) => n + 1); }
    setMsg(null);
    setTimeout(() => searchRef.current?.focus(), 0);
  };
  const zoomBy = (d) => setZoom((z) => Math.min(MAX_Z, Math.max(MIN_Z, z + d)));
  const pick = (pt) => analyse(pt);
  const toggleCapture = () => { setCapture((v) => !v); if (!capture) setNonce((n) => n + 1); };
  const remove = (id) => {
    setRows((rs) => rs.filter((x) => x.id !== id));
    setActive((a) => (a && a.id === id ? null : a));
    setMsg({ ok: true, text: "Point supprimé." });
  };
  const pins = rows.filter((r) => Number.isFinite(r.lat));

  return (
    <div className="gm-capture">
      <p className="pcms-panel-title" style={{ marginTop: 18 }}>2. Point de récolte : GPS, relief, climat</p>
      <div className="gm-capture-modes">
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Captage sur place</p>
          <p className="gm-capture-mode-text">Vous êtes au rucher : le téléphone donne sa position actuelle (autorisation demandée).</p>
          <button type="button" className="pcms-btn gm-capture-big" disabled={locating} onClick={myPosition}>{locating ? "Localisation en cours…" : "Capter le point GPS sur le lieu de récolte"}</button>
        </div>
        <div className="gm-capture-mode">
          <p className="gm-capture-mode-title">Captage hors lieu de récolte</p>
          <p className="gm-capture-mode-text">Vous êtes à la maison et connaissez l&apos;adresse ou l&apos;emplacement du rucher : captez le point à distance.</p>
          <button type="button" className={`pcms-btn gm-capture-big${offsite ? " is-on" : ""}`} onClick={startOffsite}>Ajouter un point hors lieu de récolte</button>
        </div>
      </div>
      {offsite && <p className="pcms-notice">Captage hors lieu de récolte : saisissez l&apos;adresse, le lieu-dit ou les coordonnées ci-dessous, ou touchez la carte. La position du téléphone n&apos;est pas utilisée.</p>}
      <div className="gm-capmaps">
        <CaptureMap title={`Windy — météo${zoom > WINDY_MAX_Z ? ` (zoom ${WINDY_MAX_Z} maximum)` : ""}`} src={windySrc(center, Math.min(zoom, WINDY_MAX_Z))} nonce={nonce} center={center} zoom={Math.min(zoom, WINDY_MAX_Z)} points={pins} active={active} capture={capture} onPick={pick} onPinClick={(i) => remove(pins[i].id)} onPan={setCenter} onZoom={zoomBy} />
        <CaptureMap title={`Google Maps — ${layer === "k" ? "satellite" : layer === "p" ? "relief" : "plan"}`} src={googleSrc(center, zoom, layer)} nonce={nonce} center={center} zoom={zoom} points={pins} active={active} capture={capture} onPick={pick} onPinClick={(i) => remove(pins[i].id)} onPan={setCenter} onZoom={zoomBy} />
      </div>
      <div className="gm-capture-tools">
        <button type="button" className={`pcms-btn gm-mini${capture ? " is-on" : ""}`} onClick={toggleCapture}>{capture ? "Mode captage GPS : activé" : "Mode navigation libre"}</button>
        <span className="gm-capture-zoom">
          <button type="button" className="pcms-btn gm-mini" aria-label="Zoom arrière" onClick={() => zoomBy(-1)}>−</button>
          <span>zoom {zoom}</span>
          <button type="button" className="pcms-btn gm-mini" aria-label="Zoom avant" onClick={() => zoomBy(1)}>+</button>
        </span>
        {[["k", "Satellite"], ["p", "Relief"], ["m", "Plan"]].map(([k, l]) => (
          <button key={k} type="button" className={`pcms-btn gm-mini${layer === k ? " is-on" : ""}`} onClick={() => setLayer(k)}>{l}</button>
        ))}
        {active && Number.isFinite(active.lat) && <button type="button" className="pcms-btn gm-mini" onClick={() => setCenter({ lat: active.lat, lon: active.lon })}>Recentrer sur le point</button>}
        <a className="pcms-btn gm-mini" href={`https://www.windy.com/?${r6(center.lat)},${r6(center.lon)},${zoom}`} target="_blank" rel="noopener noreferrer">Ouvrir Windy</a>
      </div>
      <p className="pcms-hint" style={{ marginBottom: 12 }}>{capture ? "Un clic (ou un toucher) sur une carte capte le point ; glisser déplace les deux cartes ; molette ou − / + pour zoomer." : "Navigation libre : les cartes réagissent normalement, mais leurs clics ne sont pas captés. Réactivez le mode captage pour recaler les cartes et capter un point."}</p>

      <div className="gm-capture-info" style={{ marginBottom: 18, padding: 12, background: "rgba(255,255,255,0.05)", borderRadius: 8 }}>
        <p style={{ fontSize: "0.9em", marginBottom: 8, opacity: 0.8 }}><b>Compléments pour la fiche rucher (relief & environnement) :</b></p>
        <div className="gm-weather-row" style={{ gap: 8 }}>
          <input className="pcms-input" style={{ flex: 1 }} placeholder="Terrain (ex. calcaire, volcanique)" value={info.terrain} onChange={(e) => setInfo({ ...info, terrain: e.target.value })} />
          <input className="pcms-input" style={{ flex: 1 }} placeholder="Forêt / Végétation" value={info.foret} onChange={(e) => setInfo({ ...info, foret: e.target.value })} />
          <input className="pcms-input" style={{ flex: 1 }} placeholder="Humidité" value={info.humidite} onChange={(e) => setInfo({ ...info, humidite: e.target.value })} />
          <input className="pcms-input" style={{ flex: 1 }} placeholder="Précision localisation" value={info.precision} onChange={(e) => setInfo({ ...info, precision: e.target.value })} />
        </div>
      </div>

      <p className="gm-weather-help">Saisissez l&apos;<b>adresse approximative</b> du point de récolte (ou à proximité) <b>ou son point GPS</b>, ou bien <b>cliquez / touchez directement l&apos;une des deux cartes</b> ci-dessus. Chaque point donne automatiquement : <b>coordonnées GPS</b>, <b>relief dans un rayon de 1 km</b>, <b>climat des 12 derniers mois</b> et <b>itinéraire à pied</b>.</p>
      <div className="gm-weather-row">
        <input ref={searchRef} className="pcms-input" style={{ flex: "1 1 260px" }} value={q} placeholder="Adresse approximative ou point GPS du point de récolte" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} />
        <button type="button" className="pcms-btn gm-mini" disabled={busy || !q.trim()} onClick={search}>Chercher</button>
        <a className="pcms-btn gm-mini" href="https://meteofrance.re/fr" target="_blank" rel="noopener noreferrer">Météo-France</a>
      </div>
      {msg && <p className={msg.ok ? "pcms-notice" : "pcms-error"}>{msg.text}</p>}
      {rows.length > 0 && (
        <div className="gm-scroll" style={{ marginTop: 12 }}>
          <table className="gm-table gm-weather-table">
            <thead><tr><th>#</th><th>Point GPS</th><th>Adresse approximative</th><th>Relief (rayon 1 km)</th><th>Climat (12 mois)</th><th>Accès</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={r === active ? "is-active" : ""} onClick={() => setActive(r)}>
                  <td data-label="#">{i + 1}</td>
                  <td data-label="Point GPS" dir="ltr">{r.lat}, {r.lon}</td>
                  <td data-label="Adresse approximative">{r.loading ? "…" : r.address || r.label || "—"}</td>
                  <td data-label="Relief (rayon 1 km)">{r.loading ? "Analyse en cours…" : r.error ? <span className="pcms-error">{r.error}</span> : reliefText(r.relief)}</td>
                  <td data-label="Climat (12 mois)">{r.loading ? "…" : climateText(r.climate)}</td>
                  <td data-label="Accès"><a href={walkingUrl(r.lat, r.lon)} target="_blank" rel="noopener noreferrer">Itinéraire à pied</a></td>
                  <td data-label="Actions">
                    {r.savedSiteId ? <b>Lieu « {r.savedName} »</b> : <button type="button" className="pcms-btn gm-mini" disabled={busy || r.loading || !!r.error} onClick={(e) => { e.stopPropagation(); save(r); }}>Enregistrer ce point</button>}
                    <button type="button" className="pcms-btn gm-mini" disabled={busy || !Number.isFinite(r.lat)} onClick={(e) => { e.stopPropagation(); remove(r.id); }}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
