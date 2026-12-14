// V9 §028 / §031 — assistance discrète sous le bouton d'accès, commune à tous les espaces.
// Remplace l'ancien « ? » (V5.2), supprimé par V9 §027 : aucune icône, aucune infobulle,
// aucune fenêtre flottante. Une phrase centrée et un lien doré vers la Correspondance privée,
// sans connexion préalable. Aucune donnée secrète dans l'adresse.
import { correspondanceHelpUrl, helpText } from "@/lib/clientHelp";

export default function AccessAssistance({ lang = "fr", origine = "eurofins" }) {
  const t = helpText(lang);
  return (
    <p className="acc-assist" dir={lang === "ar" ? "rtl" : "ltr"}>
      <style>{`
        .acc-assist { margin:22px auto 0; max-width:420px; text-align:center; font-family:var(--font-cormorant), Georgia, serif; font-style:italic; font-size:14px; line-height:1.6; color:rgba(248,244,236,.62); }
        .acc-assist a { display:inline-block; margin-top:2px; padding:6px 4px; color:#d9a35f; text-decoration:none; font-style:normal; letter-spacing:.06em; border-bottom:1px solid rgba(217,163,95,.35); transition:color .25s, border-color .25s; }
        .acc-assist a:hover { color:#f4c77c; border-color:#d9a35f; }
        .acc-assist a:focus-visible { outline:1px solid rgba(217,163,95,.8); outline-offset:3px; }
        :lang(zh) .acc-assist, :lang(ja) .acc-assist, :lang(ko) .acc-assist { font-size:13px; font-style:normal; }
      `}</style>
      <span>{t.prompt}</span>
      <br />
      <a href={correspondanceHelpUrl(lang, origine)}>{t.link}</a>
    </p>
  );
}
