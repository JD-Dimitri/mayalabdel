// Liste exhaustive des routes réelles du site, dérivée des fichiers
// page.js/page.jsx sous src/app/. Utilisée pour valider les chemins saisis
// manuellement (ex. "pages accessibles en maintenance" dans /admin) — évite
// d'ajouter par erreur de frappe une page qui n'existe pas. À tenir à jour
// si de nouvelles routes sont créées.
export const SITE_ROUTES = [
  "/",
  "/acces-analyses-eurofins",
  "/acces-collaborateur",
  "/acces-espace-client",
  "/acces-partenaire",
  "/admin",
  "/admin/forgot-password",
  "/admin/gestion",
  "/admin/login",
  "/admin/reset-password",
  "/cgv",
  "/collaboration-privee",
  "/correspondance-privee",
  "/elegance-origines",
  "/entree-residence",
  "/exigence",
  "/exigence/elixirs-exception-hors-standards",
  "/exigence/excellence-purete",
  "/exigence/extraction-holistique",
  "/heritage",
  "/maintenance",
  "/mentions-legales",
  "/reception-mails-correspondance-privee",
  "/recherches-apicoles",
  "/remise-internationale",
  "/residence",
  "/signature-du-terroir",
  "/signature-du-terroir/collections-millesimes",
  "/signature-du-terroir/piece-de-collection",
  "/signature-du-terroir/propolis-originelle",
  "/signature-du-terroir/quintessence-botanique",
];

export function isKnownRoute(path) {
  const clean = String(path || "").trim();
  return SITE_ROUTES.includes(clean);
}


// Exceptions publiques configurables depuis ADMIN.
export function isPublicMaintenanceRoute(path) {
  if (typeof path !== "string") return false;
  if (!SITE_ROUTES.includes(path)) return false;
  return !(
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/maintenance" ||
    path === "/reception-mails-correspondance-privee"
  );
}

export function areValidMaintenancePaths(paths) {
  return Array.isArray(paths) &&
    paths.length <= SITE_ROUTES.length &&
    paths.every(isPublicMaintenanceRoute) &&
    new Set(paths).size === paths.length;
}
