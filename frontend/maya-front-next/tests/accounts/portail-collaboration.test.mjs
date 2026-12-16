// V9.2-A01/A02/A03/A14 — ACCÈS PRIVÉ > COLLABORATION PRIVÉE > Collaborateur | Partenaire.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const { navigation } = await import("../../src/data/navigation.js");
const { SITE_ROUTES, isPublicMaintenanceRoute } = await import("../../src/data/siteRoutes.js");
const { translations } = await import("../../src/data/translations.js");
const { PORTAIL } = await import("../../src/components/client/portailTextes.mjs");
const LANGS = ["fr", "en", "ar", "zh", "ja", "ko"];

test("menu ACCÈS PRIVÉ : Correspondance privée conservée, Collaboration privée ajoutée", () => {
  const acces = navigation.find((x) => x.key === "accesPrivé");
  assert.equal(acces.href, "/correspondance-privee");
  assert.deepEqual(acces.children.map((c) => c.href), ["/correspondance-privee", "/collaboration-privee"]);
  assert.ok(SITE_ROUTES.includes("/collaboration-privee"));
  assert.ok(isPublicMaintenanceRoute("/collaboration-privee"), "exception de maintenance possible comme les autres pages publiques");
});

test("six langues : intitulé du menu et textes du portail", () => {
  for (const l of LANGS) {
    assert.ok(translations[l].nav.collaborationPrivee, `menu ${l}`);
    for (const k of ["titre1", "titre2", "sousTitre", "collaborateur", "partenaire", "descCollaborateur", "descPartenaire", "connexion"]) assert.ok(PORTAIL[l][k], `${l}.${k}`);
  }
  assert.equal(translations.fr.nav.collaborationPrivee, "Collaboration Privée");
  assert.equal(PORTAIL.fr.sousTitre, "Sélectionnez votre espace confidentiel.");
});

test("chaque choix mène à sa propre connexion ; le rôle réel est vérifié côté serveur", () => {
  // Correctif du 16/12 conservé : un sélecteur unique (réduit) remplace les deux encadrés.
  for (const f of ["src/components/client/PortailCollaboration.jsx", "src/components/client/AccesPrive.jsx"]) {
    assert.match(read(f), /<SelecteurEspace /, `${f} utilise le sélecteur commun`);
  }
  const selecteur = read("src/components/client/SelecteurEspace.jsx");
  assert.match(selecteur, /router\.push\(`\/acces-\$\{role\}`\)/, "le choix mène à la connexion de son rôle");
  assert.match(selecteur, /value="collaborateur"/);
  assert.match(selecteur, /value="partenaire"/);
  assert.doesNotMatch(selecteur, /fetch\(|api\//, "le choix n'accorde aucun droit");
  const css = read("src/app/[locale]/correspondance-privee/correspondance-v0.css");
  assert.match(css, /\.cpv-acces \{ --ech: 0\.5;/, "réduction de moitié conservée");
  assert.match(css, /\.cpv-acces-champ \{[^}]*min-height: 44px;[^}]*font-size: max\(calc\(25px \* var\(--ech\)\), 16px\)/, "liste lisible sur mobile (16 px, 44 px)");
  const accounts = read("src/lib/accounts/accounts.mjs");
  assert.match(accounts, /a\.role === role/, "la page utilisée doit correspondre au rôle du compte");
  const api = read("src/app/api/compte/route.js");
  assert.match(api, /session\.who\.role !== new URL\(request\.url\)\.searchParams\.get\("espace"\)/);
});

test("page non indexée, aucune donnée privée", () => {
  assert.match(read("src/app/[locale]/collaboration-privee/layout.js"), /index: false/);
  assert.doesNotMatch(read("src/components/client/PortailCollaboration.jsx"), /fetch\(|api\//);
});
