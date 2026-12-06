// Lecture des rapports d'analyse (MAY-02, 06/12/2026) — extraction
// DÉTERMINISTE et LOCALE du texte d'un rapport (aucun envoi à un service
// externe, aucune intelligence artificielle).
//
// Deux structures observées dans les rapports réels :
//  1. rapport Eurofins complet : « Rapport d'analyse n° … », « Echantillon n° … »,
//     dates, puis lignes de résultats « (a) Fructose   38.0 (± 2.0) g/100 g   <valeurs guides> » ;
//  2. fiche simple : « Humidité : 16.9 % ».
//
// Règles de fiabilité : le PDF original fait foi ; aucune valeur n'est
// inventée ni estimée ; les signes < > ≤ ≥, l'incertitude et l'unité sont
// conservés tels quels ; une analyse citée sans valeur est signalée « valeur
// absente » ; la colonne « valeurs guides » (limites réglementaires) n'est
// jamais prise pour un résultat ; aucune conclusion de conformité n'est
// déduite. Abdel vérifie et corrige avant validation.

const UNIT = String.raw`(?:g\/100\s?g|g\/kg|mg\/kg|µg\/kg|ug\/kg|mg\/100\s?g|meq\/kg|mS\/cm|µS\/cm|%|°C|°|U\.?\s?Schade|DN|ppm|ppb|UFC\/g|ufc\/g)`;
const NUM = String.raw`\d+(?:[.,]\d+)?`;
// Valeur : signe facultatif, nombre, incertitude « (± x) » facultative, unité facultative.
const VALUE_RE = new RegExp(String.raw`^([<>≤≥]=?)?\s*(${NUM})(?:\s*\(\s*(?:±|\+\/-|\+-|�)\s*(${NUM})\s*\))?\s*(${UNIT})?`);

// Noms d'analyses reconnus (aide à la détection ; toute ligne « nom : valeur » est aussi lue).
const KNOWN = [
  "Humidité", "Teneur en eau", "Fructose", "Glucose", "Fructose / Glucose", "Glucose + Fructose", "Fructose + Glucose",
  "Saccharose", "Turanose", "Maltose", "Mannose", "5-HMF", "HMF", "Hydroxyméthylfurfural", "Activité diastasique", "Indice diastasique",
  "Conductivité", "Conductivité électrique", "Acidité", "Acidité libre", "pH", "Proline", "Ethanol", "Acide citrique",
  "Acide acétique", "Acide lactique", "Acide succinique", "Dihydroxyacetone", "Méthylglyoxal", "Empreinte spectrale",
  "Fructose (enzymatique)", "Glucose (enzymatique)", "Pollen dominant", "Analyse pollinique",
];

const clean = (t) => String(t || "").replace(/\r/g, "").replace(/ /g, " ");
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isoDate = (d) => { const m = String(d || "").match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };

function field(lines, labels) {
  for (const line of lines) {
    for (const label of labels) {
      const i = norm(line).indexOf(norm(label));
      if (i < 0) continue;
      const rest = line.slice(i + label.length).replace(/^\s*[:°nN.]*\s*/, "").replace(/^\s*:\s*/, "");
      const v = rest.split(/\s{3,}/)[0].trim();
      if (v) return v;
    }
  }
  return "";
}

/**
 * @param {string} text  texte du rapport (copié depuis le PDF ou extrait du fichier)
 * @returns {{ fields: object, results: Array<{name,sign,value,uncertainty,unit,raw,page,status}>, warnings: string[] }}
 */
export function parseReportText(text) {
  const pages = clean(text).split("\f");
  const all = pages.join("\n").split("\n");
  const warnings = [];
  const fields = {
    laboratory: /eurofins/i.test(text) ? "Eurofins" : "",
    reportReference: field(all, ["Rapport d'analyse n°", "Rapport d'analyse n", "Rapport n°", "Report no"]),
    sampleReference: field(all, ["Echantillon n°", "Échantillon n°", "Echantillon n", "Sample no"]),
    clientReference: field(all, ["Référence client", "Reference client"]),
    lot: field(all, ["Lot :", "Lot n°", "Lot"]),
    product: field(all, ["Description de l'échantillon", "Conditionnement", "Produit"]),
    receivedDate: isoDate(field(all, ["Date de réception"])),
    analysisDate: isoDate(field(all, ["Date de mise en analyse", "Date d'analyse"])),
    issuedDate: isoDate(field(all, ["Date d'émission", "Date "])),
    conclusion: field(all, ["Conclusion :", "Conclusion"]),
  };
  // Référence de rapport sur la ligne suivante (mise en page en colonnes).
  if (!fields.reportReference) {
    const i = all.findIndex((l) => /rapport d'analyse n/i.test(norm(l)));
    if (i >= 0 && all[i + 1]) fields.reportReference = all[i + 1].trim().split(/\s{3,}/)[0];
  }
  const results = [];
  const seen = new Set();
  pages.forEach((pageText, pi) => {
    for (const rawLine of pageText.split("\n")) {
      // Codes de méthode en tête de ligne (ex. « A7019 ») et repères « (a) » retirés.
      const line = rawLine.replace(/^\s*[A-Z][A-Z0-9]{3,5}(?=\s{2,}|\s+\()/, "").replace(/^\s*\([a-z]\)\s*/i, "").trim();
      if (!line || line.length > 220) continue;
      // En-têtes de méthode (« … Méthode : … ») : leurs colonnes se mélangent, jamais lus comme résultat.
      if (/m[ée]thode\s*:/i.test(line)) continue;
      const columns = line.split(/\s{2,}/);
      let name = "";
      let rest = "";
      const colon = line.match(/^([A-Za-zÀ-ÿ0-9][^:]{1,60}?)\s*:\s*(.+)$/);
      const known = KNOWN.filter((k) => norm(line).startsWith(norm(k))).sort((a, b) => b.length - a.length)[0];
      let layout = false;
      if (known && columns.length > 1 && !colon) {
        // Mise en page en colonnes : nom (avec ses précisions, ex. « à 20°C ») | résultat | valeurs guides.
        name = columns[0].trim();
        rest = columns.slice(1).join("   ").trim();
        layout = true;
      } else if (known) {
        name = line.slice(0, known.length).trim();
        rest = line.slice(known.length).replace(/^\s*:\s*/, "").trim();
      } else if (colon && /\d/.test(colon[2]) && !/date|n°|référence|reference|page|lot|email|tél|tel/i.test(colon[1])) {
        name = colon[1].trim();
        rest = colon[2].trim();
      } else continue;
      const key = norm(name);
      if (seen.has(key)) continue;
      // Résultat = PREMIÈRE valeur après le nom ; la suite (valeurs guides) est ignorée.
      const m = rest.match(VALUE_RE);
      if (!m || !rest) {
        if (known) { seen.add(key); results.push({ name, sign: "", value: "", uncertainty: "", unit: "", raw: rawLine.trim(), page: pi + 1, status: "absente" }); }
        continue;
      }
      seen.add(key);
      const after = rest.slice(m[0].length).trim();
      // Précision textuelle (ex. « 44 % Cercis siliquastrum ») : fiches simples seulement,
      // jamais la colonne des valeurs guides.
      const textValue = !layout && /^[A-Za-zÀ-ÿ]/.test(after) && !/[|<>≤≥]|\d/.test(after) ? after.slice(0, 160) : "";
      results.push({
        name, sign: m[1] || "", value: m[2], uncertainty: m[3] || "", unit: m[4] ? m[4].replace(/\s+/g, " ") : "",
        detail: textValue, raw: rawLine.trim(), page: pi + 1, status: m[4] ? "lue" : "a-verifier",
      });
    }
  });
  const absent = results.filter((r) => r.status === "absente").length;
  const unsure = results.filter((r) => r.status === "a-verifier").length;
  if (!results.length) warnings.push("Aucun résultat reconnu : le PDF reste consultable ; saisissez les résultats à la main si besoin.");
  if (absent) warnings.push(`${absent} analyse(s) citée(s) sans valeur lisible : laissées vides (rien n'est estimé).`);
  if (unsure) warnings.push(`${unsure} valeur(s) sans unité : à vérifier dans le PDF original.`);
  if (/[�]/.test(text)) warnings.push("Certains caractères du PDF sont illisibles : vérifiez les libellés.");
  return { fields, results: results.slice(0, 200), warnings };
}

/** Nettoyage des résultats validés par l'administrateur (aucune transformation des valeurs). */
export function cleanResults(list) {
  const s = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : v === null || v === undefined ? "" : String(v).slice(0, max));
  return (Array.isArray(list) ? list : []).slice(0, 200).map((r) => ({
    name: s(r?.name, 120), sign: ["<", ">", "≤", "≥", "<=", ">="].includes(r?.sign) ? r.sign : "",
    value: s(r?.value, 40), uncertainty: s(r?.uncertainty, 40), unit: s(r?.unit, 30), detail: s(r?.detail, 160),
    page: Number.isInteger(Number(r?.page)) && Number(r.page) > 0 ? Number(r.page) : null,
  })).filter((r) => r.name && (r.value || r.detail));
}
