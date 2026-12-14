// V9 §060-§061 — calculs monétaires exacts (aucun nombre flottant binaire).
//
// Tous les montants sont des ENTIERS en unités mineures ISO 4217 (centimes d'euro, yens, millièmes
// de rial omanais…), manipulés en BigInt. Les taux de change sont des chaînes décimales conservées
// telles que reçues du fournisseur ("174.128209"), jamais convertis en Number pour le calcul.
//
// Politique d'arrondi (unique, documentée) : demi-supérieur en valeur absolue (« arrondi commercial »),
// appliqué UNE seule fois, sur le montant final dans la devise cible. Un total converti est calculé
// à partir du total de référence, et non par somme de lignes déjà arrondies.

import { currencyDecimals } from "./currencies.mjs";

const DEC_RE = /^-?\d+(\.\d+)?$/;
const pow10 = (n) => 10n ** BigInt(n);

/** "1.07884" → { int: 107884n, scale: 5 }. Refuse tout ce qui n'est pas un décimal simple. */
export function parseDecimal(value) {
  const s = String(value ?? "").trim();
  if (!DEC_RE.test(s)) throw new MoneyError("DECIMAL_INVALIDE", `Décimal invalide : ${s.slice(0, 40)}`);
  const neg = s.startsWith("-");
  const [i, f = ""] = (neg ? s.slice(1) : s).split(".");
  const int = BigInt(i + f) * (neg ? -1n : 1n);
  return { int, scale: f.length };
}

export class MoneyError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Division entière arrondie au demi-supérieur en valeur absolue. */
export function divRound(num, den) {
  if (den === 0n) throw new MoneyError("DIVISION_PAR_ZERO", "Division par zéro.");
  const sign = (num < 0n) !== (den < 0n) ? -1n : 1n;
  const n = num < 0n ? -num : num;
  const d = den < 0n ? -den : den;
  return sign * ((2n * n + d) / (2n * d));
}

/** Montant saisi ("1234.5", "1234,50") → unités mineures. Refuse une précision supérieure à la devise. */
export function toMinor(amount, currency) {
  const dec = currencyDecimals(currency);
  const { int, scale } = parseDecimal(String(amount).replace(",", "."));
  if (scale > dec) throw new MoneyError("PRECISION_EXCESSIVE", `${currency} accepte ${dec} décimale(s).`);
  return int * pow10(dec - scale);
}

/** Unités mineures → chaîne décimale exacte ("1234.50", "1235", "12.345"). */
export function formatMinor(minor, currency) {
  const dec = currencyDecimals(currency);
  const m = BigInt(minor);
  const neg = m < 0n;
  const a = neg ? -m : m;
  if (dec === 0) return `${neg ? "-" : ""}${a}`;
  const s = a.toString().padStart(dec + 1, "0");
  return `${neg ? "-" : ""}${s.slice(0, -dec)}.${s.slice(-dec)}`;
}

/**
 * Conversion : montant (unités mineures de `from`) × taux (chaîne décimale, 1 from = taux to)
 * → unités mineures de `to`, arrondi une seule fois.
 */
export function convertMinor(minor, from, rate, to) {
  const { int: r, scale } = parseDecimal(rate);
  if (r <= 0n) throw new MoneyError("TAUX_INVALIDE", "Le taux doit être strictement positif.");
  const num = BigInt(minor) * r * pow10(currencyDecimals(to));
  const den = pow10(currencyDecimals(from) + scale);
  return divRound(num, den);
}

/** Taux inverse (1 / taux) en chaîne décimale, `digits` décimales, arrondi demi-supérieur. */
export function invertRate(rate, digits = 8) {
  const { int: r, scale } = parseDecimal(rate);
  if (r <= 0n) throw new MoneyError("TAUX_INVALIDE", "Le taux doit être strictement positif.");
  const q = divRound(pow10(scale + digits), r);
  const s = q.toString().padStart(digits + 1, "0");
  return `${s.slice(0, -digits)}.${s.slice(-digits)}`.replace(/\.?0+$/, "") || "0";
}

/** Multiplication d'un montant par une quantité entière. */
export function mulQty(minor, qty) {
  if (!Number.isInteger(qty) || qty < 0) throw new MoneyError("QUANTITE_INVALIDE", "Quantité invalide.");
  return BigInt(minor) * BigInt(qty);
}

/** BigInt → Number pour le stockage, en refusant toute perte de précision. */
export function toStorable(minor) {
  const n = Number(minor);
  if (!Number.isSafeInteger(n)) throw new MoneyError("MONTANT_HORS_LIMITE", "Montant hors limite.");
  return n;
}
