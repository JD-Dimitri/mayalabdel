"use client";

import { useMemo, useState } from "react";
import { parseRecipients } from "@/lib/recipients";

const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

const TRANSLATE_LANGS = [
  { code: "fr", flag: "🇫🇷", name: "Français" },
  { code: "en", flag: "🇬🇧", name: "English" },
  { code: "ja", flag: "🇯🇵", name: "日本語" },
  { code: "zh", flag: "🇨🇳", name: "中文" },
  { code: "ar", flag: "🇸🇦", name: "العربية" },
  { code: "ko", flag: "🇰🇷", name: "한국어" },
];

export default function ReplyForm({ id, lang, langInfo, senderName, senderEmail }) {
  const [reply, setReply] = useState("");
  const [email, setEmail] = useState(senderEmail || "");
  const [targetLang, setTargetLang] = useState(lang || "fr");
  const [status, setStatus] = useState("idle"); // "idle" | "sending" | "success" | "error"
  const [errorMsg, setErrorMsg] = useState("");
  const [sentTo, setSentTo] = useState([]);
  const [failedTo, setFailedTo] = useState([]);
  const [translatedPreview, setTranslatedPreview] = useState("");
  const [translationStatus, setTranslationStatus] = useState("idle");
  const [translationError, setTranslationError] = useState("");
  const isNonFr = targetLang !== "fr";
  const targetLangInfo = TRANSLATE_LANGS.find((l) => l.code === targetLang) || langInfo;

  // Analysé à chaque frappe pour afficher le décompte et signaler une adresse
  // fautive avant l'envoi — mêmes règles que côté serveur (src/lib/recipients.js).
  const { valid, invalid } = useMemo(() => parseRecipients(email), [email]);
  const canSubmit = reply.trim() && valid.length > 0 && invalid.length === 0 &&
    (!isNonFr || (translationStatus === "success" && translatedPreview.trim()));

  async function selectTargetLanguage(code) {
    setTargetLang(code);
    setTranslationError("");

    if (code === "fr") {
      setTranslatedPreview(reply.trim());
      setTranslationStatus("success");
      return;
    }

    if (!reply.trim()) {
      setTranslatedPreview("");
      setTranslationStatus("idle");
      return;
    }

    setTranslatedPreview("");
    setTranslationStatus("loading");
    try {
      const res = await fetch("/api/admin/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: reply, targetLang: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.translatedText) throw new Error(data.error || "Traduction impossible.");
      setTranslatedPreview(data.translatedText);
      setTranslationStatus("success");
    } catch (error) {
      setTranslationStatus("error");
      setTranslationError(error.message || "Traduction impossible.");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit || status === "sending") return;
    setStatus("sending");
    setErrorMsg("");
    setFailedTo([]);

    try {
      const res = await fetch("/api/admin/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          replyText: reply,
          email,
          targetLang,
          translatedText: isNonFr ? translatedPreview : reply,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setSentTo(data.sent || valid);
        setFailedTo(data.failed || []);
        setStatus("success");
        setReply("");
      } else {
        setErrorMsg(data.error || "Erreur lors de l'envoi.");
        setStatus("error");
      }
    } catch {
      setErrorMsg("Erreur réseau.");
      setStatus("error");
    }
  }

  return (
    <div className="rmc-reply">
      {/* Responsive : les styles en ligne ne peuvent pas porter de media
          queries, d'où ce bloc styled-jsx local au composant — rien n'est
          ajouté à globals.css, aucune autre page n'est touchée. */}
      <style jsx>{`
        .rmc-reply {
          border: 1px solid rgba(217, 163, 95, 0.2);
          padding: 28px 32px;
          background: linear-gradient(160deg, #111 0%, #0e0c08 100%);
          margin-bottom: 24px;
          max-width: 100%;
          box-sizing: border-box;
          overflow-wrap: anywhere;
        }
        .rmc-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-bottom: 22px;
        }
        .rmc-langs {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .rmc-lang-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 9999px;
          font-size: 13px;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: all 0.3s;
          background: transparent;
          flex: 0 1 auto;
          min-width: 0;
          white-space: nowrap;
        }
        .rmc-actions {
          margin-top: 24px;
          display: flex;
          justify-content: flex-end;
        }
        .rmc-submit {
          padding: 12px 40px;
          border: 1px solid rgba(244, 199, 124, 0.5);
          border-radius: 9999px;
          background: rgba(217, 163, 95, 0.06);
          color: #f4c77c;
          font-size: 14px;
          font-style: italic;
          letter-spacing: 0.06em;
          transition: all 0.4s;
          max-width: 100%;
        }
        .rmc-submit:hover:not(:disabled) {
          background: rgba(217, 163, 95, 0.14);
        }
        .rmc-submit:disabled {
          opacity: 0.5;
          cursor: default;
        }

        /* Tablette */
        @media (max-width: 768px) {
          .rmc-reply {
            padding: 22px 20px;
          }
        }

        /* Mobile : le formulaire occupe toute la largeur, aucune marge
           horizontale perdue, et le bouton d'envoi passe pleine largeur pour
           rester entièrement visible même à 320 px. */
        @media (max-width: 520px) {
          .rmc-reply {
            padding: 18px 14px;
            margin-left: 0;
            margin-right: 0;
          }
          .rmc-head {
            gap: 8px;
            margin-bottom: 18px;
          }
          .rmc-langs {
            gap: 6px;
          }
          .rmc-lang-btn {
            padding: 6px 10px;
            font-size: 12px;
          }
          .rmc-actions {
            justify-content: stretch;
          }
          .rmc-submit {
            width: 100%;
            padding: 14px 16px;
          }
        }
      `}</style>

      <div className="rmc-head">
        <p style={{ ...serif, margin: 0, color: "rgba(217,163,95,0.60)", fontSize: "11px", letterSpacing: ".28em", textTransform: "uppercase", minWidth: 0 }}>
          Répondre à {senderName}
        </p>
        {isNonFr && (
          <span
            style={{
              ...serif,
              background: "rgba(217,163,95,0.08)",
              border: "1px solid rgba(217,163,95,0.28)",
              padding: "3px 12px",
              fontSize: "13px",
              letterSpacing: ".1em",
              color: "rgba(244,199,124,0.85)",
            }}
          >
            {targetLangInfo.flag}&nbsp; Traduit en {targetLangInfo.name}
          </span>
        )}
      </div>

      {status === "success" ? (
        <div>
          <p style={{ ...serif, color: "rgba(168,216,168,0.90)", fontSize: "17px", letterSpacing: ".1em", textAlign: "center", margin: "12px 0" }}>
            ✓ Réponse envoyée à {sentTo.length} destinataire{sentTo.length > 1 ? "s" : ""}
            {isNonFr ? ` et traduite en ${targetLangInfo.name}` : ""}.
          </p>
          {sentTo.length > 0 && (
            <p style={{ ...serif, color: "rgba(255,255,255,0.35)", fontSize: "13px", textAlign: "center", margin: "0 0 4px", letterSpacing: ".04em" }}>
              {sentTo.join(" · ")}
            </p>
          )}
          {failedTo.length > 0 && (
            <p style={{ ...serif, color: "#e57373", fontSize: "14px", textAlign: "center", margin: "10px 0 0" }}>
              Échec pour : {failedTo.join(" · ")}
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <label style={{ ...serif, display: "block", marginBottom: "18px" }}>
            <span style={{ display: "block", color: "rgba(217,163,95,0.55)", fontSize: "11px", letterSpacing: ".25em", textTransform: "uppercase", marginBottom: "6px" }}>
              Destinataire{valid.length > 1 ? "s" : ""}
            </span>
            {/* type="text" et non "email" : la validation native du navigateur
                rejette toute saisie contenant plusieurs adresses (et n'accepte
                pas les séparateurs ";"). La validation est faite ici, adresse
                par adresse, via parseRecipients. */}
            <input
              type="text"
              inputMode="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck="false"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="adresse@exemple.com, autre@exemple.com"
              style={{
                ...serif,
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                background: "transparent",
                border: "none",
                borderBottom: "1px solid rgba(217,163,95,0.28)",
                color: "#e8dcc8",
                // 16px minimum : en dessous, iOS zoome automatiquement sur le
                // champ à la mise au point et casse la mise en page mobile.
                fontSize: "16px",
                letterSpacing: ".03em",
                outline: "none",
                padding: "6px 0",
              }}
              onFocus={(e) => (e.target.style.borderBottomColor = "rgba(244,199,124,0.65)")}
              onBlur={(e) => (e.target.style.borderBottomColor = "rgba(217,163,95,0.28)")}
            />
            <span style={{ ...serif, display: "block", color: "rgba(255,255,255,0.28)", fontSize: "12px", letterSpacing: ".06em", marginTop: "6px" }}>
              Plusieurs adresses possibles, séparées par une virgule ou un point-virgule.
            </span>
            {invalid.length > 0 && (
              <span style={{ ...serif, display: "block", color: "#e57373", fontSize: "13px", marginTop: "6px" }}>
                Adresse{invalid.length > 1 ? "s" : ""} invalide{invalid.length > 1 ? "s" : ""} : {invalid.join(" · ")}
              </span>
            )}
            {valid.length > 1 && invalid.length === 0 && (
              <span style={{ ...serif, display: "block", color: "rgba(168,216,168,0.75)", fontSize: "13px", marginTop: "6px" }}>
                {valid.length} destinataires : {valid.join(" · ")}
              </span>
            )}
          </label>

          <div style={{ marginBottom: "22px" }}>
            <span style={{ ...serif, display: "block", color: "rgba(217,163,95,0.55)", fontSize: "11px", letterSpacing: ".25em", textTransform: "uppercase", marginBottom: "10px" }}>
              Traduire la réponse en
            </span>
            <div className="rmc-langs">
              {TRANSLATE_LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  className="rmc-lang-btn"
                  onClick={() => selectTargetLanguage(l.code)}
                  style={{
                    ...serif,
                    border: `1px solid ${targetLang === l.code ? "rgba(244,199,124,0.75)" : "rgba(217,163,95,0.25)"}`,
                    background: targetLang === l.code ? "rgba(217,163,95,0.14)" : "transparent",
                    color: targetLang === l.code ? "#f4c77c" : "rgba(232,220,200,0.65)",
                  }}
                >
                  <span aria-hidden="true">{l.flag}</span> {l.name}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={reply}
            onChange={(e) => {
              setReply(e.target.value);
              setTranslatedPreview("");
              setTranslationStatus("idle");
              setTranslationError("");
            }}
            placeholder="Écrivez votre réponse en français…"
            rows={6}
            required
            style={{
              ...serif,
              width: "100%",
              maxWidth: "100%",
              boxSizing: "border-box",
              background: "transparent",
              border: "none",
              borderBottom: "1px solid rgba(217,163,95,0.28)",
              color: "#f4e4b0",
              fontSize: "17px",
              lineHeight: 1.8,
              letterSpacing: ".05em",
              outline: "none",
              resize: "vertical",
              padding: "8px 0",
              display: "block",
            }}
            onFocus={(e) => (e.target.style.borderBottomColor = "rgba(244,199,124,0.65)")}
            onBlur={(e)  => (e.target.style.borderBottomColor = "rgba(217,163,95,0.28)")}
          />

          {isNonFr && (
            <div style={{ ...serif, margin: "12px 0 0" }}>
              {translationStatus === "idle" && (
                <p style={{ color: "rgba(255,255,255,0.40)", fontSize: "13px", margin: 0, letterSpacing: ".06em" }}>
                  Cliquez sur {targetLangInfo.name} après avoir écrit le message pour afficher sa traduction.
                </p>
              )}
              {translationStatus === "loading" && (
                <p style={{ color: "rgba(244,199,124,0.65)", fontSize: "13px", margin: 0 }}>Traduction en cours…</p>
              )}
              {translationStatus === "success" && translatedPreview && (
                <div dir={targetLang === "ar" ? "rtl" : "ltr"} style={{ border: "1px solid rgba(217,163,95,0.24)", padding: "14px", color: "#e8dcc8", fontSize: "16px", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                  {translatedPreview}
                </div>
              )}
              {translationStatus === "error" && (
                <p style={{ color: "#e57373", fontSize: "14px", margin: 0 }}>{translationError}</p>
              )}
            </div>
          )}

          {status === "error" && (
            <p style={{ ...serif, color: "#e57373", fontSize: "15px", margin: "12px 0 0" }}>{errorMsg}</p>
          )}

          <div className="rmc-actions">
            <button
              type="submit"
              className="rmc-submit"
              disabled={status === "sending" || !canSubmit}
              style={serif}
            >
              {status === "sending" ? "Envoi en cours…" : "Envoyer la réponse"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
