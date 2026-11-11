import { createHmac, timingSafeEqual, randomUUID } from "crypto";
import { readFileSync, writeFileSync, unlinkSync, mkdirSync, existsSync } from "fs";
import { join, basename, extname } from "path";

// Documents Eurofins confidentiels : stockés HORS de public/ (jamais
// accessibles par une URL directe), dans private/eurofins-docs/. Le seul
// moyen d'obtenir les octets du PDF est un token HMAC signé et limité dans
// le temps, généré uniquement après une validation de code réussie (voir
// validateAndConsumeClientCode/validateAndConsumeProspectCode dans
// eurofins.js) et vérifié par src/app/api/eurofins/pdf/route.js. Même
// principe que l'ancien système WordPress (maya_ac_make_token/verify_token).

const DOCS_DIR = join(process.cwd(), "private", "eurofins-docs");
const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes, comme l'ancien système

function secretKey() {
  return process.env.EUROFINS_DOC_SECRET || "maya-eurofins-changez-ce-secret-en-production";
}

export function saveUploadedPdf(buffer, originalName) {
  mkdirSync(DOCS_DIR, { recursive: true });
  const ext = extname(originalName || "").toLowerCase() === ".pdf" ? ".pdf" : ".pdf";
  const fileName = `${randomUUID()}${ext}`;
  writeFileSync(join(DOCS_DIR, fileName), buffer);
  return fileName;
}

export function pdfFileExists(fileName) {
  if (!fileName || fileName.includes("/") || fileName.includes("\\")) return false;
  return existsSync(join(DOCS_DIR, basename(fileName)));
}

export function readPdfFile(fileName) {
  const safeName = basename(fileName);
  return readFileSync(join(DOCS_DIR, safeName));
}

export function deletePdfFile(fileName) {
  try {
    unlinkSync(join(DOCS_DIR, basename(fileName)));
  } catch {
    // fichier déjà absent : rien à faire
  }
}

export function makeDocToken(fileName, label) {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${basename(fileName)}|${exp}|${encodeURIComponent(label || "")}`;
  const sig = createHmac("sha256", secretKey()).update(payload).digest("hex");
  return Buffer.from(`${payload}|${sig}`, "utf8").toString("base64url");
}

export function verifyDocToken(token) {
  try {
    const raw = Buffer.from(String(token), "base64url").toString("utf8");
    const lastSep = raw.lastIndexOf("|");
    if (lastSep === -1) return { ok: false };
    const payload = raw.slice(0, lastSep);
    const sig = raw.slice(lastSep + 1);

    const expected = createHmac("sha256", secretKey()).update(payload).digest("hex");
    const sigBuf = Buffer.from(sig, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return { ok: false };
    }

    const [fileName, expStr, labelEncoded] = payload.split("|");
    const exp = parseInt(expStr, 10);
    if (!fileName || isNaN(exp) || Date.now() > exp) return { ok: false };

    return { ok: true, fileName, label: decodeURIComponent(labelEncoded || "") };
  } catch {
    return { ok: false };
  }
}
