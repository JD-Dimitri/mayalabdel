import { openCommerceDb } from "@/lib/commerce/db.mjs";
import { spacesOpen } from "@/lib/accounts/accounts.mjs";
import { isAdmin } from "@/lib/gestion/http";
import EspaceIndividuel, { EspaceFerme } from "@/components/client/EspaceIndividuel";
import { TEXTES } from "@/components/client/espaceTextes.mjs";

// V9-05 — page d'attente, sans connexion, tant qu'Admin n'a pas ouvert les espaces (Suivi de production).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return { title: `${(TEXTES[locale] || TEXTES.fr).titreCollaborateur} — Maya l’abdel®`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function Page() {
  const admin = await isAdmin();
  let open = false;
  try { open = spacesOpen(openCommerceDb()); } catch (e) { console.error("[compte]", e?.message || e); }
  return open ? <EspaceIndividuel espace="collaborateur" admin={admin} /> : <EspaceFerme espace="collaborateur" admin={admin} />;
}
