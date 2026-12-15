import { getMaintenanceState } from "@/lib/maintenance";
import { NextResponse } from "next/server";
import { protoTag, httpsRedirectTarget } from "@/lib/httpsRedirect.mjs";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { COOKIE_NAME, refreshSession, cookieOptions } from "@/lib/admin-session.mjs";

// Next.js 16 a renommé la convention "middleware" en "proxy" (voir
// https://nextjs.org/docs/messages/middleware-to-proxy) — fichier déplacé de
// middleware.js (racine) vers src/proxy.js (même niveau que src/app), export
// nommé "proxy" au lieu de "middleware". Sans ce renommage/déplacement, ce
// fichier n'était JAMAIS exécuté par Next.js 16 (aucune erreur, juste
// silencieusement ignoré) — bug préexistant, découvert pendant la mise en
// place du routing par locale (voir le plan SEO multilingue).

const intlMiddleware = createIntlMiddleware(routing);

// ── Session glissante : 30 minutes d'inactivité → déconnexion automatique ──
// Création, vérification et renouvellement sont centralisés dans
// src/lib/admin-session.mjs (proxy Next.js 16 = runtime Node.js) : identifiant
// de session aléatoire et fixe, session active vérifiée à chaque requête.

// Chemins toujours accessibles même en mode maintenance (chemins nus, sans
// préfixe de locale — voir stripLocalePrefix)
// Routes techniques indispensables.
// Les exceptions publiques sont configurees uniquement depuis ADMIN.
const ALWAYS_ALLOWED = [
  "/maintenance",
  "/admin",
  "/api/",
  "/sitemap.xml",
  "/robots.txt",
];

// Routes hors routing par locale : outils internes / infrastructure, jamais
// traduites en URL (voir plan SEO multilingue) — logique historique
// inchangée pour ces chemins.
const EXCLUDED_FROM_LOCALE = [
  "/admin",
  "/api",
  "/maintenance",
  "/reception-mails-correspondance-privee",
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  // Page publique volontairement hors routing par locale (noindex, hors
  // sitemap — voir src/app/layout.js) : pas de [locale]/entree-residence.
  "/entree-residence",
];

function isExcludedFromLocale(pathname) {
  return EXCLUDED_FROM_LOCALE.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Retire un éventuel préfixe de locale (ex. /en/residence -> /residence),
// y compris celui de la locale par défaut (/fr/heritage -> /heritage) : sinon
// /fr/heritage partait en maintenance alors que /heritage est autorisé.
function stripLocalePrefix(pathname) {
  const re = new RegExp(`^/(${routing.locales.join("|")})(/.*|$)`);
  const match = pathname.match(re);
  if (!match) return pathname;
  return match[2] || "/";
}

// Vérifie le cookie admin (signature, inactivité, session active) et prépare le
// jeton renouvelé (même identifiant de session). Calculé UNE fois par requête.
function adminState(request) {
  const value = request.cookies.get(COOKIE_NAME)?.value;
  if (!value) return { present: false, valid: false, token: null };
  try {
    const { valid, token } = refreshSession(value);
    return { present: true, valid, token };
  } catch {
    return { present: true, valid: false, token: null }; // secret absent en production : refus
  }
}

// La connexion et la déconnexion posent elles-mêmes le cookie : le proxy ne doit
// jamais le réécrire avec l'ancien jeton (sinon le nouveau cookie serait écrasé).
const SKIP_RENEW = ["/api/admin/login", "/api/admin/login/code", "/api/admin/logout"];

// Renouvelle le cookie admin (fenêtre glissante) sur la réponse donnée, quelle
// que soit son origine (réponse "legacy" ou réponse next-intl).
function renewAdminCookie(request, response, state) {
  if (!state.present || SKIP_RENEW.includes(request.nextUrl.pathname)) return;
  if (state.valid && state.token) response.cookies.set(COOKIE_NAME, state.token, cookieOptions(request));
  else response.cookies.set(COOKIE_NAME, "", cookieOptions(request, 0));
}

// Logique historique (auth /admin + gate maintenance), inchangée — utilisée
// telle quelle pour les chemins hors routing par locale.
async function handleExcludedFromLocale(request, pathname) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  const state = adminState(request);

  const isAdminPublic =
    pathname === "/admin/login" ||
    pathname.startsWith("/admin/forgot-password") ||
    pathname.startsWith("/admin/reset-password");

  const isProtected =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/reception-mails-correspondance-privee");

  if (isProtected && !isAdminPublic) {
    if (!state.present) {
      // Conserve la destination (ex. /gestion -> /admin/gestion) pour y
      // revenir après connexion — chemins /admin uniquement (voir login).
      const login = new URL("/admin/login", request.url);
      if (pathname.startsWith("/admin/")) login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    if (!state.valid) {
      const login = new URL("/admin/login", request.url);
      if (pathname.startsWith("/admin/")) login.searchParams.set("next", pathname);
      const res = NextResponse.redirect(login);
      res.cookies.set(COOKIE_NAME, "", cookieOptions(request, 0));
      return res;
    }
  }

  const isVerifiedAdmin = state.valid;

  // V9-07 : un Admin déjà connecté qui revient sur la page de connexion (bouton Retour) est
  // renvoyé vers sa destination, sauf juste après une réinitialisation (reset=1).
  if (pathname === "/admin/login" && isVerifiedAdmin && request.nextUrl.searchParams.get("reset") !== "1") {
    const next = request.nextUrl.searchParams.get("next") || "";
    return NextResponse.redirect(new URL(/^\/admin(\/[a-z-]*)*$/.test(next) && next !== "/admin/login" ? next : "/admin", request.url));
  }

  if (!pathname.startsWith("/api/") && !isVerifiedAdmin) {
    const { enabled: maintenanceEnabled, extraPaths } = getMaintenanceState();

    if (maintenanceEnabled) {
      const isAllowed =
        ALWAYS_ALLOWED.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
        extraPaths.includes(pathname);

      if (!isAllowed) {
        return NextResponse.redirect(new URL("/maintenance", request.url));
      }
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  renewAdminCookie(request, response, state);
  return response;
}

// Pages publiques routées par locale (next-intl) : la locale/négociation est
// déléguée à next-intl, seule la gate maintenance (avec dépréfixage de
// locale) est composée par-dessus.
async function handleLocaleRouted(request, pathname) {
  const state = adminState(request);
  const isVerifiedAdmin = state.valid;

  if (!isVerifiedAdmin) {
    const { enabled: maintenanceEnabled, extraPaths } = getMaintenanceState();
    if (maintenanceEnabled) {
      const stripped = stripLocalePrefix(pathname);
      const isAllowed =
        ALWAYS_ALLOWED.some((p) => stripped === p || stripped.startsWith(p + "/")) ||
        extraPaths.includes(stripped);

      if (!isAllowed) {
        return NextResponse.redirect(new URL("/maintenance", request.url));
      }
    }
  }

  const response = intlMiddleware(request);
  renewAdminCookie(request, response, state);
  return response;
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  const secure = httpsRedirectTarget(request);
  if (secure) return NextResponse.redirect(secure, 308);

  const response = isExcludedFromLocale(pathname)
    ? await handleExcludedFromLocale(request, pathname)
    : await handleLocaleRouted(request, pathname);
  try { response?.headers?.set("x-maya-proto", protoTag(request)); } catch { /* réponse non modifiable */ }
  return response;
}

export const config = {
  // Tous les sous-dossiers d'assets statiques servis depuis public/ doivent
  // être exclus du matcher, sous peine d'être interceptés par next-intl et
  // réécrits avec un préfixe de locale (ex. /audio/lonely-bee.mp3 ->
  // /fr/audio/lonely-bee.mp3, qui n'existe pas -> 404 silencieux côté
  // <audio>/<video>, sans erreur visible pour l'utilisateur). Bug découvert
  // en diagnostiquant le son de l'abeille inaudible sur la page maintenance
  // et la vidéo fleur/abeille invisible sur la page résidence : les deux
  // symptômes venaient de ce même point, pas d'un bug dans les composants
  // eux-mêmes. "images" et "fonts" étaient déjà exclus ; "audio", "videos",
  // "docs" et "sound-design" (voir public/) ne l'étaient pas.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|images|fonts|audio|videos|docs|sound-design).*)"],
};
