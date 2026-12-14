import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifySession } from "@/lib/admin-auth";
import { getMessageById, getAllMessages } from "@/lib/messages";
import { translate } from "@/lib/translate";
import ReplyForm from "./ReplyForm";
import MessageSelection from "./MessageSelection";
import LogoText from "@/components/ui/LogoText";
import { MESSAGE_STATES, readMessageStates, messageState } from "@/lib/messageStates";
import { isAssistance, MOTIF_LABELS_FR, ORIGINE_LABELS_FR } from "@/lib/clientHelp";

// V5.1 §22 : demandes issues de l'assistance « Code client : problème ? », signalées et suivies.
function AccessBadge({ state, motif }) {
  const st = MESSAGE_STATES.find((x) => x.id === state) || MESSAGE_STATES[0];
  return (
    <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6, margin: "8px 0 0" }}>
      <span style={{ ...serif, fontSize: 11, letterSpacing: ".14em", color: "#000", background: "#f4c77c", padding: "2px 8px" }}>ASSISTANCE ACCÈS{motif ? ` · ${(MOTIF_LABELS_FR[motif] || "").toUpperCase()}` : ""}</span>
      <span style={{ ...serif, fontSize: 12, color: st.color, border: `1px solid ${st.color}`, padding: "1px 8px" }}>{st.label}</span>
    </span>
  );
}

const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

const LANG_INFO = {
  fr: { flag: "🇫🇷", name: "Français",  dir: "ltr" },
  en: { flag: "🇬🇧", name: "English",   dir: "ltr" },
  ar: { flag: "🇸🇦", name: "العربية",   dir: "rtl" },
  ko: { flag: "🇰🇷", name: "한국어",    dir: "ltr" },
  zh: { flag: "🇨🇳", name: "中文",      dir: "ltr" },
  ja: { flag: "🇯🇵", name: "日本語",    dir: "ltr" },
};

// Page rendue côté serveur : styled-jsx n'y est pas disponible, et les styles
// en ligne ne peuvent pas porter de media queries. D'où cette feuille locale,
// injectée une fois et préfixée `rmc-` pour ne rien toucher ailleurs.
// Les propriétés surchargées en mobile sont déclarées ICI et non en ligne,
// sinon la règle en ligne l'emporterait sur la media query.
const RESPONSIVE_CSS = `
.rmc-page { min-height:100vh; background:#0a0a0a; padding:52px 24px 80px; }
.rmc-inner { max-width:700px; margin:0 auto; }
.rmc-kicker { color:rgba(244,199,124,0.60); font-size:13px; letter-spacing:.42em; text-transform:uppercase; margin:0 0 8px; }
.rmc-title { color:#f4c77c; font-size:36px; letter-spacing:.15em; margin:0 0 4px; }
.rmc-card { border:1px solid rgba(217,163,95,0.20); padding:28px 32px; margin-bottom:20px;
            background:linear-gradient(160deg,#111 0%,#0e0c08 100%); box-sizing:border-box; max-width:100%; }
.rmc-card--link { display:block; margin-bottom:14px; text-decoration:none; transition:border-color .3s; }
.rmc-table { width:100%; border-collapse:collapse; }
.rmc-label { padding:7px 16px 7px 0; color:rgba(217,163,95,0.65); font-size:14px; letter-spacing:.15em;
             text-transform:uppercase; vertical-align:top; white-space:nowrap; width:110px; }
.rmc-value { padding:7px 0; color:#e8dcc8; font-size:16px; line-height:1.7; overflow-wrap:anywhere; }
.rmc-value a { color:#d9a35f; text-decoration:none; overflow-wrap:anywhere; }
.rmc-nav { text-align:center; margin-top:36px; display:flex; flex-wrap:wrap; justify-content:center; gap:32px; }
.rmc-nav a, .rmc-nav a:visited { color:rgba(244,199,124,0.38); font-size:11px; letter-spacing:.30em; text-transform:uppercase; text-decoration:none; }

@media (max-width: 768px) {
  .rmc-page { padding:40px 18px 64px; }
  .rmc-card { padding:22px 20px; }
  .rmc-title { font-size:30px; }
}

/* Mobile : la table Expéditeur passe en blocs empilés — sinon la colonne de
   libellés (110 px, non sécable) plus une adresse e-mail longue forcent une
   largeur supérieure à l'écran et font déborder toute la page. */
@media (max-width: 520px) {
  .rmc-page { padding:32px 12px 56px; }
  .rmc-inner { max-width:100%; }
  .rmc-card { padding:18px 14px; margin-bottom:16px; }
  .rmc-kicker { font-size:11px; letter-spacing:.24em; }
  .rmc-title { font-size:24px; letter-spacing:.08em; }
  .rmc-table, .rmc-table tbody, .rmc-table tr, .rmc-table td { display:block; width:auto; }
  .rmc-table tr { padding:5px 0; }
  .rmc-label { padding:0 0 2px; white-space:normal; width:auto; font-size:11px; letter-spacing:.18em; }
  .rmc-value { padding:0; font-size:15px; }
  .rmc-nav { gap:18px; margin-top:28px; }
}
`;

function Divider() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", margin: "20px 0" }}>
      <span style={{ display: "block", width: "50px", height: "1px", background: "linear-gradient(to right, transparent, rgba(244,199,124,0.45))" }} />
      <span style={{ color: "#f4c77c", fontSize: "12px" }}>✦</span>
      <span style={{ display: "block", width: "50px", height: "1px", background: "linear-gradient(to left, transparent, rgba(244,199,124,0.45))" }} />
    </div>
  );
}

function FieldRow({ label, value, dir = "ltr", isLink = false, href = "" }) {
  return (
    <tr>
      <td className="rmc-label" style={serif}>{label}</td>
      <td className="rmc-value" style={serif} dir={dir}>
        {isLink ? <a href={href}>{value}</a> : value}
      </td>
    </tr>
  );
}

export default async function ReceptionMailsPage({ searchParams }) {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login");

  const params = await searchParams;
  const id = params?.id;

  const sectionLabelStyle = {
    ...serif,
    color: "rgba(217,163,95,0.55)",
    fontSize: "11px",
    letterSpacing: ".38em",
    textTransform: "uppercase",
    margin: "0 0 18px",
  };

  if (!id) {
    const messages = getAllMessages();
    const states = readMessageStates();

    return (
      <div className="rmc-page">
        <style dangerouslySetInnerHTML={{ __html: RESPONSIVE_CSS }} />
        <div className="rmc-inner">
          <div style={{ textAlign: "center", marginBottom: "40px" }}>
            <p className="rmc-kicker" style={serif}>
              Correspondance reçue
            </p>
            <h1 className="rmc-title" style={serif}>
              <LogoText />
            </h1>
            <Divider />
          </div>

          {messages.length === 0 ? (
            <p style={{ ...serif, color: "rgba(244,199,124,0.50)", letterSpacing: ".2em", fontSize: "16px", textAlign: "center" }}>
              Aucun message reçu pour l&apos;instant.
            </p>
          ) : (
            <MessageSelection>{messages.map((m) => (
              <div key={m.id}>
              <label className="rmc-select"><input type="checkbox" name="messageId" value={m.id} /> Sélectionner le message de {m.prenom} {m.nom}</label>
              <a
                key={m.id}
                className="rmc-card rmc-card--link"
                href={`/reception-mails-correspondance-privee?id=${m.id}`}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px", flexWrap: "wrap" }}>
                  <p style={{ ...serif, color: "#e8dcc8", fontSize: "17px", margin: 0 }}>
                    {m.prenom} {m.nom} {m.profil ? <span style={{ color: "rgba(217,163,95,0.55)", fontSize: "13px" }}>· {m.profil}</span> : null}
                  </p>
                  <p style={{ ...serif, color: "rgba(255,255,255,0.30)", fontSize: "12px", margin: 0, letterSpacing: ".08em" }}>
                    {new Date(m.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                {isAssistance(m.demande) && <AccessBadge state={messageState(states, m.id)} motif={m.motif} />}
                <p style={{ ...serif, color: "rgba(255,255,255,0.55)", fontSize: "14px", margin: "8px 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {m.message}
                </p>
              </a>
              </div>
            ))}</MessageSelection>
          )}

          <div className="rmc-nav">
            <Link href="/admin" style={serif}>← Dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  const msg = getMessageById(id);

  if (!msg) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0a0a", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ ...serif, color: "#e57373", letterSpacing: ".2em", fontSize: "16px" }}>
          Message introuvable (id : {id}).
        </p>
      </div>
    );
  }

  const lang = msg.lang || "fr";
  const li   = LANG_INFO[lang] || { flag: "🌐", name: lang, dir: "ltr" };
  const isNonFr = lang !== "fr";

  const [translatedMessage, translatedContexte] = isNonFr
    ? await Promise.all([
        translate(msg.message, lang, "fr"),
        msg.contexte ? translate(msg.contexte, lang, "fr") : Promise.resolve(""),
      ])
    : [null, null];

  return (
    <div className="rmc-page">
      <style dangerouslySetInnerHTML={{ __html: RESPONSIVE_CSS }} />
      <div className="rmc-inner">

        {/* ── En-tête ── */}
        <div style={{ textAlign: "center", marginBottom: "44px" }}>
          <p className="rmc-kicker" style={serif}>
            Correspondance reçue
          </p>
          <h1 className="rmc-title" style={serif}>
            <LogoText />
          </h1>
          <Divider />
          <p style={{ ...serif, color: "rgba(255,255,255,0.25)", fontSize: "13px", letterSpacing: ".15em", margin: "0" }}>
            {new Date(msg.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>

        {/* ── Badge langue ── */}
        {isNonFr && (
          <div style={{ marginBottom: "24px", padding: "12px 20px", border: "1px solid rgba(217,163,95,0.22)", background: "rgba(217,163,95,0.05)" }}>
            <p style={{ ...serif, margin: 0, color: "rgba(244,199,124,0.85)", fontSize: "14px", letterSpacing: ".18em" }}>
              {li.flag}&nbsp; Message en {li.name} — traduction en français affichée ci-dessous
            </p>
          </div>
        )}

        {isAssistance(msg.demande) && (() => {
          const st = readMessageStates()[msg.id];
          const cur = st?.state || "nouvelle";
          return (
            <div className="rmc-card">
              <p style={sectionLabelStyle}>Demande d&apos;assistance à l&apos;accès</p>
              <AccessBadge state={cur} motif={msg.motif} />
              <p style={{ ...serif, color: "rgba(255,255,255,0.6)", fontSize: 14, lineHeight: 1.6, margin: "12px 0" }}>
                Aucun nouveau code n&apos;est émis automatiquement. Vérifiez l&apos;identité du client, puis, si nécessaire,
                retirez l&apos;ancien moyen d&apos;accès et procédez à une nouvelle attribution sécurisée depuis Gestion
                (la période de six mois n&apos;est jamais réinitialisée automatiquement).
              </p>
              <form method="POST" action="/api/admin/correspondance-etat" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <input type="hidden" name="id" value={msg.id} />
                <label style={{ ...serif, color: "rgba(217,163,95,0.8)", fontSize: 13 }} htmlFor="etat">État</label>
                <select id="etat" name="state" defaultValue={cur} style={{ minHeight: 40, background: "#000", color: "#fff", border: "1px solid rgba(217,163,95,.5)", padding: "0 8px" }}>
                  {MESSAGE_STATES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
                <input name="note" maxLength={300} placeholder="Note interne (facultative)" style={{ flex: "1 1 180px", minHeight: 40, background: "#000", color: "#fff", border: "1px solid rgba(217,163,95,.3)", padding: "0 8px" }} />
                <button type="submit" style={{ ...serif, minHeight: 40, padding: "0 14px", background: "transparent", color: "#f4c77c", border: "1px solid #d9a35f", cursor: "pointer" }}>Enregistrer l&apos;état</button>
              </form>
              {st?.history?.length > 0 && (
                <ul style={{ ...serif, color: "rgba(255,255,255,0.45)", fontSize: 13, margin: "12px 0 0", paddingInlineStart: 18 }}>
                  {st.history.slice().reverse().map((h, k) => <li key={k}>{new Date(h.at).toLocaleString("fr-FR")} — {MESSAGE_STATES.find((x) => x.id === h.state)?.label}{h.note ? ` · ${h.note}` : ""}</li>)}
                </ul>
              )}
            </div>
          );
        })()}

        {/* ── Expéditeur ── */}
        <div className="rmc-card">
          <p style={sectionLabelStyle}>Expéditeur</p>
          <table className="rmc-table">
            <tbody>
              {msg.profil  && <FieldRow label="Profil"   value={msg.profil} />}
              <FieldRow label="Prénom"  value={msg.prenom} />
              <FieldRow label="Nom"     value={msg.nom} />
              <FieldRow label="Email"   value={msg.email} isLink href={`mailto:${msg.email}`} />
              {msg.pays && <FieldRow label="Pays" value={msg.pays} />}
              <FieldRow label="Langue" value={(LANG_INFO[msg.lang] || LANG_INFO.fr).name} />
              {msg.origine && <FieldRow label="Espace d'origine" value={ORIGINE_LABELS_FR[msg.origine] || msg.origine} />}
              {msg.motif && <FieldRow label="Motif" value={MOTIF_LABELS_FR[msg.motif] || msg.motif} />}
              {msg.contexte && (
                <>
                  <FieldRow label="Contexte" value={msg.contexte} dir={li.dir} />
                  {isNonFr && translatedContexte && (
                    <FieldRow label="→ FR" value={translatedContexte} />
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* ── Message original ── */}
        <div className="rmc-card">
          <p style={sectionLabelStyle}>Message original</p>
          <p style={{ ...serif, color: "#e8dcc8", fontSize: "16px", lineHeight: 1.85, whiteSpace: "pre-wrap", margin: 0 }} dir={li.dir}>
            {msg.message}
          </p>

          {isNonFr && translatedMessage && (
            <>
              <div style={{ borderTop: "1px solid rgba(217,163,95,0.10)", margin: "22px 0" }} />
              <p style={sectionLabelStyle}>Traduction en français</p>
              <p style={{ ...serif, color: "rgba(255,255,255,0.72)", fontSize: "16px", lineHeight: 1.85, fontStyle: "italic", whiteSpace: "pre-wrap", margin: 0 }}>
                {translatedMessage}
              </p>
            </>
          )}
        </div>

        {/* ── Formulaire de réponse ── */}
        <ReplyForm
          id={id}
          lang={lang}
          langInfo={li}
          senderName={`${msg.prenom} ${msg.nom}`}
          senderEmail={msg.email}
        />

        {/* ── Navigation ── */}
        <div className="rmc-nav">
          <Link href="/admin" style={serif}>← Dashboard</Link>
          <Link href="/admin/gestion" style={serif}>Gestion →</Link>
        </div>

      </div>
    </div>
  );
}
