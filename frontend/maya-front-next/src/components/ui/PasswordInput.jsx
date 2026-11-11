"use client";

import { useState } from "react";

// Champ mot de passe réutilisable avec bouton "œil" (afficher/masquer) —
// utilisé sur tous les formulaires de connexion/réinitialisation admin.
// wrapperStyle s'applique au conteneur (position: relative) ; le reste des
// props est transmis tel quel au <input> (value, onChange, style, onFocus…).
export default function PasswordInput({ wrapperStyle, iconColor = "rgba(244,199,124,0.55)", style, ...inputProps }) {
  const [show, setShow] = useState(false);

  return (
    <div style={{ position: "relative", ...wrapperStyle }}>
      <input
        {...inputProps}
        type={show ? "text" : "password"}
        style={{ ...style, paddingRight: "26px" }}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        tabIndex={-1}
        style={{
          position: "absolute",
          right: 0,
          bottom: "6px",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "2px",
          display: "flex",
          alignItems: "center",
          color: iconColor,
        }}
      >
        {show ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3.5-7 10-7c2.1 0 3.9.6 5.4 1.5M22 12s-3.5 7-10 7c-2.1 0-3.9-.6-5.4-1.5" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            <line x1="2" y1="2" x2="22" y2="22" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
