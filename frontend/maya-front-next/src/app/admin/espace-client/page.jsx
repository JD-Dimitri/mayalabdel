import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifySession } from "@/lib/admin-auth";
import { GestionAdminSection } from "../gestion/GestionModule";

// Administration → Espace client (V4, 08/12/2026) : section sortie de la navigation
// Gestion, mêmes fonctions et mêmes données, protégée par la session administrateur.
export const dynamic = "force-dynamic";
const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

export default async function Page() {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login?next=/admin/espace-client");
  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", padding: "64px 16px" }}>
      <div style={{ textAlign: "center" }}>
        <p style={{ ...serif, color: "rgba(244,199,124,0.55)", fontSize: "18px", letterSpacing: ".45em", textTransform: "uppercase", margin: "0 0 14px" }}>Administration</p>
        <h1 style={{ ...serif, color: "#f4c77c", fontSize: "clamp(36px, 8vw, 56px)", letterSpacing: ".15em", fontWeight: 300, margin: "0 0 32px" }}>Espace client</h1>
      </div>
      <GestionAdminSection section="espace" />
      <div style={{ textAlign: "center", marginTop: "48px" }}>
        <Link href="/admin" style={{ ...serif, color: "rgba(244,199,124,0.40)", fontSize: "15px", letterSpacing: ".32em", textTransform: "uppercase", textDecoration: "none" }}>← Dashboard admin</Link>
      </div>
    </div>
  );
}
