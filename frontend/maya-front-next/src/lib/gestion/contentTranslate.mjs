// Traduction des fiches clients (V5.4.42 puis complément du 11/12/2026).
//
// Saisie unique en français dans /admin/gestion ; affichage dans la langue du client.
// Le moteur commun est src/lib/i18n/translationEngine.mjs (correction manuelle >
// dictionnaire métier > traduction automatique > français).
//
// Politique par champ (confidentialité, complément V6 §06) :
// - EXTERNE : texte descriptif sans donnée sensible → peut être envoyé au fournisseur ;
// - LOCAL   : lieu, nom et accès physique du rucher → JAMAIS envoyé à un fournisseur :
//             dictionnaire ou traduction saisie dans /admin uniquement ;
// - CONSERVÉ: noms géographiques officiels (commune, ville) → affichés tels quels, exemptés.
// Jamais traduits ni transmis : nom scientifique, codes, dates, nombres, résultats
// d'analyse, fichiers, coordonnées (absents de TEXT_KEYS ou exclus par SKIP).

import {
  TARGET_LANGS, STATUS, hasLetter, resolveText, requestTranslations, within, trackField,
  obsoleteOf, autoProposal, activeProvider,
} from "../i18n/translationEngine.mjs";

export { TARGET_LANGS };
export const POLICY = { EXTERNAL: "externe", LOCAL: "local", PRESERVE: "conserve" };
const BUDGET_MS = 4000;

export const TEXT_KEYS = new Set([
  "variety", "description", "terroir", "period", "name", "territory", "commune", "city", "place", "area",
  "geoDescription", "reliefOther", "environmentOther", "flora", "melliferous", "botanicalOrigin", "ecology",
  "natureDescription", "modeOther", "terrain", "notes", "collection", "essence", "boxEssence", "origin",
  "characteristics", "botanical", "extra", "title", "text", "label",
]);
const SKIP = new Set(["translations", "images", "results", "references", "location", "scientificName"]);
const APIARY_LOCAL = new Set(["name", "description", "place", "area", "geoDescription", "territory"]);

/** Identifiant ou nom de fichier (« MAYA_CAHIER_DES_CHARGES_V2 », « rapport-2026.pdf ») : rien à traduire. */
const looksLikeIdentifier = (text) => /^[\p{L}\p{N}._-]+$/u.test(text) && /[_.\-]/.test(text) && !/\s/.test(text);

/** Politique d'un champ d'après son chemin (clés seules) et, pour les titres, son texte. */
export function policyOf(path, text = "") {
  const k = path[path.length - 1];
  if ((k === "label" || k === "title") && looksLikeIdentifier(text)) return POLICY.PRESERVE;
  if (k === "commune" || k === "city") return POLICY.PRESERVE;
  if (path.includes("access")) return POLICY.LOCAL;
  if (path.includes("apiary") && APIARY_LOCAL.has(k)) return POLICY.LOCAL;
  if (path.includes("harvest") && k === "place") return POLICY.LOCAL;
  return POLICY.EXTERNAL;
}

const LABELS = {
  variety: "Nom du miel", period: "Période", description: "Description", terroir: "Terroir",
  "details.description": "Présentation", "details.characteristics": "Caractéristiques", "details.extra": "Informations complémentaires",
  "details.collection": "Collection", "details.essence": "Essence de miel", "details.boxEssence": "Essence du coffret",
  "details.origin": "Origine", "details.botanical": "Origine botanique (fiche)", botanicalOrigin: "Origine botanique (variété)",
  "production.period": "Période (récolte)", "production.description": "Description de la récolte",
  "apiary.name": "Rucher — nom affiché", "apiary.description": "Rucher — description", "apiary.territory": "Île ou territoire",
  "apiary.commune": "Commune", "apiary.city": "Ville", "apiary.place": "Lieu-dit", "apiary.area": "Localisation",
  "apiary.geoDescription": "Description géographique", "apiary.reliefOther": "Relief (autre)", "apiary.environmentOther": "Milieu (autre)",
  "apiary.flora": "Flore environnante", "apiary.melliferous": "Plantes mellifères", "apiary.botanicalOrigin": "Origine botanique (rucher)",
  "apiary.terroir": "Terroir (rucher)", "apiary.ecology": "Particularités écologiques", "apiary.natureDescription": "Milieu naturel — description",
  "apiary.access.modeOther": "Accès (autre)", "apiary.access.terrain": "Sol", "apiary.access.description": "Accès — description",
  "relief.notes": "Relief — notes", "weather.notes": "Météo — notes",
};
const labelOf = (path) => LABELS[path.join(".")] || LABELS[path[path.length - 1]] || path.join(" › ");
const isLangObject = (o) => typeof o.fr === "string" && Object.keys(o).every((k) => ["fr", ...TARGET_LANGS].includes(k));

/** Champs texte d'un nœud : chemin (clés), identifiant (avec index), politique. */
function collect(node, path, idPath, refs) {
  if (Array.isArray(node)) { node.forEach((x, i) => collect(x, path, [...idPath, String(i)], refs)); return; }
  if (!node || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node)) {
    if (SKIP.has(k)) continue;
    if (typeof v === "string") {
      if (TEXT_KEYS.has(k) && v.trim() && hasLetter(v)) refs.push({ obj: node, key: k, text: v, path: [...path, k], id: [...idPath, k].join("."), policy: policyOf([...path, k], v) });
    } else if (v && typeof v === "object" && !isLangObject(v)) collect(v, [...path, k], [...idPath, k], refs);
  }
}

/** Anciennes traductions enregistrées dans l'entité (variété, fiche), pour un champ. */
function legacyOf(fiche, id, lang) {
  const d = fiche?.details || {};
  if (id === "description") return d.description ? d.translations?.[lang]?.description : fiche?.translations?.[lang]?.description;
  if (id === "terroir") return fiche?.translations?.[lang]?.terroir;
  const m = id.match(/^details\.(description|characteristics|extra)$/);
  return m ? d.translations?.[lang]?.[m[1]] : "";
}

/** Champs traduisibles d'une fiche (vue client). */
export function ficheFields(fiche) {
  const refs = [];
  collect(fiche, [], [], refs);
  return refs;
}
const fieldKey = (ficheId, id) => `fiche:${ficheId}|${id}`;
const externalTexts = (refs) => [...new Set(refs.filter((r) => r.policy === POLICY.EXTERNAL).map((r) => r.text))];

/** Résolution d'un champ dans une langue (sans réseau). */
function resolveRef(ref, lang, fiche) {
  if (ref.policy === POLICY.PRESERVE) return { value: ref.text, status: STATUS.PRESERVED, translated: true, exempt: true };
  return resolveText(ref.text, lang, { legacy: fiche ? legacyOf(fiche, ref.id, lang) : "", allowAuto: ref.policy === POLICY.EXTERNAL });
}

// ── Réponse envoyée au client ───────────────────────────────────────────────
function walkPayload(out) {
  const groups = [];
  for (const f of out.fiches || []) { const refs = []; collect(f, [], [], refs); groups.push({ fiche: f, refs, tracked: true }); }
  for (const p of out.products || []) { const refs = []; collect(p, [], [], refs); groups.push({ fiche: p, refs, tracked: false }); }
  const rest = [];
  for (const d of out.documents || []) collect(d, ["documents"], [], rest);
  groups.push({ fiche: null, refs: rest, tracked: false });
  return groups;
}
/** Textes français autorisés à sortir d'une réponse (préparation des traductions). */
export function collectTexts(payload) {
  const texts = [];
  for (const g of walkPayload(payload || {})) texts.push(...externalTexts(g.refs));
  const w = payload?.space?.welcome;
  if (w && typeof w.fr === "string" && w.fr.trim()) texts.push(w.fr);
  for (const b of payload?.space?.blocks || []) for (const k of ["title", "text"]) if (b?.[k] && typeof b[k] === "object" && typeof b[k].fr === "string" && b[k].fr.trim()) texts.push(b[k].fr);
  return [...new Set(texts)];
}
export function warmTranslations(texts, langs = TARGET_LANGS, opts = {}) {
  return requestTranslations(texts, langs, opts);
}

/**
 * Copie de la réponse dans la langue `lang` : chaque texte non exempté est remplacé par sa
 * meilleure traduction ; les traductions automatiques manquantes sont demandées (textes
 * EXTERNES seulement) et attendues au plus `budgetMs`.
 */
export async function translateClientPayload(payload, lang, { budgetMs = BUDGET_MS, fetchImpl = fetch } = {}) {
  if (!payload || !TARGET_LANGS.includes(lang)) return payload;
  const out = structuredClone(payload);
  const groups = walkPayload(out);
  for (const g of groups) if (g.tracked && g.fiche?.id) for (const r of g.refs) trackField(fieldKey(g.fiche.id, r.id), r.text);
  const missing = collectTexts(out).filter((t) => !resolveText(t, lang).translated);
  if (missing.length) await within(requestTranslations(missing, [lang], { fetchImpl }), budgetMs);
  for (const g of groups) {
    for (const r of g.refs) r.obj[r.key] = resolveRef(r, lang, g.fiche).value;
    // Les anciennes traductions de l'entité sont déjà prises en compte : la page affiche le champ résolu.
    if (g.fiche) { delete g.fiche.translations; if (g.fiche.details) delete g.fiche.details.translations; }
  }
  const fill = (o) => {
    if (!o || typeof o !== "object" || typeof o.fr !== "string" || !o.fr.trim()) return;
    if (typeof o[lang] === "string" && o[lang].trim()) return;
    const r = resolveText(o.fr, lang);
    if (r.translated) o[lang] = r.value;
  };
  if (out.space) { fill(out.space.welcome); for (const b of out.space.blocks || []) { fill(b.title); fill(b.text); } }
  return out;
}

// ── État des traductions d'une fiche (écran Admin) ──────────────────────────
/**
 * Détail par champ et par langue + taux de complétude calculé sur les champs réellement
 * traduits (jamais sur les appels effectués). Un champ obsolète sans nouvelle correction
 * est signalé « à revoir ».
 */
export function ficheReport(ficheId, view) {
  const refs = ficheFields(view);
  for (const r of refs) trackField(fieldKey(ficheId, r.id), r.text);
  const fields = refs.map((r) => {
    const per = {};
    for (const lang of TARGET_LANGS) {
      const res = resolveRef(r, lang, view);
      const obs = obsoleteOf(fieldKey(ficheId, r.id), lang);
      const manual = res.status === STATUS.VALIDATED || res.status === STATUS.CORRECTED;
      per[lang] = {
        value: res.value, status: obs && !manual ? STATUS.OBSOLETE : res.status, translated: res.translated,
        obsolete: obs && !manual ? { t: obs.t, oldSource: obs.oldSource } : null,
        proposal: r.policy === POLICY.EXTERNAL ? autoProposal(r.text, lang) : null,
      };
    }
    return { id: r.id, label: labelOf(r.path), source: r.text, policy: r.policy, langs: per };
  });
  const counted = fields.filter((f) => f.policy !== POLICY.PRESERVE);
  const completeness = { fr: { pct: 100, translated: counted.length, total: counted.length, validated: counted.length, toReview: 0 } };
  for (const lang of TARGET_LANGS) {
    const tr = counted.filter((f) => f.langs[lang].translated).length;
    const val = counted.filter((f) => [STATUS.VALIDATED, STATUS.DICTIONARY].includes(f.langs[lang].status)).length;
    const review = counted.filter((f) => [STATUS.OBSOLETE, STATUS.FAILED].includes(f.langs[lang].status)).length;
    completeness[lang] = { pct: counted.length ? Math.floor((tr * 100) / counted.length) : 100, translated: tr, total: counted.length, validated: val, toReview: review };
  }
  return { fields, completeness, provider: activeProvider() };
}

/** Textes EXTERNES d'une fiche, pour la préparation (enregistrement, publication). */
export function ficheExternalTexts(view) {
  return externalTexts(ficheFields(view));
}
export { fieldKey as translationFieldKey };

/** Langue demandée : paramètre explicite, sinon le chemin de la page d'origine. */
export function requestLang(request, explicit) {
  const ok = (l) => (l === "fr" || TARGET_LANGS.includes(l) ? l : null);
  const fromParam = ok(String(explicit || "").toLowerCase());
  if (fromParam) return fromParam;
  try {
    const m = new URL(request.headers.get("referer") || "").pathname.match(/^\/(en|ar|zh|ja|ko)(\/|$)/);
    if (m) return m[1];
  } catch { /* pas de page d'origine */ }
  return "fr";
}
