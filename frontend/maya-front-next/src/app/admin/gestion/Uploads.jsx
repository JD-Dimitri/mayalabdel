"use client";
// V5 §16 / §19 — sélection multiple de fichiers avant envoi.
//
//  - plusieurs fichiers par sélection, et plusieurs sélections successives : les fichiers s'AJOUTENT
//    (un nouveau choix ne remplace jamais les fichiers déjà retenus) ;
//  - doublons (même nom, même taille) ignorés ;
//  - chaque fichier : nom, taille, aperçu (images), bouton « Retirer » ;
//  - total cumulé et limite affichés ; le bouton d'envoi du parent reste responsable de l'envoi.
// Les contrôles définitifs (type réel par signature, taille, nom) sont refaits par le serveur.
import { useEffect, useMemo, useRef, useState } from "react";

export const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
const keyOf = (f) => `${f.name}|${f.size}|${f.lastModified}`;

function Thumb({ file }) {
  const url = useMemo(() => (file.type.startsWith("image/") ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (!url) return <span className="gm-fp-ico" aria-hidden="true">{file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "PDF" : file.type.startsWith("video/") ? "VID" : "DOC"}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="gm-fp-thumb" src={url} alt="" />;
}

/**
 * files / onChange : liste contrôlée par le parent.
 * accept : attribut accept du champ ; maxTotal : limite cumulée (octets) ; maxFiles : nombre maximal.
 */
export function FilePicker({ files, onChange, accept, maxTotal = 15 * 1024 * 1024, maxFiles = 20, label = "Ajouter des fichiers", disabled = false, hint }) {
  const input = useRef(null);
  const [warn, setWarn] = useState("");
  const total = files.reduce((n, f) => n + f.size, 0);
  const add = (list) => {
    const known = new Set(files.map(keyOf));
    const next = [...files];
    let skipped = 0;
    for (const f of list) {
      if (known.has(keyOf(f))) { skipped++; continue; }
      if (next.length >= maxFiles) { setWarn(`${maxFiles} fichiers au maximum.`); break; }
      next.push(f); known.add(keyOf(f));
    }
    setWarn(skipped ? `${skipped} fichier(s) déjà dans la liste, ignoré(s).` : "");
    onChange(next);
  };
  const over = total > maxTotal;
  return (
    <div className="gm-fp">
      <div className="pcms-actions" style={{ marginTop: 0, alignItems: "center" }}>
        <button type="button" className="pcms-btn gm-mini" disabled={disabled} onClick={() => input.current?.click()}>{label}</button>
        <input ref={input} type="file" multiple accept={accept} hidden onChange={(e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) add(l); }} />
        {files.length > 0 && <button type="button" className="pcms-btn gm-mini" disabled={disabled} onClick={() => { onChange([]); setWarn(""); }}>Tout retirer</button>}
        <span className={`gm-fp-total${over ? " is-over" : ""}`} role="status">{files.length} fichier{files.length > 1 ? "s" : ""} · {fmtSize(total)} / {fmtSize(maxTotal)}{over ? " — limite dépassée" : ""}</span>
      </div>
      {hint && <p className="pcms-hint" style={{ margin: "4px 0" }}>{hint}</p>}
      {warn && <p className="pcms-hint" role="status" style={{ margin: "4px 0" }}>{warn}</p>}
      {files.length > 0 && (
        <ul className="gm-fp-list">
          {files.map((f, i) => (
            <li key={keyOf(f)}>
              <Thumb file={f} />
              <span className="gm-fp-name" title={f.name}>{f.name}</span>
              <span className="gm-fp-size">{fmtSize(f.size)}</span>
              <button type="button" className="pcms-btn gm-mini" disabled={disabled} aria-label={`Retirer ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}>Retirer</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const uploadsCss = `
  .gm-fp-list { list-style:none; margin:8px 0; padding:0; display:grid; gap:6px; }
  .gm-fp-list li { display:grid; grid-template-columns:44px minmax(0,1fr) auto auto; gap:10px; align-items:center; border:1px solid rgba(217,163,95,.3); padding:6px 8px; background:#000; }
  .gm-fp-thumb { width:44px; height:44px; object-fit:cover; }
  .gm-fp-ico { width:44px; height:44px; display:grid; place-items:center; border:1px solid rgba(217,163,95,.5); color:#f4c77c; font-size:12px; letter-spacing:.08em; }
  .gm-fp-name { color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .gm-fp-size { color:rgba(255,255,255,.75); font-size:13px; white-space:nowrap; }
  .gm-fp-total { color:#fff; font-size:14px; } .gm-fp-total.is-over { color:#ff9c9c; font-weight:700; }
  @media (max-width:520px) { .gm-fp-list li { grid-template-columns:44px minmax(0,1fr) auto; } .gm-fp-size { grid-column:2; } }
`;
