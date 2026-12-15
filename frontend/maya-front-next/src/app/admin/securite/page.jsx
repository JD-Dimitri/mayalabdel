import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { verifySession, adminResetEmail } from "@/lib/admin-auth";
import { securityOverview } from "@/lib/security/supervision.mjs";
import { mailReady } from "@/lib/accounts/mail.mjs";
import { openCommerceDb } from "@/lib/commerce/db.mjs";

// V9.2 — ADMIN > SÉCURITÉ ET AUTHENTIFICATION (français seulement, lecture seule).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "Sécurité et authentification — Admin", robots: { index: false, follow: false } };

const EVENTS = {
  "mot-de-passe.refuse": "Mot de passe refusé",
  "code.envoye": "Code envoyé",
  "code.renvoye": "Code renvoyé",
  "code.remplace": "Ancien code remplacé",
  "code.incorrect": "Code incorrect",
  "code.bloque": "Trop d'essais : demande fermée",
  "code.abandonne": "Retour à la connexion",
  "code.annule": "Demande annulée",
  "code.annule-reinitialisation": "Demande annulée (mot de passe réinitialisé)",
  "code.envoi-impossible": "Envoi du code impossible",
  "code.secours": "Code de secours (SSH)",
  "connexion.reussie": "Connexion réussie",
};
const ROLES = { collaborateur: "Collaborateur", partenaire: "Partenaire", client: "Client" };
const when = (v) => new Date(v).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "medium" });

export default async function Page() {
  const cookieStore = await cookies();
  if (!verifySession(cookieStore.get("maya-admin")?.value)) redirect("/admin/login?next=/admin/securite");
  let db = null;
  try { db = openCommerceDb(); } catch { /* base indisponible : affichée comme telle */ }
  const v = securityOverview({ db, adminEmail: adminResetEmail(), smtpReady: mailReady(), smsReady: false });
  return (
    <main className="sec" lang="fr">
      <style>{CSS}</style>
      <p className="sec-retour"><Link className="sec-btn" href="/admin">← Administration</Link></p>
      <h1>Sécurité et authentification</h1>

      <section>
        <h2>Règle appliquée à tous les comptes</h2>
        <ul>
          <li>Mot de passe <strong>puis</strong> code temporaire <span dir="ltr">{v.policy.format}</span>, à chaque nouvelle connexion : Admin, collaborateurs, partenaires et clients, sans exception.</li>
          <li>Code valable {v.policy.ttlMinutes} minutes, {v.policy.maxAttempts} essais au plus, {v.policy.resendSeconds} secondes avant un renvoi ; un nouveau code invalide l’ancien ; usage unique.</li>
          <li>Aucun appareil mémorisé. Le code n’est conservé que sous forme d’empreinte (jamais en clair, ni dans une adresse, ni dans un journal).</li>
          <li>Le code ne peut pas être désactivé depuis le site. Secours si l’adresse Admin est injoignable : procédure par SSH sur le serveur (documentation d’exploitation).</li>
        </ul>
      </section>

      <section>
        <h2>Canaux d’envoi</h2>
        <table><tbody>
          <tr><th>E-mail</th><td>{v.channels.email ? "Configuré" : "NON configuré : aucun code ne peut partir"}</td></tr>
          <tr><th>SMS</th><td>Non configuré : les codes partent par e-mail</td></tr>
          <tr><th>Adresse Admin</th><td dir="ltr">{v.admin.email || "absente"}</td></tr>
        </tbody></table>
      </section>

      <section>
        <h2>Connexion Admin</h2>
        <p>{v.admin.pending ? <>Une demande de code est en cours (expire le {when(v.admin.pending.expiresAt)}, {v.admin.pending.attemptsLeft} essai(s) restant(s)).</> : "Aucune demande de code en cours."}</p>
        <div className="sec-scroll">
          <table>
            <thead><tr><th>Date (Paris)</th><th>Événement</th><th>Adresse IP (partielle)</th></tr></thead>
            <tbody>
              {v.admin.log.length === 0 && <tr><td colSpan={3}>Aucun événement enregistré.</td></tr>}
              {v.admin.log.map((e, i) => (
                <tr key={i} className={/refuse|incorrect|bloque|impossible|secours/.test(e.type) ? "sec-alerte" : ""}>
                  <td>{when(e.at)}</td><td>{EVENTS[e.type] || e.type}</td><td dir="ltr">{e.ip || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Comptes individuels</h2>
        {!v.accounts || v.accounts.error ? <p>Base des comptes indisponible.</p> : (
          <>
            <table><tbody>
              {v.accounts.byRole.length === 0 && <tr><td>Aucun compte.</td></tr>}
              {v.accounts.byRole.map((r) => <tr key={`${r.role}-${r.status}`}><th>{ROLES[r.role] || r.role}</th><td>{r.status}</td><td>{r.n}</td></tr>)}
              <tr><th>Sessions actives</th><td colSpan={2}>{v.accounts.sessions}</td></tr>
              <tr><th>Codes en attente</th><td colSpan={2}>{v.accounts.challenges}</td></tr>
              <tr><th>Comptes verrouillés (15 min)</th><td colSpan={2}>{v.accounts.locked}</td></tr>
            </tbody></table>
            <h3>Derniers événements</h3>
            <div className="sec-scroll">
              <table>
                <thead><tr><th>Date (Paris)</th><th>Événement</th><th>Compte</th></tr></thead>
                <tbody>
                  {v.accounts.recent.length === 0 && <tr><td colSpan={3}>Aucun événement.</td></tr>}
                  {v.accounts.recent.map((e, i) => <tr key={i}><td>{when(e.at)}</td><td>{e.action}</td><td dir="ltr">{e.account}…</td></tr>)}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

const CSS = `
.sec { max-width: 980px; margin: 0 auto; padding: 32px 18px 64px; color: #f4e4b0; font-family: var(--font-cormorant), serif; font-size: 17px; line-height: 1.55; }
.sec h1 { font-size: 30px; color: #f4c77c; text-align: center; margin: 0 0 26px; letter-spacing: .04em; }
.sec h2 { font-size: 22px; color: #f4c77c; margin: 30px 0 12px; border-bottom: 1px solid rgba(217,163,95,.3); padding-bottom: 6px; }
.sec h3 { font-size: 19px; margin: 18px 0 8px; }
.sec ul { padding-left: 20px; }
.sec li { margin: 6px 0; }
.sec table { width: 100%; border-collapse: collapse; }
.sec th, .sec td { text-align: left; padding: 8px 10px; border-bottom: 1px solid rgba(217,163,95,.18); vertical-align: top; }
.sec th { color: rgba(244,199,124,.85); font-weight: 600; }
.sec-scroll { overflow-x: auto; max-height: 460px; overflow-y: auto; }
.sec-alerte td { color: #f0b3a8; }
.sec-retour { text-align: center; margin: 0 0 18px; }
.sec-btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; color: #f4c77c; border: 1px solid rgba(217,163,95,.5); text-decoration: none; }
`;
