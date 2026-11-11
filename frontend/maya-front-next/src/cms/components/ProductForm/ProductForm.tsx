"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type {
  Product,
  ProductIdentification,
  ProductDetails,
  ProductProvenance,
  ProductPresentation,
  ProductDocuments,
  ProductGallery,
  ProductSettings,
  ProductAnalysis,
} from "@/cms/types/product";
import { serif } from "./formStyles";
import IdentificationSection from "./IdentificationSection";
import ProduitSection from "./ProduitSection";
import ProvenanceSection from "./ProvenanceSection";
import PresentationSection from "./PresentationSection";
import DocumentsSection from "./DocumentsSection";
import GallerySection from "./GallerySection";
import ParametresSection from "./ParametresSection";
import AnalysesSection from "./AnalysesSection";

const emptyIdentification: ProductIdentification = {
  productType: "", commercialName: "", internalReference: "", productNumber: "", accessCode: "", status: "draft",
};
const emptyDetails: ProductDetails = {
  family: "autre", essence: "", scientificName: "", vintage: "", vintageHarvest: false,
  limitedEdition: false, editionSize: null, serialNumber: null, annualProduction: "",
};
const emptyProvenance: ProductProvenance = {
  origin: "", harvestLocation: "", zone: "", altitude: "", commune: "", country: "",
  unescoClassification: "", endemicSpecies: false, provenanceDescription: "",
};
const emptyPresentation: ProductPresentation = { summary: "", detailedPresentation: "", notes: "", advice: "" };
const emptyDocuments: ProductDocuments = { eurofinsPdf: null, certificate: null, additionalDocuments: [] };
const emptyGallery: ProductGallery = { mainImage: null, gallery: [], photographs: [] };
const emptySettings: ProductSettings = { visible: true, private: false, authenticationRequired: false };
const createEmptyAnalysis = (): ProductAnalysis => ({
  documentAuthenticityStatus: "unknown",
  reportMetadata: {
    sampleNumber: "", reportNumber: "", clientReference: "", receivedAt: "",
    analysisStartedAt: "", issuedAt: "", laboratory: "", accreditation: "",
    signatory: "", sampleWeight: "", transportMode: "",
  },
  parameters: [],
  pollenAnalysis: { available: false, dominantSpecies: "", dominantPollenPercentage: "", method: "PTH04", note: "" },
  traceabilityNotes: "",
});

interface Props {
  initialProduct: Product | null;
  onSaved: (product: Product) => void;
  onCancel: () => void;
}

export default function ProductForm({ initialProduct, onSaved, onCancel }: Props) {
  const [productId, setProductId] = useState<string | null>(initialProduct?.id ?? null);
  const [identification, setIdentification] = useState(initialProduct?.identification ?? emptyIdentification);
  const [details, setDetails] = useState(initialProduct?.details ?? emptyDetails);
  const [provenance, setProvenance] = useState(initialProduct?.provenance ?? emptyProvenance);
  const [presentation, setPresentation] = useState(initialProduct?.presentation ?? emptyPresentation);
  const [documents, setDocuments] = useState(initialProduct?.documents ?? emptyDocuments);
  const [gallery, setGallery] = useState(initialProduct?.gallery ?? emptyGallery);
  const [settings, setSettings] = useState(initialProduct?.settings ?? emptySettings);
  const [analysis, setAnalysis] = useState<ProductAnalysis>(() => initialProduct?.analysis ?? createEmptyAnalysis());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!identification.commercialName.trim()) {
      setError("Le nom commercial est requis.");
      return;
    }
    setSaving(true);
    try {
      const payload = { identification, details, provenance, presentation, documents, gallery, settings, analysis };
      const url = productId ? `/api/admin/products/${productId}` : "/api/admin/products";
      const method = productId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l'enregistrement");
      setProductId(data.product.id);
      onSaved(data.product);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave}>
      {error && <p className="pcms-error" style={serif}>{error}</p>}

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>1. Identification</p>
        <IdentificationSection value={identification} onChange={(patch) => setIdentification({ ...identification, ...patch })} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>2. Produit</p>
        <ProduitSection value={details} onChange={(patch) => setDetails({ ...details, ...patch })} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>3. Provenance</p>
        <ProvenanceSection value={provenance} onChange={(patch) => setProvenance({ ...provenance, ...patch })} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>4. Présentation</p>
        <PresentationSection value={presentation} onChange={(patch) => setPresentation({ ...presentation, ...patch })} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>5. Documents</p>
        <DocumentsSection productId={productId} value={documents} onUploaded={setDocuments} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>6. Galerie</p>
        <GallerySection productId={productId} value={gallery} onUploaded={setGallery} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>7. Paramètres</p>
        <ParametresSection value={settings} onChange={(patch) => setSettings({ ...settings, ...patch })} />
      </section>

      <section className="pcms-panel">
        <p className="pcms-section-title" style={serif}>8. Analyses biologiques &amp; traçabilité</p>
        <AnalysesSection value={analysis} onChange={setAnalysis} />
      </section>

      <div className="pcms-actions">
        <button type="submit" className="pcms-btn pcms-btn-primary" style={serif} disabled={saving}>
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
        <button type="button" className="pcms-btn" style={serif} onClick={onCancel}>
          {productId ? "Retour à la liste" : "Annuler"}
        </button>
      </div>
    </form>
  );
}
