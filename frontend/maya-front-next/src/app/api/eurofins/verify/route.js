import { NextResponse } from "next/server";
import { validateFicheCode } from "@/cms/services/accessCodeService";

function sanitizeCode(value) {
  if (typeof value !== "string") return "";
  return value.trim().toUpperCase().slice(0, 40);
}

// Étape 1 du parcours public /acces-analyses-eurofins : le code fiche
// (format numéroté, ex. "22-037/500", voir src/cms/services/accessCodeService.js)
// donne accès à la fiche descriptive du produit — pas encore au document
// Eurofins lui-même, débloqué séparément par /api/eurofins/verify-document.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  }

  const code = sanitizeCode(body.code);
  if (!code) {
    return NextResponse.json({ ok: false, reason: "not_found" }, { status: 422 });
  }

  const result = await validateFicheCode(code);
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 200 });
  }

  const { product } = result;
  return NextResponse.json({
    ok: true,
    fiche: {
      commercialName: product.identification.commercialName,
      // Nom scientifique (nomenclature latine) : toujours affiché tel quel,
      // jamais traduit (contrairement au reste de la fiche, qui suit la
      // langue courante du visiteur) — signalé explicitement par le client.
      scientificName: product.details.scientificName,
      summary: product.presentation.summary,
      detailedPresentation: product.presentation.detailedPresentation,
      notes: product.presentation.notes,
      advice: product.presentation.advice,
      origin: product.provenance.origin,
      harvestLocation: product.provenance.harvestLocation,
      zone: product.provenance.zone,
      altitude: product.provenance.altitude,
      commune: product.provenance.commune,
      country: product.provenance.country,
      unescoClassification: product.provenance.unescoClassification,
      endemicSpecies: product.provenance.endemicSpecies,
      provenanceDescription: product.provenance.provenanceDescription,
      mainImage: product.gallery.mainImage,
    },
  });
}
