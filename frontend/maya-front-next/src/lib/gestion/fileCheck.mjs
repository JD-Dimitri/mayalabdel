// V5 §16 — contrôle serveur des fichiers envoyés : le type réel est lu dans la signature du
// fichier (octets de tête), jamais seulement dans son extension ou dans le type annoncé par le
// navigateur. Noms nettoyés (aucun chemin, aucun caractère de contrôle).

const startsWith = (buf, bytes, offset = 0) => buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

/** Type réel d'après la signature : pdf, png, jpeg, webp, gif, zip (docx/xlsx), ole (doc/xls), mp4, webm, text ; sinon null. */
export function sniffType(buf) {
  if (!buf || !buf.length) return null;
  if (startsWith(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  if (startsWith(buf, [0x47, 0x49, 0x46, 0x38])) return "gif";
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) return "zip";
  if (startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return "ole";
  if (startsWith(buf, [0x66, 0x74, 0x79, 0x70], 4)) return "mp4";
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return "webm";
  // Texte : aucun octet nul dans les 4 premiers Ko.
  const head = buf.subarray(0, 4096);
  if (!head.includes(0)) return "text";
  return null;
}

// Extension attendue -> signatures acceptées.
const BY_EXT = {
  pdf: ["pdf"], png: ["png"], jpg: ["jpeg"], jpeg: ["jpeg"], webp: ["webp"], gif: ["gif"],
  docx: ["zip"], xlsx: ["zip"], doc: ["ole"], xls: ["ole"], txt: ["text"], csv: ["text"],
  mp4: ["mp4"], m4v: ["mp4"], mov: ["mp4"], webm: ["webm"],
};

/** Nom de fichier sûr : sans chemin, sans caractère de contrôle ni réservé, 120 caractères au plus. */
export function safeFileName(name, fallback = "fichier") {
  const base = String(name || "").split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g, "").replace(/^\.+/, "").trim();
  return (base || fallback).slice(0, 120);
}

/**
 * Vérifie un fichier : extension autorisée ET signature cohérente avec l'extension.
 * allowed : liste d'extensions autorisées. Renvoie { ok, ext, type, name, reason }.
 */
export function checkFile(name, buf, allowed) {
  const clean = safeFileName(name);
  const ext = (clean.match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase();
  if (!allowed.includes(ext)) return { ok: false, name: clean, reason: `type de fichier refusé (.${ext || "?"})` };
  const type = sniffType(buf);
  if (!type || !(BY_EXT[ext] || []).includes(type)) return { ok: false, name: clean, reason: "contenu du fichier non conforme à son extension" };
  return { ok: true, ext, type, name: clean };
}
