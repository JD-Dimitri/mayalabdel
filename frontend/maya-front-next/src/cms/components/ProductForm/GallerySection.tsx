"use client";

import { useState } from "react";
import type { ProductGallery } from "@/cms/types/product";
import { serif } from "./formStyles";

interface Props {
  productId: string | null;
  value: ProductGallery;
  onUploaded: (gallery: ProductGallery) => void;
}

export default function GallerySection({ productId, value, onUploaded }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function upload(slot: "mainImage" | "gallery" | "photographs", file: File) {
    if (!productId) return;
    setBusy(slot);
    setError("");
    try {
      const form = new FormData();
      form.set("kind", "image");
      form.set("slot", slot);
      form.set("file", file);
      const res = await fetch(`/api/admin/products/${productId}/upload`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l'envoi");
      onUploaded(data.product.gallery);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setBusy(null);
    }
  }

  if (!productId) {
    return <p className="pcms-hint" style={serif}>Enregistrez d&apos;abord la fiche pour pouvoir y ajouter des images.</p>;
  }

  return (
    <div className="pcms-form-grid">
      {error && <p className="pcms-error" style={serif}>{error}</p>}

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>Image principale</label>
        {value.mainImage ? <img src={value.mainImage.url} alt="" style={{ width: 80, height: 80, objectFit: "cover" }} /> : null}
        <input
          className="pcms-input" style={serif} type="file" accept="image/*"
          disabled={busy === "mainImage"}
          onChange={(e) => e.target.files?.[0] && upload("mainImage", e.target.files[0])}
        />
      </div>

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>Galerie ({value.gallery.length})</label>
        <input
          className="pcms-input" style={serif} type="file" accept="image/*"
          disabled={busy === "gallery"}
          onChange={(e) => e.target.files?.[0] && upload("gallery", e.target.files[0])}
        />
      </div>

      <div className="pcms-field">
        <label className="pcms-label" style={serif}>Photographies ({value.photographs.length})</label>
        <input
          className="pcms-input" style={serif} type="file" accept="image/*"
          disabled={busy === "photographs"}
          onChange={(e) => e.target.files?.[0] && upload("photographs", e.target.files[0])}
        />
      </div>
    </div>
  );
}
