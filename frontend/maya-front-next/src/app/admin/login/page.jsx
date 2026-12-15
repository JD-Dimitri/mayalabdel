"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LogoText from "@/components/ui/LogoText";
import PasswordInput from "@/components/ui/PasswordInput";
import CodeInput, { cleanCode, useRemaining, mmss } from "@/components/security/CodeInput";

// Alvéoles de miel — motif de base (discret)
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

// Alvéoles — version illuminée pour les reflets (mix-blend-mode: screen)
const HONEYCOMB_LIT_SVG = `
<svg xmlns='http://www.w3.org/2000/svg' width='120' height='104'>
  <polygon points='60,2 114,32 114,72 60,102 6,72 6,32'
    fill='rgba(255,210,90,0.05)' stroke='rgba(255,220,120,0.75)' stroke-width='1.5'/>
  <polygon points='0,2 54,2 54,32 27,47 0,32'
    fill='rgba(255,210,90,0.03)' stroke='rgba(255,215,110,0.55)' stroke-width='1.1'/>
  <polygon points='66,2 120,2 120,32 93,47 66,32'
    fill='rgba(255,210,90,0.03)' stroke='rgba(255,215,110,0.55)' stroke-width='1.1'/>
  <polygon points='0,72 27,57 54,72 54,102 0,102'
    fill='rgba(255,210,90,0.03)' stroke='rgba(255,215,110,0.55)' stroke-width='1.1'/>
  <polygon points='66,72 93,57 120,72 120,102 66,102'
    fill='rgba(255,210,90,0.03)' stroke='rgba(255,215,110,0.55)' stroke-width='1.1'/>
</svg>`.trim();

const honeycombUrl    = `url("data:image/svg+xml,${encodeURIComponent(HONEYCOMB_SVG)}")`;
const honeycombLitUrl = `url("data:image/svg+xml,${encodeURIComponent(HONEYCOMB_LIT_SVG)}")`;

const noSubscribe = () => () => {};

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Retour de réinitialisation : simple message. Le mot de passe n'est jamais transmis ni prérempli.
  const resetSuccess = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("reset") === "1", () => false);

  // V9.2 : deuxième étape obligatoire (code XXXX-XXXX-XXXX-XXXX envoyé à l'adresse Admin).
  const [defi, setDefi] = useState(null); // { masked, delivered, expiresAt, resendAt }
  const [code, setCode] = useState("");
  const [info, setInfo] = useState("");
  const restant = useRemaining(defi?.expiresAt);
  const attenteRenvoi = useRemaining(defi?.resendAt);

  // Rafraîchissement de la page pendant l'étape du code : la demande en cours est reprise, sans nouvel envoi.
  useEffect(() => {
    let actif = true;
    fetch("/api/admin/login/code", { cache: "no-store" }).then((r) => r.json()).then((d) => {
      if (actif && d?.pending) setDefi({ masked: d.masked, delivered: true, expiresAt: d.expiresAt, resendAt: d.resendAt });
    }).catch(() => {});
    return () => { actif = false; };
  }, []);

  function allerVersDestination() {
    // Retour vers la page demandée (ex. /gestion -> /admin/gestion),
    // limité aux chemins internes /admin pour éviter toute redirection ouverte.
    const next = new URLSearchParams(window.location.search).get("next") || "";
    // V9-07 : remplace la page de connexion dans l'historique (le retour arrière ne la réaffiche pas).
    router.replace(/^\/admin(\/[a-z-]*)*$/.test(next) && next !== "/admin/login" ? next : "/admin");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.step === "code") {
        setPassword(""); // le mot de passe n'est plus conservé dans la page
        setCode("");
        setDefi({ masked: data.masked, delivered: data.delivered, expiresAt: data.expiresAt, resendAt: data.resendAt });
      } else {
        setError(data.error || "Identifiants incorrects");
      }
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  async function validerCode(e) {
    e.preventDefault();
    if (cleanCode(code).length !== 16) { setError("Le code comporte 16 caractères (4 cases de 4)."); return; }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "valider", code }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { allerVersDestination(); return; }
      setError(data.error || "Code incorrect.");
      if (data.code === "CODE_EXPIRE") { setDefi(null); setCode(""); }
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  async function renvoyerCode() {
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "renvoyer" }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCode("");
        setDefi((d) => ({ ...d, delivered: data.delivered, expiresAt: data.expiresAt, resendAt: data.resendAt }));
        setInfo(data.delivered ? "Nouveau code envoyé. L’ancien code ne fonctionne plus." : "");
      } else {
        setError(data.error || "Renvoi impossible.");
        if (data.code === "CODE_EXPIRE") { setDefi(null); setCode(""); }
      }
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  async function retourConnexion() {
    await fetch("/api/admin/login", { method: "DELETE" }).catch(() => {});
    setDefi(null);
    setCode("");
    setError("");
    setInfo("");
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: "radial-gradient(ellipse at 50% 40%, #1a1200 0%, #0a0800 60%, #000 100%)" }}
    >
      {/* ─── CSS ANIMATIONS ─── */}
      <style>{`
        /* Rayon principal diagonal */
        @keyframes beam-main {
          0%   { opacity:0; transform:rotate(-28deg) translateY(-15vh); }
          8%   { opacity:0.9; }
          48%  { opacity:0.85; transform:rotate(-28deg) translateY(48vh); }
          52%  { opacity:0.6; transform:rotate(-28deg) translateY(52vh) scaleX(1.6); }
          56%  { opacity:0.85; transform:rotate(-28deg) translateY(56vh) scaleX(1); }
          92%  { opacity:0.8; }
          100% { opacity:0; transform:rotate(-28deg) translateY(125vh); }
        }

        /* Halo 3D sur alvéoles — se déplace diagonalement avec le rayon */
        @keyframes hex-glow {
          0%   { opacity:0; transform:translate(-90%,-90%); }
          12%  { opacity:0; }
          22%  { opacity:1;  transform:translate(-20%,-20%); }
          50%  { opacity:0.85; transform:translate(25%, 25%); }
          78%  { opacity:0.6; transform:translate(70%, 70%); }
          90%  { opacity:0; }
          100% { opacity:0;  transform:translate(110%,110%); }
        }

        /* Petits éclats ponctuels dans les alvéoles */
        @keyframes cell-spark1 {
          0%,18% { opacity:0; } 26% { opacity:0.9; } 38% { opacity:0; } 100% { opacity:0; }
        }
        @keyframes cell-spark2 {
          0%,30% { opacity:0; } 38% { opacity:0.7; } 50% { opacity:0; } 100% { opacity:0; }
        }
        @keyframes cell-spark3 {
          0%,44% { opacity:0; } 52% { opacity:0.8; } 62% { opacity:0; } 100% { opacity:0; }
        }

        /* Réflexion 1 → coin supérieur droit */
        @keyframes reflect-tr {
          0%,28% { opacity:0; }
          35%    { opacity:0.45; }
          46%    { opacity:0; }
          100%   { opacity:0; }
        }
        /* Éclat coin supérieur droit */
        @keyframes corner-tr {
          0%,38% { opacity:0; }
          44%    { opacity:0.7; }
          54%    { opacity:0; }
          100%   { opacity:0; }
        }

        /* Réflexion 2 → coin inférieur gauche */
        @keyframes reflect-bl {
          0%,52% { opacity:0; }
          60%    { opacity:0.35; }
          70%    { opacity:0; }
          100%   { opacity:0; }
        }
        /* Éclat coin inférieur gauche */
        @keyframes corner-bl {
          0%,62% { opacity:0; }
          68%    { opacity:0.55; }
          78%    { opacity:0; }
          100%   { opacity:0; }
        }

        /* Second rebond → coin inférieur droit (plus faible) */
        @keyframes corner-br {
          0%,70% { opacity:0; }
          76%    { opacity:0.3; }
          84%    { opacity:0; }
          100%   { opacity:0; }
        }

        /* Shimmer rebondissant sur le panneau */
        @keyframes panel-shine {
          0%,46% { opacity:0; left:-100%; }
          56%    { opacity:0.4; left:0%; }
          66%    { opacity:0; left:150%; }
          100%   { opacity:0; }
        }
      `}</style>

      {/* ─── FOND ALVÉOLES BASE ─── */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: honeycombUrl, backgroundSize: "40px 34.67px", backgroundRepeat: "repeat" }}
      />

      {/* ─── SYSTÈME LUMINEUX ─── */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">

        {/* 1 · Rayon principal */}
        <div style={{
          position:"absolute", top:0, left:"-20%",
          width:"160%", height:"1.5px",
          background:"linear-gradient(90deg,transparent 0%,rgba(255,235,180,0) 18%,rgba(255,235,180,0.55) 42%,rgba(255,255,230,1) 50%,rgba(255,235,180,0.55) 58%,rgba(255,235,180,0) 82%,transparent 100%)",
          transformOrigin:"left center",
          filter:"blur(0.5px)",
          animation:"beam-main 10s ease-in-out infinite",
        }} />

        {/* 2 · Halo 3D alvéoles — mix-blend-mode:screen éclaire les bords des hexagones */}
        <div style={{
          position:"absolute", inset:0,
          backgroundImage: honeycombLitUrl,
          backgroundSize:"40px 34.67px",
          backgroundRepeat:"repeat",
          mixBlendMode:"screen",
          opacity:0,
          animation:"hex-glow 10s ease-in-out infinite",
          /* masque radial qui se déplace : seule la zone proche du rayon brille */
          WebkitMaskImage:"radial-gradient(ellipse 55% 45% at 30% 30%, black 0%, transparent 100%)",
          maskImage:"radial-gradient(ellipse 55% 45% at 30% 30%, black 0%, transparent 100%)",
        }} />

        {/* 3 · Éclats ponctuels dans les alvéoles (3 positions le long du trajet) */}
        <div style={{ position:"absolute", left:"18%", top:"22%", width:"18px", height:"18px",
          borderRadius:"50%", background:"radial-gradient(circle, rgba(255,240,160,0.9) 0%, transparent 70%)",
          filter:"blur(2px)", animation:"cell-spark1 10s ease-in-out infinite" }} />
        <div style={{ position:"absolute", left:"44%", top:"44%", width:"14px", height:"14px",
          borderRadius:"50%", background:"radial-gradient(circle, rgba(255,230,140,0.8) 0%, transparent 70%)",
          filter:"blur(2px)", animation:"cell-spark2 10s ease-in-out infinite" }} />
        <div style={{ position:"absolute", left:"65%", top:"62%", width:"16px", height:"16px",
          borderRadius:"50%", background:"radial-gradient(circle, rgba(255,235,150,0.85) 0%, transparent 70%)",
          filter:"blur(2px)", animation:"cell-spark3 10s ease-in-out infinite" }} />

        {/* 4 · Réflexion 1 → coin supérieur droit */}
        <div style={{
          position:"absolute", top:0, right:"-5%",
          width:"120%", height:"1px",
          background:"linear-gradient(90deg,transparent 0%,rgba(255,230,150,0) 25%,rgba(255,225,140,0.45) 48%,rgba(255,240,180,0.7) 50%,rgba(255,225,140,0.45) 52%,transparent 75%)",
          transformOrigin:"right top",
          transform:"rotate(38deg) translateY(-8vh)",
          filter:"blur(0.6px)",
          animation:"reflect-tr 10s ease-in-out infinite",
        }} />

        {/* 5 · Éclat coin supérieur droit */}
        <div style={{
          position:"absolute", top:0, right:0,
          width:"200px", height:"200px",
          background:"radial-gradient(ellipse at 100% 0%, rgba(255,235,180,0.65) 0%, rgba(255,215,120,0.25) 35%, transparent 65%)",
          animation:"corner-tr 10s ease-in-out infinite",
        }} />

        {/* 6 · Réflexion 2 → coin inférieur gauche */}
        <div style={{
          position:"absolute", bottom:0, left:"-5%",
          width:"120%", height:"1px",
          background:"linear-gradient(90deg,transparent 0%,rgba(255,220,130,0) 25%,rgba(255,215,120,0.35) 47%,rgba(255,235,160,0.6) 50%,rgba(255,215,120,0.35) 53%,transparent 75%)",
          transformOrigin:"left bottom",
          transform:"rotate(-22deg) translateY(8vh)",
          filter:"blur(0.6px)",
          animation:"reflect-bl 10s ease-in-out infinite",
        }} />

        {/* 7 · Éclat coin inférieur gauche */}
        <div style={{
          position:"absolute", bottom:0, left:0,
          width:"200px", height:"200px",
          background:"radial-gradient(ellipse at 0% 100%, rgba(255,230,150,0.5) 0%, rgba(255,210,110,0.2) 35%, transparent 65%)",
          animation:"corner-bl 10s ease-in-out infinite",
        }} />

        {/* 8 · Rebond secondaire — coin inférieur droit (faible) */}
        <div style={{
          position:"absolute", bottom:0, right:0,
          width:"140px", height:"140px",
          background:"radial-gradient(ellipse at 100% 100%, rgba(255,225,140,0.3) 0%, transparent 60%)",
          animation:"corner-br 10s ease-in-out infinite",
        }} />

        {/* 9 · Halo doré central fixe */}
        <div style={{
          position:"absolute", inset:0,
          background:"radial-gradient(ellipse 60% 50% at 50% 50%, rgba(217,163,95,0.08) 0%, transparent 70%)",
        }} />
      </div>

      {/* ─── PANNEAU GLASSMORPHISME ─── */}
      <div
        className="relative w-full max-w-[220px] px-5 py-6"
        style={{
          background: "linear-gradient(145deg, rgba(30,22,5,0.72) 0%, rgba(12,9,3,0.85) 100%)",
          backdropFilter: "blur(18px) saturate(1.4)",
          WebkitBackdropFilter: "blur(18px) saturate(1.4)",
          border: "1px solid rgba(217,163,95,0.35)",
          boxShadow: "0 8px 48px rgba(0,0,0,0.7), inset 0 1px 0 rgba(244,199,124,0.15), inset 0 -1px 0 rgba(217,163,95,0.06)",
        }}
      >
        {/* Reflet glacé permanent en haut */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 pointer-events-none"
          style={{ height:"1px", background:"linear-gradient(90deg,transparent 0%,rgba(244,199,124,0.55) 40%,rgba(255,235,180,0.80) 50%,rgba(244,199,124,0.55) 60%,transparent 100%)" }}
        />

        {/* Shimmer animé rebondissant sur le panneau */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ borderRadius:"inherit" }}
        >
          <div style={{
            position:"absolute", top:0, bottom:0,
            width:"55%",
            background:"linear-gradient(90deg,transparent 0%,rgba(255,235,180,0.08) 30%,rgba(255,245,200,0.18) 50%,rgba(255,235,180,0.08) 70%,transparent 100%)",
            animation:"panel-shine 10s ease-in-out infinite",
          }} />
        </div>

        {/* En-tête */}
        <div className="text-center mb-4">
          <p
            className="text-[12px] tracking-[0.3em] uppercase mb-2"
            style={{ fontFamily:"var(--font-cormorant),serif", color:"rgba(244,199,124,0.70)", textShadow:"0 0 18px rgba(217,163,95,0.35)" }}
          >
            Espace confidentiel
          </p>
          <h1
            className="text-[24px] tracking-widest font-semibold"
            style={{
              fontFamily:"var(--font-cormorant),serif",
              background:"linear-gradient(135deg,#f4c77c 0%,#d9a35f 40%,#ffe5a0 70%,#c8892a 100%)",
              WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent",
              backgroundClip:"text",
              filter:"drop-shadow(0 0 12px rgba(217,163,95,0.5))",
            }}
          >
            <LogoText />
          </h1>
          <div className="flex items-center justify-center mt-4 gap-3">
            <span className="h-px flex-1 max-w-15" style={{ background:"linear-gradient(to right,transparent,rgba(244,199,124,0.7))" }} />
            <span style={{ color:"#f4c77c", fontSize:"14px", filter:"drop-shadow(0 0 6px rgba(244,199,124,0.8))" }}>✦</span>
            <span className="h-px flex-1 max-w-15" style={{ background:"linear-gradient(to left,transparent,rgba(244,199,124,0.7))" }} />
          </div>
        </div>

        {defi ? (
          <form onSubmit={validerCode} className="space-y-4" data-testid="admin-etape-code">
            <p className="text-center" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"15px", color:"#f4e4b0", lineHeight:1.5 }}>
              Vérification de votre identité
            </p>
            <p className="text-center" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"rgba(244,228,176,0.85)", lineHeight:1.5 }}>
              {defi.delivered
                ? <>Un code a été envoyé par e-mail à <bdi dir="ltr">{defi.masked}</bdi>.</>
                : <>L’envoi du code a échoué. Réessayez avec « Renvoyer un code », ou utilisez la procédure de secours sur le serveur.</>}
            </p>
            <CodeInput
              value={code} onChange={setCode} disabled={loading} label="Code de vérification"
              boxStyle={{ background:"transparent", color:"#f4e4b0", fontFamily:"var(--font-cormorant),serif", border:"1px solid rgba(217,163,95,0.45)", fontSize:18, width:"4.6ch", minWidth:0, padding:"0 2px" }}
            />
            <p className="text-center" aria-live="polite" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"13px", color:"rgba(244,199,124,0.75)" }}>
              {restant > 0 ? <>Code valable encore <span dir="ltr">{mmss(restant)}</span></> : "Code expiré : demandez-en un nouveau."}
            </p>
            {info && <p className="text-center" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"rgba(168,216,168,0.90)" }}>{info}</p>}
            {error && <p className="text-center" role="alert" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"#e57373" }}>{error}</p>}
            <button type="submit" disabled={loading || restant === 0} className="w-full py-2 tracking-[0.3em] uppercase disabled:opacity-40"
              style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"12px", color:"#f4c77c", border:"1px solid rgba(244,199,124,0.50)", background:"rgba(217,163,95,0.08)", minHeight:44 }}>
              {loading ? "…" : "Valider"}
            </button>
            <button type="button" onClick={renvoyerCode} disabled={loading || attenteRenvoi > 0} className="w-full py-2 tracking-[0.2em] uppercase disabled:opacity-40"
              style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"11px", color:"rgba(244,199,124,0.8)", border:"1px solid rgba(217,163,95,0.30)", background:"transparent", minHeight:44 }}>
              {attenteRenvoi > 0 ? <>Renvoyer un code (<span dir="ltr">{attenteRenvoi}</span> s)</> : "Renvoyer un code"}
            </button>
            <button type="button" onClick={retourConnexion} className="w-full py-2 tracking-[0.2em] uppercase"
              style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"11px", color:"rgba(244,199,124,0.6)", background:"transparent", border:0, minHeight:44 }}>
              Retour à la connexion
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text" value={username} onChange={e => setUsername(e.target.value)}
              placeholder="Identifiant" autoComplete="username" required
              className="w-full bg-transparent px-0 py-1.5 tracking-wider focus:outline-none"
              style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"#f4e4b0", borderBottom:"1px solid rgba(217,163,95,0.35)" }}
              onFocus={e => e.target.style.borderBottomColor="rgba(244,199,124,0.80)"}
              onBlur={e  => e.target.style.borderBottomColor="rgba(217,163,95,0.35)"}
            />
          </div>
          <div>
            <PasswordInput
              value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Mot de passe" autoComplete="current-password" required
              className="w-full bg-transparent px-0 py-1.5 tracking-wider focus:outline-none"
              style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"#f4e4b0", borderBottom:"1px solid rgba(217,163,95,0.35)" }}
              onFocus={e => e.target.style.borderBottomColor="rgba(244,199,124,0.80)"}
              onBlur={e  => e.target.style.borderBottomColor="rgba(217,163,95,0.35)"}
            />
          </div>

          {resetSuccess && (
            <p className="text-center tracking-wide" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"rgba(168,216,168,0.90)" }}>
              Mot de passe réinitialisé avec succès.
            </p>
          )}

          {error && (
            <p className="text-center tracking-wide" style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"14px", color:"#e57373" }}>
              {error}
            </p>
          )}

          <button
            type="submit" disabled={loading}
            className="w-full mt-2 py-2 tracking-[0.35em] uppercase transition-all duration-500 disabled:opacity-40"
            style={{
              fontFamily:"var(--font-cormorant),serif", fontSize:"12px", color:"#f4c77c",
              border:"1px solid rgba(244,199,124,0.50)",
              background:"linear-gradient(135deg,rgba(217,163,95,0.06) 0%,rgba(244,199,124,0.04) 100%)",
              boxShadow:"0 0 18px rgba(217,163,95,0.08)",
              textShadow:"0 0 12px rgba(244,199,124,0.4)",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background="linear-gradient(135deg,rgba(217,163,95,0.16) 0%,rgba(244,199,124,0.10) 100%)";
              e.currentTarget.style.boxShadow="0 0 28px rgba(217,163,95,0.22)";
              e.currentTarget.style.borderColor="rgba(244,199,124,0.75)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background="linear-gradient(135deg,rgba(217,163,95,0.06) 0%,rgba(244,199,124,0.04) 100%)";
              e.currentTarget.style.boxShadow="0 0 18px rgba(217,163,95,0.08)";
              e.currentTarget.style.borderColor="rgba(244,199,124,0.50)";
            }}
          >
            {loading ? "…" : "Accéder"}
          </button>
        </form>
        )}

        <div className="text-center mt-3">
          <Link href="/admin/forgot-password"
            style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"11px", letterSpacing:"0.2em", color:"rgba(244,199,124,0.38)", textDecoration:"none" }}
            onMouseEnter={e => e.currentTarget.style.color="rgba(244,199,124,0.65)"}
            onMouseLeave={e => e.currentTarget.style.color="rgba(244,199,124,0.38)"}
          >
            Mot de passe oublié ?
          </Link>
        </div>

        {/* ─── Accès rapide hébergement ───
            Liens vers les pages de connexion OFFICIELLES (nouvel onglet).
            Volontairement SANS aucun identifiant ni mot de passe : cette page
            est publique (affichée avant authentification), donc tout secret
            écrit ici serait exposé à tous les visiteurs. Le remplissage des
            identifiants et le code 2FA sont laissés au gestionnaire de mots de
            passe du navigateur — un site ne peut de toute façon pas remplir le
            formulaire d'un autre domaine (politique same-origin). */}
        <div className="mt-5 pt-4" style={{ borderTop:"1px solid rgba(217,163,95,0.18)" }}>
          <p className="text-center mb-3"
            style={{ fontFamily:"var(--font-cormorant),serif", fontSize:"10px", letterSpacing:"0.28em", textTransform:"uppercase", color:"rgba(244,199,124,0.42)" }}>
            Accès hébergement
          </p>
          <div className="flex flex-col gap-2">
            {[
              { href: "https://clients.o2switch.fr/auth/connexion", label: "Espace client o2switch" },
              { href: "https://chemin.o2switch.net:2096/", label: "Webmail contact@mayalabdel.com" },
            ].map(({ href, label }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center py-1.5 transition-all duration-500"
                style={{
                  fontFamily:"var(--font-cormorant),serif", fontSize:"11px", letterSpacing:"0.14em",
                  color:"rgba(244,199,124,0.62)",
                  border:"1px solid rgba(217,163,95,0.28)",
                  background:"rgba(217,163,95,0.04)",
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.color="rgba(244,199,124,0.9)";
                  e.currentTarget.style.borderColor="rgba(244,199,124,0.6)";
                  e.currentTarget.style.background="rgba(217,163,95,0.1)";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.color="rgba(244,199,124,0.62)";
                  e.currentTarget.style.borderColor="rgba(217,163,95,0.28)";
                  e.currentTarget.style.background="rgba(217,163,95,0.04)";
                }}
              >
                {label} ↗
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
