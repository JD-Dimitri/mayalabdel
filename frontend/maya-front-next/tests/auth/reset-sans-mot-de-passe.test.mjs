// V9-04 — la réinitialisation Admin ne transmet jamais le mot de passe au navigateur (cookie, adresse).
// Contrôle des médias authentiques de la fiche (§022) : fichiers présents, vidéo légère, chargée à la demande.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("réinitialisation Admin : aucun cookie ni adresse ne contient le mot de passe", () => {
  const route = read("src/app/api/admin/reset-password/confirm/route.js");
  assert.doesNotMatch(route, /cookies\.set|base64|httpOnly:\s*false/);
  for (const p of ["src/app/admin/login/page.jsx", "src/app/admin/reset-password/page.jsx"]) {
    assert.doesNotMatch(read(p), /prefill|atob\(/, p);
  }
});

test("§022 — ruches-troncs : médias présents, vidéo demandée par le client seulement, 6 langues", () => {
  const src = read("src/components/client/RuchesTroncs.jsx");
  const size = (p) => statSync(new URL(`../../public/images/${p}`, import.meta.url)).size;
  assert.ok(size("heritage-images/ruches-troncs-rucher.webp") > 10_000);
  assert.ok(size("heritage-images/ruches-troncs-rucher-640.webp") > 10_000);
  assert.ok(size("videos/video-ruches-troncs-rucher-affiche.webp") > 10_000);
  assert.ok(size("videos/video-ruches-troncs-rucher-web.mp4") < 8_000_000, "vidéo optimisée pour mobile");
  assert.match(src, /\{playing \? \(/);
  for (const l of ["fr", "en", "ar", "zh", "ja", "ko"]) assert.match(src, new RegExp(`\\n  ${l}: \\{ title:`));
});
