import { NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

// Next.js 16 a renommé la convention "middleware" en "proxy" (voir
// https://nextjs.org/docs/messages/middleware-to-proxy) — fichier déplacé de
// middleware.js (racine) vers src/proxy.js (même niveau que src/app), export
// nommé "proxy" au lieu de "middleware". Sans ce renommage/déplacement, ce
// fichier n'était JAMAIS exécuté par Next.js 16 (aucune erreur, juste
// silencieusement ignoré) — bug préexistant, découvert pendant la mise en
// place du routing par locale (voir le plan SEO multilingue).

const intlMiddleware = createIntlMiddleware(routing);

// ── Session glissante : 30 minutes d'inactivité → déconnexion automatique ──
const SESSION_TTL_MS = 30 * 60 * 1000;

// Chemins toujours accessibles même en mode maintenance (chemins nus, sans
// préfixe de locale — voir stripLocalePrefix)
const ALWAYS_ALLOWED = [
  "/maintenance",
  "/admin",
  "/api/",
  // "/" est désormais la home (voir src/app/[locale]/page.js, qui réexporte
  // ./residence/page) : doit rester accessible au même titre que "/residence".
  "/",
  "/residence",
  "/elegance-origines",
  "/correspondance-privee",
  "/reception-mails-correspondance-privee",
  "/heritage",
  // Toujours crawlables, même en maintenance — sinon les moteurs de
  // recherche perdent tout accès au sitemap/robots (constaté pendant la
  // vérification de la PoC SEO multilingue).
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

function getSecret() {
  return process.env.ADMIN_SECRET || "maya-labdel-changez-ce-secret-en-production";
}

// Web Crypto (Edge Runtime) : signe data avec HMAC-SHA256 → hex string
async function hmacHex(data) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false, ["sign"]
  );
  const buf = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Vérifie le cookie admin et, s'il est valide, génère un token renouvelé
async function verifyAndRefresh(value) {
  if (!value) return { valid: false, newToken: null };
  const dot = value.lastIndexOf(".");
  if (dot === -1) return { valid: false, newToken: null };

  const timestamp = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  const ts = parseInt(timestamp, 10);

  // Expiré ?
  if (isNaN(ts) || Date.now() - ts > SESSION_TTL_MS) {
    return { valid: false, newToken: null };
  }

  // Signature correcte ?
  const expected = await hmacHex(timestamp);
  if (expected !== sig) return { valid: false, newToken: null };

  // Valide → nouveau token avec timestamp actuel (fenêtre glissante)
  const newTs = Date.now().toString();
  const newSig = await hmacHex(newTs);
  return { valid: true, newToken: `${newTs}.${newSig}` };
}

// État maintenance réel, lu à chaque requête via /api/maintenance-state (route
// Node.js classique qui lit data/maintenance.json) — le proxy tourne en
// Edge Runtime et n'a pas accès à fs directement. Reflète l'état pour TOUS
// les visiteurs, pas seulement le navigateur de l'admin (l'ancienne version
// dépendait d'un cookie posé uniquement lors d'une visite sur /admin, donc
// invisible pour un vrai visiteur qui n'y passe jamais).
async function fetchMaintenanceState(request) {
  try {
    const res = await fetch(new URL("/api/maintenance-state", request.url), {
      headers: { "x-internal-middleware": "1" },
      cache: "no-store",
    });
    if (!res.ok) return { enabled: false, extraPaths: [] };
    const data = await res.json();
    return {
      enabled: Boolean(data.enabled),
      extraPaths: Array.isArray(data.extraPaths) ? data.extraPaths : [],
    };
  } catch {
    return { enabled: false, extraPaths: [] };
  }
}

// Renouvelle le cookie admin (fenêtre glissante) sur la réponse donnée, quelle
// que soit son origine (réponse "legacy" ou réponse next-intl).
async function renewAdminCookie(request, response) {
  const adminCookieValue = request.cookies.get("maya-admin")?.value;
  if (!adminCookieValue) return;
  const { valid, newToken } = await verifyAndRefresh(adminCookieValue);
  if (valid && newToken) {
    response.cookies.set("maya-admin", newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_TTL_MS / 1000, // 1800 s
      path: "/",
    });
  } else if (!valid) {
    response.cookies.delete("maya-admin");
  }
}

// Logique historique (auth /admin + gate maintenance), inchangée — utilisée
// telle quelle pour les chemins hors routing par locale.
async function handleExcludedFromLocale(request, pathname) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  const adminCookieValue = request.cookies.get("maya-admin")?.value;

  const isAdminPublic =
    pathname === "/admin/login" ||
    pathname.startsWith("/admin/forgot-password") ||
    pathname.startsWith("/admin/reset-password");

  const isProtected =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/reception-mails-correspondance-privee");

  if (isProtected && !isAdminPublic) {
    if (!adminCookieValue) {
      // Conserve la destination (ex. /gestion -> /admin/gestion) pour y
      // revenir après connexion — chemins /admin uniquement (voir login).
      const login = new URL("/admin/login", request.url);
      if (pathname.startsWith("/admin/")) login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    const { valid } = await verifyAndRefresh(adminCookieValue);
    if (!valid) {
      const res = NextResponse.redirect(new URL("/admin/login", request.url));
      res.cookies.set("maya-admin", "", { maxAge: 0, path: "/" });
      return res;
    }
  }

  const isVerifiedAdmin = adminCookieValue ? (await verifyAndRefresh(adminCookieValue)).valid : false;

  if (!pathname.startsWith("/api/") && !isVerifiedAdmin) {
    const { enabled: maintenanceEnabled, extraPaths } = await fetchMaintenanceState(request);

    if (maintenanceEnabled) {
      const isAllowed =
        ALWAYS_ALLOWED.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
        extraPaths.some((p) => p && (pathname === p || pathname.startsWith(p + "/")));

      if (!isAllowed) {
        return NextResponse.redirect(new URL("/maintenance", request.url));
      }
    }
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  await renewAdminCookie(request, response);
  return response;
}

// Pages publiques routées par locale (next-intl) : la locale/négociation est
// déléguée à next-intl, seule la gate maintenance (avec dépréfixage de
// locale) est composée par-dessus.
async function handleLocaleRouted(request, pathname) {
  const adminCookieValue = request.cookies.get("maya-admin")?.value;
  const isVerifiedAdmin = adminCookieValue ? (await verifyAndRefresh(adminCookieValue)).valid : false;

  if (!isVerifiedAdmin) {
    const { enabled: maintenanceEnabled, extraPaths } = await fetchMaintenanceState(request);
    if (maintenanceEnabled) {
      const stripped = stripLocalePrefix(pathname);
      const isAllowed =
        ALWAYS_ALLOWED.some((p) => stripped === p || stripped.startsWith(p + "/")) ||
        extraPaths.some((p) => p && (stripped === p || stripped.startsWith(p + "/")));

      if (!isAllowed) {
        return NextResponse.redirect(new URL("/maintenance", request.url));
      }
    }
  }

  const response = intlMiddleware(request);
  await renewAdminCookie(request, response);
  return response;
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (isExcludedFromLocale(pathname)) {
    return handleExcludedFromLocale(request, pathname);
  }

  return handleLocaleRouted(request, pathname);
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
