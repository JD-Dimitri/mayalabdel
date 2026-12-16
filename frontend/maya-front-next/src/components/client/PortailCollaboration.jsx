"use client";
// V9.2-A01/A02 — portail « Collaboration privée » (ACCÈS PRIVÉ > COLLABORATION PRIVÉE).
// Deux choix : Collaborateur ou Partenaire, chacun vers sa propre page de connexion.
// Le choix n'accorde aucun droit : le rôle réel du compte est vérifié côté serveur à la connexion.
import { PORTAIL } from "./portailTextes.mjs";
import SelecteurEspace from "./SelecteurEspace";


export default function PortailCollaboration({ lang }) {
  const t = PORTAIL[lang] || PORTAIL.fr;
  return (
    <div className="cpv-page" dir={lang === "ar" ? "rtl" : "ltr"}>
      <section className="cpv-frame">
        <header className="cpv-hero">
          <h1 className="cpv-hero-title">
            <span className="cpv-block">{t.titre1}</span>
            <span className="cpv-block cpv-gold-foil">{t.titre2}</span>
          </h1>
          <div className="cpv-jewel" aria-hidden="true" />
        </header>
        <section className="cpv-acces" aria-labelledby="portail-sous-titre">
          <p id="portail-sous-titre" className="cpv-acces-intro">{t.sousTitre}</p>
          <SelecteurEspace libelles={t} titre={t.sousTitre} connexion={t.connexion} />
        </section>
      </section>
    </div>
  );
}
