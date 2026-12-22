"use client";
// V9.2 — saisie harmonisée du code XXXX-XXXX-XXXX-XXXX (Admin, collaborateurs, partenaires, clients).
// Quatre cases de 4 caractères, toujours de gauche à droite (même en arabe). Acceptent le collage
// d'un code entier, les minuscules, les espaces et les tirets ; passage automatique à la case suivante.
import { useEffect, useRef, useState } from "react";

export const cleanCode = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
const split = (v) => { const c = cleanCode(v); return [0, 1, 2, 3].map((i) => c.slice(i * 4, i * 4 + 4)); };
export const formatCode = (v) => (cleanCode(v).match(/.{1,4}/g) || []).join("-");

export default function CodeInput({ value, onChange, disabled = false, label = "Code", boxLabel = (i) => `${label} ${i + 1}/4`, autoFocus = true, className = "", boxClassName = "", boxStyle }) {
  const refs = [useRef(null), useRef(null), useRef(null), useRef(null)];
  // Chaque case garde son contenu : une case incomplète ne décale jamais les suivantes.
  const [parts, setParts] = useState(() => split(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) { // valeur imposée par le parent (ex. remise à zéro après un renvoi)
    setSeen(value);
    if (cleanCode(value) !== parts.join("")) setParts(split(value));
  }

  useEffect(() => { if (autoFocus) refs[0].current?.focus(); }, [autoFocus]); // eslint-disable-line react-hooks/exhaustive-deps

  function commit(next) {
    setParts(next);
    const joined = next.join("");
    setSeen(joined);
    onChange(joined);
  }

  /** Texte reçu dans la case `index` : au-delà de 4 caractères, il remplit les cases suivantes. */
  function fill(index, raw) {
    const clean = cleanCode(raw);
    const next = [...parts];
    if (clean.length <= 4) {
      next[index] = clean;
      commit(next);
      if (clean.length === 4 && index < 3) refs[index + 1].current?.focus();
      return;
    }
    let rest = clean;
    let i = index;
    for (; i < 4 && rest; i++) { next[i] = rest.slice(0, 4); rest = rest.slice(4); }
    commit(next);
    const last = i - 1; // dernière case remplie : on passe à la suivante si elle est complète
    refs[next[last].length === 4 && last < 3 ? last + 1 : last].current?.focus();
  }

  function onKeyDown(index, e) {
    if (e.key === "Backspace" && !parts[index] && index > 0) { e.preventDefault(); refs[index - 1].current?.focus(); }
    if (e.key === "ArrowLeft" && index > 0 && e.currentTarget.selectionStart === 0) refs[index - 1].current?.focus();
    if (e.key === "ArrowRight" && index < 3 && e.currentTarget.selectionStart === e.currentTarget.value.length) refs[index + 1].current?.focus();
  }

  function onPaste(index, e) {
    const text = e.clipboardData?.getData("text") || "";
    if (cleanCode(text).length > 4) { e.preventDefault(); fill(index, text); }
  }

  return (
    <div dir="ltr" role="group" aria-label={label} className={className} style={{ display: "flex", width: "100%", gap: "clamp(3px, 1vw, 8px)", justifyContent: "center", alignItems: "center", direction: "ltr" }}>
      {parts.map((p, i) => (
        <span key={i} style={{ display: "contents" }}>
          {i > 0 && <span aria-hidden="true" style={{ opacity: 0.6 }}>-</span>}
          <input
            ref={refs[i]}
            value={p}
            onChange={(e) => fill(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => onPaste(i, e)}
            disabled={disabled}
            inputMode="text"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-label={boxLabel(i)}
            data-testid={`code-case-${i + 1}`}
            className={boxClassName}
            style={{ flex: "1 1 0", width: "100%", minWidth: 0, maxWidth: 104, minHeight: 58, padding: 0, textAlign: "center", fontSize: "clamp(16px, 4.6vw, 21px)", letterSpacing: 0, fontVariantNumeric: "tabular-nums", textTransform: "uppercase", direction: "ltr", ...boxStyle }}
          />
        </span>
      ))}
    </div>
  );
}

/** Temps restant (mm:ss), recalculé chaque seconde ; 0 quand l'échéance est passée. */
export function useRemaining(deadline) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
}
export const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
