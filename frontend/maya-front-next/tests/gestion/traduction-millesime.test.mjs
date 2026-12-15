// V9.1-02 (§023) — accueil de l'espace client : traduction rédigée, millésime non figé.
// Données de TEST dans un dossier temporaire, mode traduction humaine (aucun fournisseur).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.GESTION_DATA_DIR = mkdtempSync(join(tmpdir(), "maya-millesime-"));
delete process.env.TRANSLATION_PROVIDER;
delete process.env.DEEPL_API_KEY;
const E = await import("../../src/lib/i18n/translationEngine.mjs");
const C = await import("../../src/lib/gestion/contentTranslate.mjs");

const FR26 = "Bienvenue dans votre espace privé!\n\nVenez découvrir les informations relatives a votre millésime 2026.";
const ZH26 = "欢迎来到您的专属私人空间！\n\n诚邀您探索2026年份蜂蜜的详细信息。";

test("sans traduction rédigée : le français reste affiché (jamais de logiciel)", () => {
  assert.equal(E.resolveText(FR26, "zh").translated, false);
});

test("traduction rédigée : appliquée au message d'accueil chinois", async () => {
  E.setManual(FR26, "zh", ZH26);
  const out = await C.translateClientPayload({ space: { welcome: { fr: FR26 }, blocks: [] } }, "zh");
  assert.equal(out.space.welcome.zh, ZH26);
});

test("millésime suivant : la même traduction suit l'année du texte français", () => {
  const r = E.resolveText(FR26.replace("2026", "2027"), "zh");
  assert.ok(r.translated);
  assert.equal(r.value, ZH26.replace("2026", "2027"));
  assert.ok(!r.value.includes("2026"));
});

test("texte différent ou nombre absent de la traduction : aucune substitution hasardeuse", () => {
  assert.equal(E.resolveText("Bienvenue dans votre espace privé!\n\nUn autre texte 2027.", "zh").translated, false);
  E.setManual("Récolte de 12 kg", "ja", "収穫");
  assert.equal(E.resolveText("Récolte de 15 kg", "ja").translated, false);
});
