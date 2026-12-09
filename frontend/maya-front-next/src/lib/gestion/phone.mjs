// V5.1 §05 — numéros de téléphone internationaux, normalisés au format E.164.
// Aucune dépendance : règles de longueur pour les indicatifs prioritaires, règle E.164 générale
// (8 à 15 chiffres au total) pour les autres. Fichier partagé navigateur / serveur (sans import Node).

// Indicatifs proposés en tête de liste (les autres restent saisissables).
export const DIAL_CODES = [
  { code: "+33", label: "France", national: [9] },
  { code: "+262", label: "La Réunion / Mayotte", national: [9] },
  { code: "+44", label: "Royaume-Uni", national: [10] },
  { code: "+1", label: "États-Unis / Canada", national: [10] },
  { code: "+86", label: "Chine", national: [11] },
  { code: "+81", label: "Japon", national: [9, 10] },
  { code: "+82", label: "Corée du Sud", national: [9, 10] },
  { code: "+32", label: "Belgique", national: [8, 9] },
  { code: "+41", label: "Suisse", national: [9] },
  { code: "+49", label: "Allemagne", national: [10, 11] },
  { code: "+971", label: "Émirats arabes unis", national: [9] },
  { code: "+230", label: "Maurice", national: [8] },
];

const digits = (s) => String(s || "").replace(/[^0-9]/g, "");

/**
 * Normalise (indicatif, numéro national) ou un numéro complet « +… » en E.164.
 * Renvoie { ok, e164, reason }.
 */
export function normalizePhone(dial, number) {
  let raw = String(number || "").trim();
  let cc = digits(dial);
  if (raw.startsWith("+") || raw.startsWith("00")) {
    const all = digits(raw.replace(/^00/, ""));
    const known = DIAL_CODES.map((d) => digits(d.code)).sort((a, b) => b.length - a.length).find((c) => all.startsWith(c));
    if (known) { cc = known; raw = all.slice(known.length); } else { cc = ""; raw = all; }
    if (!cc) return checkGeneric(`+${all}`);
  }
  if (!cc) return { ok: false, reason: "indicatif manquant" };
  let national = digits(raw);
  // Le 0 initial national (France, Réunion, Royaume-Uni, Japon, Corée…) disparaît en E.164.
  if (national.startsWith("0") && cc !== "39") national = national.replace(/^0+/, "");
  const rule = DIAL_CODES.find((d) => digits(d.code) === cc);
  if (rule && !rule.national.includes(national.length)) return { ok: false, reason: "numéro incomplet ou trop long" };
  return checkGeneric(`+${cc}${national}`);
}

function checkGeneric(e164) {
  if (!/^\+[1-9][0-9]{7,14}$/.test(e164)) return { ok: false, reason: "numéro invalide" };
  return { ok: true, e164 };
}

/** Numéro masqué : +33 6•••••78. */
export function maskPhone(e164) {
  const s = String(e164 || "");
  if (s.length < 6) return "";
  return `${s.slice(0, 4)}•••${s.slice(-2)}`;
}
