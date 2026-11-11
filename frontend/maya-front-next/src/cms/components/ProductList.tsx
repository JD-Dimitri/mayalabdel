"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/cms/types/product";
import { serif } from "./ProductForm/formStyles";
import AccessCodeManager from "./AccessCodeManager";

interface Props {
  products: Product[];
  onView: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (id: string) => void;
}

const STATUS_LABEL: Record<Product["identification"]["status"], string> = {
  published: "Publié",
  draft: "Brouillon",
  archived: "Archivé",
};

function ProductNoteEditor({ productId }: { productId: string }) {
  const [note, setNote] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/products/${productId}/note`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Impossible de charger la note.");
        if (active) {
          setNote(data.note || "");
          setSavedNote(data.note || "");
        }
      })
      .catch((loadError) => { if (active) setMessage(loadError instanceof Error ? loadError.message : "Erreur de chargement"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId]);

  async function saveNote() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/products/${productId}/note`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible d’enregistrer la note.");
      setSavedNote(note);
      setMessage("Note enregistrée.");
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "Erreur d’enregistrement");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pcms-product-note">
      <label className="pcms-label" style={serif} htmlFor={`product-note-${productId}`}>Notes internes</label>
      <div className="pcms-product-note-row">
        <textarea
          id={`product-note-${productId}`}
          className="pcms-textarea pcms-product-note-input"
          style={serif}
          value={note}
          maxLength={4000}
          disabled={loading}
          placeholder={loading ? "Chargement…" : "Ajouter une note privée sur ce miel…"}
          onChange={(event) => { setNote(event.target.value); setMessage(""); }}
        />
        <button type="button" className="pcms-btn" style={serif} disabled={loading || saving || note === savedNote} onClick={saveNote}>
          {saving ? "Enregistrement…" : "Enregistrer la note"}
        </button>
      </div>
      {message && <p className={message === "Note enregistrée." ? "pcms-notice" : "pcms-error"} style={{ ...serif, margin: "6px 0 0" }}>{message}</p>}
    </div>
  );
}

export default function ProductList({ products, onView, onEdit, onDelete }: Props) {
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [codeCounts, setCodeCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    Promise.all(products.map(async (product) => {
      const response = await fetch(`/api/admin/products/${product.id}/access-codes`);
      if (!response.ok) return [product.id, 0] as const;
      const data = await response.json();
      return [product.id, Array.isArray(data.grants) ? data.grants.length : 0] as const;
    })).then((entries) => {
      if (active) setCodeCounts(Object.fromEntries(entries));
    });
    return () => { active = false; };
  }, [products]);

  if (products.length === 0) {
    return <p style={serif}>Aucune fiche produit pour l&apos;instant.</p>;
  }

  return (
    <>
      {products.map((product) => (
        <div key={product.id} className="pcms-item">
          <div className="pcms-item-line">
            <span className="pcms-item-text" style={serif}>
              {product.identification.commercialName || "(sans nom)"}{" "}
              <span className="pcms-item-sub">
                {product.identification.productType || product.details.family} — {STATUS_LABEL[product.identification.status]}
              </span>
            </span>
            <div className="pcms-actions">
              <button type="button" className="pcms-btn" style={serif} onClick={() => onView(product)}>Voir</button>
              <button type="button" className="pcms-btn" style={serif} onClick={() => onEdit(product)}>Modifier</button>
              <button
                type="button" className="pcms-btn" style={serif}
                onClick={() => setLinkingId(linkingId === product.id ? null : product.id)}
              >
                {(codeCounts[product.id] ?? 0) > 0 ? "Voir les codes d’accès" : "Lier avec un code d’accès"}
              </button>
              <button type="button" className="pcms-btn pcms-btn-danger" style={serif} onClick={() => onDelete(product.id)}>Supprimer</button>
            </div>
          </div>

          {linkingId === product.id && (
            <AccessCodeManager
              productId={product.id}
              productName={product.identification.commercialName || "Produit Maya l'abdel®"}
              onCountChange={(count) => setCodeCounts((current) => current[product.id] === count ? current : { ...current, [product.id]: count })}
            />
          )}
          <ProductNoteEditor productId={product.id} />
        </div>
      ))}
    </>
  );
}
