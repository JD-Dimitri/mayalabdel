"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/cms/types/product";
import { serif, pcmsStyleSheet } from "@/cms/components/ProductForm/formStyles";
import ProductForm from "@/cms/components/ProductForm/ProductForm";
import ProductList from "@/cms/components/ProductList";
import ProductViewModal from "@/cms/components/ProductViewModal";

type View = "list" | "form";
type BulkAction = "reset_codes" | "delete_all";
type Counts = { productCount: number; codeCount: number };

const LOAD_ERROR = "Impossible de charger les fiches produits.";

async function fetchProducts(): Promise<Product[]> {
  const res = await fetch("/api/admin/products");
  const data = await res.json();
  return data.products || [];
}

// CMS Produits — remplace l'ancien EurofinsGestion.jsx (codes clients/
// prospects/produit simple, supprimés). Une fiche produit complète (7
// sections, voir src/cms/types/product.ts) est désormais la source unique
// d'information ; les documents Eurofins/certificats vivent dans sa section
// "Documents" et sont débloqués via les codes d'accès générés par
// AccessCodeManager (voir /acces-analyses-eurofins pour le parcours public).
export default function ProduitsGestion() {
  const [products, setProducts] = useState<Product[]>([]);
  const [view, setView] = useState<View>("list");
  const [editing, setEditing] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<Product | null>(null);
  const [bulkAction, setBulkAction] = useState<BulkAction | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      setProducts(await fetchProducts());
    } catch {
      setError(LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }

  // Premier chargement : l'état initial est déjà « chargement » ; une réponse arrivée après
  // la fermeture de l'écran est ignorée.
  useEffect(() => {
    let live = true;
    fetchProducts()
      .then((list) => { if (live) setProducts(list); })
      .catch(() => { if (live) setError(LOAD_ERROR); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  async function handleDelete(id: string) {
    setError("");
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la suppression");
      await loadProducts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    }
  }

  async function openBulkAction(action: BulkAction) {
    setError("");
    setNotice("");
    setConfirmation("");
    setBulkLoading(true);
    try {
      const response = await fetch("/api/admin/products/bulk");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Impossible d’obtenir le décompte.");
      setCounts(data);
      setBulkAction(action);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Erreur inconnue");
    } finally {
      setBulkLoading(false);
    }
  }

  async function confirmBulkAction() {
    if (!bulkAction || !counts) return;
    setBulkLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: bulkAction, confirmation, ...counts }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "L’opération a échoué.");
      setNotice(bulkAction === "reset_codes"
        ? `${data.resetCodeCount} codes ont été remis à l’état disponible.`
        : `${data.deletedProductCount} fiches et ${data.deletedCodeCount} codes ont été supprimés. Les PDF privés ont été conservés.`);
      setBulkAction(null);
      setCounts(null);
      setConfirmation("");
      await loadProducts();
    } catch (bulkError) {
      setError(bulkError instanceof Error ? bulkError.message : "Erreur inconnue");
    } finally {
      setBulkLoading(false);
    }
  }

  if (loading) {
    return <p style={{ ...serif, color: "rgba(255,255,255,0.4)", textAlign: "center", fontSize: "20px" }}>Chargement…</p>;
  }

  return (
    <div className="pcms-container">
      <style>{pcmsStyleSheet}</style>

      {error && <p className="pcms-error" style={serif}>{error}</p>}
      {notice && <p className="pcms-notice" style={serif}>{notice}</p>}

      {view === "list" && (
        <section className="pcms-panel">
          <div className="pcms-item-line" style={{ marginBottom: "20px" }}>
            <p className="pcms-panel-title" style={serif}>Produits ({products.length})</p>
            <div className="pcms-actions">
              <button type="button" className="pcms-btn" style={serif} disabled={bulkLoading} onClick={() => openBulkAction("reset_codes")}>Tout réinitialiser</button>
              <button type="button" className="pcms-btn pcms-btn-danger" style={serif} disabled={bulkLoading} onClick={() => openBulkAction("delete_all")}>Tout supprimer</button>
              <button type="button" className="pcms-btn pcms-btn-primary" style={serif} onClick={() => { setEditing(null); setView("form"); }}>+ Nouvelle fiche</button>
            </div>
          </div>
          <ProductList products={products} onView={setViewing} onEdit={(p) => { setEditing(p); setView("form"); }} onDelete={handleDelete} />
        </section>
      )}

      {view === "form" && (
        <ProductForm
          initialProduct={editing}
          // Reste sur le formulaire après l'enregistrement (au lieu de
          // revenir à la liste) : le premier "Enregistrer" crée la fiche en
          // brouillon et débloque aussitôt l'upload des sections Documents/
          // Galerie (qui exigent un id de fiche existant) — repartir en
          // liste obligerait à rouvrir la fiche via "Modifier" pour y
          // accéder. `editing` est mis à jour pour refléter l'id obtenu.
          onSaved={async (product) => { await loadProducts(); setEditing(product); }}
          onCancel={() => setView("list")}
        />
      )}

      {viewing && <ProductViewModal product={viewing} onClose={() => setViewing(null)} />}

      {bulkAction && counts && (
        <div className="pcms-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !bulkLoading) setBulkAction(null); }}>
          <section className="pcms-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="bulk-title">
            <p id="bulk-title" className="pcms-panel-title" style={serif}>
              {bulkAction === "reset_codes" ? "Tout réinitialiser" : "Tout supprimer"}
            </p>
            <p className="pcms-confirm-count" style={serif}>
              {counts.productCount} fiche{counts.productCount > 1 ? "s" : ""} produit · {counts.codeCount} code{counts.codeCount > 1 ? "s" : ""} d’accès
            </p>
            <p style={serif}>
              {bulkAction === "reset_codes"
                ? "Tous les codes produit et Eurofins seront remis à l’état disponible. Les fiches resteront intactes."
                : "Toutes les fiches et tous les codes seront supprimés. Les PDF privés seront conservés."}
            </p>
            <label className="pcms-field" style={serif}>
              <span className="pcms-label">Saisissez « {bulkAction === "reset_codes" ? "TOUT REINITIALISER" : "TOUT SUPPRIMER"} » pour confirmer</span>
              <input className="pcms-input" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoFocus />
            </label>
            <div className="pcms-actions">
              <button type="button" className="pcms-btn" style={serif} disabled={bulkLoading} onClick={() => setBulkAction(null)}>Annuler</button>
              <button type="button" className={`pcms-btn ${bulkAction === "delete_all" ? "pcms-btn-danger" : "pcms-btn-primary"}`} style={serif} disabled={bulkLoading || confirmation !== (bulkAction === "reset_codes" ? "TOUT REINITIALISER" : "TOUT SUPPRIMER")} onClick={confirmBulkAction}>
                {bulkLoading ? "Traitement…" : "Confirmer"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
