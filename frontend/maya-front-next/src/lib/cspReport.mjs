// SEC-00 (V6.5) — résumé minimal d'un rapport CSP (aucune IP, cookie ni URL complète).
export function hostOf(value) {
  const s = String(value || "").slice(0, 300);
  if (!s || /^(inline|eval|data|blob|self)$/i.test(s)) return s.toLowerCase();
  try { return new URL(s).host || s.slice(0, 40); } catch { return s.slice(0, 40); }
}

export function pathOf(value) {
  try { return new URL(String(value)).pathname.slice(0, 200); } catch { return ""; }
}

/** Normalise les deux formats (report-uri historique et Reporting API). */
export function summarize(body) {
  const list = Array.isArray(body) ? body.map((r) => r?.body || {}) : [body?.["csp-report"] || {}];
  return list.slice(0, 10).map((r) => ({
    page: pathOf(r["document-uri"] || r.documentURL),
    directive: String(r["effective-directive"] || r.effectiveDirective || r["violated-directive"] || "").slice(0, 40),
    blocked: hostOf(r["blocked-uri"] || r.blockedURL),
  })).filter((r) => r.directive);
}

