// Préparation des traductions des fiches (11/12/2026) : lancée après chaque
// enregistrement dans /admin/gestion et avant publication, pour ne pas dépendre de la
// première visite d'un client. Travail en arrière-plan, regroupé (une passe toutes les
// 3 secondes au plus par jeu de données) ; seuls les textes EXTERNES partent au fournisseur.

import { fichesForTranslation } from "./service.mjs";
import { ficheExternalTexts, ficheReport, TARGET_LANGS } from "./contentTranslate.mjs";
import { requestTranslations, flushTranslations } from "../i18n/translationEngine.mjs";

const timers = new Map();

/** Prépare (sans attendre) les traductions de toutes les fiches d'un jeu de données. */
export function scheduleFichePreparation(dataset, delayMs = 3000) {
  if (timers.has(dataset)) return;
  timers.set(dataset, setTimeout(() => {
    timers.delete(dataset);
    prepareFiches(dataset).catch((e) => console.warn("[traductions] préparation :", e?.message || e));
  }, delayMs));
}

/** Prépare les traductions (toutes les fiches ou une seule) et attend la fin du travail. */
export async function prepareFiches(dataset, { ficheId = null, langs = TARGET_LANGS, force = false, fetchImpl = fetch } = {}) {
  const fiches = fichesForTranslation(dataset, ficheId);
  const texts = new Set();
  for (const f of fiches) {
    ficheReport(f.id, f.view); // enregistre le texte source des champs (détection des traductions obsolètes)
    for (const t of ficheExternalTexts(f.view)) texts.add(t);
  }
  await requestTranslations([...texts], langs, { force, fetchImpl });
  flushTranslations();
  return { fiches: fiches.length, texts: texts.size };
}
