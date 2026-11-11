// Catalogue des paramètres d'analyse standards pour les miels Maya l'abdel®.
//
// Établi à partir des DEUX rapports Eurofins authentiques du dossier
// private/eurofins-docs/ (Tan Rouge, échantillon 370-2025-00000603, et Jamrose,
// 370-2025-00000600, tous deux du 14/01/2025, laboratoire Eurofins Analytics
// France — Nantes, accréditation COFRAC 1-0287). Les sept autres PDF du dossier
// sont soit explicitement factices, soit dépourvus de tout en-tête Eurofins :
// ils n'ont servi à établir aucune valeur guide ici.
//
// Ce fichier ne contient QUE le modèle : libellés, unités et valeurs guides
// réglementaires. Aucune valeur mesurée — celles-ci appartiennent à la fiche
// produit, jamais au catalogue.

import type { AnalysisParameter, AnalysisParameterStatus } from "../types/product";

export interface AnalysisParameterTemplate {
  key: string;
  label: string;
  unit: string;
  /** Texte réglementaire, affiché tel quel à l'admin — jamais interprété par le code. */
  guideValue: string;
  /** Méthode déclarée par le laboratoire, quand le rapport la nomme. */
  method: string;
  /** Statut à l'initialisation : voir la note sur `not_measured` plus bas. */
  defaultStatus: AnalysisParameterStatus;
  /** Précision reportée dans le champ `note` du paramètre créé. */
  note: string;
}

export const ANALYSIS_PARAMETER_TEMPLATES: AnalysisParameterTemplate[] = [
  {
    key: "humidity",
    label: "Humidité à 20 °C",
    unit: "%",
    guideValue: "≤ 20 % · ≤ 23 % bruyère et miel de boulangerie",
    method: "Réfractométrie",
    defaultStatus: "confirmed",
    note: "",
  },
  { key: "fructoseNmr", label: "Fructose (RMN ¹H)", unit: "g/100 g", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "glucoseNmr", label: "Glucose (RMN ¹H)", unit: "g/100 g", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  {
    key: "fructoseGlucoseSum",
    label: "Fructose + Glucose",
    unit: "g/100 g",
    guideValue: "≥ 60 g/100 g · ≥ 45 g/100 g miel de miellat",
    method: "RMN ¹H",
    defaultStatus: "confirmed",
    note: "",
  },
  { key: "fructoseGlucoseRatio", label: "Rapport F/G", unit: "", guideValue: "", method: "Calcul", defaultStatus: "confirmed", note: "" },
  { key: "sucrose", label: "Saccharose", unit: "g/100 g", guideValue: "≤ 5 g/100 g", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  {
    key: "hmfNmr",
    label: "5-HMF (RMN ¹H)",
    unit: "mg/kg",
    // Double seuil : c'est précisément le cas qu'un calcul automatique de
    // conformité traiterait mal, d'où la saisie manuelle de `compliant`.
    guideValue: "≤ 40 mg/kg · ≤ 80 mg/kg origine tropicale",
    method: "RMN ¹H",
    defaultStatus: "confirmed",
    note: "",
  },
  {
    key: "freeAcidity",
    label: "Acidité libre",
    unit: "meq/kg",
    guideValue: "≤ 50 meq/kg",
    method: "Titrimétrie",
    defaultStatus: "confirmed",
    note: "",
  },
  {
    key: "hmfLcVisDad",
    label: "5-HMF (LC/VIS/DAD)",
    unit: "mg/kg",
    guideValue: "≤ 40 mg/kg · ≤ 80 mg/kg origine tropicale",
    method: "LC/VIS/DAD",
    defaultStatus: "to_verify",
    // Le point de vigilance signalé : dans les deux rapports, une ligne
    // « 11,7 mg/kg » (Tan Rouge) / « 12,7 mg/kg » (Jamrose) apparaît sous
    // l'étiquette « Acidité libre » alors que son unité (mg/kg) et la valeur
    // guide qui suit (≤ 40 mg/kg) désignent le 5-HMF dosé par LC/VIS/DAD.
    // L'extraction de texte décale probablement l'étiquette d'une ligne.
    // Tant que ce n'est pas vérifié à l'œil sur le PDF, ce paramètre reste
    // `to_verify` et ne doit pas être publié comme une donnée acquise.
    note: "Valeur à confirmer visuellement sur le PDF : l'extraction associe cette ligne à « Acidité libre », mais l'unité et la valeur guide désignent le 5-HMF.",
  },
  { key: "citricAcid", label: "Acide citrique", unit: "g/100 g", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "ethanol", label: "Éthanol", unit: "mg/kg", guideValue: "< 500 mg/kg", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "lacticAcid", label: "Acide lactique", unit: "mg/kg", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "succinicAcid", label: "Acide succinique", unit: "mg/kg", guideValue: "< 20 mg/kg", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "proline", label: "Proline", unit: "mg/kg", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "dihydroxyacetone", label: "Dihydroxyacétone", unit: "mg/kg", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "spectralFingerprint", label: "Empreinte spectrale", unit: "mg/kg", guideValue: "", method: "RMN ¹H", defaultStatus: "confirmed", note: "" },
  { key: "fructoseEnzymatic", label: "Fructose (enzymatique)", unit: "g/kg", guideValue: "", method: "Dosage enzymatique", defaultStatus: "confirmed", note: "" },
  { key: "glucoseEnzymatic", label: "Glucose (enzymatique)", unit: "g/kg", guideValue: "", method: "Dosage enzymatique", defaultStatus: "confirmed", note: "" },
  { key: "sucroseEnzymatic", label: "Saccharose (enzymatique)", unit: "g/kg", guideValue: "", method: "Dosage enzymatique", defaultStatus: "confirmed", note: "" },
  { key: "totalSugars", label: "Somme des sucres (enzymatique)", unit: "g/kg", guideValue: "", method: "Calcul", defaultStatus: "confirmed", note: "" },

  // Les trois suivants sont DEMANDÉS dans les rapports (analyse AA0SG) mais
  // n'y portent aucun résultat. `not_measured` les distingue d'une valeur
  // simplement oubliée à la saisie — sans ce statut, rien ne les différencie.
  { key: "turanose", label: "Turanose", unit: "g/100 g", guideValue: "", method: "RMN ¹H", defaultStatus: "not_measured", note: "Demandé au laboratoire, sans résultat dans les rapports préliminaires." },
  { key: "mannose", label: "Mannose", unit: "g/100 g", guideValue: "", method: "RMN ¹H", defaultStatus: "not_measured", note: "Demandé au laboratoire, sans résultat dans les rapports préliminaires." },
  { key: "aceticAcid", label: "Acide acétique", unit: "mg/kg", guideValue: "", method: "RMN ¹H", defaultStatus: "not_measured", note: "Demandé au laboratoire, sans résultat dans les rapports préliminaires." },
];

// L'analyse pollinique (package PTH04) est volontairement ABSENTE de cette
// liste : elle vit dans `analysis.pollenAnalysis`, qui est structuré (espèce +
// pourcentage). La dupliquer ici en paramètre texte créerait deux sources
// contradictoires pour la même information.

/** Construit un paramètre vide à partir d'un modèle du catalogue. */
export function parameterFromTemplate(template: AnalysisParameterTemplate): AnalysisParameter {
  return {
    key: template.key,
    label: template.label,
    value: "",
    uncertainty: "",
    unit: template.unit,
    guideValue: template.guideValue,
    method: template.method,
    compliant: null,
    status: template.defaultStatus,
    note: template.note,
  };
}

/** Jeu complet de paramètres vides, pour préremplir une nouvelle fiche d'analyses. */
export function createStandardParameters(): AnalysisParameter[] {
  return ANALYSIS_PARAMETER_TEMPLATES.map(parameterFromTemplate);
}
