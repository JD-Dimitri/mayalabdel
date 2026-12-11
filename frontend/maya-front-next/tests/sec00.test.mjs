// SEC-00 (V6.5) — en-têtes de sécurité et CSP en mode observation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SECURITY_HEADERS, CSP_DIRECTIVES, cspValue } from "../src/lib/securityHeaders.mjs";

const h = Object.fromEntries(SECURITY_HEADERS.map((x) => [x.key, x.value]));

test("SEC-00 — en-têtes de base présents", () => {
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(h["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(h["Strict-Transport-Security"], /^max-age=\d+$/, "HSTS court, sans includeSubDomains au départ");
  assert.match(h["Permissions-Policy"], /geolocation=\(self\)/, "bouton « Ma position » de la Gestion conservé");
  assert.match(h["Permissions-Policy"], /publickey-credentials-get=\(self\)/, "WebAuthn permis sur le site");
});

test("SEC-00 — CSP en observation seulement, services existants autorisés", () => {
  assert.ok(h["Content-Security-Policy-Report-Only"], "mode observation");
  assert.equal(h["Content-Security-Policy"], undefined, "aucun blocage tant que les rapports ne sont pas lus");
  for (const host of ["https://www.google.com", "https://maps.google.com", "https://embed.windy.com"]) assert.ok(CSP_DIRECTIVES["frame-src"].includes(host), host);
  assert.ok(CSP_DIRECTIVES["style-src"].includes("https://fonts.googleapis.com"));
  assert.deepEqual(CSP_DIRECTIVES["frame-ancestors"], ["'self'"]);
  assert.deepEqual(CSP_DIRECTIVES["object-src"], ["'none'"]);
  assert.match(cspValue(), /report-uri \/api\/csp-report/);
});

test("SEC-00 — rapport CSP résumé sans paramètres d'URL ni données personnelles", async () => {
  const { summarize } = await import("../src/lib/cspReport.mjs");
  const legacy = summarize({ "csp-report": { "document-uri": "https://mayalabdel.com/fr/client?code=MLC-SECRET", "effective-directive": "frame-src", "blocked-uri": "https://evil.example/x?y=1" } });
  assert.deepEqual(legacy, [{ page: "/fr/client", directive: "frame-src", blocked: "evil.example" }]);
  const modern = summarize([{ body: { documentURL: "https://mayalabdel.com/admin?t=1", effectiveDirective: "script-src-elem", blockedURL: "inline" } }]);
  assert.deepEqual(modern, [{ page: "/admin", directive: "script-src-elem", blocked: "inline" }]);
  assert.deepEqual(summarize({}), []);
});

test("SEC-00 étape 2 — HTTP → HTTPS : même hôte, chemin et paramètres conservés ; jamais en local ni vers un hôte inconnu", async () => {
  const { httpsRedirectTarget, protoTag } = await import("../src/lib/httpsRedirect.mjs");
  const req = (url, headers) => ({ url, headers: new Headers(headers) });
  assert.equal(httpsRedirectTarget(req("http://mayalabdel.com/fr/heritage?a=1", { host: "mayalabdel.com", "x-forwarded-proto": "http" })), "https://mayalabdel.com/fr/heritage?a=1");
  assert.equal(httpsRedirectTarget(req("http://www.mayalabdel.com/admin/login", { host: "www.mayalabdel.com", "x-forwarded-proto": "http" })), "https://www.mayalabdel.com/admin/login", "www conservé");
  assert.equal(httpsRedirectTarget(req("https://mayalabdel.com/", { host: "mayalabdel.com", "x-forwarded-proto": "https" })), null, "déjà en HTTPS : pas de boucle");
  assert.equal(httpsRedirectTarget(req("http://mayalabdel.com/", { host: "mayalabdel.com" })), null, "en-tête absent : prudence");
  assert.equal(httpsRedirectTarget(req("http://localhost:3150/", { host: "localhost:3150", "x-forwarded-proto": "http" })), null, "local");
  assert.equal(httpsRedirectTarget(req("http://evil.example/", { host: "evil.example", "x-forwarded-proto": "http" })), null, "pas de redirection ouverte");
  assert.equal(protoTag(req("http://x/", { "x-forwarded-proto": "HTTPS, http" })), "https");
});
