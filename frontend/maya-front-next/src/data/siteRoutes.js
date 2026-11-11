// Liste exhaustive des routes réelles du site, dérivée des fichiers
// page.js/page.jsx sous src/app/. Utilisée pour valider les chemins saisis
// manuellement (ex. "pages accessibles en maintenance" dans /admin) — évite
// d'ajouter par erreur de frappe une page qui n'existe pas. À tenir à jour
// si de nouvelles routes sont créées.
export const SITE_ROUTES = [
  "/",
  "/acces-analyses-eurofins",
  "/admin",
  "/admin/forgot-password",
  "/admin/gestion",
  "/admin/login",
  "/admin/reset-password",
  "/cgv",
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
