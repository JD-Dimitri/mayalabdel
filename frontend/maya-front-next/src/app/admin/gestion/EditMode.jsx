"use client";
// V5 — modes des formulaires de la gestion (§10 à §12 du référentiel V5).
//
//   consultation (« view ») : valeurs enregistrées, fond noir et texte blanc, champs non modifiables
//                             (fieldset désactivé : aucune saisie accidentelle) ; boutons Modifier / Supprimer ;
//   édition (« edit »)      : après « Modifier », fond blanc et texte noir ; boutons Enregistrer / Annuler ;
//   création (« create »)   : nouvel élément, fond blanc ; boutons Enregistrer / Annuler / Réinitialiser.
//
// Après un enregistrement réussi, le formulaire revient en consultation.
import { useState } from "react";

export function useEditMode(isNew) {
  const [editing, setEditing] = useState(false);
  const mode = isNew ? "create" : editing ? "edit" : "view";
  return { mode, isView: mode === "view", edit: () => setEditing(true), view: () => setEditing(false) };
}

// Conteneur des champs : désactivé en consultation (lecture seule réelle, pas seulement visuelle).
export function ModeFieldset({ mode, children, className = "" }) {
  return (
    <fieldset className={`gm-mode ${className}`.trim()} data-mode={mode} disabled={mode === "view"}>
      {children}
    </fieldset>
  );
}

// Barre de boutons selon le mode. `onDelete` peut être un élément React (bouton de suppression contrôlée).
export function ModeBar({ mode, busy, onEdit, onSave, onCancel, onReset, deleteSlot, saveLabel = "Enregistrer", editLabel = "Modifier", dirty, extra }) {
  return (
    <div className="pcms-actions gm-modebar" data-mode={mode}>
      {mode === "view" ? (
        <>
          <button type="button" className="pcms-btn pcms-btn-primary" onClick={onEdit}>{editLabel}</button>
          {deleteSlot}
        </>
      ) : (
        <>
          <button type="button" className="pcms-btn pcms-btn-primary" disabled={busy} onClick={onSave}>{busy ? "Enregistrement…" : saveLabel}</button>
          {onCancel && <button type="button" className="pcms-btn" disabled={busy} onClick={onCancel}>Annuler</button>}
          {mode === "create" && onReset && <button type="button" className="pcms-btn" disabled={busy} onClick={onReset}>Réinitialiser</button>}
        </>
      )}
      {extra}
      {mode !== "view" && dirty && <span className="pcms-hint gm-dirty" role="status">Modifications non enregistrées</span>}
      <span className="gm-mode-tag" aria-hidden="true">{mode === "view" ? "Consultation" : mode === "edit" ? "Édition" : "Création"}</span>
    </div>
  );
}

// Styles communs (portée .gm-root : jamais les pages publiques).
export const editModeCss = `
  .gm-root fieldset.gm-mode { border:0; margin:0; padding:0; min-width:0; }
  .gm-root fieldset.gm-mode[data-mode=view] :is(input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]), select, textarea) {
    background:#000 !important; color:#fff !important; -webkit-text-fill-color:#fff; border:1px solid rgba(217,163,95,.55) !important; color-scheme:dark; opacity:1; cursor:default;
  }
  .gm-root fieldset.gm-mode[data-mode=view] select option { background:#000; color:#fff; }
  .gm-root fieldset.gm-mode[data-mode=view] :is(input, textarea)::placeholder { color:transparent !important; -webkit-text-fill-color:transparent; }
  .gm-root fieldset.gm-mode[data-mode=view] input[type=checkbox] { accent-color:#d9a35f; }
  .gm-root fieldset.gm-mode[data-mode=view] .pcms-checkbox-label { color:#fff; opacity:1; }
  .gm-root .gm-modebar { align-items:center; }
  .gm-root .gm-mode-tag { margin-left:auto; font-size:12px; letter-spacing:.12em; text-transform:uppercase; color:#fff; border:1px solid rgba(217,163,95,.6); padding:3px 8px; }
  .gm-root .gm-modebar[data-mode=view] .gm-mode-tag { background:#000; }
  .gm-root .gm-modebar:not([data-mode=view]) .gm-mode-tag { background:#fff; color:#000; }
  .gm-root .gm-dirty { margin:0; color:#ffd59a; }
  .gm-root .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; border:0; }
`;
