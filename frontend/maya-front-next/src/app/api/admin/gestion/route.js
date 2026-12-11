import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { verifyPassword } from "@/lib/admin-auth";
import { planReset } from "@/lib/gestion/reset.mjs";
import { snapshot, seriesDetail, previewSeries, planDeletion, runAction, PASSWORD_ACTIONS, INTERNAL_ACTIONS, GestionError } from "@/lib/gestion/service.mjs";
import { listAccessGrants } from "@/cms/services/accessCodeService";
import { scheduleFichePreparation } from "@/lib/gestion/translationJobs.mjs";

function fail(error) {
  const status = error instanceof GestionError ? error.status : 500;
  const message = error instanceof GestionError ? error.message : "Erreur interne.";
  return NextResponse.json({ error: message }, { status });
}

// GET : vue complète (?view=snapshot), détail d'une série (?view=series&id=)
export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(request.url);
  const dataset = datasetOf(url.searchParams.get("dataset"));
  try {
    if (url.searchParams.get("view") === "series") {
      const detail = seriesDetail(dataset, url.searchParams.get("id") || "");
      // Codes historiques ficheCode/documentCode de la fiche produit liée :
      // affichés pour la transition, jamais modifiés ici.
      const legacy = detail.series.productId ? await listAccessGrants(detail.series.productId) : [];
      return NextResponse.json({ ...detail, legacyGrants: legacy.map(({ documentCode, ...g }) => g) });
    }
    return NextResponse.json(snapshot(dataset));
  } catch (error) {
    return fail(error);
  }
}

// POST : { dataset, action, payload, password? }
export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine refusée" }, { status: 403 });
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }
  const dataset = datasetOf(body.dataset);
  const action = String(body.action || "");
  try {
    if (action === "previewSeries") return NextResponse.json(previewSeries(dataset, body.payload || {}));
    // Plan de suppression (lecture seule) : dépendances, éléments bloqués, conséquences.
    if (action === "planDeletion") return NextResponse.json(planDeletion(dataset, body.payload || {}));
    if (action === "planReset") return NextResponse.json(planReset(dataset));
    if (INTERNAL_ACTIONS.has(action)) return NextResponse.json({ error: "Action réservée à l'envoi par e-mail." }, { status: 403 });
    // V5 : « Supprimer la sélection » de plus d'un élément = opération massive → mot de passe exigé.
    const massive = action === "deleteMany" && Array.isArray(body.payload?.ids) && new Set(body.payload.ids).size > 1;
    if ((PASSWORD_ACTIONS.has(action) || massive) && !verifyPassword(String(body.password || ""))) {
      await new Promise((r) => setTimeout(r, 600));
      return NextResponse.json({ error: "Mot de passe administrateur incorrect." }, { status: 403 });
    }
    const result = await runAction(dataset, "maya-admin", action, body.payload || {});
    // Traductions des fiches préparées dès l'enregistrement (sans attendre la visite d'un client).
    scheduleFichePreparation(dataset);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return fail(error);
  }
}
