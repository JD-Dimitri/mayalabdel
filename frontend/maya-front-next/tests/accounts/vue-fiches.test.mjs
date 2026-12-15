// V9.2 (16/12) : collaborateurs et partenaires voient récoltes, stocks, miels disponibles et fiches produits
// en lecture seule ; leurs clients ne voient que les fiches produits et les analyses.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const P = await import("../../src/lib/accounts/portal.mjs");

test("client d'un collaborateur ou d'un partenaire : vue limitée, aucune opération", () => {
  assert.equal(P.isLimitedClient({ role: "client" }, { category: "collaborateur" }), true);
  assert.equal(P.isLimitedClient({ role: "client" }, { category: "partenaire" }), true);
  assert.equal(P.isLimitedClient({ role: "client" }, { category: "direct" }), false);
  assert.equal(P.isLimitedClient({ role: "collaborateur" }, { category: "collaborateur" }), false);
  const v = P.portalView({ prepare() { throw new Error("aucune lecture commerciale attendue"); } }, { who: { role: "client", id: "c1" }, holder: { category: "partenaire", last_name: "Test", first_name: "" }, email: "x@example.invalid" });
  assert.equal(v.limited, true);
  assert.deepEqual([v.harvests, v.availability, v.orders, v.requests], [[], [], [], []]);
  const db = { prepare: () => ({ get: () => ({ category: "collaborateur" }) }) };
  assert.throws(() => P.portalAction(db, { role: "client", id: "c1" }, "demande", {}), { code: "INTERDIT" });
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
