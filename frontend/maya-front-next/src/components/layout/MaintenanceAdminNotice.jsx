"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function MaintenanceAdminNotice() {
  const router = useRouter();
  const clickCount = useRef(0);
  const clickTimer = useRef(null);

  function handleSecretClick() {
    clickCount.current += 1;
    clearTimeout(clickTimer.current);
    clickTimer.current = setTimeout(() => { clickCount.current = 0; }, 1500);
    if (clickCount.current >= 2) {
      clickCount.current = 0;
      router.push("/admin");
    }
  }

  return (
    <>
      {/* Contenu de la notice */}
      <div
        style={{
          minHeight: "100vh",
          background:
            "radial-gradient(ellipse at 50% 35%, #120d00 0%, #050400 60%, #000 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "48px 24px",
          fontFamily: "var(--font-cormorant), Georgia, serif",
        }}
      >
        <div style={{ width: "1px", height: "56px", background: "linear-gradient(to bottom, transparent, rgba(217,163,95,0.6))", marginBottom: "28px" }} />

        <p style={{ fontSize: "14px", letterSpacing: "0.45em", textTransform: "uppercase", color: "rgba(217,163,95,0.60)", marginBottom: "20px" }}>
          Administration Maya l&apos;abdel®
        </p>

        <h1 style={{ fontSize: "clamp(26px, 6vw, 46px)", fontWeight: 300, letterSpacing: "0.12em", textTransform: "uppercase", color: "#d9a35f", margin: "0 0 10px" }}>
          Fonction en maintenance
        </h1>

        <p style={{ fontSize: "clamp(18px, 4vw, 30px)", fontStyle: "italic", color: "rgba(255,255,255,0.82)", margin: "0 0 40px" }}>
          activée — extinction du site
        </p>

        <div style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", maxWidth: "280px", marginBottom: "36px" }}>
          <div style={{ flex: 1, height: "1px", background: "linear-gradient(to right, transparent, rgba(217,163,95,0.5))" }} />
          <span style={{ color: "#d9a35f", fontSize: "11px" }}>✦</span>
          <div style={{ flex: 1, height: "1px", background: "linear-gradient(to left, transparent, rgba(217,163,95,0.5))" }} />
        </div>

        <p style={{ fontSize: "clamp(14px, 3vw, 18px)", color: "rgba(255,255,255,0.42)", fontStyle: "italic", maxWidth: "420px", lineHeight: 1.8, marginBottom: "48px" }}>
          Les visiteurs sont redirigés vers la page de maintenance.
          <br />
          Vous seul avez accès au site en tant qu&apos;administrateur.
        </p>

        <Link
          href="/admin"
          style={{
            display: "inline-block",
            padding: "14px 40px",
            border: "1px solid rgba(217,163,95,0.50)",
            borderRadius: "9999px",
            color: "#d9a35f",
            fontSize: "clamp(14px, 2.5vw, 17px)",
            fontStyle: "italic",
            letterSpacing: "0.06em",
            textDecoration: "none",
          }}
        >
          Panneau d&apos;administration
        </Link>

        <div style={{ width: "1px", height: "56px", background: "linear-gradient(to top, transparent, rgba(217,163,95,0.4))", marginTop: "48px" }} />
      </div>

      {/* Zone secrète — en dehors du div de contenu, position fixed pure */}
      <button
        type="button"
        onClick={handleSecretClick}
        onTouchEnd={(e) => { e.preventDefault(); handleSecretClick(); }}
        aria-hidden="true"
        tabIndex={-1}
        style={{
          position: "fixed",
          bottom: 0,
          right: 0,
          width: "30px",
          height: "30px",
          padding: 0,
          margin: 0,
          border: "none",
          background: "transparent",
          cursor: "default",
          outline: "none",
          WebkitTapHighlightColor: "transparent",
          zIndex: 9999,
        }}
      />
    </>
  );
}
