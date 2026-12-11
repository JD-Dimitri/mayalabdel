// SEC-00 (V6.5) — protocole d'origine et redirection HTTP → HTTPS (utilisés par src/proxy.js).
//
// Étape 1 : en-tête de diagnostic x-maya-proto (« http », « https » ou « absent »).
// Étape 2 (relevé du 11/12/2026 sur o2switch : « https » en HTTPS, « http » en HTTP, en-tête fiable) :
// redirection permanente 308 (méthode et corps conservés) vers HTTPS, MÊME hôte (www conservé,
// V6.5.1 §04). Jamais en local, où Next renseigne lui-même « http ». Hôtes inconnus : aucune
// redirection (pas de redirection ouverte).

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const SITE_HOST = /^(www\.)?mayalabdel\.com$/;

export function protoTag(request) {
  const v = (request.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  return v === "http" || v === "https" ? v : "absent";
}

export function httpsRedirectTarget(request) {
  if (protoTag(request) !== "http") return null;
  const host = (request.headers.get("host") || "").toLowerCase();
  if (!host || LOCAL_HOSTS.has(host.replace(/:\d+$/, ""))) return null;
  if (!SITE_HOST.test(host)) return null;
  const url = new URL(request.url);
  return `https://${host}${url.pathname}${url.search}`;
}
