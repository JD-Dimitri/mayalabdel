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
