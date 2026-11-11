import { randomUUID } from "crypto";
import { readJsonArray, writeJsonArray } from "./jsonStore";
import type {
  Product,
  ProductInput,
  ProductIdentification,
  ProductDetails,
  ProductProvenance,
  ProductPresentation,
  ProductDocuments,
  ProductGallery,
  ProductSettings,
  ProductAnalysis,
} from "../types/product";

const PRODUCTS_FILE = "products.json";

// Interface que remplacera un futur ApiProductRepository (appels Symfony) —
// productService et les composants ne connaissent que cette interface,
// jamais la persistance concrète en dessous.
export interface ProductRepository {
  list(): Promise<Product[]>;
  getById(id: string): Promise<Product | null>;
  create(input: ProductInput): Promise<Product>;
  update(id: string, input: ProductInput): Promise<Product | null>;
  remove(id: string): Promise<boolean>;
  removeAll(): Promise<number>;
}

const defaultIdentification: ProductIdentification = {
  productType: "",
  commercialName: "",
  internalReference: "",
  productNumber: "",
  accessCode: "",
  status: "draft",
};

const defaultDetails: ProductDetails = {
  family: "autre",
  essence: "",
  scientificName: "",
  vintage: "",
  vintageHarvest: false,
  limitedEdition: false,
  editionSize: null,
  serialNumber: null,
  annualProduction: "",
};

const defaultProvenance: ProductProvenance = {
  origin: "",
  harvestLocation: "",
  zone: "",
  altitude: "",
  commune: "",
  country: "",
  unescoClassification: "",
  endemicSpecies: false,
  provenanceDescription: "",
};

const defaultPresentation: ProductPresentation = {
  summary: "",
  detailedPresentation: "",
  notes: "",
  advice: "",
};

const defaultDocuments: ProductDocuments = {
  eurofinsPdf: null,
  certificate: null,
  additionalDocuments: [],
};

const defaultGallery: ProductGallery = {
  mainImage: null,
  gallery: [],
  photographs: [],
};

const defaultSettings: ProductSettings = {
  visible: true,
  private: false,
  authenticationRequired: false,
};

function mergeProduct(existing: Product | null, input: ProductInput): Product {
  const now = new Date().toISOString();
  return {
    id: existing?.id ?? randomUUID(),
    identification: {
      ...defaultIdentification,
      ...existing?.identification,
      ...input.identification,
    },
    details: { ...defaultDetails, ...existing?.details, ...input.details },
    provenance: { ...defaultProvenance, ...existing?.provenance, ...input.provenance },
    presentation: { ...defaultPresentation, ...existing?.presentation, ...input.presentation },
    documents: { ...defaultDocuments, ...existing?.documents, ...input.documents },
    gallery: { ...defaultGallery, ...existing?.gallery, ...input.gallery },
    settings: { ...defaultSettings, ...existing?.settings, ...input.settings },
    analysis: mergeAnalysis(existing?.analysis, input.analysis),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

const defaultAnalysis: ProductAnalysis = {
  documentAuthenticityStatus: "unknown",
  reportMetadata: {
    sampleNumber: "",
    reportNumber: "",
    clientReference: "",
    receivedAt: "",
    analysisStartedAt: "",
    issuedAt: "",
    laboratory: "",
    accreditation: "",
    signatory: "",
    sampleWeight: "",
    transportMode: "",
  },
  parameters: [],
  pollenAnalysis: {
    available: false,
    dominantSpecies: "",
    dominantPollenPercentage: "",
    method: "PTH04",
    note: "",
  },
  traceabilityNotes: "",
};

/**
 * Complete une fiche lue sur disque avec la section Analyses.
 *
 * INDISPENSABLE : list() et getById() renvoient le JSON brut, sans passer par
 * mergeProduct. Une fiche enregistree avant l'ajout de cette section n'a donc
 * aucune cle `analysis`, et un `product.analysis.parameters.map(...)` dans le
 * formulaire planterait a l'ouverture — ecran blanc sur chaque fiche ancienne,
 * dont « Miel Tan Rouge » et ses 53 codes en production.
 *
 * La normalisation se fait EN MEMOIRE : le fichier n'est pas reecrit. Une
 * fiche ancienne se comporte comme une fiche neuve et n'est reellement migree
 * sur disque qu'au prochain enregistrement.
 */
function withAnalysisDefaults(product: Product): Product {
  return { ...product, analysis: mergeAnalysis(product.analysis, undefined) };
}

/**
 * Fusion a DEUX niveaux de la section Analyses.
 *
 * Les autres sections se contentent d'un etalement plat, mais `analysis`
 * contient deux objets imbriques : sans ce second niveau, envoyer un seul
 * champ de reportMetadata effacerait les dix autres. `parameters`, lui, est
 * remplace en bloc — c'est le comportement correct pour un tableau, une
 * fusion element par element n'aurait aucun sens ici.
 */
function mergeAnalysis(
  existing: ProductAnalysis | undefined,
  input: ProductInput["analysis"]
): ProductAnalysis {
  return {
    documentAuthenticityStatus:
      input?.documentAuthenticityStatus
      ?? existing?.documentAuthenticityStatus
      ?? defaultAnalysis.documentAuthenticityStatus,
    reportMetadata: {
      ...defaultAnalysis.reportMetadata,
      ...existing?.reportMetadata,
      ...input?.reportMetadata,
    },
    parameters: input?.parameters ?? existing?.parameters ?? [],
    pollenAnalysis: {
      ...defaultAnalysis.pollenAnalysis,
      ...existing?.pollenAnalysis,
      ...input?.pollenAnalysis,
    },
    traceabilityNotes:
      input?.traceabilityNotes ?? existing?.traceabilityNotes ?? "",
  };
}

export class MockProductRepository implements ProductRepository {
  async list(): Promise<Product[]> {
    return readJsonArray<Product>(PRODUCTS_FILE).map(withAnalysisDefaults);
  }

  async getById(id: string): Promise<Product | null> {
    const products = readJsonArray<Product>(PRODUCTS_FILE);
    const found = products.find((p) => p.id === id);
    return found ? withAnalysisDefaults(found) : null;
  }

  async create(input: ProductInput): Promise<Product> {
    const products = readJsonArray<Product>(PRODUCTS_FILE);
    const product = mergeProduct(null, input);
    products.push(product);
    writeJsonArray(PRODUCTS_FILE, products);
    return product;
  }

  async update(id: string, input: ProductInput): Promise<Product | null> {
    const products = readJsonArray<Product>(PRODUCTS_FILE);
    const index = products.findIndex((p) => p.id === id);
    if (index === -1) return null;
    const updated = mergeProduct(products[index], input);
    products[index] = updated;
    writeJsonArray(PRODUCTS_FILE, products);
    return updated;
  }

  async remove(id: string): Promise<boolean> {
    const products = readJsonArray<Product>(PRODUCTS_FILE);
    const next = products.filter((p) => p.id !== id);
    if (next.length === products.length) return false;
    writeJsonArray(PRODUCTS_FILE, next);
    return true;
  }

  async removeAll(): Promise<number> {
    const products = readJsonArray<Product>(PRODUCTS_FILE);
    writeJsonArray<Product>(PRODUCTS_FILE, []);
    return products.length;
  }
}
