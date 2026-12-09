// Module SURVEILLANCE (espace admin, 06/12/2026) : images des caméras placées
// dans les ruchers, visibles uniquement par l'administrateur.
//
// Conçu pour ne dépendre d'aucune marque de caméra :
//  • mode « envoi » : la caméra (ou son enregistreur) ENVOIE une image JPEG
//    à chaque détection ou à intervalle régulier vers
//    POST /api/surveillance/ingest/<idCaméra>  (clé secrète par caméra).
//    Fonctionne même derrière une box 4G (aucun port à ouvrir au rucher).
//  • mode « flux » : la caméra (ou le service cloud du fabricant) fournit une
//    adresse de vidéo en direct (HLS .m3u8, image MJPEG, page du fabricant),
//    affichée dans l'espace admin.
// Données : data/surveillance.json + data/surveillance-images/<caméra>/…
// (dossier data/ : jamais publié sur GitHub, jamais écrasé au déploiement).

import { randomUUID, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, unlinkSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

export class SurveillanceError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function dataDir() {
  return process.env.SURVEILLANCE_DATA_DIR || join(process.cwd(), "data");
}
const storeFile = () => join(dataDir(), "surveillance.json");
export const imagesRoot = () => join(dataDir(), "surveillance-images");

const now = () => new Date().toISOString();
const str = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v, { min, max, fallback }) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) && n >= min && n <= max ? n : fallback; };

function emptyStore() {
  return { version: 1, cameras: [], images: [], events: [], settings: { retentionDays: 30, maxImagesPerCamera: 3000, offlineAfterMinutes: 60 } };
}
export function readStore() {
  try { return { ...emptyStore(), ...JSON.parse(readFileSync(storeFile(), "utf8")) }; } catch { return emptyStore(); }
}
let chain = Promise.resolve();
/** Écriture atomique et sérialisée (une seule écriture à la fois). */
export function withStore(mutator) {
  const run = chain.then(async () => {
    const store = readStore();
    const out = await mutator(store);
    mkdirSync(dataDir(), { recursive: true });
    const tmp = `${storeFile()}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(store, null, 2));
    renameSync(tmp, storeFile());
    return out;
  });
  chain = run.catch(() => {});
  return run;
}
function event(store, type, cameraId, detail = "") {
  store.events.unshift({ id: randomUUID(), at: now(), type, cameraId, detail: String(detail).slice(0, 300) });
  store.events = store.events.slice(0, 500);
}

const hashKey = (k) => createHash("sha256").update(String(k)).digest("hex");
const newKey = () => randomBytes(24).toString("base64url");
const MODES = ["envoi", "flux"];

function cameraFields(p, old = {}) {
  const mode = MODES.includes(p.mode) ? p.mode : old.mode || "envoi";
  const streamUrl = p.streamUrl !== undefined ? str(p.streamUrl, 600) : old.streamUrl || "";
  if (streamUrl && !/^https:\/\//i.test(streamUrl)) throw new SurveillanceError("L'adresse du flux doit commencer par https:// (connexion chiffrée).");
  return {
    name: p.name !== undefined ? str(p.name, 80) : old.name,
    location: p.location !== undefined ? str(p.location, 160) : old.location || "",
    brand: p.brand !== undefined ? str(p.brand, 120) : old.brand || "",
    mode,
    streamUrl,
    expectedEveryMinutes: p.expectedEveryMinutes !== undefined ? int(p.expectedEveryMinutes, { min: 1, max: 1440, fallback: 60 }) : old.expectedEveryMinutes || 60,
    note: p.note !== undefined ? str(p.note, 500) : old.note || "",
    active: p.active !== undefined ? Boolean(p.active) : old.active ?? true,
  };
}

/** Vue d'ensemble pour l'admin (aucune clé, aucun hachage). */
export function snapshot() {
  const store = readStore();
  const t = Date.now();
  return {
    settings: store.settings,
    cameras: store.cameras.map(({ keyHash, ...c }) => {
      const imgs = store.images.filter((i) => i.cameraId === c.id);
      const last = imgs[0] || null;
      const late = c.expectedEveryMinutes || store.settings.offlineAfterMinutes;
      const status = !c.active ? "désactivée" : c.mode === "flux" && !last ? "flux" : !last ? "en attente" : t - Date.parse(last.receivedAt) <= late * 2 * 60000 ? "en ligne" : "silencieuse";
      return { ...c, hasKey: Boolean(keyHash), imageCount: imgs.length, lastImage: last, status };
    }),
    images: store.images.slice(0, 400),
    events: store.events.slice(0, 100),
  };
}

export async function runAction(actor, action, p = {}) {
  const fn = ACTIONS[action];
  if (!fn) throw new SurveillanceError("Action inconnue.", 404);
  return withStore((store) => fn(store, actor, p || {}));
}

function need(x, what) { if (!x) throw new SurveillanceError(`${what} introuvable.`, 404); return x; }

const ACTIONS = {
  deleteSelection(store, actor, p) {
    if (p.phrase !== "je supprime tout" || !["cameras","images"].includes(p.kind) || !Array.isArray(p.ids) || p.ids.length>20000) throw new SurveillanceError("Confirmation ou sélection invalide.");
    const ids=new Set(p.ids);
    const selected=store[p.kind].filter(x=>ids.has(x.id));
    if(p.kind === "cameras") for(const c of selected) ACTIONS.deleteCamera(store,actor,{id:c.id,confirm:c.name});
    else for(let i=0;i<selected.length;i+=1000) ACTIONS.deleteImages(store,actor,{ids:selected.slice(i,i+1000).map(x=>x.id)});
    return {deleted:selected.length};
  },
  createCamera(store, actor, p) {
    const f = cameraFields(p);
    if (!f.name) throw new SurveillanceError("Nom de la caméra requis.");
    const key = newKey();
    const cam = { id: randomUUID(), ...f, keyHash: hashKey(key), createdAt: now(), updatedAt: now() };
    store.cameras.push(cam);
    event(store, "camera.creation", cam.id, `${cam.name} par ${actor}`);
    // La clé n'est montrée QU'UNE FOIS (seul son hachage est conservé).
    return { id: cam.id, key };
  },
  updateCamera(store, actor, p) {
    const cam = need(store.cameras.find((c) => c.id === p.id), "Caméra");
    Object.assign(cam, cameraFields(p, cam), { updatedAt: now() });
    if (!cam.name) throw new SurveillanceError("Nom de la caméra requis.");
    event(store, "camera.modification", cam.id, cam.name);
    return { ok: true };
  },
  newCameraKey(store, actor, p) {
    const cam = need(store.cameras.find((c) => c.id === p.id), "Caméra");
    const key = newKey();
    cam.keyHash = hashKey(key);
    cam.updatedAt = now();
    event(store, "camera.nouvelle-cle", cam.id, `${cam.name} : ancienne clé révoquée`);
    return { id: cam.id, key };
  },
  deleteCamera(store, actor, p) {
    const cam = need(store.cameras.find((c) => c.id === p.id), "Caméra");
    if (p.confirm !== cam.name) throw new SurveillanceError(`Pour supprimer, saisissez exactement le nom « ${cam.name} ».`);
    store.cameras = store.cameras.filter((c) => c.id !== cam.id);
    store.images = store.images.filter((i) => i.cameraId !== cam.id);
    rmSync(join(imagesRoot(), cam.id), { recursive: true, force: true });
    event(store, "camera.suppression", cam.id, cam.name);
    return { ok: true };
  },
  deleteImages(store, actor, p) {
    const ids = new Set(Array.isArray(p.ids) ? p.ids.slice(0, 1000) : []);
    const gone = store.images.filter((i) => ids.has(i.id));
    for (const i of gone) { try { unlinkSync(join(imagesRoot(), i.cameraId, i.file)); } catch { /* déjà absent */ } }
    store.images = store.images.filter((i) => !ids.has(i.id));
    event(store, "images.suppression", null, `${gone.length} image(s) par ${actor}`);
    return { deleted: gone.length };
  },
  updateSettings(store, actor, p) {
    const s = store.settings;
    s.retentionDays = int(p.retentionDays, { min: 1, max: 365, fallback: s.retentionDays });
    s.maxImagesPerCamera = int(p.maxImagesPerCamera, { min: 50, max: 20000, fallback: s.maxImagesPerCamera });
    s.offlineAfterMinutes = int(p.offlineAfterMinutes, { min: 5, max: 1440, fallback: s.offlineAfterMinutes });
    event(store, "parametres", null, JSON.stringify(s));
    return s;
  },
};

// ── Réception d'une image envoyée par une caméra ──────────────────────────
const MAX_IMAGE = 6 * 1024 * 1024;
function imageType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
}
function sameKey(a, b) {
  const x = Buffer.from(a, "hex"); const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}
/**
 * Image reçue d'une caméra. Toute erreur d'authentification renvoie la même
 * réponse (on ne révèle pas si la caméra existe).
 */
export async function ingestImage(cameraId, key, buffer, meta = {}) {
  if (!key || typeof key !== "string") throw new SurveillanceError("Non autorisé.", 401);
  const type = imageType(buffer);
  if (!type) throw new SurveillanceError("Format refusé : JPEG ou PNG attendu.", 415);
  if (buffer.length > MAX_IMAGE) throw new SurveillanceError("Image trop lourde (6 Mo maximum).", 413);
  return withStore((store) => {
    const cam = store.cameras.find((c) => c.id === cameraId);
    if (!cam || !cam.keyHash || !sameKey(cam.keyHash, hashKey(key))) throw new SurveillanceError("Non autorisé.", 401);
    if (!cam.active) throw new SurveillanceError("Caméra désactivée.", 403);
    const last = store.images.find((i) => i.cameraId === cam.id);
    if (last && Date.now() - Date.parse(last.receivedAt) < 2000) throw new SurveillanceError("Trop d'envois : une image toutes les 2 secondes au plus.", 429);
    const dir = join(imagesRoot(), cam.id);
    mkdirSync(dir, { recursive: true });
    const file = `${randomUUID()}.${type}`;
    writeFileSync(join(dir, file), buffer);
    const img = { id: randomUUID(), cameraId: cam.id, file, size: buffer.length, receivedAt: now(), trigger: str(meta.trigger, 40) || "envoi", note: str(meta.note, 120) };
    store.images.unshift(img);
    prune(store, cam.id);
    if (!cam.firstImageAt) { cam.firstImageAt = img.receivedAt; event(store, "camera.premiere-image", cam.id, cam.name); }
    return { ok: true, id: img.id };
  });
}
/** Conservation : âge maximal et nombre maximal d'images par caméra. */
function prune(store, cameraId) {
  const { retentionDays, maxImagesPerCamera } = store.settings;
  const limit = Date.now() - retentionDays * 86400000;
  let kept = 0;
  store.images = store.images.filter((i) => {
    if (i.cameraId !== cameraId) return true;
    kept += 1;
    const keep = kept <= maxImagesPerCamera && Date.parse(i.receivedAt) >= limit;
    if (!keep) { try { unlinkSync(join(imagesRoot(), i.cameraId, i.file)); } catch { /* déjà absent */ } }
    return keep;
  });
}

const FILE_RE = /^[0-9a-f-]{36}\.(jpg|png)$/;
/** Lecture d'une image pour l'admin : seulement un fichier connu du registre. */
export function readImage(cameraId, file) {
  if (!FILE_RE.test(String(file))) throw new SurveillanceError("Image introuvable.", 404);
  const store = readStore();
  if (!store.images.some((i) => i.cameraId === cameraId && i.file === file)) throw new SurveillanceError("Image introuvable.", 404);
  const path = join(imagesRoot(), cameraId, file);
  if (!existsSync(path)) throw new SurveillanceError("Image introuvable.", 404);
  return { buffer: readFileSync(path), type: file.endsWith(".png") ? "image/png" : "image/jpeg" };
}

/** Contrôle de cohérence (fichiers orphelins) — utilisé par les tests. */
export function orphanFiles() {
  const store = readStore();
  const known = new Set(store.images.map((i) => `${i.cameraId}/${i.file}`));
  const out = [];
  if (!existsSync(imagesRoot())) return out;
  for (const cam of readdirSync(imagesRoot())) for (const f of readdirSync(join(imagesRoot(), cam))) if (!known.has(`${cam}/${f}`)) out.push(`${cam}/${f}`);
  return out;
}
