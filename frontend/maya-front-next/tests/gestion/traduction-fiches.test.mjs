// Traduction intégrale des fiches clients (V5.4.42 + complément du 11/12/2026).
// Ces tests utilisent un fournisseur SIMULÉ : ils valident la logique, pas la qualité
// linguistique réelle (vérifiée à part par un essai de bout en bout avec le vrai service).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const fresh = () => { const d = mkdtempSync(join(tmpdir(), "maya-trad-")); process.env.GESTION_DATA_DIR = d; return d; };
fresh();
delete process.env.DEEPL_API_KEY;
// Les tests de la logique automatique demandent explicitement un fournisseur (simulé) ;
// le mode par défaut (traduction humaine) a son propre test plus bas.
process.env.TRANSLATION_PROVIDER = "mymemory";
const E = await import("../../src/lib/i18n/translationEngine.mjs");
const C = await import("../../src/lib/gestion/contentTranslate.mjs");
const { dictionaryLookup } = await import("../../src/lib/i18n/businessDictionary.mjs");
const { cleanApiary, publicApiary } = await import("../../src/lib/gestion/apiary.mjs");
const reset = () => { E.resetTranslationsForTests(); return fresh(); };

const DICT = {
  "Lieu verdoyant, especes endémiques rares": "Green place, rare endemic species",
  "Au Nord, pas loin de la riviere": "In the North, not far from the river",
  "Une belle fleur": "A beautiful flower", "Un autre texte": "Another text", "Bienvenue chez nous": "Welcome",
};
function fakeFetch(calls) {
  return async (url) => {
    const q = decodeURIComponent(new URL(url).searchParams.get("q"));
    calls.push(q);
    const t = DICT[q];
    return { ok: true, status: 200, json: async () => (t ? { responseStatus: 200, responseData: { translatedText: t }, matches: [{ translation: t, "created-by": "MT!", quality: 70 }] } : { responseStatus: 500 }) };
  };
}
const fiche = (over = {}) => ({
  id: "f1", variety: "FLEUR ROUGE", scientificName: "Rubus alceifolius", period: "FIN NOVEMBRE",
  description: "Une belle fleur", translations: { en: { description: "Old legacy EN" } },
  details: { botanical: "Haut terroir\nAu Nord, pas loin de la riviere" },
  apiary: {
    name: "Rucher des abeilles noires", territory: "La Réunion", commune: "Saint-Denis", city: "Saint-Denis",
    place: "Pres de la montagne", botanicalOrigin: "Lieu verdoyant, especes endémiques rares", altitudeM: 217, reliefs: ["montagne"],
    access: { modeOther: "helico", terrain: "escarpé", description: "difficile attention", modes: ["pied"] },
  },
  harvestDate: "2026-11-23", references: ["027-050/123"],
  documents: [{ label: "Rapport d'analyse", results: [{ name: "Humidité", value: "17" }] }],
  ...over,
});
const payload = (f = fiche()) => ({ ok: true, space: { welcome: { fr: "Bienvenue chez nous" }, blocks: [] }, fiches: [f], products: [], documents: [] });

test("Dictionnaire métier : variétés, périodes, listes, territoires, majuscules ; inconnu → null", () => {
  assert.equal(dictionaryLookup("FLEUR ROUGE", "en"), "RED FLOWER");
  assert.equal(dictionaryLookup("Fleur rouge", "ja"), "赤い花");
  assert.equal(dictionaryLookup("FIN NOVEMBRE", "en"), "LATE NOVEMBER");
  assert.equal(dictionaryLookup("fin novembre", "zh"), "11月底");
  assert.equal(dictionaryLookup("début janvier", "ko"), "1월 초");
  assert.equal(dictionaryLookup("mi-mars", "ar"), "منتصف مارس");
  assert.equal(dictionaryLookup("janvier à mars", "ja"), "1月〜3月");
  assert.equal(dictionaryLookup("Fleur Jaune, essence de cannelle, et vetiver", "en"), "Yellow Flower, Cinnamon essence, Vetiver");
  assert.equal(dictionaryLookup("La Réunion", "zh"), "留尼汪");
  assert.equal(dictionaryLookup("escarpé", "en"), "Steep");
  assert.equal(dictionaryLookup("Ciel dégagé", "ko"), "맑음", "libellés météo repris");
  assert.equal(dictionaryLookup("Forêt humide", "ar"), "غابة رطبة", "milieux repris");
  assert.equal(dictionaryLookup("FLEUR DE VOLCAN", "en"), "VOLCANO FLOWER");
  assert.equal(dictionaryLookup("FLEUR VIOLETTE", "zh"), "紫花");
  assert.equal(C.policyOf(["documents", "label"], "MAYA_CAHIER_DES_CHARGES_LOGO_SITE"), "conserve", "nom de fichier conservé");
  assert.equal(C.policyOf(["documents", "label"], "document-de-synthese-MAYALABDEL"), "conserve");
  assert.equal(C.policyOf(["documents", "label"], "Rapport d'analyse"), "externe");
  assert.equal(C.policyOf(["documents", "title"], "MAYA_CAHIER_DES_CHARGES_LOGO_SITE"), "conserve", "titre de document = nom de fichier");
  assert.equal(dictionaryLookup("difficile attention", "en"), null);
  assert.equal(dictionaryLookup("Rubus alceifolius", "en"), null);
});

test("Fiche client : tout est traduit ; les champs confidentiels ne sont JAMAIS envoyés au fournisseur", async () => {
  reset();
  const calls = [];
  const out = await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 3000 });
  const f = out.fiches[0];
  assert.equal(f.variety, "RED FLOWER");
  assert.equal(f.period, "LATE NOVEMBER");
  assert.equal(f.scientificName, "Rubus alceifolius", "nom scientifique jamais traduit");
  assert.equal(f.description, "A beautiful flower", "automatique (filtré) préféré à l'ancienne traduction");
  assert.equal(f.details.botanical, "Highland terroir\nIn the North, not far from the river", "dictionnaire + service, ligne par ligne");
  assert.equal(f.apiary.botanicalOrigin, "Green place, rare endemic species");
  assert.equal(f.apiary.territory, "Réunion");
  assert.equal(f.apiary.commune, "Saint-Denis", "nom officiel conservé");
  assert.equal(f.apiary.access.terrain, "Steep", "champ local traduit par le dictionnaire");
  assert.equal(f.apiary.access.modeOther, "Helicopter");
  assert.equal(f.apiary.place, "Pres de la montagne", "champ local sans traduction validée : français");
  assert.equal(f.apiary.access.description, "difficile attention");
  assert.equal(f.documents[0].label, "Analysis report");
  assert.equal(f.documents[0].results[0].name, "Humidité", "résultats analytiques intacts");
  assert.deepEqual(f.references, ["027-050/123"]);
  assert.equal(f.harvestDate, "2026-11-23");
  assert.equal(f.translations, undefined, "anciennes traductions retirées après résolution");
  assert.equal(out.space.welcome.en, "Welcome");
  for (const secret of ["Pres de la montagne", "difficile attention", "Rucher des abeilles noires", "Saint-Denis", "Rubus alceifolius", "027-050/123", "Humidité", "helico", "escarpé"]) {
    assert.ok(!calls.includes(secret), `jamais transmis : ${secret}`);
  }
});

test("Ruchers : les accès internes (voiture, chemins, observations, motorisé) ne sortent jamais", () => {
  const pub = publicApiary({ altitudeM: 200, apiary: cleanApiary({ displayName: "R", access: { footText: "clé sous la pierre", carText: "piste privée", heliText: "zone H", pathDescription: "chemin secret", observations: "interne", motorized: "possible", terrain: "escarpé" } }) });
  const s = JSON.stringify(pub);
  for (const k of ["clé sous la pierre", "piste privée", "zone H", "chemin secret", "interne", "motorized"]) assert.ok(!s.includes(k), k);
  assert.equal(pub.access.terrain, "escarpé");
});

test("Correction manuelle prioritaire ; texte modifié → ancienne correction signalée obsolète, jamais effacée", async () => {
  reset();
  const calls = [];
  const v1 = fiche();
  E.setManual("Pres de la montagne", "en", "Near the mountain", "validee");
  E.setManual("Une belle fleur", "en", "A lovely flower", "corrigee");
  let out = await C.translateClientPayload(payload(v1), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  assert.equal(out.fiches[0].apiary.place, "Near the mountain");
  assert.equal(out.fiches[0].description, "A lovely flower", "corrigée > automatique");
  E.setManual("FLEUR ROUGE", "en", "ROUGE FLOWER (brand)", "validee");
  out = await C.translateClientPayload(payload(v1), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  assert.equal(out.fiches[0].variety, "ROUGE FLOWER (brand)", "validée > dictionnaire");
  // Le français change.
  const v2 = fiche({ apiary: { ...v1.apiary, place: "Au pied de la montagne" } });
  let rep = C.ficheReport("f1", v2);
  const place = rep.fields.find((x) => x.id === "apiary.place");
  assert.equal(place.langs.en.status, "obsolete");
  assert.equal(place.langs.en.obsolete.t, "Near the mountain");
  assert.equal(place.langs.en.obsolete.oldSource, "Pres de la montagne");
  assert.equal(place.langs.en.translated, false, "pas de traduction du nouveau texte : non compté");
  // Retour au texte d'origine : la correction s'applique de nouveau.
  rep = C.ficheReport("f1", v1);
  assert.equal(rep.fields.find((x) => x.id === "apiary.place").langs.en.value, "Near the mountain");
});

test("Complétude : calculée sur les champs réellement traduits ; 100 % seulement sans français restant", async () => {
  reset();
  await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch([]), budgetMs: 2000 });
  let rep = C.ficheReport("f1", fiche());
  const en = rep.completeness.en;
  assert.ok(en.pct < 100, "lieu-dit, nom du rucher, accès non traduits");
  assert.equal(rep.completeness.fr.pct, 100);
  assert.ok(!rep.fields.some((x) => x.id === "scientificName"), "nom scientifique hors champs");
  assert.equal(rep.fields.find((x) => x.id === "apiary.commune").policy, "conserve");
  for (const x of rep.fields.filter((y) => !y.langs.en.translated && y.policy !== "conserve")) E.setManual(x.source, "en", `EN ${x.source}`, "validee");
  rep = C.ficheReport("f1", fiche());
  assert.equal(rep.completeness.en.pct, 100);
  assert.ok(rep.completeness.ar.pct < 100, "les autres langues restent incomplètes");
});

test("Fournisseur en panne, réponse incohérente (mauvais alphabet), quota : français conservé, page jamais bloquée", async () => {
  reset();
  const t0 = Date.now();
  const a = await C.translateClientPayload(payload(), "ja", { fetchImpl: async () => { throw new Error("réseau"); }, budgetMs: 500 });
  assert.ok(Date.now() - t0 < 2500);
  assert.equal(a.fiches[0].description, "Une belle fleur");
  assert.equal(a.fiches[0].variety, "赤い花", "le dictionnaire fonctionne sans réseau");
  reset();
  const latin = async () => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: "A beautiful flower" }, matches: [{ translation: "A beautiful flower", "created-by": "MT!", quality: 70 }] }) });
  const b = await C.translateClientPayload(payload(), "zh", { fetchImpl: latin, budgetMs: 1500 });
  assert.equal(b.fiches[0].description, "Une belle fleur", "chinois sans caractères chinois refusé");
  reset();
  const polluted = async () => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: "人 7264" }, matches: [{ translation: "人 7264", "created-by": "MateCat", quality: 0 }] }) });
  const c = await C.translateClientPayload(payload(), "zh", { fetchImpl: polluted, budgetMs: 1500 });
  assert.equal(c.fiches[0].description, "Une belle fleur", "entrée absurde de la mémoire collaborative refusée");
  reset();
  let n = 0;
  const quota = async () => { n++; return { ok: true, status: 200, json: async () => ({ responseStatus: 429, quotaFinished: true, responseData: { translatedText: "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY" } }) }; };
  await C.translateClientPayload(payload(), "ko", { fetchImpl: quota, budgetMs: 1500 });
  const first = n;
  await C.translateClientPayload(payload(), "ko", { fetchImpl: quota, budgetMs: 300 });
  assert.ok(first >= 1 && first <= 3);
  assert.equal(n, first, "plus aucun appel une fois le quota atteint");
  assert.ok(E.quotaUntil() > Date.now());
});

test("Cache : aucun nouvel appel ; fichier privé ; plusieurs processus fusionnés sans perte", async () => {
  const dir = reset();
  const calls = [];
  await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  const n = calls.length;
  await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  assert.equal(calls.length, n);
  E.flushTranslations();
  const file = join(dir, "traductions-contenu.json");
  if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
  // Un autre processus ajoute une correction dans le fichier.
  const disk = JSON.parse(readFileSync(file, "utf8"));
  disk.manual[`ar:${E.hashText("Un autre texte")}`] = { t: "نص آخر", status: "validee", at: Date.now() + 1000 };
  writeFileSync(file, JSON.stringify(disk));
  const future = new Date(Date.now() + 5000);
  (await import("node:fs")).utimesSync(file, future, future);
  E.setManual("Une belle fleur", "ar", "زهرة جميلة", "corrigee");
  E.flushTranslations();
  const merged = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(merged.manual[`ar:${E.hashText("Un autre texte")}`], "correction de l'autre processus conservée");
  assert.ok(merged.manual[`ar:${E.hashText("Une belle fleur")}`], "correction de ce processus enregistrée");
  assert.ok(Object.keys(merged.entries).length > 0, "traductions automatiques conservées");
  // Français : aucune modification.
  const p = payload();
  assert.equal(await C.translateClientPayload(p, "fr"), p);
});

test("Traductions concurrentes : un enregistrement pendant une traduction en cours ne perd rien", async () => {
  reset();
  const slow = async (url) => {
    const q = decodeURIComponent(new URL(url).searchParams.get("q"));
    await new Promise((r) => setTimeout(r, 60));
    E.flushTranslations(); // un autre enregistrement a lieu pendant la traduction
    const t = DICT[q] || `EN:${q}`;
    return { ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: t }, matches: [{ translation: t, "created-by": "MT!", quality: 70 }] }) };
  };
  const texts = ["Une belle fleur", "Un autre texte", "Bienvenue chez nous", "Lieu verdoyant, especes endémiques rares", "Texte cinq", "Texte six"];
  await E.requestTranslations(texts, ["en"], { fetchImpl: slow });
  E.flushTranslations();
  for (const t of texts) assert.equal(E.resolveText(t, "en").status, "automatique", t);
});

test("Fournisseurs : registre extensible, désactivation complète possible", async () => {
  reset();
  process.env.TRANSLATION_PROVIDER = "none";
  const calls = [];
  await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 500 });
  assert.equal(calls.length, 0);
  process.env.TRANSLATION_PROVIDER = "essai";
  E.registerProvider("essai", { available: () => true, translate: async (line) => `[${line}]` });
  const out = await C.translateClientPayload(payload(), "en", { budgetMs: 1500 });
  assert.equal(out.fiches[0].description, "[Une belle fleur]");
  process.env.TRANSLATION_PROVIDER = "mymemory";
});

test("Décision du 11/12 — traduction humaine par défaut : aucun logiciel appelé ni affiché", async () => {
  reset();
  delete process.env.TRANSLATION_PROVIDER;
  try {
    assert.equal(E.activeProvider(), null);
    assert.equal(E.humanOnly(), true);
    const calls = [];
    // Une ancienne traduction automatique en cache ne doit plus être affichée.
    E.flushTranslations();
    const out = await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 500 });
    assert.equal(calls.length, 0, "aucun appel");
    assert.equal(out.fiches[0].description, "Une belle fleur", "ancienne traduction automatique de l'entité ignorée");
    assert.equal(out.fiches[0].variety, "RED FLOWER", "dictionnaire");
    E.setManual("Une belle fleur", "en", "A beautiful flower", "corrigee");
    const out2 = await C.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 500 });
    assert.equal(out2.fiches[0].description, "A beautiful flower", "traduction saisie affichée");
    assert.equal(calls.length, 0);
  } finally { process.env.TRANSLATION_PROVIDER = "mymemory"; }
});

test("Langue demandée : paramètre, sinon page d'origine, sinon français ; valeur inconnue refusée", () => {
  const req = (referer) => ({ headers: new Headers(referer ? { referer } : {}) });
  assert.equal(C.requestLang(req(), "ja"), "ja");
  assert.equal(C.requestLang(req("https://www.mayalabdel.com/ko/client/informations-gestion"), ""), "ko");
  assert.equal(C.requestLang(req("https://www.mayalabdel.com/client/informations-gestion"), ""), "fr");
  assert.equal(C.requestLang(req(), "xx<script>"), "fr");
});
