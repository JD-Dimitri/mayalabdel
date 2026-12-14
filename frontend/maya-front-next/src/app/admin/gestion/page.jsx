import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { verifySession } from "@/lib/admin-auth";
import GestionModule from "./GestionModule";

const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

export default async function GestionPage() {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login?next=/admin/gestion");

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", padding: "64px 16px" }}>
      <div style={{ textAlign: "center" }}>
        <p style={{ ...serif, color: "rgba(244,199,124,0.55)", fontSize: "18px", letterSpacing: ".45em", textTransform: "uppercase", margin: "0 0 14px" }}>
          Mon Espace
        </p>
        <h1 style={{ ...serif, color: "#f4c77c", fontSize: "56px", letterSpacing: ".15em", fontWeight: 300, margin: "0 0 24px" }}>
          Gestion
        </h1>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", marginBottom: "48px" }}>
          <span style={{ display: "block", width: "60px", height: "1px", background: "linear-gradient(to right, transparent, rgba(244,199,124,0.5))" }} />
          <span style={{ color: "#f4c77c", fontSize: "16px" }}>✦</span>
          <span style={{ display: "block", width: "60px", height: "1px", background: "linear-gradient(to left, transparent, rgba(244,199,124,0.5))" }} />
        </div>
        <form action="/api/admin/logout" method="POST" style={{ display: "inline" }}>
          <button type="submit" style={{ ...serif, color: "rgba(244,199,124,0.7)", fontSize: "14px", letterSpacing: ".2em", textTransform: "uppercase", background: "none", border: "1px solid rgba(244,199,124,0.3)", padding: "8px 16px", borderRadius: "4px", cursor: "pointer" }}>
            DECONNECTER
          </button>
        </form>
      </div>

      <GestionModule />

      <div style={{ textAlign: "center", marginTop: "48px" }}>
        <Link
          href="/admin"
          style={{ ...serif, color: "rgba(244,199,124,0.40)", fontSize: "15px", letterSpacing: ".32em", textTransform: "uppercase", textDecoration: "none" }}
        >
          ← Dashboard admin
        </Link>
      </div>
    </div>
  );
}
