// V9.1-04 (§032, §033, §040) — deux boutons de captage du point de récolte dans la Gestion.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../src/app/admin/gestion/PointCapture.jsx", import.meta.url), "utf8");
const body = (name) => src.slice(src.indexOf(`const ${name} = `), src.indexOf("};", src.indexOf(`const ${name} = `)));

test("captage sur place : bouton dédié, position du téléphone en haute précision, précision affichée", () => {
  assert.match(src, /Capter le point GPS sur le lieu de récolte/);
  const f = src.slice(src.indexOf("const myPosition"), src.indexOf("const startOffsite"));
  assert.match(f, /getCurrentPosition/);
  assert.match(f, /enableHighAccuracy: true/);
  assert.match(f, /maximumAge: 0/, "jamais une ancienne position en cache");
  assert.match(f, /coords\.accuracy/);
  assert.match(f, /if \(locating\) return/, "double clic ignoré");
  assert.match(f, /err\?\.code === 1/, "refus d'autorisation expliqué");
});

test("captage hors lieu de récolte : bouton dédié, la position du téléphone n'est pas utilisée", () => {
  assert.match(src, /Ajouter un point hors lieu de récolte/);
  assert.doesNotMatch(body("startOffsite"), /geolocation/);
});
