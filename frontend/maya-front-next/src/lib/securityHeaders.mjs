// SEC-00 (V6.5) — En-têtes de sécurité HTTP appliqués à toutes les réponses (next.config.mjs).
//
// Choix prudents, pour ne casser aucune fonctionnalité existante :
//  - CSP en mode OBSERVATION (Content-Security-Policy-Report-Only) : rien n'est bloqué, les
//    écarts sont signalés à /api/csp-report. Elle sera appliquée (SEC-04) après lecture des rapports.
//    Hôtes autorisés relevés dans le code : Google Maps et Windy (iframes de la Gestion et de l'espace
//    client), Nominatim et Open-Meteo (appels serveur, listés par précaution), Google Fonts (page
//    Correspondance privée).
//  - HSTS court (1 jour) et sans includeSubDomains : à allonger après vérification (V6.5 §19).
//    Les navigateurs ignorent cet en-tête reçu en HTTP ; il n'a d'effet qu'en HTTPS.
//  - Cadres : la page elle-même peut s'afficher dans un cadre de MÊME origine (lecteur PDF de
//    l'espace client), jamais dans un site tiers (anti-clickjacking).
//  - Permissions-Policy : géolocalisation réservée au site (bouton « Ma position » de la Gestion) ;
//    caméra, micro et paiement désactivés ; WebAuthn (passkeys, SEC-03) permis sur le site seul.

export const CSP_REPORT_PATH = "/api/csp-report";

export const CSP_DIRECTIVES = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "media-src": ["'self'", "blob:"],
  "connect-src": ["'self'", "https://nominatim.openstreetmap.org", "https://api.open-meteo.com", "https://archive-api.open-meteo.com"],
  "frame-src": ["'self'", "https://www.google.com", "https://maps.google.com", "https://embed.windy.com"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'self'"],
  "report-uri": [CSP_REPORT_PATH],
};

export function cspValue(directives = CSP_DIRECTIVES) {
  return Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}

export const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=86400" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self), publickey-credentials-get=(self), publickey-credentials-create=(self)" },
  { key: "Content-Security-Policy-Report-Only", value: cspValue() },
];
