// Traduction des textes saisis en français dans /admin/gestion (fiches, rucher, récolte,
// espace client) vers la langue du client : EN, AR, ZH, JA, KO.
//
// Principes :
// - Seuls les champs de texte listés dans TEXT_KEYS sont traduits. Les noms scientifiques,
//   les codes produit, les dates, les nombres, les fichiers, les résultats d'analyse et les
//   traductions saisies à la main (sous-objets « translations ») ne sont jamais touchés ;
//   une traduction manuelle reste prioritaire à l'affichage.
// - Chaque texte est traduit une seule fois par langue, puis conservé dans
//   data/traductions-contenu.json (privé, jamais publié, jamais écrasé au déploiement).
// - Le client n'attend jamais plus de BUDGET_MS : ce qui n'est pas encore traduit s'affiche
//   en français et se traduit en arrière-plan pour la visite suivante.
// - Service : DeepL si DEEPL_API_KEY est défini (.env.local), sinon MyMemory (gratuit,
//   quota quotidien limité ; MYMEMORY_EMAIL facultatif relève ce quota).

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { dataDir } from "./store.mjs";

export const TARGET_LANGS = ["en", "ar", "zh", "ja", "ko"];
const BUDGET_MS = 4000;
const RETRY_FAIL_MS = 6 * 3600 * 1000;
const RETRY_KEEP_MS = 30 * 24 * 3600 * 1000;
const MAX_ENTRIES = 20000;

/** Clés dont la valeur (chaîne) est un texte libre à traduire. */
export const TEXT_KEYS = new Set([
  "variety", "description", "terroir", "period", "name", "territory", "commune", "city", "place", "area",
  "geoDescription", "reliefOther", "environmentOther", "flora", "melliferous", "botanicalOrigin", "ecology",
  "natureDescription", "modeOther", "terrain", "notes", "collection", "essence", "boxEssence", "origin",
  "characteristics", "botanical", "extra", "title", "text", "label",
]);
/** Sous-objets jamais parcourus (traductions manuelles, médias, résultats de laboratoire, codes). */
const SKIP = new Set(["translations", "images", "results", "references", "welcome", "location"]);

const SCRIPT = { ar: /\p{Script=Arabic}/u, ko: /\p{Script=Hangul}/u, zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u };
const hasLetter = (s) => /\p{L}/u.test(s);

// ── Cache ───────────────────────────────────────────────────────────────────
let cache = null;
let cacheFile = null;
let saveTimer = null;
const fileOf = () => join(dataDir(), "traductions-contenu.json");
function load() {
  const f = fileOf();
  if (cache && cacheFile === f) return cache;
  cacheFile = f;
  try { cache = JSON.parse(readFileSync(f, "utf8")); } catch { cache = null; }
  if (!cache || typeof cache !== "object" || typeof cache.entries !== "object") cache = { version: 1, quotaUntil: 0, entries: {} };
  return cache;
}
function saveNow() {
  if (!cache) return;
  const keys = Object.keys(cache.entries);
  if (keys.length > MAX_ENTRIES) for (const k of keys.sort((a, b) => (cache.entries[a].at || 0) - (cache.entries[b].at || 0)).slice(0, keys.length - MAX_ENTRIES)) delete cache.entries[k];
  try {
    mkdirSync(dataDir(), { recursive: true });
    const tmp = `${cacheFile}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(cache), { mode: 0o600 });
    renameSync(tmp, cacheFile);
  } catch (e) { console.warn("[traductions] cache non enregistré :", e?.code || e?.message); }
}
function scheduleSave() { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 300); }
export function flushTranslationCache() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } saveNow(); }
export function resetTranslationCacheForTests() { cache = null; cacheFile = null; if (saveTimer) clearTimeout(saveTimer); saveTimer = null; }

const keyOf = (text, lang) => `${lang}:${createHash("sha256").update(text).digest("hex").slice(0, 32)}`;
/** Traduction connue (ou null si pas encore disponible). */
export function cachedTranslation(text, lang) {
  const e = load().entries[keyOf(text, lang)];
  return e && typeof e.t === "string" ? e.t : null;
}
const providerName = () => (process.env.DEEPL_API_KEY ? "deepl" : "mymemory");
function needsWork(text, lang) {
  const e = load().entries[keyOf(text, lang)];
  if (!e) return true;
  // Un service de meilleure qualité configuré plus tard (DeepL) reprend les anciennes traductions.
  if (typeof e.t === "string") return providerName() === "deepl" && e.p !== "deepl";
  if (e.p !== providerName()) return true;
  const wait = e.keep ? RETRY_KEEP_MS : RETRY_FAIL_MS;
  return Date.now() - (e.at || 0) > wait;
}

// ── Service de traduction ───────────────────────────────────────────────────
const decode = (s) => String(s).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
class QuotaError extends Error {}

async function withTimeout(fetchImpl, url, init, ms = 6000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await fetchImpl(url, { ...init, signal: ac.signal, cache: "no-store" }); } finally { clearTimeout(t); }
}
const DEEPL_LANG = { en: "EN-GB", ar: "AR", zh: "ZH-HANS", ja: "JA", ko: "KO" };
const MM_LANG = { en: "en", ar: "ar", zh: "zh-CN", ja: "ja", ko: "ko" };

async function providerTranslate(line, lang, fetchImpl) {
  const key = process.env.DEEPL_API_KEY;
  if (key) {
    const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
    const res = await withTimeout(fetchImpl, `${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: [line], source_lang: "FR", target_lang: DEEPL_LANG[lang] }),
    });
    if (res.status === 456 || res.status === 429) throw new QuotaError();
    if (!res.ok) throw new Error(`deepl ${res.status}`);
    const data = await res.json();
    return data?.translations?.[0]?.text || "";
  }
  const email = process.env.MYMEMORY_EMAIL ? `&de=${encodeURIComponent(process.env.MYMEMORY_EMAIL)}` : "";
  const res = await withTimeout(fetchImpl, `https://api.mymemory.translated.net/get?q=${encodeURIComponent(line)}&langpair=fr|${MM_LANG[lang]}${email}`, {});
  if (res.status === 429) throw new QuotaError();
  if (!res.ok) throw new Error(`mymemory ${res.status}`);
  const data = await res.json();
  const first = String(data?.responseData?.translatedText || "");
  if (data?.quotaFinished || /MYMEMORY WARNING/i.test(first)) throw new QuotaError();
  if (Number(data?.responseStatus) !== 200) throw new Error(`mymemory ${data?.responseStatus}`);
  // La mémoire collaborative de MyMemory contient des entrées absurdes (essai du 11/12/2026 :
  // « FLEUR ROUGE » → « 人 7264 », « Pres de la montagne » → « Hotel Arena Palace »). Seules la
  // traduction automatique (« MT ») et les correspondances bien notées sont retenues ; sinon le
  // texte reste en français.
  const good = (Array.isArray(data?.matches) ? data.matches : []).find((m) => /MT/.test(String(m?.["created-by"] || "")) || Number(m?.quality) >= 75);
  return good ? String(good.translation || "") : "";
}

function splitLong(line, max = 450) {
  if (line.length <= max) return [line];
  const parts = line.match(/[^.!?;]+[.!?;]*\s*/g) || [line];
  const out = [];
  let cur = "";
  for (const p of parts) {
    if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = ""; }
    cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap((x) => (x.length > max ? x.match(new RegExp(`.{1,${max}}(\\s|$)`, "g")) || [x] : [x]));
}

/** Traduit un texte (ligne par ligne, majuscules conservées) ; lève une erreur si impossible. */
async function translateText(text, lang, fetchImpl) {
  const lines = text.split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    if (!line.trim() || !hasLetter(line)) { out.push(line); continue; }
    const pieces = [];
    for (const chunk of splitLong(line.trim())) {
      let t = decode(await providerTranslate(chunk, lang, fetchImpl)).trim();
      if (!t) return "";
      // Point final ajouté par le service alors que le texte n'en avait pas.
      if (!/[.!?…。]$/.test(chunk) && /[.。]$/.test(t) && !/\.\.$/.test(t)) t = t.slice(0, -1).trim();
      pieces.push(t);
    }
    let t = pieces.join(lang === "zh" || lang === "ja" ? "" : " ");
    const upper = /\p{L}/u.test(line) && line === line.toUpperCase() && line !== line.toLowerCase();
    if (upper && lang === "en") t = t.toUpperCase();
    out.push(t);
  }
  return out.join("\n");
}

const inflight = new Map();
async function work(text, lang, fetchImpl) {
  const k = keyOf(text, lang);
  if (inflight.has(k)) return inflight.get(k);
  const p = (async () => {
    const c = load();
    if (c.quotaUntil && Date.now() < c.quotaUntil) return;
    try {
      const t = await translateText(text, lang, fetchImpl);
      const plausible = t.trim() && (!SCRIPT[lang] || SCRIPT[lang].test(t));
      c.entries[k] = plausible ? { t, s: text.slice(0, 500), p: providerName(), at: Date.now() } : { keep: true, p: providerName(), at: Date.now() };
    } catch (e) {
      if (e instanceof QuotaError) {
        const d = new Date(); d.setUTCHours(24, 5, 0, 0);
        c.quotaUntil = d.getTime();
        console.warn("[traductions] quota du service atteint jusqu'à", d.toISOString());
      } else c.entries[k] = { fail: true, p: providerName(), at: Date.now() };
    }
    scheduleSave();
  })().finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

async function runPool(tasks, size = 3) {
  const queue = [...tasks];
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) await queue.shift()();
  }));
}

// ── Parcours de la réponse envoyée au client ────────────────────────────────
function collect(node, refs, key = "") {
  if (Array.isArray(node)) { for (const x of node) collect(x, refs, key); return; }
  if (!node || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node)) {
    if (SKIP.has(k)) continue;
    if (typeof v === "string") { if (TEXT_KEYS.has(k) && v.trim() && hasLetter(v)) refs.push({ obj: node, key: k, text: v }); }
    else collect(v, refs, k);
  }
}
function welcomeRef(payload) {
  const w = payload?.space?.welcome;
  return w && typeof w === "object" && typeof w.fr === "string" && w.fr.trim() ? w : null;
}

/** Textes français d'une réponse (pour préparer les traductions à l'avance). */
export function collectTexts(payload) {
  const refs = [];
  collect(payload, refs);
  const set = new Set(refs.map((r) => r.text));
  const w = welcomeRef(payload);
  if (w) set.add(w.fr);
  return [...set];
}

/** Lance en arrière-plan la traduction des textes manquants dans les langues voulues. */
export function warmTranslations(texts, langs = TARGET_LANGS, { fetchImpl = fetch } = {}) {
  const tasks = [];
  for (const lang of langs) for (const t of texts) if (needsWork(t, lang)) tasks.push(() => work(t, lang, fetchImpl));
  if (!tasks.length) return Promise.resolve();
  return runPool(tasks).catch(() => {});
}

/**
 * Remplace, dans une copie de la réponse, les textes français par leur traduction dans `lang`.
 * Attend au plus `budgetMs` les traductions manquantes ; le reste continue en arrière-plan.
 */
export async function translateClientPayload(payload, lang, { budgetMs = BUDGET_MS, fetchImpl = fetch } = {}) {
  if (!payload || !TARGET_LANGS.includes(lang)) return payload;
  const out = structuredClone(payload);
  const refs = [];
  collect(out, refs);
  const texts = collectTexts(out);
  const pending = warmTranslations(texts, [lang], { fetchImpl });
  if (texts.some((t) => cachedTranslation(t, lang) === null)) {
    let timer;
    await Promise.race([pending, new Promise((r) => { timer = setTimeout(r, budgetMs); })]);
    clearTimeout(timer);
  }
  for (const r of refs) {
    const t = cachedTranslation(r.text, lang);
    if (t) r.obj[r.key] = t;
  }
  const w = welcomeRef(out);
  if (w && !(typeof w[lang] === "string" && w[lang].trim())) {
    const t = cachedTranslation(w.fr, lang);
    if (t) w[lang] = t;
  }
  return out;
}

/** Langue demandée : paramètre explicite, sinon le chemin de la page d'origine. */
export function requestLang(request, explicit) {
  const ok = (l) => (l === "fr" || TARGET_LANGS.includes(l) ? l : null);
  const fromParam = ok(String(explicit || "").toLowerCase());
  if (fromParam) return fromParam;
  try {
    const ref = new URL(request.headers.get("referer") || "");
    const m = ref.pathname.match(/^\/(en|ar|zh|ja|ko)(\/|$)/);
    if (m) return m[1];
  } catch { /* pas de page d'origine */ }
  return "fr";
}
