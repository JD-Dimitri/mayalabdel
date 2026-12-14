// V9 §078 — autorisations vérifiées CÔTÉ SERVEUR dans chaque service (jamais par le seul masquage
// des boutons). Protège contre IDOR / BOLA (accès à l'objet d'un autre), BFLA (fonction réservée)
// et élévation de privilèges : le rôle vient de la session serveur, jamais du navigateur.
//
//   admin          : accès global.
//   collaborateur  : son portefeuille de clients ; consultation du stock ; réservations pour ses clients.
//   partenaire     : idem, portefeuille distinct (jamais mélangé avec celui d'un collaborateur).
//   client         : ses propres données, commandes et coffrets.
//
// Interdits aux collaborateurs et partenaires (§035) : modifier le stock ou la production,
// confirmer un paiement, gérer les expéditions.

import { CommerceError } from "./db.mjs";

export const ROLES = ["admin", "collaborateur", "partenaire", "client"];

export function assertWho(who) {
  if (!who || !ROLES.includes(who.role) || !who.id) throw new CommerceError("NON_AUTHENTIFIE", "Authentification requise.", 401);
}

export function assertAdmin(who) {
  assertWho(who);
  if (who.role !== "admin") throw new CommerceError("INTERDIT", "Opération réservée à l'administration.", 403);
}

export function isActorRole(who) {
  return who?.role === "collaborateur" || who?.role === "partenaire";
}

/** Le client est-il visible par `who` ? Renvoie la ligne client ou lève INTERDIT / INCONNU. */
export function assertClientAccess(db, who, clientId) {
  assertWho(who);
  const c = db.prepare("SELECT * FROM clients WHERE id = ?").get(String(clientId || ""));
  // Même réponse pour « inexistant » et « interdit » côté non-admin : pas d'énumération.
  if (!c) throw new CommerceError(who.role === "admin" ? "CLIENT_INCONNU" : "INTERDIT", who.role === "admin" ? "Client inconnu." : "Accès refusé.", who.role === "admin" ? 404 : 403);
  if (who.role === "admin") return c;
  if (isActorRole(who) && c.owner_actor_id === who.id) return c;
  if (who.role === "client" && who.id === c.id) return c;
  throw new CommerceError("INTERDIT", "Accès refusé.", 403);
}

export function assertOrderAccess(db, who, orderId) {
  assertWho(who);
  const o = db.prepare("SELECT * FROM orders WHERE id = ?").get(String(orderId || ""));
  if (!o) throw new CommerceError(who.role === "admin" ? "COMMANDE_INCONNUE" : "INTERDIT", who.role === "admin" ? "Commande inconnue." : "Accès refusé.", who.role === "admin" ? 404 : 403);
  assertClientAccess(db, who, o.client_id);
  return o;
}

/** Filtre SQL du portefeuille visible (clients). */
export function clientScope(who) {
  assertWho(who);
  if (who.role === "admin") return { where: "1 = 1", params: [] };
  if (isActorRole(who)) return { where: "c.owner_actor_id = ?", params: [who.id] };
  return { where: "c.id = ?", params: [who.id] };
}
