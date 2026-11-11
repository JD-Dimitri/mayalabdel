// Limiteur de tentatives partagé — fenêtre glissante, en mémoire.
//
// Écrit une fois pour trois usages : validation publique des codes d'accès
// (/api/eurofins/verify, verify-document), et plus tard la vérification du
// code de double authentification admin. Avant ce module, le seul garde-fou
// du projet était un `setTimeout(800)` dans la route de login.
//
// EN MÉMOIRE, PAS SUR DISQUE : c'est un état qui vit quelques minutes. Le
// stocker dans data/ imposerait une écriture disque par tentative — soit
// exactement ce qu'on cherche à éviter face à quelqu'un qui en enchaîne des
// milliers. Le compteur repart à zéro au redémarrage du serveur, ce qui est
// acceptable pour du débit ; ce ne le serait jamais pour de l'authentification.
//
// Runtime Node uniquement. Le proxy (src/proxy.js) tourne en Edge Runtime et
// ne partage pas cette mémoire : ce module n'a rien à y faire.

// Porté par globalThis pour survivre au rechargement à chaud en développement
// (même procédé que le transporteur SMTP de src/app/api/admin/reply/route.js).
// Sans cela, chaque modification de fichier remettrait les compteurs à zéro.
function store() {
  if (!globalThis.__mayaRateLimitStore) {
    globalThis.__mayaRateLimitStore = new Map();
  }
  return globalThis.__mayaRateLimitStore;
}

// Purge paresseuse : déclenchée par les appels eux-mêmes plutôt que par un
// setInterval, qui maintiendrait le processus éveillé et fuirait à chaque
// rechargement à chaud. Au-delà de ce seuil d'entrées, on balaie les clés
// dont toutes les tentatives sont sorties de leur fenêtre.
const SWEEP_THRESHOLD = 5000;

function sweep(now) {
  const map = store();
  for (const [key, entry] of map) {
    if (entry.hits.length === 0 || now - entry.hits[entry.hits.length - 1] > entry.windowMs) {
      map.delete(key);
    }
  }
}

/**
 * Enregistre une tentative et indique si elle est autorisée.
 *
 * @param {string} key       Identifiant du compteur, typiquement `${route}:${ip}`.
 * @param {object} [options]
 * @param {number} [options.limit=10]        Tentatives autorisées dans la fenêtre.
 * @param {number} [options.windowMs=600000] Largeur de la fenêtre, en millisecondes.
 * @returns {{ allowed: boolean, remaining: number, retryAfterSec: number }}
 *          `retryAfterSec` vaut 0 tant que la limite n'est pas atteinte ; sinon
 *          le nombre de secondes avant que la plus ancienne tentative sorte de
 *          la fenêtre, à passer tel quel dans l'en-tête HTTP `Retry-After`.
 */
export function hit(key, { limit = 10, windowMs = 10 * 60 * 1000 } = {}) {
  const now = Date.now();
  const map = store();

  if (map.size > SWEEP_THRESHOLD) sweep(now);

  const entry = map.get(key) ?? { hits: [], windowMs };
  entry.windowMs = windowMs;

  // Fenêtre glissante : on ne garde que les tentatives encore dans la fenêtre,
  // pas un compteur remis à zéro à heure fixe. Un compteur à intervalle fixe
  // laisserait passer 2x la limite à cheval sur deux intervalles.
  entry.hits = entry.hits.filter((t) => now - t < windowMs);

  if (entry.hits.length >= limit) {
    map.set(key, entry);
    const oldest = entry.hits[0];
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  entry.hits.push(now);
  map.set(key, entry);

  return { allowed: true, remaining: limit - entry.hits.length, retryAfterSec: 0 };
}

/**
 * Efface le compteur d'une clé — à appeler après une tentative RÉUSSIE, pour
 * qu'un utilisateur légitime qui s'est trompé plusieurs fois ne reste pas
 * pénalisé une fois identifié.
 * @param {string} key
 */
export function reset(key) {
  store().delete(key);
}

/**
 * Adresse IP du client, telle que vue derrière le proxy de l'hébergeur.
 *
 * On prend la DERNIÈRE valeur de `x-forwarded-for`, pas la première. Un client
 * peut envoyer lui-même un `X-Forwarded-For: 1.2.3.4` bidon ; le proxy ajoute
 * ensuite l'IP réelle À LA SUITE. Lire la première valeur reviendrait donc à
 * lire ce que l'attaquant a choisi, et il lui suffirait de la changer à chaque
 * requête pour n'être jamais limité. La dernière valeur est celle écrite par le
 * proxy. Si l'hébergeur remplace l'en-tête au lieu de le compléter, la dernière
 * valeur est aussi la seule : le choix reste correct dans les deux cas.
 *
 * @param {Request} request
 * @returns {string} IP, ou "inconnue" si aucun en-tête exploitable.
 */
export function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return request.headers.get("x-real-ip")?.trim() || "inconnue";
}
