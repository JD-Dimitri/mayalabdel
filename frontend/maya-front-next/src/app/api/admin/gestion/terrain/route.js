import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { saveTerrainPoint, GestionError } from "@/lib/gestion/service.mjs";
import { analysePoint, searchPlace } from "@/lib/gestion/terrain.mjs";

// Captage de position (cartes Windy / Google Maps) — réservé à l'administrateur.
// mode « search »  : adresse approximative ou « lat, lon » -> points possibles ;
// mode « analyse » : relief dans un rayon de 1 km, climat 12 mois, adresse ;
// mode « save »    : analyse puis enregistrement comme lieu de récolte.
// Les services publics d'adresse demandent au plus une requête par seconde :
// les appels sont espacés côté serveur.
let last = 0;
async function spaced() {
  const wait = last + 1100 - Date.now();
  last = Math.max(Date.now(), last + 1100);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  try {
    if (body.mode === "search") {
      await spaced();
      return NextResponse.json({ ok: true, results: await searchPlace(String(body.q || "")) });
    }
    if (body.mode === "analyse") {
      await spaced();
      return NextResponse.json({ ok: true, point: await analysePoint(body.lat, body.lon) });
    }
    if (body.mode === "save") {
      await spaced();
      const site = await saveTerrainPoint(datasetOf(body.dataset), "maya-admin", {
        lat: body.lat, lon: body.lon, name: body.name, siteId: body.siteId ? String(body.siteId) : "", address: body.address,
      });
      return NextResponse.json({ ok: true, site });
    }
    return NextResponse.json({ error: "Mode inconnu." }, { status: 400 });
  } catch (error) {
    const status = error instanceof GestionError ? error.status : Number(error?.status) || 500;
    const known = error instanceof GestionError || (status >= 400 && status < 600 && error?.status);
    return NextResponse.json({ error: known ? error.message : "Erreur interne." }, { status });
  }
}
