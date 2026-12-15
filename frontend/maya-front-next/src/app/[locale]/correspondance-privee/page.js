"use client";

import { useEffect, useState } from "react";
import "./correspondance-v0.css";
import { useLanguage } from "@/context/LanguageContext";
import { translations } from "@/data/translations";
import withBrand from "@/components/ui/withBrand";
import { CLIENT_HELP, HELP_DEMANDE, HELP_DEMANDES, ASSISTANCE_MOTIFS, ASSISTANCE_ORIGINES } from "@/lib/clientHelp";
import AccesPrive, { OngletsCorrespondance } from "@/components/client/AccesPrive";

const CONTACT_ENDPOINT = "/api/contact";

function Lines({ lines }) {
  return lines.map((line, i) => (
    <span key={i}>{withBrand(line)}{i < lines.length - 1 && <br />}</span>
  ));
}

export default function CorrespondancePriveePage() {
  const { currentLang } = useLanguage();
  const t = translations[currentLang]?.correspondance || translations.fr.correspondance;

  const [status, setStatus] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // V5.1 §19-21 : arrivée depuis l'assistance « Code client : problème ? » — objet et message
  // préremplis dans la langue courante, modifiables, jamais envoyés automatiquement.
  const [demande, setDemande] = useState("");
  // V9 §029-§031 : motif choisi par le client et espace d'origine (listes fermées, jamais de secret).
  const [origine, setOrigine] = useState("");
  const [motif, setMotif] = useState("");
  // Dès la première saisie, la clé est figée : un changement de langue ne remplace plus le texte modifié.
  const [frozen, setFrozen] = useState(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const d = params.get("demande");
    if (!HELP_DEMANDES.includes(d)) return undefined;
    const o = params.get("origine");
    const id = setTimeout(() => {
      setDemande(HELP_DEMANDE);
      setOrigine(ASSISTANCE_ORIGINES.includes(o) ? o : "");
    }, 0);
    return () => clearTimeout(id);
  }, []);
  // V9-07 : onglet « Accès privé » (lien direct : #acces-prive). Le formulaire reste monté : rien n'est perdu.
  const [onglet, setOnglet] = useState("correspondance");
  useEffect(() => {
    const suivre = () => { if (window.location.hash === "#acces-prive") setOnglet("acces"); };
    const id = setTimeout(suivre, 0);
    window.addEventListener("hashchange", suivre);
    return () => { clearTimeout(id); window.removeEventListener("hashchange", suivre); };
  }, []);
  const help = demande ? CLIENT_HELP[currentLang] || CLIENT_HELP.fr : null;
  const prefillKey = demande ? frozen || `help-${currentLang}` : "plain";

  async function handleSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const honeypot = form.querySelector('input[name="company"]');

    if (honeypot && honeypot.value.trim() !== "") {
      setStatus(t.successMsg);
      setIsSuccess(true);
      form.reset();
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    setIsSending(true);
    setStatus("");
    setIsSuccess(false);

    try {
      const formData = new FormData(form);

      const response = await fetch(CONTACT_ENDPOINT, {
        method: "POST",
        body: formData,
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });

      const result = await response.json().catch(() => ({ ok: response.ok }));

      if (result?.ok) {
        setStatus(t.successMsg);
        setIsSuccess(true);
        form.reset();
        setMotif("");
      } else {
        setStatus(result?.error || t.errorMsg);
        setIsSuccess(false);
      }
    } catch {
      setStatus(t.networkErr);
      setIsSuccess(false);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="cpv-page" dir={currentLang === "ar" ? "rtl" : "ltr"}>
      <section className="cpv-frame">

        {/* ── HERO ─────────────────────────── */}
        <header className="cpv-hero">
          <h1 className="cpv-hero-title">
            <span className="cpv-block">{t.heroTitle1}</span>
            <span className="cpv-block cpv-gold-foil">{t.heroTitle2}</span>
          </h1>
          <div className="cpv-jewel" aria-hidden="true" />
          <div className="cpv-hero-intro">
            <p><Lines lines={t.heroPara1} /></p>
            <p><Lines lines={t.heroPara2} /></p>
          </div>
        </header>

        <OngletsCorrespondance lang={currentLang} actif={onglet} onChange={setOnglet} />
        <div id="cpv-panneau-acces" role="tabpanel" aria-labelledby="cpv-onglet-acces" hidden={onglet !== "acces"}>
          <AccesPrive lang={currentLang} />
        </div>

        <div id="cpv-panneau-correspondance" role="tabpanel" aria-labelledby="cpv-onglet-correspondance" hidden={onglet !== "correspondance"}>
        {/* ── ADRESSE / CORRESPONDANCE / LIGNE PRIVÉE ─── */}
        <div className="cpv-contact-grid">
          <article className="cpv-contact-card">
            <span className="cpv-section-icon"><LocationIcon /></span>
            <h2 className="cpv-section-title">{t.card1title1} {t.card1title2}</h2>
            <address className="cpv-section-address">
              {t.card1address.map((line, i) => (
                <span key={i} className="cpv-address-line">{line}</span>
              ))}
            </address>
            <div className="cpv-jewel-card" aria-hidden="true" />
            <p className="cpv-section-note"><Lines lines={t.card1note} /></p>
          </article>

          <article className="cpv-contact-card">
            <span className="cpv-section-icon"><MailIcon /></span>
            <h2 className="cpv-section-title">{t.card2title1} {t.card2title2}</h2>
            <a href="mailto:contact@mayalabdel.com" className="cpv-section-value">
              contact@mayalabdel.com
            </a>
            <div className="cpv-jewel-card" aria-hidden="true" />
            <ul className="cpv-section-bullets">
              {t.card2bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}
            </ul>
          </article>

          <article className="cpv-contact-card">
            <span className="cpv-section-icon"><PhoneIcon /></span>
            <h2 className="cpv-section-title">{t.card3title1} {t.card3title2}</h2>
            <a href="tel:+262693622282" className="cpv-section-value">
              +262 693 622 282
            </a>
            <div className="cpv-jewel-card" aria-hidden="true" />
            <ul className="cpv-section-bullets">
              {t.card3bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}
            </ul>
          </article>
        </div>

        {/* ── PROMESSE / DÉLAI DE RÉPONSE ─────────────── */}
        <section className="cpv-promise">
          <p className="cpv-promise-1"><Lines lines={t.promise1} /></p>
          <p className="cpv-promise-2"><strong><Lines lines={t.promise2} /></strong></p>
        </section>

        {/* ── DEMANDE CONFIDENTIELLE ────────── */}
        <section id="correspondance" className="cpv-form-section">
          <h2 className="cpv-form-title">
            <span className="cpv-block">{t.formTitle1}</span>
            <span className="cpv-block cpv-gold-foil">{t.formTitle2}</span>
          </h2>

          <div className="cpv-jewel" aria-hidden="true" />

          <p className="cpv-form-intro"><Lines lines={t.formIntro} /></p>

          <form
            id="contactForm"
            className="cpv-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="cpv-honeypot" aria-hidden="true">
              <label htmlFor="company">Société</label>
              <input
                id="company"
                type="text"
                name="company"
                tabIndex="-1"
                autoComplete="off"
              />
            </div>
            <input type="hidden" name="lang" value={currentLang} />
            {demande && <input type="hidden" name="demande" value={demande} />}
            {demande && origine && <input type="hidden" name="origine" value={origine} />}

            <div className="cpv-profile">
              <span className="cpv-profile-legend">{t.profileLegend} :</span>
              <label className="cpv-profile-option">
                <input type="radio" name="profil" value={t.radio1} required />
                <span>{t.radio1}</span>
              </label>
              <label className="cpv-profile-option">
                <input type="radio" name="profil" value={t.radio2} />
                <span>{t.radio2}</span>
              </label>
            </div>

            <div className="cpv-fields">
              <div className="cpv-fields-grid">
                <PlainField id="nom" name="nom" label={t.fieldNom} required />
                <PlainField id="prenom" name="prenom" label={t.fieldPrenom} required />
              </div>
              <PlainField id="email" type="email" name="email" label={t.fieldEmail} required />
              {help && (
                <>
                  <div className="cpv-field">
                    <label className="cpv-assist-label" htmlFor="motif">{help.motifLabel}</label>
                    <select id="motif" name="motif" value={motif} onChange={(e) => setMotif(e.target.value)} required>
                      <option value="" disabled>—</option>
                      {ASSISTANCE_MOTIFS.map((m) => <option key={m} value={m}>{help.motifs[m]}</option>)}
                    </select>
                  </div>
                  <PlainField id="pays" name="pays" label={help.countryLabel} />
                  <p className="cpv-assist-notice">{help.notice}</p>
                </>
              )}
              <PlainField key={`c-${prefillKey}`} id="contexte" name="contexte" label={t.fieldContexte} defaultValue={help?.subject} onInput={() => setFrozen((f) => f || `help-${currentLang}`)} />
              <PlainTextarea key={`m-${prefillKey}`} id="message" name="message" label={t.fieldMessage} required defaultValue={help?.message} rows={help ? 10 : 3} onInput={() => setFrozen((f) => f || `help-${currentLang}`)} />

              <div className="cpv-submit-wrap">
                <button id="submitBtn" type="submit" className="cpv-submit" disabled={isSending}>
                  {isSending ? t.submitting : t.submitBtn}
                </button>
              </div>

              <p
                id="formStatus"
                className={`cpv-form-status ${isSuccess ? "success" : ""}`}
                role="status"
                aria-live="polite"
              >
                {status}
              </p>
            </div>
          </form>

          <p className="cpv-confidentiality">
            <Lines lines={t.conf} />
          </p>

          <SocialLinks t={t} />
        </section>
        </div>

      </section>
    </div>
  );
}

function PlainField({ id, type = "text", name, label, required = false, defaultValue, onInput }) {
  return (
    <div className="cpv-field">
      <label className="cpv-field-hidden-label" htmlFor={id}>{label}</label>
      <input id={id} type={type} name={name} required={required} placeholder={label} defaultValue={defaultValue} onInput={onInput} />
    </div>
  );
}

function PlainTextarea({ id, name, label, required = false, defaultValue, rows = 3, onInput }) {
  return (
    <div className="cpv-field">
      <label className="cpv-field-hidden-label" htmlFor={id}>{label}</label>
      <textarea id={id} name={name} required={required} rows={rows} placeholder={label} defaultValue={defaultValue} onInput={onInput} />
    </div>
  );
}

function SocialLinks({ t }) {
  return (
    <nav className="cpv-social">
      <div className="cpv-social-row">
        <SocialIcon href="https://www.facebook.com/share/18SS4PYhMS/" label={t.ariaFacebook} icon="/images/social-media-icons/facebook.svg" />
        <SocialIcon href="https://www.instagram.com/maya_labdel?utm_source=qr&igsh=MXZvNGZva29sc210cA==" label={t.ariaInstagram} icon="/images/social-media-icons/instagram.svg" />
        <SocialIcon href="https://www.linkedin.com/in/%F0%9D%90%8C%F0%9D%90%9A%F0%9D%90%B2%F0%9D%90%9A-%F0%9D%90%A5-%F0%9D%90%9A%F0%9D%90%9B%F0%9D%90%9D%F0%9D%90%9E%F0%9D%90%A5%C2%AE-a4a1b527a" label={t.ariaLinkedIn} icon="/images/social-media-icons/linkedin.svg" />
      </div>
      <div className="cpv-social-row">
        <SocialIcon href="https://share.google/sBPJdBF9mCvw7a1uQ" label={t.ariaGoogle} icon="/images/social-media-icons/google.svg" />
        <a className="cpv-social-link" href="#correspondance" aria-label={t.ariaEmail}>
          <span className="cpv-social-circle">
            <MailIconSmall />
          </span>
          <span className="cpv-social-label">{t.ariaEmail}</span>
        </a>
      </div>
    </nav>
  );
}

function SocialIcon({ href, label, icon }) {
  return (
    <a
      className="cpv-social-link"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
    >
      <span className="cpv-social-circle">
        <span
          className="cpv-social-glyph"
          style={{
            WebkitMaskImage: `url(${icon})`,
            maskImage: `url(${icon})`,
          }}
        />
      </span>
      <span className="cpv-social-label">{label}</span>
    </a>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s7-6.1 7-12a7 7 0 0 0-14 0c0 5.9 7 12 7 12z" strokeWidth="1" />
      <circle cx="12" cy="9" r="2.5" strokeWidth="1" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="12" rx="1.5" strokeWidth="1" />
      <path d="M4.5 7.5l7.5 5.4 7.5-5.4" strokeWidth="1" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7.2 4.5c.6-.3 1.4-.1 1.8.5l1.1 1.8c.3.5.3 1.1-.1 1.6l-.8 1c-.2.3-.2.7 0 1 .9 1.4 2.1 2.6 3.5 3.5.3.2.7.2 1 0l1-.8c.5-.4 1.1-.4 1.6-.1l1.8 1.1c.6.4.8 1.2.5 1.8l-.7 1.5c-.3.6-.9 1-1.6 1A12.3 12.3 0 0 1 5.5 7.7c0-.7.4-1.3 1-1.6l.7-.6z"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MailIconSmall() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
    </svg>
  );
}
