#!/usr/bin/env node
// V9.2 — procédure de secours de la connexion Admin (adresse Admin injoignable, SMTP en panne).
//
// À lancer UNIQUEMENT sur le serveur, par SSH, depuis le dossier de l'application :
//   1. sur la page /admin/login, saisir l'identifiant et le mot de passe (la demande de code s'ouvre) ;
//   2. dans le terminal SSH :  node scripts/admin-secours-code.mjs
//   3. saisir dans la page le code affiché (valable 5 minutes, usage unique).
//
// Ce n'est pas une porte dérobée : le mot de passe reste exigé (le script ne fait que remplacer le code
// d'une connexion déjà commencée), il faut un accès SSH au serveur, et chaque usage est journalisé
// (« code.secours ») dans la vue ADMIN > Sécurité et authentification. Le code n'est écrit nulle part :
// seule son empreinte HMAC est enregistrée ; il n'apparaît qu'une fois, dans ce terminal.
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Lit ADMIN_SECRET dans .env.local sans rien afficher (aucune autre variable n'est utilisée).
if (!process.env.ADMIN_SECRET) {
  try {
    for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*ADMIN_SECRET\s*=\s*(.*?)\s*$/);
      if (m) process.env.ADMIN_SECRET = m[1].replace(/^(['"])(.*)\1$/, "$2");
    }
  } catch { /* traité ci-dessous */ }
}
if (!process.env.ADMIN_SECRET) {
  console.error("ADMIN_SECRET introuvable : lancez ce script depuis le dossier de l'application (fichier .env.local).");
  process.exit(2);
}

const { rescueCode } = await import("../src/lib/admin-2fa.mjs");
try {
  const r = rescueCode();
  const fin = new Date(r.expiresAt).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" });
  console.log(`\nCode de secours : ${r.code}\nValable jusqu'à ${fin} (heure de Paris), une seule fois. L'ancien code ne fonctionne plus.\n`);
} catch (e) {
  console.error(e?.message || e);
  process.exit(1);
}
