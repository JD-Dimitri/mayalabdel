// Traduction des textes des fiches client (11/12/2026) — service simulé, aucun appel réseau.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "maya-trad-"));
process.env.GESTION_DATA_DIR = dir;
delete process.env.DEEPL_API_KEY;
const T = await import("../../src/lib/gestion/contentTranslate.mjs");

const DICT = {
  "FLEUR ROUGE": "red flower", "FIN NOVEMBRE": "END OF NOVEMBER", "Rucher des abeilles noires": "Black bee apiary",
  "Pres de la montagne": "Near the mountain", "Lieu verdoyant, especes endémiques rares": "Green place, rare endemic species",
  "Haut terroir": "High terroir", "Au Nord, pas loin de la riviere": "In the North, not far from the river",
  "escarpé": "steep", "difficile attention": "difficult, be careful", "helico": "helicopter",
  "Bienvenue": "Welcome", "Saint-Denis": "Saint-Denis",
};
function fakeFetch(calls) {
  return async (url) => {
    const q = decodeURIComponent(new URL(url).searchParams.get("q"));
    calls.push(q);
    const t = DICT[q];
    return { ok: true, status: 200, json: async () => (t ? { responseStatus: 200, responseData: { translatedText: t }, matches: [{ translation: t, "created-by": "MT!", quality: 70 }] } : { responseStatus: 500 }) };
  };
}
const payload = () => ({
  ok: true,
  space: { welcome: { fr: "Bienvenue" }, blocks: [] },
  fiches: [{
    variety: "FLEUR ROUGE", scientificName: "Rubus alceifolius", period: "FIN NOVEMBRE",
    details: { botanical: "Haut terroir\nAu Nord, pas loin de la riviere", translations: { en: { description: "Manuel" } } },
    apiary: { name: "Rucher des abeilles noires", commune: "Saint-Denis", place: "Pres de la montagne", botanicalOrigin: "Lieu verdoyant, especes endémiques rares", altitudeM: 217, reliefs: ["montagne"], access: { modeOther: "helico", terrain: "escarpé", description: "difficile attention", modes: ["pied"] } },
    harvestDate: "2026-11-23", references: ["027-050/123"],
    documents: [{ label: "Bienvenue", results: [{ name: "Humidité", value: "17" }] }],
  }],
  products: [],
  documents: [],
});

test("Traduction : tous les textes libres traduits ; nom scientifique, codes, dates, valeurs et traductions manuelles intacts", async () => {
  const calls = [];
  const out = await T.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  const f = out.fiches[0];
  assert.equal(f.variety, "RED FLOWER", "majuscules conservées");
  assert.equal(f.period, "END OF NOVEMBER");
  assert.equal(f.scientificName, "Rubus alceifolius", "nom scientifique jamais traduit");
  assert.equal(f.apiary.name, "Black bee apiary");
  assert.equal(f.apiary.place, "Near the mountain");
  assert.equal(f.apiary.botanicalOrigin, "Green place, rare endemic species");
  assert.equal(f.details.botanical, "High terroir\nIn the North, not far from the river", "ligne par ligne");
  assert.equal(f.apiary.access.terrain, "steep");
  assert.equal(f.apiary.access.modeOther, "helicopter");
  assert.equal(f.apiary.access.description, "difficult, be careful");
  assert.equal(f.details.translations.en.description, "Manuel", "traduction manuelle intacte");
  assert.deepEqual(f.references, ["027-050/123"]);
  assert.equal(f.harvestDate, "2026-11-23");
  assert.deepEqual(f.apiary.reliefs, ["montagne"], "clés de listes traduites côté page");
  assert.equal(f.documents[0].results[0].name, "Humidité", "résultats de laboratoire intacts");
  assert.equal(out.space.welcome.en, "Welcome");
  assert.ok(!calls.includes("Rubus alceifolius") && !calls.includes("027-050/123") && !calls.includes("Humidité"), "rien d'exclu n'est envoyé au service");
  T.flushTranslationCache();
  const file = join(dir, "traductions-contenu.json");
  assert.ok(Object.keys(JSON.parse(readFileSync(file, "utf8")).entries).length >= 10);
  if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777, 0o600);
});

test("Traduction : le cache évite tout nouvel appel ; le français n'est jamais modifié", async () => {
  const calls = [];
  const out = await T.translateClientPayload(payload(), "en", { fetchImpl: fakeFetch(calls), budgetMs: 2000 });
  assert.equal(out.fiches[0].apiary.place, "Near the mountain");
  assert.equal(calls.length, 0);
  const p = payload();
  const fr = await T.translateClientPayload(p, "fr", { fetchImpl: fakeFetch(calls) });
  assert.equal(fr, p);
  assert.equal(calls.length, 0);
});

test("Traduction : service en panne ou résultat dans le mauvais alphabet → français conservé, page jamais bloquée", async () => {
  T.resetTranslationCacheForTests();
  process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-trad-"));
  const down = async () => { throw new Error("réseau"); };
  const t0 = Date.now();
  const a = await T.translateClientPayload(payload(), "ja", { fetchImpl: down, budgetMs: 500 });
  assert.ok(Date.now() - t0 < 2000);
  assert.equal(a.fiches[0].apiary.place, "Pres de la montagne");
  const latin = async () => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: "Near the mountain" }, matches: [{ translation: "Near the mountain", "created-by": "MT!", quality: 70 }] }) });
  T.resetTranslationCacheForTests();
  process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-trad-"));
  const b = await T.translateClientPayload(payload(), "zh", { fetchImpl: latin, budgetMs: 1000 });
  assert.equal(b.fiches[0].apiary.place, "Pres de la montagne", "traduction chinoise sans caractères chinois refusée");
});

test("Traduction : quota atteint → plus aucun appel jusqu'au lendemain", async () => {
  T.resetTranslationCacheForTests();
  process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-trad-"));
  let n = 0;
  const quota = async () => { n++; return { ok: true, status: 200, json: async () => ({ responseStatus: 429, quotaFinished: true, responseData: { translatedText: "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY" } }) }; };
  await T.translateClientPayload(payload(), "ko", { fetchImpl: quota, budgetMs: 1000 });
  const first = n;
  await T.translateClientPayload(payload(), "ko", { fetchImpl: quota, budgetMs: 300 });
  assert.ok(first >= 1 && first <= 3);
  assert.equal(n, first);
});

test("Langue demandée : paramètre, sinon page d'origine, sinon français ; valeur inconnue refusée", () => {
  const req = (referer) => ({ headers: new Headers(referer ? { referer } : {}) });
  assert.equal(T.requestLang(req(), "ja"), "ja");
  assert.equal(T.requestLang(req("https://www.mayalabdel.com/ko/client/informations-gestion"), ""), "ko");
  assert.equal(T.requestLang(req("https://www.mayalabdel.com/client/informations-gestion"), ""), "fr");
  assert.equal(T.requestLang(req(), "xx<script>"), "fr");
});

test("Traduction : entrée absurde de la mémoire collaborative refusée ; point final ajouté retiré", async () => {
  T.resetTranslationCacheForTests();
  process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-trad-"));
  const mm = async (url) => {
    const q = decodeURIComponent(new URL(url).searchParams.get("q"));
    const data = q === "FLEUR ROUGE"
      ? { responseStatus: 200, responseData: { translatedText: "人 7264" }, matches: [{ translation: "人 7264", "created-by": "MateCat", quality: 0 }] }
      : { responseStatus: 200, responseData: { translatedText: "11月底。" }, matches: [{ translation: "11月底。", "created-by": "MT!", quality: 70 }] };
    return { ok: true, status: 200, json: async () => data };
  };
  const out = await T.translateClientPayload(payload(), "zh", { fetchImpl: mm, budgetMs: 2000 });
  assert.equal(out.fiches[0].variety, "FLEUR ROUGE", "absurdité refusée : français conservé");
  assert.equal(out.fiches[0].period, "11月底", "point final ajouté retiré");
});
