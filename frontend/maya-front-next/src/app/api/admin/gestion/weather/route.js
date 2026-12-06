import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { recordWeather, reconstructWeather, GestionError } from "@/lib/gestion/service.mjs";

// « ENREGISTRER LES INFORMATIONS MÉTÉO » : relevé en direct (Open-Meteo),
// consigné et horodaté par le serveur au moment de la récolte.
// mode « reconstruct » : météo POST-SAISIE d'une récolte (archives horaires
// Open-Meteo du jour et des heures de récolte, position du rucher).
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  try {
    if (body.mode === "reconstruct") {
      const r = await reconstructWeather(datasetOf(body.dataset), "maya-admin", { harvestId: String(body.harvestId || "") });
      return NextResponse.json({ ok: true, ...r });
    }
    const reading = await recordWeather(datasetOf(body.dataset), "maya-admin", { lat: body.lat, lon: body.lon, place: body.place, note: body.note });
    return NextResponse.json({ ok: true, reading });
  } catch (error) {
    const status = error instanceof GestionError ? error.status : 500;
    return NextResponse.json({ error: error instanceof GestionError ? error.message : "Erreur interne." }, { status });
  }
}
