import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, datasetOf } from "@/lib/gestion/http";
import { fichesForTranslation } from "@/lib/gestion/service.mjs";
import { ficheReport, ficheFields, translationFieldKey, POLICY, TARGET_LANGS } from "@/lib/gestion/contentTranslate.mjs";
import { prepareFiches } from "@/lib/gestion/translationJobs.mjs";
import {
  setManual, clearManual, dismissObsolete, resolveText, requestTranslations, within, flushTranslations,
  activeProvider, quotaUntil, humanOnly,
} from "@/lib/i18n/translationEngine.mjs";
import { DICTIONARY_SIZE } from "@/lib/i18n/businessDictionary.mjs";

// Écran Admin « Traductions des fiches » (11/12/2026) : consultation, correction, validation,
// relance, traduction des champs manquants ou de toute la fiche, traductions obsolètes.
// Une correction manuelle n'est jamais écrasée : la relance automatique produit une
// « proposition » que l'administrateur peut reprendre.

const NO_STORE = { "Cache-Control": "no-store" };
const json = (d, s = 200) => NextResponse.json(d, { status: s, headers: NO_STORE });

function summary(f) {
  const r = ficheReport(f.id, f.view);
  return { id: f.id, label: f.label, published: f.published, completeness: r.completeness };
}
function detail(dataset, id) {
  const f = fichesForTranslation(dataset, id)[0];
  if (!f) return null;
  return { fiche: { id: f.id, label: f.label, published: f.published }, report: ficheReport(f.id, f.view) };
}

export async function GET(request) {
  if (!(await isAdmin())) return json({ error: "Non autorisé" }, 401);
  const url = new URL(request.url);
  const dataset = datasetOf(url.searchParams.get("dataset"));
  const id = url.searchParams.get("id");
  const meta = { provider: activeProvider(), quotaUntil: quotaUntil(), quotaActive: quotaUntil() > Date.now(), dictionary: DICTIONARY_SIZE, langs: TARGET_LANGS };
  if (id) {
    const d = detail(dataset, id);
    return d ? json({ ...meta, ...d }) : json({ error: "Fiche introuvable." }, 404);
  }
  const fiches = fichesForTranslation(dataset).map(summary);
  flushTranslations();
  return json({ ...meta, fiches });
}

export async function POST(request) {
  if (!(await isAdmin())) return json({ error: "Non autorisé" }, 401);
  if (!sameOrigin(request)) return json({ error: "Origine refusée" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Requête invalide" }, 400); }
  const dataset = datasetOf(body?.dataset);
  const action = String(body?.action || "");
  const p = body?.payload || {};
  const f = fichesForTranslation(dataset, String(p.ficheId || ""))[0];
  if (!f) return json({ error: "Fiche introuvable." }, 404);
  const langs = TARGET_LANGS.includes(p.lang) ? [p.lang] : TARGET_LANGS;
  const ref = p.fieldId ? ficheFields(f.view).find((r) => r.id === p.fieldId) : null;
  if (p.fieldId && !ref) return json({ error: "Champ introuvable (le texte a peut-être changé) : rechargez." }, 409);
  if (ref && ref.policy === POLICY.PRESERVE) return json({ error: "Nom géographique officiel : conservé tel quel." }, 400);
  const key = ref ? translationFieldKey(f.id, ref.id) : null;
  if (["relaunch", "translateMissing", "translateFiche"].includes(action) && humanOnly()) {
    return json({ error: "Traduction humaine : aucun logiciel de traduction n'est utilisé. Saisissez la traduction puis validez." }, 400);
  }
  try {
    switch (action) {
      case "save": // correction manuelle (prioritaire)
        if (!ref || langs.length !== 1) return json({ error: "Champ et langue requis." }, 400);
        setManual(ref.text, langs[0], p.text, p.validate ? "validee" : "corrigee");
        dismissObsolete(key, langs[0]);
        break;
      case "validate": { // valide la traduction affichée (automatique, ancienne, corrigée ou dictionnaire)
        if (!ref || langs.length !== 1) return json({ error: "Champ et langue requis." }, 400);
        const r = resolveText(ref.text, langs[0], { allowAuto: ref.policy === POLICY.EXTERNAL });
        const value = String(p.text || "").trim() || (r.translated ? r.value : "");
        if (!value) return json({ error: "Aucune traduction à valider : saisissez-la d'abord." }, 400);
        setManual(ref.text, langs[0], value, "validee");
        dismissObsolete(key, langs[0]);
        break;
      }
      case "keepSource": // nom propre ou marque : le français est validé tel quel dans cette langue
        if (!ref || langs.length !== 1) return json({ error: "Champ et langue requis." }, 400);
        setManual(ref.text, langs[0], ref.text, "validee");
        dismissObsolete(key, langs[0]);
        break;
      case "resetManual": // retire la correction : retour à l'automatique / au dictionnaire
        if (!ref || langs.length !== 1) return json({ error: "Champ et langue requis." }, 400);
        clearManual(ref.text, langs[0]);
        break;
      case "dismissObsolete":
        if (!ref || langs.length !== 1) return json({ error: "Champ et langue requis." }, 400);
        dismissObsolete(key, langs[0]);
        break;
      case "relaunch": // nouvelle traduction automatique d'un champ (proposition ; la correction manuelle reste)
        if (!ref) return json({ error: "Champ requis." }, 400);
        if (ref.policy !== POLICY.EXTERNAL) return json({ error: "Champ confidentiel (lieu ou accès du rucher) : jamais envoyé à un service externe. Saisissez la traduction." }, 400);
        await within(requestTranslations([ref.text], langs, { force: true }), 25000);
        break;
      case "translateMissing": // champs sans traduction, toutes langues ou une seule
        await within(prepareFiches(dataset, { ficheId: f.id, langs }), 45000);
        break;
      case "translateFiche": // retraduit automatiquement toute la fiche (corrections manuelles conservées)
        await within(prepareFiches(dataset, { ficheId: f.id, langs, force: true }), 45000);
        break;
      default:
        return json({ error: "Action inconnue." }, 400);
    }
  } catch (e) {
    return json({ error: e?.message || "Erreur." }, 400);
  }
  flushTranslations();
  console.info(`[traductions] ${action} fiche=${f.id}${ref ? ` champ=${ref.id}` : ""} langues=${langs.join(",")}`);
  return json({ ok: true, ...detail(dataset, f.id) });
}
