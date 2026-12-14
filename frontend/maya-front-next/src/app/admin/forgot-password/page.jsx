"use client";

import { useState } from "react";
import Link from "next/link";
import LogoText from "@/components/ui/LogoText";

const HONEYCOMB_SVG = `
<svg xmlns='http://www.w3.org/2000/svg' width='120' height='104'>
  <polygon points='60,2 114,32 114,72 60,102 6,72 6,32'
    fill='none' stroke='rgba(217,163,95,0.18)' stroke-width='1.2'/>
  <polygon points='0,2 54,2 54,32 27,47 0,32'
    fill='none' stroke='rgba(217,163,95,0.12)' stroke-width='1'/>
  <polygon points='66,2 120,2 120,32 93,47 66,32'
    fill='none' stroke='rgba(217,163,95,0.12)' stroke-width='1'/>
  <polygon points='0,72 27,57 54,72 54,102 0,102'
    fill='none' stroke='rgba(217,163,95,0.12)' stroke-width='1'/>
  <polygon points='66,72 93,57 120,72 120,102 66,102'
    fill='none' stroke='rgba(217,163,95,0.12)' stroke-width='1'/>
</svg>`.trim();

const honeycombUrl = `url("data:image/svg+xml,${encodeURIComponent(HONEYCOMB_SVG)}")`;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | sent | error
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setStatus("loading");
    try {
      const res = await fetch("/api/admin/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        setStatus("sent");
      } else {
        const data = await res.json();
        setError(data.error || "Erreur lors de l'envoi.");
        setStatus("error");
      }
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
      setStatus("error");
    }
  }

  const serif = { fontFamily: "var(--font-cormorant),serif" };

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: "radial-gradient(ellipse at 50% 40%, #1a1200 0%, #0a0800 60%, #000 100%)" }}
    >
      {/* Fond alvéoles */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: honeycombUrl, backgroundSize: "120px 104px", backgroundRepeat: "repeat" }}
      />
      {/* Halo central */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: "radial-gradient(ellipse 60% 50% at 50% 50%, rgba(217,163,95,0.07) 0%, transparent 70%)" }}
      />

      {/* Panneau */}
      <div
        className="relative w-full max-w-[220px] px-5 py-6"
        style={{
          background: "linear-gradient(145deg, rgba(30,22,5,0.72) 0%, rgba(12,9,3,0.85) 100%)",
          backdropFilter: "blur(18px) saturate(1.4)",
          WebkitBackdropFilter: "blur(18px) saturate(1.4)",
          border: "1px solid rgba(217,163,95,0.35)",
          boxShadow: "0 8px 48px rgba(0,0,0,0.7), inset 0 1px 0 rgba(244,199,124,0.15)",
        }}
      >
        {/* Reflet haut */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 pointer-events-none"
          style={{ height: "1px", background: "linear-gradient(90deg,transparent 0%,rgba(244,199,124,0.55) 40%,rgba(255,235,180,0.80) 50%,rgba(244,199,124,0.55) 60%,transparent 100%)" }}
        />

        {/* En-tête */}
        <div className="text-center mb-5">
          <p className="text-[12px] tracking-[0.3em] uppercase mb-2"
            style={{ ...serif, color: "rgba(244,199,124,0.60)", textShadow: "0 0 18px rgba(217,163,95,0.3)" }}>
            Espace confidentiel
          </p>
          <h1 className="text-[24px] tracking-widest font-semibold" style={{
            ...serif,
            background: "linear-gradient(135deg,#f4c77c 0%,#d9a35f 40%,#ffe5a0 70%,#c8892a 100%)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            filter: "drop-shadow(0 0 12px rgba(217,163,95,0.5))",
          }}>
            <LogoText />
          </h1>
          <div className="flex items-center justify-center mt-2 gap-2">
            <span className="h-px flex-1 max-w-15" style={{ background: "linear-gradient(to right,transparent,rgba(244,199,124,0.7))" }} />
            <span style={{ color: "#f4c77c", fontSize: "14px", filter: "drop-shadow(0 0 6px rgba(244,199,124,0.8))" }}>✦</span>
            <span className="h-px flex-1 max-w-15" style={{ background: "linear-gradient(to left,transparent,rgba(244,199,124,0.7))" }} />
          </div>
        </div>

        {status === "sent" ? (
          <div className="text-center space-y-3">
            <div style={{ color: "rgba(244,199,124,0.9)", fontSize: "32px" }}>✦</div>
            <p className="text-[15px] tracking-wide leading-relaxed" style={{ ...serif, color: "rgba(255,255,255,0.80)" }}>
              Si cette adresse est associée au compte administrateur, un lien de réinitialisation vient d&apos;être envoyé.
            </p>
            <p className="text-[15px]" style={{ ...serif, color: "rgba(255,255,255,0.45)" }}>
              Vérifiez votre boîte mail. Le lien expire dans 1 heure.
            </p>
            <Link href="/admin/login"
              className="block text-center text-[12px] tracking-[0.2em] uppercase mt-3"
              style={{ ...serif, color: "rgba(244,199,124,0.50)" }}>
              ← Retour à la connexion
            </Link>
          </div>
        ) : (
          <>
            <p className="text-[15px] tracking-wide mb-4 text-center" style={{ ...serif, color: "rgba(255,255,255,0.60)" }}>
              Entrez l&apos;adresse e-mail associée à votre compte.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="Adresse e-mail" autoComplete="email" required
                  className="w-full bg-transparent px-0 py-1.5 tracking-wider focus:outline-none"
                  style={{ ...serif, fontSize: "16px", color: "#f4e4b0", borderBottom: "1px solid rgba(217,163,95,0.35)" }}
                  onFocus={e => e.target.style.borderBottomColor = "rgba(244,199,124,0.80)"}
                  onBlur={e => e.target.style.borderBottomColor = "rgba(217,163,95,0.35)"}
                />
              </div>

              {(status === "error") && (
                <p className="text-center tracking-wide" style={{ ...serif, fontSize: "17px", color: "#e57373" }}>
                  {error}
                </p>
              )}

              <button
                type="submit" disabled={status === "loading"}
                className="w-full mt-2 py-2 tracking-[0.25em] uppercase transition-all duration-500 disabled:opacity-40"
                style={{
                  ...serif, fontSize: "14px", color: "#f4c77c",
                  border: "1px solid rgba(244,199,124,0.50)",
                  background: "linear-gradient(135deg,rgba(217,163,95,0.06) 0%,rgba(244,199,124,0.04) 100%)",
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "linear-gradient(135deg,rgba(217,163,95,0.16) 0%,rgba(244,199,124,0.10) 100%)"; e.currentTarget.style.borderColor = "rgba(244,199,124,0.75)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "linear-gradient(135deg,rgba(217,163,95,0.06) 0%,rgba(244,199,124,0.04) 100%)"; e.currentTarget.style.borderColor = "rgba(244,199,124,0.50)"; }}
              >
                {status === "loading" ? "…" : "Envoyer le lien"}
              </button>
            </form>

            <div className="text-center mt-4">
              <Link href="/admin/login"
                className="text-[12px] tracking-[0.2em] uppercase"
                style={{ ...serif, color: "rgba(244,199,124,0.40)" }}>
                ← Retour à la connexion
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
