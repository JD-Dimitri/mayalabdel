// Session de l'espace client (MAY-01, 06/12/2026).
//
// Une fois le code gravé vérifié (POST /api/client/informations), le serveur
// pose un cookie signé, HttpOnly, Path=/ : il est donc commun à toutes les
// langues (/client/…, /en/client/…, /ar/client/…). Changer de langue relit
// l'espace avec ce cookie (GET) : aucun nouveau code demandé, aucune nouvelle
// utilisation comptée, date de première connexion et d'expiration inchangées,
// pas de consommation de la limite anti-essais.
//
// Le cookie ne contient ni le code gravé ni donnée client : seulement le type
// et l'identifiant interne de l'accès, sa date de fin, et une signature HMAC.

import { createHmac, timingSafeEqual } from "node:crypto";
import { codeSecret } from "./clientCodes.mjs";

export const CLIENT_COOKIE = "maya-client";
export const SESSION_MAX_MS = 12 * 3600 * 1000; // 12 h, plafonnées à l'expiration du code

const sign = (payload) => createHmac("sha256", `client-session|${codeSecret()}`).update(payload).digest("hex");

/** @param {{kind:"instance"|"code"|"email", id:string}} access (« email » : empreinte de l'adresse vérifiée, V5.1)  @param {string|null} expiresAt */
export function makeClientSession(access, expiresAt = null, at = Date.now()) {
  let exp = at + SESSION_MAX_MS;
  const codeEnd = Date.parse(expiresAt || "");
  if (Number.isFinite(codeEnd)) exp = Math.min(exp, codeEnd);
  const payload = `${access.kind}|${access.id}|${exp}`;
  return { value: Buffer.from(`${payload}|${sign(payload)}`, "utf8").toString("base64url"), maxAge: Math.max(0, Math.floor((exp - at) / 1000)) };
}

export function readClientSession(value, at = Date.now()) {
  try {
    const raw = Buffer.from(String(value || ""), "base64url").toString("utf8");
    const cut = raw.lastIndexOf("|");
    if (cut < 0) return null;
    const payload = raw.slice(0, cut);
    const a = Buffer.from(raw.slice(cut + 1), "hex");
    const b = Buffer.from(sign(payload), "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const [kind, id, expStr] = payload.split("|");
    const exp = Number(expStr);
    if (!["instance", "code", "email"].includes(kind) || !id || !Number.isFinite(exp) || at > exp) return null;
    return { kind, id };
  } catch {
    return null;
  }
}
