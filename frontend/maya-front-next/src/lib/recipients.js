// Analyse d'une saisie libre de destinataires, partagée entre le formulaire
// (src/app/reception-mails-correspondance-privee/ReplyForm.jsx) et la route
// d'envoi (src/app/api/admin/reply/route.js) — les deux DOIVENT appliquer
// exactement les mêmes règles, sans quoi le formulaire accepte une saisie que
// le serveur refuse (ou l'inverse). Aucun import Node ici : le fichier est
// importé par un composant "use client".

// Volontairement permissive mais sans faux positif grossier : une adresse doit
// avoir une partie locale, un "@", un domaine et une extension. Le même motif
// est utilisé des deux côtés.
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

export function isValidEmail(value) {
  return EMAIL_RE.test(String(value).trim());
}

/**
 * Découpe une saisie libre en destinataires.
 * Séparateurs acceptés : virgule, point-virgule, retour à la ligne, espace.
 * Les doublons sont retirés sans tenir compte de la casse (la première
 * orthographe saisie est conservée).
 *
 * @returns {{ valid: string[], invalid: string[], all: string[], duplicates: string[] }}
 */
export function parseRecipients(raw) {
  const parts = String(raw || "")
    .split(/[,;\n\r\t ]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const seen = new Set();
  const valid = [];
  const invalid = [];
  const duplicates = [];

  for (const part of parts) {
    const key = part.toLowerCase();
    if (seen.has(key)) { duplicates.push(part); continue; }
    seen.add(key);
    (isValidEmail(part) ? valid : invalid).push(part);
  }

  return { valid, invalid, all: [...valid, ...invalid], duplicates };
}
