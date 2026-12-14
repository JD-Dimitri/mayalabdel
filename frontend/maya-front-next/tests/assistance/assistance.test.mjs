// V9 §027–§031 et §096 — assistance à la connexion (Correspondance privée).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  CLIENT_HELP, HELP_DEMANDE, LEGACY_HELP_DEMANDE, ASSISTANCE_MOTIFS, ASSISTANCE_ORIGINES,
  MOTIF_LABELS_FR, ORIGINE_LABELS_FR, correspondanceHelpUrl, parseAssistance,
} from "../../src/lib/clientHelp.js";

const root = process.cwd();
const read = (p) => readFileSync(join(root, p), "utf8");
const LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];

test("§027 — plus aucun « ? » ni ancien composant d'aide sur la page Eurofins", () => {
  const page = read("src/app/[locale]/acces-analyses-eurofins/page.js");
  assert.ok(!page.includes("ClientCodeHelp"), "ancien composant retiré");
  assert.ok(!page.includes("ae-submit-spacer"), "plus d'espaceur de compensation : bouton centré seul");
  assert.ok(!/>\s*\?\s*</.test(page), "aucun bouton « ? »");
  assert.ok(!existsSync(join(root, "src/components/ClientCodeHelp.jsx")), "ancien composant supprimé");
});

test("Décision de Dimitri (14/12) — plus aucune phrase d'assistance sous les boutons d'accès", () => {
  for (const p of ["src/app/[locale]/acces-analyses-eurofins/page.js", "src/app/[locale]/client/informations-gestion/page.js", "src/app/[locale]/client/informations-gestion/ClientVerify.jsx"]) {
    const src = read(p);
    assert.ok(!src.includes("AccessAssistance"), p);
    assert.ok(!src.includes("ClientCodeHelp"), p);
  }
  assert.ok(!existsSync(join(root, "src/components/AccessAssistance.jsx")), "composant supprimé");
});

test("§028 — textes de l'assistance dans les six langues", () => {
  for (const l of LANGS) {
    const t = CLIENT_HELP[l];
    assert.ok(t, l);
    for (const k of ["prompt", "link", "subject", "message", "motifLabel", "countryLabel", "notice"]) assert.ok(t[k] && t[k].length > 1, `${l}.${k}`);
    for (const m of ASSISTANCE_MOTIFS) assert.ok(t.motifs[m], `${l}.motifs.${m}`);
  }
  assert.equal(CLIENT_HELP.fr.prompt, "Une difficulté pour accéder à votre espace ?");
  assert.equal(CLIENT_HELP.fr.link, "Correspondance privée");
  assert.equal(CLIENT_HELP.fr.subject, "Assistance — Accès à mon espace");
});

test("§029 — le lien ne porte aucun secret, seulement des indicateurs fermés", () => {
  const url = correspondanceHelpUrl("ja", "eurofins");
  assert.equal(url, `/ja/correspondance-privee?demande=${HELP_DEMANDE}&origine=eurofins#correspondance`);
  assert.equal(correspondanceHelpUrl("fr", "collaborateur"), `/correspondance-privee?demande=${HELP_DEMANDE}&origine=collaborateur#correspondance`);
  // Une origine inconnue (ou une tentative d'injecter un code) est remplacée par une valeur sûre.
  assert.equal(correspondanceHelpUrl("en", "001-049/312"), `/en/correspondance-privee?demande=${HELP_DEMANDE}&origine=eurofins#correspondance`);
  for (const l of LANGS) assert.ok(!/\d{3}-\d{3}\/\d{3}|[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/.test(correspondanceHelpUrl(l)), l);
});

test("§029 — le message prérempli ne contient ni code ni mot de passe", () => {
  for (const l of LANGS) {
    const m = CLIENT_HELP[l].message;
    assert.ok(!/\d{3}-\d{3}\/\d{3}/.test(m), l);
    assert.ok(!/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/.test(m), l);
  }
});

test("§030 — lecture serveur : listes fermées, valeurs inconnues neutralisées", () => {
  assert.deepEqual(parseAssistance({ demande: HELP_DEMANDE, motif: "code-perdu", origine: "eurofins" }), { demande: HELP_DEMANDE, motif: "code-perdu", origine: "eurofins" });
  assert.deepEqual(parseAssistance({ demande: LEGACY_HELP_DEMANDE, motif: "", origine: "" }), { demande: LEGACY_HELP_DEMANDE, motif: "", origine: "" });
  assert.deepEqual(parseAssistance({ demande: HELP_DEMANDE, motif: "<script>", origine: "../../etc" }), { demande: HELP_DEMANDE, motif: "", origine: "" });
  assert.deepEqual(parseAssistance({ demande: "autre-chose", motif: "code-perdu", origine: "eurofins" }), { demande: "", motif: "", origine: "" });
  for (const m of ASSISTANCE_MOTIFS) assert.ok(MOTIF_LABELS_FR[m], m);
  for (const o of ASSISTANCE_ORIGINES) assert.ok(ORIGINE_LABELS_FR[o], o);
});

test("§029 — aucun envoi automatique : le formulaire n'est soumis que par l'utilisateur", () => {
  const page = read("src/app/[locale]/correspondance-privee/page.js");
  assert.ok(!/requestSubmit|\.submit\(\)/.test(page), "pas de soumission programmée");
  assert.ok(page.includes('name="motif"'), "motif proposé");
  assert.ok(page.includes('name="pays"'), "pays facultatif");
});

test("§030 — API : motif, origine et paragraphes du message conservés, liste fermée", () => {
  const api = read("src/app/api/contact/route.js");
  assert.ok(api.includes("parseAssistance"), "lecture fermée côté serveur");
  assert.ok(api.includes("sanitizeMessage"), "paragraphes conservés");
  assert.ok(api.includes('hit(`contact:'), "limitation anti-abus conservée");
});

test("Décision de Dimitri (14/12) — espace client : ni « ? », ni phrase de validité, ni phrase « code personnel » sous le formulaire", () => {
  const page = read("src/app/[locale]/client/informations-gestion/page.js");
  assert.ok(!page.includes("{t.validity}"), "phrase de validité retirée");
  assert.ok(!page.includes("{t.privacy}"), "phrase « code personnel » retirée");
  assert.ok(!page.includes("cch-"), "aucune trace de l'ancien « ? »");
  assert.ok(!/>\s*\?\s*</.test(page), "aucun bouton « ? »");
});

