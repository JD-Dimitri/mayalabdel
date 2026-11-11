"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AccessGrant } from "@/cms/types/accessCode";
import { serif } from "./ProductForm/formStyles";

interface Props {
  productId: string;
  productName: string;
  onCountChange?: (count: number) => void;
}

const MAIL_LANGUAGES = [
  { value: "fr", label: "🇫🇷 Français" },
  { value: "en", label: "🇬🇧 English" },
  { value: "ja", label: "🇯🇵 日本語" },
  { value: "zh", label: "🇨🇳 中文" },
  { value: "ar", label: "🇸🇦 العربية" },
  { value: "ko", label: "🇰🇷 한국어" },
] as const;

function Badge({ used, usedLabel, availableLabel }: { used: boolean; usedLabel: string; availableLabel: string }) {
  return (
    <span
      className="pcms-badge"
      style={{
        ...serif,
        borderColor: used ? "rgba(192,57,43,0.5)" : "rgba(217,163,95,0.5)",
        color: used ? "rgba(239,154,154,0.85)" : "#f4c77c",
      }}
    >
      {used ? usedLabel : availableLabel}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="pcms-btn"
      style={{ ...serif, fontSize: "13px", padding: "4px 10px" }}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? "Copié !" : "Copier"}
    </button>
  );
}

// Panneau "Lier avec un code d'accès" — génère des grants (code fiche +
// code document, voir src/cms/types/accessCode.ts) pour la fiche produit
// courante. Les deux codes d'un même grant sont donnés ensemble au client
// mais ouvrent deux portes différentes : le code fiche (format numéroté)
// donne accès à la fiche descriptive sur /acces-analyses-eurofins, le code
// document (alphanumérique) débloque ensuite le PDF Eurofins associé.
export default function AccessCodeManager({ productId, productName, onCountChange }: Props) {
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [count, setCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mailGrant, setMailGrant] = useState<AccessGrant | null>(null);
  const [mailAddress, setMailAddress] = useState("");
  const [mailLanguage, setMailLanguage] = useState("fr");
  const [mailStatus, setMailStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [mailError, setMailError] = useState("");
  const [deletingGrantId, setDeletingGrantId] = useState<string | null>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCountChangeRef = useRef(onCountChange);

  useEffect(() => {
    onCountChangeRef.current = onCountChange;
  }, [onCountChange]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}/access-codes`);
      const data = await res.json();
      const nextGrants = data.grants || [];
      setGrants(nextGrants);
      onCountChangeRef.current?.(nextGrants.length);
    } catch {
      setError("Impossible de charger les codes d'accès.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Chargement initial lié à l'identifiant produit : la fonction gère elle-même
    // les états de chargement et d'erreur de cette ressource externe.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  useEffect(() => {
    if (!isModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    const openButton = openButtonRef.current;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsModalOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      openButton?.focus();
    };
  }, [isModalOpen]);

  function openMailModal(grant: AccessGrant) {
    setMailGrant(grant);
    setMailAddress("");
    setMailLanguage("fr");
    setMailStatus("idle");
    setMailError("");
  }

  async function sendCodes(event: FormEvent) {
    event.preventDefault();
    if (!mailGrant || !mailAddress.trim()) return;
    setMailStatus("sending");
    setMailError("");
    try {
      const res = await fetch(`/api/admin/products/${productId}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "codes", grantId: mailGrant.id, email: mailAddress, lang: mailLanguage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de l’envoi");
      setMailStatus("sent");
    } catch (sendError) {
      setMailStatus("idle");
      setMailError(sendError instanceof Error ? sendError.message : "Erreur inconnue");
    }
  }

  async function handleGenerate(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const res = await fetch(`/api/admin/products/${productId}/access-codes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la génération");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    }
  }

  async function handleDelete(grant: AccessGrant) {
    const confirmed = window.confirm(
      `Supprimer définitivement la paire ${grant.ficheCode} / ${grant.documentCode} ?`
    );
    if (!confirmed) return;

    setDeletingGrantId(grant.id);
    setError("");
    try {
      const res = await fetch(
        `/api/admin/products/${productId}/access-codes?grantId=${encodeURIComponent(grant.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la suppression");

      const nextGrants = grants.filter((item) => item.id !== grant.id);
      setGrants(nextGrants);
      onCountChangeRef.current?.(nextGrants.length);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Erreur inconnue");
    } finally {
      setDeletingGrantId(null);
    }
  }

  return (
    <div className="pcms-panel" style={{ marginTop: "16px" }}>
      <p className="pcms-section-title" style={serif}>Codes d&apos;accès ({grants.length})</p>
      {error && <p className="pcms-error" style={serif}>{error}</p>}

      <form onSubmit={handleGenerate} className="pcms-actions" style={{ marginBottom: "18px" }}>
        <label className="pcms-label" style={{ ...serif, alignSelf: "center" }}>Nombre de codes ACCES à générer</label>
        <input
          type="number" min={1} max={500} value={count}
          className="pcms-input" style={{ ...serif, width: "90px" }}
          onChange={(e) => setCount(Number(e.target.value))}
        />
        <button type="submit" className="pcms-btn pcms-btn-primary" style={serif}>Générer</button>
      </form>

      <button
        ref={openButtonRef}
        type="button"
        className="pcms-btn"
        style={serif}
        disabled={loading}
        onClick={() => setIsModalOpen(true)}
      >
        {loading ? "Chargement…" : `Afficher les codes (${grants.length})`}
      </button>

      {isModalOpen && (
        <div
          className="pcms-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsModalOpen(false);
          }}
        >
          <section className="pcms-modal" role="dialog" aria-modal="true" aria-labelledby="access-codes-title">
            <div className="pcms-modal-head">
              <div>
                <p id="access-codes-title" className="pcms-panel-title" style={{ ...serif, margin: 0 }}>
                  Codes d&apos;accès ({grants.length})
                </p>
                <p className="pcms-hint" style={serif}>{productName}</p>
                {/* Ouvre le parcours public dans un onglet separe : l'admin peut
                    verifier qu'un code fonctionne reellement sans quitter la
                    modale ni perdre la liste affichee. */}
                <a
                  className="pcms-btn"
                  style={{ ...serif, marginTop: "10px", display: "inline-block", textDecoration: "none" }}
                  href="/acces-analyses-eurofins"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Tester les codes ↗
                </a>
              </div>
              <button ref={closeButtonRef} type="button" className="pcms-modal-close" style={serif} onClick={() => setIsModalOpen(false)} aria-label="Fermer la fenêtre">×</button>
            </div>

            <div className="pcms-code-scroll">
              {grants.length === 0 ? (
                <p style={serif}>Aucun code généré.</p>
              ) : grants.map((grant) => (
                <article key={grant.id} className="pcms-code-row">
                  <div className="pcms-code-details">
                    <div className="pcms-code-field">
                      <span className="pcms-code-label" style={serif}>Code produit</span>
                      <span className="pcms-code-pill">{grant.ficheCode}</span>
                      <CopyButton text={grant.ficheCode} />
                      <Badge used={grant.ficheCodeStatus === "used"} usedLabel="Utilisé" availableLabel="Disponible" />
                    </div>
                    <div className="pcms-code-field">
                      <span className="pcms-code-label" style={serif}>Code de validation Eurofins</span>
                      <span className="pcms-code-pill">{grant.documentCode}</span>
                      <CopyButton text={grant.documentCode} />
                      <Badge used={grant.documentCodeStatus === "used"} usedLabel="Utilisé" availableLabel="Disponible" />
                    </div>
                  </div>
                  <div className="pcms-code-actions">
                    <button type="button" className="pcms-btn pcms-mail-btn" style={serif} onClick={() => openMailModal(grant)}>
                      Envoyer par mail
                    </button>
                    <button
                      type="button"
                      className="pcms-btn pcms-btn-danger pcms-delete-code-btn"
                      style={serif}
                      disabled={deletingGrantId === grant.id}
                      onClick={() => handleDelete(grant)}
                    >
                      {deletingGrantId === grant.id ? "Suppression…" : "Supprimer"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {mailGrant && (
        <div className="pcms-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMailGrant(null); }}>
          <section className="pcms-mail-modal" role="dialog" aria-modal="true" aria-labelledby="codes-mail-title">
            <div className="pcms-modal-head">
              <div>
                <p id="codes-mail-title" className="pcms-panel-title" style={{ ...serif, margin: 0 }}>Envoyer les codes</p>
                <p className="pcms-hint" style={serif}>{productName} · {mailGrant.ficheCode}</p>
              </div>
              <button type="button" className="pcms-modal-close" style={serif} onClick={() => setMailGrant(null)} aria-label="Fermer la fenêtre">×</button>
            </div>
            <form className="pcms-mail-form" onSubmit={sendCodes}>
              <label className="pcms-field" style={serif}>
                <span className="pcms-label">Adresse e-mail du destinataire</span>
                <input className="pcms-input" type="email" required autoFocus value={mailAddress} onChange={(event) => setMailAddress(event.target.value)} placeholder="client@exemple.com" />
              </label>
              <fieldset className="pcms-mail-languages">
                <legend className="pcms-label" style={serif}>Langue du message</legend>
                <div className="pcms-mail-language-row">
                  {MAIL_LANGUAGES.map((language) => (
                    <button key={language.value} type="button" className={`pcms-mail-language${mailLanguage === language.value ? " is-active" : ""}`} style={serif} onClick={() => setMailLanguage(language.value)}>
                      {language.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="pcms-mail-preview" style={serif}>
                <span>Code client : <strong>{mailGrant.ficheCode}</strong></span>
                <span>Code de validation Eurofins : <strong>{mailGrant.documentCode}</strong></span>
              </div>
              {mailError && <p className="pcms-error" style={serif}>{mailError}</p>}
              {mailStatus === "sent" && <p className="pcms-notice" style={serif}>E-mail envoyé avec succès.</p>}
              <div className="pcms-actions">
                <button type="submit" className="pcms-btn pcms-btn-primary" style={serif} disabled={mailStatus === "sending" || mailStatus === "sent"}>
                  {mailStatus === "sending" ? "Envoi en cours…" : mailStatus === "sent" ? "E-mail envoyé" : "Envoyer"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
