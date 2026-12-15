// V9.2 — ADMIN > SÉCURITÉ ET AUTHENTIFICATION : vue de supervision, en lecture seule.
// Aucun secret : ni code, ni empreinte, ni identifiant de demande ou de session, ni adresse complète.
// Il n'existe volontairement AUCUN moyen de désactiver le code depuis cette vue (ni ailleurs dans le site).
import { supervision as adminSupervision } from "../admin-2fa.mjs";
import { CODE_TTL_MS, CODE_MAX_ATTEMPTS, CODE_RESEND_MS, SESSION_IDLE_MS, maskEmail } from "../accounts/accounts.mjs";

const iso = (t) => new Date(t).toISOString();

export function securityOverview({ db = null, adminEmail = "", smtpReady = false, smsReady = false, at = Date.now() } = {}) {
  const admin = adminSupervision({ at });
  let accounts = null;
  if (db) {
    try {
      const byRole = db.prepare("SELECT role, status, COUNT(*) n FROM accounts GROUP BY role, status ORDER BY role, status").all();
      const sessions = db.prepare("SELECT COUNT(*) n FROM account_sessions WHERE revoked_at IS NULL AND expires_at > ? AND last_seen_at > ?").get(iso(at), iso(at - SESSION_IDLE_MS)).n;
      const challenges = db.prepare("SELECT COUNT(*) n FROM account_challenges WHERE used_at IS NULL AND expires_at > ?").get(iso(at)).n;
      const locked = db.prepare("SELECT COUNT(*) n FROM accounts WHERE locked_until IS NOT NULL AND locked_until > ?").get(iso(at)).n;
      const recent = db.prepare("SELECT at, action, entity_id FROM audit WHERE action LIKE 'compte.%' ORDER BY id DESC LIMIT 60").all()
        .map((r) => ({ at: r.at, action: r.action, account: String(r.entity_id || "").slice(0, 8) }));
      accounts = { byRole, sessions, challenges, locked, recent };
    } catch (e) {
      accounts = { error: String(e?.message || e).slice(0, 120) };
    }
  }
  return {
    policy: {
      allRoles: true,
      format: "XXXX-XXXX-XXXX-XXXX",
      ttlMinutes: CODE_TTL_MS / 60e3,
      maxAttempts: CODE_MAX_ATTEMPTS,
      resendSeconds: CODE_RESEND_MS / 1000,
      rememberDevice: false,
      admin: admin.policy,
    },
    channels: { email: smtpReady, sms: smsReady, fallback: "email" },
    admin: { email: adminEmail ? maskEmail(adminEmail) : "", pending: admin.pending, log: admin.log },
    accounts,
  };
}
