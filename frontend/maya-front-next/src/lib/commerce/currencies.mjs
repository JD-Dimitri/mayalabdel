// V9 §055-§056 — devises de départ (ISO 4217) et pays ou territoires associés (ISO 3166-1).
//
// Liste extensible : Admin peut ajouter une devise (table `currencies` de la base commerciale).
// Dubaï est un émirat des Émirats arabes unis (AE), pas un pays. La Réunion (RE) est un département
// français : elle utilise l'euro. Aucune langue n'est associée à une devise (§055).
// Une devise ou une langue disponible n'ouvre JAMAIS un marché à elle seule (§070).

export const REFERENCE_CURRENCY = "EUR";

export const INITIAL_CURRENCIES = [
  { code: "EUR", decimals: 2, name: "Euro", territories: [{ iso: "FR", name: "France" }, { iso: "RE", name: "La Réunion" }] },
  { code: "GBP", decimals: 2, name: "Livre sterling", territories: [{ iso: "GB", name: "Royaume-Uni" }] },
  { code: "USD", decimals: 2, name: "Dollar américain", territories: [{ iso: "US", name: "États-Unis" }] },
  { code: "CNY", decimals: 2, name: "Yuan renminbi", territories: [{ iso: "CN", name: "Chine" }] },
  { code: "JPY", decimals: 0, name: "Yen", territories: [{ iso: "JP", name: "Japon" }] },
  { code: "KRW", decimals: 0, name: "Won sud-coréen", territories: [{ iso: "KR", name: "Corée du Sud" }] },
  { code: "SAR", decimals: 2, name: "Riyal saoudien", territories: [{ iso: "SA", name: "Arabie saoudite" }] },
  { code: "AED", decimals: 2, name: "Dirham des Émirats arabes unis", territories: [{ iso: "AE", name: "Émirats arabes unis (dont Dubaï)" }] },
  { code: "SGD", decimals: 2, name: "Dollar de Singapour", territories: [{ iso: "SG", name: "Singapour" }] },
  { code: "HKD", decimals: 2, name: "Dollar de Hong Kong", territories: [{ iso: "HK", name: "Hong Kong" }] },
  { code: "OMR", decimals: 3, name: "Rial omanais", territories: [{ iso: "OM", name: "Oman" }] },
  { code: "KWD", decimals: 3, name: "Dinar koweïtien", territories: [{ iso: "KW", name: "Koweït" }] },
  { code: "QAR", decimals: 2, name: "Riyal qatari", territories: [{ iso: "QA", name: "Qatar" }] },
  { code: "CHF", decimals: 2, name: "Franc suisse", territories: [{ iso: "CH", name: "Suisse" }] },
];

// Devises ajoutées par Admin en cours d'exécution (chargées depuis la base) : code → décimales.
const extra = new Map();

export function registerCurrency(code, decimals) {
  if (!isCurrencyCode(code) || !Number.isInteger(decimals) || decimals < 0 || decimals > 4) throw new Error("Devise invalide.");
  extra.set(code, decimals);
}

export function isCurrencyCode(code) {
  return typeof code === "string" && /^[A-Z]{3}$/.test(code);
}

export function isCountryCode(code) {
  return typeof code === "string" && /^[A-Z]{2}$/.test(code);
}

export function currencyDecimals(code) {
  const c = INITIAL_CURRENCIES.find((x) => x.code === code);
  if (c) return c.decimals;
  if (extra.has(code)) return extra.get(code);
  throw new Error(`Devise inconnue : ${String(code).slice(0, 8)}`);
}

export function isKnownCurrency(code) {
  return INITIAL_CURRENCIES.some((x) => x.code === code) || extra.has(code);
}
