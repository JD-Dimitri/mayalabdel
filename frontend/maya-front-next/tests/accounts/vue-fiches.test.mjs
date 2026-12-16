// V9.2 (16/12) : collaborateurs et partenaires voient récoltes, stocks, miels disponibles et fiches produits
// en lecture seule. Règle définitive du 16/12 au soir (V10 §052) : les clients de collaborateur ou de partenaire
// ont l'espace complet (fiches, pré-réservation, réservation, commande, suivi), sans aucune restriction de vue.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const P = await import("../../src/lib/accounts/portal.mjs");

test("client d'un collaborateur ou d'un partenaire : espace complet, aucune vue limitée", () => {
  const src = read("src/lib/accounts/portal.mjs");
  assert.equal(P.isLimitedClient, undefined, "la restriction « fiches seulement » est retirée");
  assert.doesNotMatch(src, /limited: true/);
  assert.doesNotMatch(read("src/components/client/EspaceIndividuel.jsx"), /data\.limited/);
  // Un client agit toujours pour lui-même, quel que soit le responsable commercial.
  assert.match(src, /const clientId = who\.role === "client" \? who\.id : /);
});

test("fiches produits et analyses : vue client publiée, session de compte vérifiée par le serveur", () => {
  const api = read("src/app/api/client/informations/route.js");
  assert.match(api, /params\.get\("espace"\) === "1"[\s\S]*readSession\(openCommerceDb\(\), jar\.get\("maya-compte"\)/);
  assert.match(api, /status: 401/);
  assert.match(api, /clientSpacePreview\("real"\)/, "même contenu que la vue client publiée (GPS publiable seulement)");
  const ui = read("src/components/client/EspaceIndividuel.jsx");
  assert.match(ui, /\/client\/informations-gestion\?vue=compte/);
  for (const l of ["fr", "en", "ar", "zh", "ja", "ko"]) assert.ok(read("src/components/client/espaceTextes.mjs").split("fiches:").length >= 7, l);
});

test("collaborateurs et partenaires : aucune action de modification des récoltes, stocks ou fiches", () => {
  const src = read("src/lib/accounts/portal.mjs");
  const actions = [...src.matchAll(/case "([a-z.]+)":/g)].map((m) => m[1]);
  assert.deepEqual(actions.sort(), ["client.creer", "demande", "instructions", "prereservation", "reserver", "virement"].sort());
  assert.doesNotMatch(src, /UPDATE (gestion_lots|stock_items)|INSERT INTO (gestion_lots|stock_items)/);
});
