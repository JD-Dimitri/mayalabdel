"use client";

import { useState } from "react";
import type { ProductDocuments } from "@/cms/types/product";
import { serif } from "./formStyles";

interface Props {
  productId: string | null;
  value: ProductDocuments;
  onUploaded: (documents: ProductDocuments) => void;
}

// Upload actif seulement une fois la fiche enregistrée une première fois
// (productId non nul) — les documents sont attachés à une fiche existante,
// jamais tenus en mémoire côté client (voir /api/admin/products/[id]/upload,
// qui réutilise le stockage privé signé de src/lib/eurofinsDocs.js).
export default function DocumentsSection({ productId, value, onUploaded }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function upload(slot: "eurofinsPdf" | "certificate" | "additionalDocuments", file: File) {
    if (!productId) return;
    setBusy(slot);
    setError("");
    try {
      const form = new FormData();
      form.set("kind", "document");
      form.set("slot", slot);
      form.set("file", file);
      const res = await fetch(`/api/admin/products/${productId}/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l'envoi");
      onUploaded(data.product.documents);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setBusy(null);
    }
  }

  if (!productId) {
    return <p className="pcms-hint" style={serif}>Enregistrez d&apos;abord la fiche pour pouvoir y attacher des documents.</p>;
  }

  return (
    <div className="pcms-form-grid">
      {error && <p className="pcms-error" style={serif}>{error}</p>}

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>PDF Eurofins</label>
        {value.eurofinsPdf ? <span className="pcms-code-pill">{value.eurofinsPdf.fileName}</span> : null}
        <input
          className="pcms-input" style={serif} type="file" accept="application/pdf"
          disabled={busy === "eurofinsPdf"}
          onChange={(e) => e.target.files?.[0] && upload("eurofinsPdf", e.target.files[0])}
        />
      </div>

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>Certificat</label>
        {value.certificate ? <span className="pcms-code-pill">{value.certificate.fileName}</span> : null}
        <input
          className="pcms-input" style={serif} type="file" accept="application/pdf"
          disabled={busy === "certificate"}
          onChange={(e) => e.target.files?.[0] && upload("certificate", e.target.files[0])}
        />
      </div>

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>Documents complémentaires ({value.additionalDocuments.length})</label>
        <input
          className="pcms-input" style={serif} type="file" accept="application/pdf"
          disabled={busy === "additionalDocuments"}
          onChange={(e) => e.target.files?.[0] && upload("additionalDocuments", e.target.files[0])}
        />
      </div>
    </div>
  );
}
