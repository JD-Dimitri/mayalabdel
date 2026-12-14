import { notFound } from "next/navigation";
import { openCommerceDb } from "@/lib/commerce/db.mjs";
import { spacesOpen } from "@/lib/accounts/accounts.mjs";
import EspaceIndividuel from "@/components/client/EspaceIndividuel";
import { TEXTES } from "@/components/client/espaceTextes.mjs";

// V9-05 — page introuvable tant qu'Admin n'a pas ouvert les espaces individuels (Suivi de production).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  return { title: `${(TEXTES[locale] || TEXTES.fr).titreClient} — Maya l’abdel®`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function Page() {
  let open = false;
  try { open = spacesOpen(openCommerceDb()); } catch (e) { console.error("[compte]", e?.message || e); }
  if (!open) notFound();
  return <EspaceIndividuel espace="client" />;
}
