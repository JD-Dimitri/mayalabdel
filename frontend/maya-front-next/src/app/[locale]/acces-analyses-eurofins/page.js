"use client";

import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import withBrand from "@/components/ui/withBrand";
import UsedCodeNotice from "@/components/UsedCodeNotice";
import ClientCodeHelp from "@/components/ClientCodeHelp";

// Choix de la récolte quand un même code produit existe dans plusieurs récoltes.
const CHOICE_TEXT = {
  fr: { ask: "Ce code existe dans plusieurs récoltes : choisissez celle de votre bocal.", year: "Année", harvest: (n) => (n === 1 ? "1re récolte" : `${n}e récolte`) },
  en: { ask: "This code exists in several harvests: choose the one on your jar.", year: "Year", harvest: (n) => `Harvest no. ${n}` },
  ar: { ask: "هذا الرمز موجود في عدة حصادات: اختر حصاد برطمانك.", year: "السنة", harvest: (n) => `الحصاد رقم ${n}` },
  zh: { ask: "此编号存在于多次采收中：请选择您这瓶蜂蜜的采收。", year: "年份", harvest: (n) => `第${n}次采收` },
  ja: { ask: "このコードは複数の採蜜に存在します。お手元の瓶の採蜜を選んでください。", year: "年", harvest: (n) => `第${n}採蜜` },
  ko: { ask: "이 코드는 여러 수확에 존재합니다. 병에 해당하는 수확을 선택하세요.", year: "연도", harvest: (n) => `제${n} 수확` },
};

const REASON_KEY = {
  not_found: "notFound",
  blocked: "blocked",
  already_used: "alreadyUsed",
  no_document: "noDocument",
  inactive: "notFound",
  too_many: "tooMany",
};

// Parcours en 2 étapes (voir src/cms/services/accessCodeService.ts) :
//  1) code fiche (ancien format CMS) -> affiche la fiche descriptive du
//     produit (provenance, présentation) via /api/eurofins/verify ;
//  2) depuis cette fiche, bouton "Accéder au document Eurofins" -> demande
//     le code document (alphanumérique) -> débloque les documents via
//     /api/eurofins/verify-document. Les deux codes sont remis ensemble au
//     client mais consommés indépendamment.
export default function AccesAnalysesEurofinsPage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.analysesEurofins || translations.fr.analysesEurofins;
  const isRtl = currentLang === "ar";

  const [code, setCode] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | fiche | refused | error
  const [reason, setReason] = useState(null);
  const [fiche, setFiche] = useState(null);
  // Parcours « code client » (module /gestion) : produits + analyses autorisés.
  const [client, setClient] = useState(null);

  const [documentCode, setDocumentCode] = useState("");
  const [docStatus, setDocStatus] = useState("idle"); // idle | form | loading | found | refused | error
  const [docReason, setDocReason] = useState(null);
  const [documents, setDocuments] = useState([]);

  const [choices, setChoices] = useState(null);

  async function handleSubmit(event, choice = null) {
    event?.preventDefault();
    if (!code.trim()) return;

    setStatus("loading");
    try {
      const res = await fetch("/api/eurofins/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, choice }),
      });

      if (res.status === 429) {
        setStatus("refused");
        setReason("too_many");
        return;
      }
      if (!res.ok && res.status !== 200) {
        setStatus("error");
        return;
      }

      const data = await res.json();
      if (!data.ok) {
        setStatus("refused");
        setReason(data.reason || "not_found");
        return;
      }

      if (data.kind === "choice") {
        setChoices(data.choices || []);
        setStatus("idle");
        return;
      }
      setChoices(null);
      if (data.kind === "verify") {
        // V5.1 : double vérification e-mail + SMS dans l'espace client. Le code saisi est transmis par
        // le stockage de session de l'onglet (jamais dans l'adresse) pour éviter une nouvelle saisie.
        try { sessionStorage.setItem("maya-client-code", code.trim()); } catch {}
        window.location.assign(`${currentLang && currentLang !== "fr" ? `/${currentLang}` : ""}${data.redirect}`);
        return;
      }
      if (data.kind === "client") {
        // Accès Eurofins = espace client complet (même session, sans ressaisie du code).
        if (data.redirect) {
          window.location.assign(`${currentLang && currentLang !== "fr" ? `/${currentLang}` : ""}${data.redirect}`);
          return;
        }
        setClient({ products: data.products || [], documents: data.documents || [] });
        setStatus("client");
        return;
      }
      setFiche(data.fiche);
      setStatus("fiche");
    } catch {
      setStatus("error");
    }
  }

  async function handleDocumentSubmit(event) {
    event.preventDefault();
    if (!documentCode.trim()) return;

    setDocStatus("loading");
    try {
      const res = await fetch("/api/eurofins/verify-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ficheCode: code, documentCode }),
      });

      if (!res.ok && res.status !== 200) {
        setDocStatus("error");
        return;
      }

      const data = await res.json();
      if (!data.ok) {
        setDocStatus("refused");
        setDocReason(data.reason || "not_found");
        return;
      }

      setDocuments(data.documents || []);
      setDocStatus("found");
    } catch {
      setDocStatus("error");
    }
  }

  return (
    <>
      <style>{`
        .ae {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: #fff;
          text-align: center;
          padding: 0 28px 72px;
        }

        .ae-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #f5f0e8;
          margin: 0 0 40px;
          line-height: 1.1;
        }

        .ae-intro {
          max-width: 480px;
          margin: 0 auto 48px;
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }

        .ae-form {
          max-width: 240px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .ae-label {
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: rgba(217, 163, 95, 0.75);
        }

        .ae-input {
          width: 100%;
          background: transparent;
          border: 1px solid rgba(217, 163, 95, 0.35);
          border-radius: 4px;
          padding: 6px 8px;
          font-family: inherit;
          font-size: 15px;
          letter-spacing: 0.05em;
          color: #f5f0e8;
          text-align: center;
          outline: none;
          transition: border-color 0.3s;
        }
        .ae-input:focus {
          border-color: rgba(217, 163, 95, 0.85);
        }

        .ae-btn {
          display: inline-block;
          border: 1.5px solid rgba(217, 163, 95, 0.7);
          border-radius: 9999px;
          padding: 3.75px 12.75px;
          font-size: 9px;
          font-style: italic;
          letter-spacing: 0.06em;
          color: #d9a35f;
          background: transparent;
          cursor: pointer;
          font-family: inherit;
          transition: border-color 0.4s, color 0.4s;
          margin: 4px auto 0;
        }
        .ae-submit-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          margin-top: 4px;
        }
        .ae-submit-row .ae-btn { margin: 0; }
        .ae-submit-spacer { width: 44px; flex: 0 0 44px; }
        .ae-submit-row .cch-panel { flex: 0 0 100%; }
        .ae-btn:hover:not(:disabled) {
          border-color: #d9a35f;
          color: #fff;
        }
        .ae-btn:disabled {
          opacity: 0.5;
          cursor: default;
        }

        .ae-message {
          margin-top: 24px;
          font-size: 13px;
          letter-spacing: 0.04em;
          color: rgba(255, 255, 255, 0.6);
        }
        .ae-message.error {
          color: rgba(217, 130, 95, 0.85);
        }

        .ae-fiche {
          margin-top: 40px;
          max-width: 420px;
          margin-left: auto;
          margin-right: auto;
          text-align: left;
        }
        .ae-fiche-name {
          font-size: 20px;
          text-align: center;
          color: #f5f0e8;
          margin-bottom: 4px;
        }
        .ae-fiche-scientific {
          font-size: 14px;
          font-style: italic;
          text-align: center;
          color: rgba(217, 163, 95, 0.85);
          margin-bottom: 24px;
        }
        .ae-fiche-row {
          padding: 10px 0;
          border-top: 1px solid rgba(217, 163, 95, 0.15);
          font-size: 14px;
          color: rgba(248, 244, 236, 0.85);
        }
        .ae-fiche-row strong {
          color: rgba(217, 163, 95, 0.85);
          font-weight: 400;
          text-transform: uppercase;
          font-size: 11px;
          letter-spacing: 0.1em;
          display: block;
          margin-bottom: 4px;
        }

        .ae-results {
          margin-top: 40px;
          max-width: 360px;
          margin-left: auto;
          margin-right: auto;
          text-align: left;
        }
        .ae-results-title {
          font-size: 11px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: rgba(217, 163, 95, 0.75);
          text-align: center;
          margin-bottom: 18px;
        }
        .ae-doc {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 0;
          border-top: 1px solid rgba(217, 163, 95, 0.15);
          font-size: 14px;
          color: rgba(248, 244, 236, 0.85);
        }
        .ae-doc-link {
          color: #d9a35f;
          text-decoration: none;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          font-size: 11px;
          border-bottom: 1px solid rgba(217, 163, 95, 0.4);
          transition: color 0.3s, border-color 0.3s;
        }
        .ae-doc-link:hover {
          color: #fff;
          border-color: #fff;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .ae-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .ae-intro {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }
        :lang(zh) .ae-label {
          font-size: 10.31px;
        }
        :lang(zh) .ae-input {
          font-size: 14.06px;
        }
        :lang(zh) .ae-btn {
          font-size: 8.44px;
        }
        :lang(zh) .ae-message {
          font-size: 12.19px;
        }
        :lang(zh) .ae-results-title {
          font-size: 10.31px;
        }
        :lang(zh) .ae-doc {
          font-size: 13.13px;
        }
        :lang(zh) .ae-doc-link {
          font-size: 10.31px;
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .ae-title, :lang(ja) .ae-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .ae-intro, :lang(ja) .ae-intro {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
        :lang(ko) .ae-label, :lang(ja) .ae-label {
          font-size: 9.74px;
        }
        :lang(ko) .ae-input, :lang(ja) .ae-input {
          font-size: 13.28px;
        }
        :lang(ko) .ae-btn, :lang(ja) .ae-btn {
          font-size: 7.97px;
        }
        :lang(ko) .ae-message, :lang(ja) .ae-message {
          font-size: 11.51px;
        }
        :lang(ko) .ae-results-title, :lang(ja) .ae-results-title {
          font-size: 9.74px;
        }
        :lang(ko) .ae-doc, :lang(ja) .ae-doc {
          font-size: 12.4px;
        }
        :lang(ko) .ae-doc-link, :lang(ja) .ae-doc-link {
          font-size: 9.74px;
        }
      `}</style>

      <section className="ae" dir={isRtl ? "rtl" : "ltr"}>
        <h1 className="ae-title">{t.title}</h1>

        <p className="ae-intro">
          {t.intro.map((line, i) => (
            <span key={i}>
              {withBrand(line)}
              {i < t.intro.length - 1 && <br />}
            </span>
          ))}
        </p>

        {status === "client" && client && (
          <div className="ae-fiche">
            {client.products.map((p, i) => (
              <div key={i} style={{ marginBottom: "24px" }}>
                <p className="ae-fiche-name">{p.variety}</p>
                {p.scientificName && <p className="ae-fiche-scientific">{p.scientificName}</p>}
                {(p.year || p.harvestNumber) && (
                  <div className="ae-fiche-row">
                    <strong>{t.clientHarvest}</strong>
                    {[p.year, p.harvestNumber ? `n° ${p.harvestNumber}` : "", p.harvestDate].filter(Boolean).join(" · ")}
                  </div>
                )}
                {p.references.length > 0 && (
                  <div className="ae-fiche-row" dir="ltr">
                    <strong>{t.clientReferences}</strong>
                    {p.references.join(", ")}{p.referenceCount > p.references.length ? ` … (${p.referenceCount})` : ""}
                  </div>
                )}
              </div>
            ))}
            <div className="ae-results" style={{ marginTop: "16px" }}>
              <p className="ae-results-title">{t.resultsTitle}</p>
              {client.documents.length === 0 && <p className="ae-message">{t.noDocument}</p>}
              {client.documents.map((doc, i) => (
                <div className="ae-doc" key={i}>
                  <span>{doc.label}</span>
                  <span style={{ display: "flex", gap: "12px" }}>
                    <a className="ae-doc-link" href={doc.url} target="_blank" rel="noopener noreferrer">{t.viewDoc}</a>
                    {doc.downloadUrl && <a className="ae-doc-link" href={doc.downloadUrl}>{t.downloadDoc}</a>}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {status !== "fiche" && status !== "client" && (
          <form className="ae-form" onSubmit={handleSubmit}>
            <label className="ae-label" htmlFor="fiche-code">
              {t.codeLabel}
            </label>
            <input
              id="fiche-code"
              className="ae-input"
              type="text"
              value={code}
              onChange={(e) => { setCode(e.target.value); setChoices(null); if (status === "refused") setStatus("idle"); }}
              placeholder={t.codePlaceholder}
              autoComplete="off"
            />
            {/* V5.2 : « ? » d'assistance très discret, aligné à droite du bouton (le bouton reste centré). */}
            <div className="ae-submit-row">
              <span className="ae-submit-spacer" aria-hidden="true" />
              <button type="submit" className="ae-btn" disabled={status === "loading"}>
                {status === "loading" ? t.loading : t.submitBtn}
              </button>
              <ClientCodeHelp lang={currentLang} />
            </div>
          </form>
        )}

        {status === "refused" && (reason === "already_used" || reason === "expired") && <UsedCodeNotice code={code} lang={currentLang} expired={reason === "expired"} />}
        {status === "refused" && reason !== "already_used" && reason !== "expired" && (
          <p className="ae-message error">{t[REASON_KEY[reason] || "notFound"]}</p>
        )}
        {choices && status !== "fiche" && status !== "client" && (() => {
          const ct = CHOICE_TEXT[currentLang] || CHOICE_TEXT.fr;
          return (
            <div className="ae-message" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <span>{ct.ask}</span>
              {choices.map((c) => (
                <button key={c.choice} type="button" className="ae-btn" onClick={() => handleSubmit(null, c.choice)}>
                  {c.variety} · {ct.year} {c.year}{c.harvestNumber ? ` · ${ct.harvest(c.harvestNumber)}` : ""}
                </button>
              ))}
            </div>
          );
        })()}
        {status === "error" && <p className="ae-message error">{t.error}</p>}

        {status === "fiche" && fiche && (
          <>
            <div className="ae-fiche">
              <p className="ae-fiche-name">{fiche.commercialName}</p>
              {/* Nom scientifique : nomenclature latine, jamais traduite —
                  affiché tel quel quelle que soit la langue courante. */}
              {fiche.scientificName && <p className="ae-fiche-scientific">{fiche.scientificName}</p>}

              {fiche.summary && (
                <div className="ae-fiche-row">
                  <strong>{t.resultsTitle}</strong>
                  {fiche.summary}
                </div>
              )}
              {fiche.detailedPresentation && <div className="ae-fiche-row">{fiche.detailedPresentation}</div>}
              {(fiche.origin || fiche.harvestLocation || fiche.zone) && (
                <div className="ae-fiche-row">
                  {[fiche.origin, fiche.harvestLocation, fiche.zone, fiche.commune, fiche.country]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
              {fiche.provenanceDescription && <div className="ae-fiche-row">{fiche.provenanceDescription}</div>}
              {fiche.notes && <div className="ae-fiche-row">{fiche.notes}</div>}
              {fiche.advice && <div className="ae-fiche-row">{fiche.advice}</div>}
            </div>

            {docStatus === "idle" && (
              <button type="button" className="ae-btn" style={{ marginTop: "32px" }} onClick={() => setDocStatus("form")}>
                {t.documentBtn}
              </button>
            )}

            {docStatus !== "idle" && docStatus !== "found" && (
              <form className="ae-form" style={{ marginTop: "32px" }} onSubmit={handleDocumentSubmit}>
                <label className="ae-label" htmlFor="document-code">
                  {t.documentCodeLabel}
                </label>
                <input
                  id="document-code"
                  className="ae-input"
                  type="text"
                  value={documentCode}
                  onChange={(e) => setDocumentCode(e.target.value)}
                  placeholder={t.documentCodePlaceholder}
                  autoComplete="off"
                />
                <button type="submit" className="ae-btn" disabled={docStatus === "loading"}>
                  {docStatus === "loading" ? t.loading : t.documentBtn}
                </button>
              </form>
            )}

            {docStatus === "refused" && (docReason === "already_used" || docReason === "expired") && <UsedCodeNotice code={documentCode} lang={currentLang} expired={docReason === "expired"} />}
            {docStatus === "refused" && docReason !== "already_used" && docReason !== "expired" && (
              <p className="ae-message error">{t[REASON_KEY[docReason] || "notFound"]}</p>
            )}
            {docStatus === "error" && <p className="ae-message error">{t.error}</p>}

            {docStatus === "found" && (
              <div className="ae-results">
                <p className="ae-results-title">{t.resultsTitle}</p>
                {documents.map((doc, i) => (
                  <div className="ae-doc" key={i}>
                    <span>{doc.label}</span>
                    <a
                      className="ae-doc-link"
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {t.viewDoc}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
