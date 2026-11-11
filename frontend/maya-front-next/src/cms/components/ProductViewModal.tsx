"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Product } from "@/cms/types/product";
import { serif } from "./ProductForm/formStyles";

interface Props {
  product: Product;
  onClose: () => void;
}

function valueText(value: unknown): string {
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function Section({ title, rows, children }: { title: string; rows?: Array<[string, unknown]>; children?: ReactNode }) {
  return (
    <section className="pcms-view-section">
      <h3 className="pcms-analysis-subtitle" style={serif}>{title}</h3>
      {rows && <dl className="pcms-view-grid">{rows.map(([label, value]) => <div key={label}><dt style={serif}>{label}</dt><dd style={serif}>{valueText(value)}</dd></div>)}</dl>}
      {children}
    </section>
  );
}

export default function ProductViewModal({ product, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function sendProduct(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(`/api/admin/products/${product.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "product", email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Échec de l’envoi");
      setNotice("Fiche envoyée avec succès, sans les codes d’accès.");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Erreur inconnue");
    } finally {
      setSending(false);
    }
  }

  const metadata = product.analysis.reportMetadata;
  const pollen = product.analysis.pollenAnalysis;

  return (
    <div className="pcms-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="pcms-modal pcms-view-modal" role="dialog" aria-modal="true" aria-labelledby="product-view-title">
        <div className="pcms-modal-head">
          <div>
            <p id="product-view-title" className="pcms-panel-title" style={{ ...serif, margin: 0 }}>{product.identification.commercialName || "Fiche produit"}</p>
            <p className="pcms-hint" style={serif}>Lecture seule · aucun code d’accès n’est affiché</p>
          </div>
          <button type="button" className="pcms-modal-close" style={serif} onClick={onClose} aria-label="Fermer la fenêtre">×</button>
        </div>
        <div className="pcms-view-scroll">
          <Section title="Identification" rows={[
            ["Type de produit", product.identification.productType], ["Nom commercial", product.identification.commercialName],
            ["Référence interne", product.identification.internalReference], ["Numéro du produit", product.identification.productNumber],
            ["Statut", product.identification.status],
          ]} />
          <Section title="Produit" rows={[
            ["Famille", product.details.family], ["Essence", product.details.essence], ["Nom scientifique", product.details.scientificName],
            ["Millésime", product.details.vintage], ["Récolte millésimée", product.details.vintageHarvest], ["Édition limitée", product.details.limitedEdition],
            ["Taille de l’édition", product.details.editionSize], ["Numéro de série", product.details.serialNumber], ["Production annuelle", product.details.annualProduction],
          ]} />
          <Section title="Provenance" rows={[
            ["Origine", product.provenance.origin], ["Lieu de récolte", product.provenance.harvestLocation], ["Zone", product.provenance.zone],
            ["Altitude", product.provenance.altitude], ["Commune", product.provenance.commune], ["Pays", product.provenance.country],
            ["Classification UNESCO", product.provenance.unescoClassification], ["Espèce endémique", product.provenance.endemicSpecies],
            ["Description", product.provenance.provenanceDescription],
          ]} />
          <Section title="Présentation" rows={[
            ["Résumé", product.presentation.summary], ["Présentation détaillée", product.presentation.detailedPresentation],
            ["Notes", product.presentation.notes], ["Conseils", product.presentation.advice],
          ]} />
          <Section title="Documents" rows={[
            ["Rapport Eurofins", product.documents.eurofinsPdf?.fileName], ["Certificat", product.documents.certificate?.fileName],
            ["Documents complémentaires", product.documents.additionalDocuments.map((document) => document.fileName).join(", ")],
          ]} />
          <Section title="Analyses biologiques & traçabilité" rows={[
            ["Authenticité", product.analysis.documentAuthenticityStatus], ["Numéro d’échantillon", metadata.sampleNumber],
            ["Numéro de rapport", metadata.reportNumber], ["Référence client", metadata.clientReference], ["Réception", metadata.receivedAt],
            ["Début des analyses", metadata.analysisStartedAt], ["Émission", metadata.issuedAt], ["Laboratoire", metadata.laboratory],
            ["Accréditation", metadata.accreditation], ["Signataire", metadata.signatory], ["Poids", metadata.sampleWeight],
            ["Transport", metadata.transportMode], ["Notes de traçabilité", product.analysis.traceabilityNotes],
          ]}>
            {product.analysis.parameters.length > 0 && <div className="pcms-view-parameters"><table><thead><tr><th>Paramètre</th><th>Valeur</th><th>Incertitude</th><th>Unité</th><th>Conformité</th><th>Statut</th></tr></thead><tbody>{product.analysis.parameters.map((parameter) => <tr key={parameter.key}><td>{parameter.label}</td><td>{parameter.value}</td><td>{parameter.uncertainty}</td><td>{parameter.unit}</td><td>{parameter.compliant === null ? "—" : parameter.compliant ? "Conforme" : "Non conforme"}</td><td>{parameter.status}</td></tr>)}</tbody></table></div>}
          </Section>
          <Section title="Analyse pollinique" rows={[
            ["Disponible", pollen.available], ["Espèce dominante", pollen.dominantSpecies], ["Pourcentage dominant", pollen.dominantPollenPercentage],
            ["Méthode", pollen.method], ["Note", pollen.note],
          ]} />
          <Section title="Paramètres de visibilité" rows={[
            ["Visible", product.settings.visible], ["Privée", product.settings.private], ["Authentification requise", product.settings.authenticationRequired],
          ]} />
          <section className="pcms-view-send">
            <h3 className="pcms-analysis-subtitle" style={serif}>Envoyer cette fiche</h3>
            <p className="pcms-hint" style={serif}>La fiche complète est envoyée sans aucun code d’accès.</p>
            <form className="pcms-item-line" onSubmit={sendProduct}>
              <input className="pcms-input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="client@exemple.com" aria-label="Adresse e-mail du destinataire" />
              <button type="submit" className="pcms-btn pcms-btn-primary" style={serif} disabled={sending}>{sending ? "Envoi…" : "Envoyer"}</button>
            </form>
            {notice && <p className="pcms-notice" style={serif}>{notice}</p>}
            {error && <p className="pcms-error" style={serif}>{error}</p>}
          </section>
        </div>
      </section>
    </div>
  );
}
