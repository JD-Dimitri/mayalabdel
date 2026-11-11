// Modèle de la fiche produit — CMS Produits MAYA L'ABDEL® (Phase 1).
//
// Ce type est la source unique de vérité pour tout ce qui, plus tard,
// s'appuiera sur une fiche produit : espace propriétaire, traçabilité,
// analyses biologiques, certificats, galeries, QR codes. Aucune de ces
// fonctionnalités n'est implémentée ici — seule la structure de données
// est posée pour qu'elles s'y branchent sans refonte.
//
// Volontairement générique : ne contient aucune logique propre aux seuls
// coffrets de miel, même si c'est le premier cas d'usage réel.

export type ProductStatus = "published" | "draft" | "archived";

export type ProductFamily =
  | "coffret"
  | "miel"
  | "edition-limitee"
  | "collection-privee"
  | "autre";

export interface ProductIdentification {
  productType: string;
  commercialName: string;
  internalReference: string;
  productNumber: string;
  accessCode: string;
  status: ProductStatus;
}

export interface ProductDetails {
  family: ProductFamily;
  essence: string;
  scientificName: string;
  vintage: string;
  vintageHarvest: boolean;
  limitedEdition: boolean;
  editionSize: number | null;
  serialNumber: number | null;
  annualProduction: string;
}

export interface ProductProvenance {
  origin: string;
  harvestLocation: string;
  zone: string;
  altitude: string;
  commune: string;
  country: string;
  unescoClassification: string;
  endemicSpecies: boolean;
  provenanceDescription: string;
}

export interface ProductPresentation {
  summary: string;
  detailedPresentation: string;
  notes: string;
  advice: string;
}

export interface ProductDocumentFile {
  fileName: string;
  url: string;
  uploadedAt: string;
}

export interface ProductDocuments {
  eurofinsPdf: ProductDocumentFile | null;
  certificate: ProductDocumentFile | null;
  additionalDocuments: ProductDocumentFile[];
}

export interface ProductGalleryImage {
  fileName: string;
  url: string;
}

export interface ProductGallery {
  mainImage: ProductGalleryImage | null;
  gallery: ProductGalleryImage[];
  photographs: ProductGalleryImage[];
}

// ── Analyses biologiques & traçabilité ────────────────────────────────────
//
// Modélise un rapport de laboratoire (Eurofins) attaché à la fiche produit.
// Jusqu'ici la fiche ne savait stocker que le PDF ; elle stocke désormais les
// VALEURS, ce qui permet de les afficher, de les comparer entre millésimes et
// de les reprendre dans un e-mail sans rouvrir le document.

/** Nature du document joint. Sur les neuf PDF du dossier, deux seulement sont
    d'authentiques rapports accrédités : sans ce statut, rien ne distingue un
    document de test d'un rapport opposable présenté à un client. */
export type DocumentAuthenticityStatus =
  | "authentic"      // rapport de laboratoire accrédité, vérifié
  | "declared_fake"  // porte lui-même une mention « document factice »
  | "draft"          // rapport préliminaire ou provisoire
  | "to_verify"      // origine non vérifiée
  | "unknown";       // non renseigné

/** Fiabilité de la VALEUR d'un paramètre — distinct de sa conformité.
    `compliant: null` dit « non calculable » ; il ne dit pas « valeur douteuse ». */
export type AnalysisParameterStatus =
  | "confirmed"     // valeur lue sans ambiguïté dans le rapport
  | "to_verify"     // présente mais à confirmer visuellement sur le PDF
  | "not_measured"; // paramètre demandé ou attendu, sans résultat au rapport

export interface AnalysisParameter {
  /** Identifiant stable (ex. "humidity") — sert aux comparaisons entre fiches. */
  key: string;
  label: string;
  /** Valeurs conservées en CHAÎNE : les rapports contiennent « <0.5 » ou « <30 »,
      qu'aucun type numérique ne saurait représenter sans perdre l'opérateur. */
  value: string;
  uncertainty: string;
  unit: string;
  /** Texte réglementaire brut, affiché à l'admin, jamais interprété par le code. */
  guideValue: string;
  method: string;
  /** Saisi par l'admin, jamais déduit : les seuils sont parfois contextuels
      (« ≤ 40 mg/kg ou ≤ 80 origine tropicale »). null = non applicable ou non renseigné. */
  compliant: boolean | null;
  status: AnalysisParameterStatus;
  note: string;
}

/** En-tête du rapport — c'est ce qui rend une valeur opposable. */
export interface AnalysisReportMetadata {
  sampleNumber: string;
  reportNumber: string;
  clientReference: string;
  receivedAt: string;
  analysisStartedAt: string;
  issuedAt: string;
  laboratory: string;
  accreditation: string;
  signatory: string;
  sampleWeight: string;
  transportMode: string;
}

/** Analyse pollinique (package PTH04) — seule source pour cette information,
    volontairement absente du tableau `parameters`. C'est elle qui justifie
    une appellation monoflorale. */
export interface PollenAnalysis {
  available: boolean;
  dominantSpecies: string;
  dominantPollenPercentage: string;
  method: string;
  note: string;
}

export interface ProductAnalysis {
  documentAuthenticityStatus: DocumentAuthenticityStatus;
  reportMetadata: AnalysisReportMetadata;
  parameters: AnalysisParameter[];
  pollenAnalysis: PollenAnalysis;
  traceabilityNotes: string;
}

export interface ProductSettings {
  visible: boolean;
  private: boolean;
  authenticationRequired: boolean;
}

export interface Product {
  id: string;
  identification: ProductIdentification;
  details: ProductDetails;
  provenance: ProductProvenance;
  presentation: ProductPresentation;
  documents: ProductDocuments;
  gallery: ProductGallery;
  settings: ProductSettings;
  analysis: ProductAnalysis;
  createdAt: string;
  updatedAt: string;
}

// Payload accepté à la création/mise à jour — toutes les sections sont
// optionnelles à ce stade (brouillon possible), sauf l'identification
// minimale (nom commercial), validée par productService.
export type ProductInput = {
  identification: Partial<ProductIdentification> & { commercialName: string };
  details?: Partial<ProductDetails>;
  provenance?: Partial<ProductProvenance>;
  presentation?: Partial<ProductPresentation>;
  documents?: Partial<ProductDocuments>;
  gallery?: Partial<ProductGallery>;
  settings?: Partial<ProductSettings>;
  // Partiels imbriques explicites plutot qu'un DeepPartial generique : le
  // formulaire peut n'envoyer qu'un champ de reportMetadata sans effacer les
  // autres (voir la fusion a deux niveaux dans productsRepository).
  // `parameters` reste un tableau COMPLET : un envoi partiel n'aurait pas de
  // sens, on ne fusionne pas element par element.
  analysis?: {
    documentAuthenticityStatus?: DocumentAuthenticityStatus;
    reportMetadata?: Partial<AnalysisReportMetadata>;
    parameters?: AnalysisParameter[];
    pollenAnalysis?: Partial<PollenAnalysis>;
    traceabilityNotes?: string;
  };
};
