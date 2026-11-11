import { readFileSync } from "fs";
import { join } from "path";

const LOG_FILE = join(process.cwd(), "data", "sent-emails.log");

export function getMessageById(id) {
  try {
    const lines = readFileSync(LOG_FILE, "utf8").trim().split("\n").filter(Boolean);
    for (const line of lines) {
      try {
        const msg = JSON.parse(line);
        if (msg.id === id) return msg;
      } catch { continue; }
    }
    return null;
  } catch { return null; }
}

// Liste tous les messages reçus (plus récents en premier) — utilisée par la
// vue sans ?id= de /reception-mails-correspondance-privee, indispensable
// tant que SMTP_HOST n'est pas configuré (pas d'email de notification =
// pas de lien direct vers un message, donc pas d'autre moyen de les
// retrouver que cette liste).
export function getAllMessages() {
  try {
    const lines = readFileSync(LOG_FILE, "utf8").trim().split("\n").filter(Boolean);
    const messages = [];
    for (const line of lines) {
      try {
        const msg = JSON.parse(line);
        if (msg.id) messages.push(msg);
      } catch { continue; }
    }
    return messages.reverse();
  } catch { return []; }
}
