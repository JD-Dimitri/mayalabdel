// Moteur de traduction MAYALABDEL (11/12/2026) — commun aux fiches clients et aux futurs
// espaces COLLABORATION et CLIENTS COLLABORATION.
//
// Ordre de résolution d'un texte français dans une langue :
//   1. correction manuelle (validée ou corrigée dans /admin) ;
//   2. dictionnaire métier (src/lib/i18n/businessDictionary.mjs) ;
//   3. traduction automatique déjà obtenue (cache) ;
//   4. sinon : français, et demande au fournisseur SI le texte est autorisé à sortir.
//
// Stockage : data/traductions-contenu.json (privé, mode 600, jamais publié ni écrasé au
// déploiement). Plusieurs processus Passenger : relecture si le fichier a changé et fusion
// à l'écriture (l'entrée la plus récente gagne ; les suppressions sont des « pierres tombales »).
//
// Décision de Dimitri (11/12/2026) : traduction HUMAINE, sans logiciel de traduction.
// Par défaut, aucun fournisseur n'est appelé et les anciennes traductions automatiques ne
// sont plus affichées : seuls le dictionnaire métier et les traductions saisies comptent.
// Le registre de fournisseurs reste disponible (TRANSLATION_PROVIDER=deepl|mymemory dans
// .env.local) uniquement si cette décision change un jour.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { dataDir } from "../gestion/store.mjs";
import { dictionaryLookup } from "./businessDictionary.mjs";

export const TARGET_LANGS = ["en", "ar", "zh", "ja", "ko"];
export const STATUS = {
  ABSENT: "absente", AUTO: "automatique", LEGACY: "automatique-ancienne", CORRECTED: "corrigee",
  VALIDATED: "validee", DICTIONARY: "dictionnaire", OBSOLETE: "obsolete", FAILED: "echec", PRESERVED: "conserve",
};
const RETRY_FAIL_MS = 6 * 3600 * 1000;
const RETRY_KEEP_MS = 30 * 24 * 3600 * 1000;
const MAX_ENTRIES = 20000;
const SCRIPT = { ar: /\p{Script=Arabic}/u, ko: /\p{Script=Hangul}/u, zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u };
export const hasLetter = (s) => /\p{L}/u.test(String(s || ""));
export const hashText = (text) => createHash("sha256").update(String(text)).digest("hex").slice(0, 32);
const k2 = (text, lang) => `${lang}:${hashText(text)}`;
const live = (e) => e && !e.deleted;

// ── Stockage ────────────────────────────────────────────────────────────────
const MAPS = ["entries", "manual", "fields", "obsolete"];
let mem = null, memFile = null, memMtime = 0, saveTimer = null;
const fileOf = () => join(dataDir(), "traductions-contenu.json");
const empty = () => ({ version: 2, quotaUntil: 0, entries: {}, manual: {}, fields: {}, obsolete: {} });
function readDisk(f) {
  try {
    const d = JSON.parse(readFileSync(f, "utf8"));
    const out = empty();
    out.quotaUntil = Number(d.quotaUntil) || 0;
    for (const m of MAPS) if (d[m] && typeof d[m] === "object") out[m] = d[m];
    return out;
  } catch { return empty(); }
}
function merge(a, b) {
  const out = empty();
  out.quotaUntil = Math.max(a.quotaUntil || 0, b.quotaUntil || 0);
  for (const m of MAPS) {
    out[m] = { ...a[m] };
    for (const [k, v] of Object.entries(b[m] || {})) if (!out[m][k] || (v?.at || 0) >= (out[m][k]?.at || 0)) out[m][k] = v;
  }
  return out;
}
const mtimeOf = (f) => { try { return statSync(f).mtimeMs; } catch { return 0; } };
// L'objet en mémoire garde toujours la même identité : une traduction en cours qui l'a
// récupéré avant une fusion écrit bien dans l'état courant (corrigé le 11/12 après l'essai réel).
function adopt(merged) {
  mem.quotaUntil = merged.quotaUntil;
  for (const m of MAPS) mem[m] = merged[m];
}
function store() {
  const f = fileOf();
  if (!mem || memFile !== f) { memFile = f; mem = readDisk(f); memMtime = mtimeOf(f); return mem; }
  const m = mtimeOf(f);
  if (m && m !== memMtime) { adopt(merge(readDisk(f), mem)); memMtime = m; }
  return mem;
}
function saveNow() {
  if (!mem) return;
  const merged = merge(readDisk(memFile), mem);
  const keys = Object.keys(merged.entries);
  if (keys.length > MAX_ENTRIES) for (const k of keys.sort((x, y) => (merged.entries[x].at || 0) - (merged.entries[y].at || 0)).slice(0, keys.length - MAX_ENTRIES)) delete merged.entries[k];
  try {
    mkdirSync(dataDir(), { recursive: true });
    const tmp = `${memFile}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(merged), { mode: 0o600 });
    renameSync(tmp, memFile);
    adopt(merged); memMtime = mtimeOf(memFile);
  } catch (e) { console.warn("[traductions] enregistrement impossible :", e?.code || e?.message); }
}
function touch() { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 250); }
export function flushTranslations() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } saveNow(); }
export function resetTranslationsForTests() { if (saveTimer) clearTimeout(saveTimer); saveTimer = null; mem = null; memFile = null; memMtime = 0; }

// ── Fournisseurs ────────────────────────────────────────────────────────────
export class QuotaError extends Error {}
async function withTimeout(fetchImpl, url, init, ms = 8000) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try { return await fetchImpl(url, { ...init, signal: ac.signal, cache: "no-store" }); } finally { clearTimeout(timer); }
}
const PROVIDERS = new Map();
/** Ajoute un fournisseur : { available(): bool, translate(line, lang, fetchImpl): Promise<string> }. */
export function registerProvider(name, impl) { PROVIDERS.set(name, impl); }
registerProvider("deepl", {
  available: () => Boolean(process.env.DEEPL_API_KEY),
  async translate(line, lang, fetchImpl) {
    const key = process.env.DEEPL_API_KEY;
    const host = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
    const target = { en: "EN-GB", ar: "AR", zh: "ZH-HANS", ja: "JA", ko: "KO" }[lang];
    const res = await withTimeout(fetchImpl, `${host}/v2/translate`, {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: [line], source_lang: "FR", target_lang: target }),
    });
    if (res.status === 456 || res.status === 429) throw new QuotaError();
    if (!res.ok) throw new Error(`deepl ${res.status}`);
    return String((await res.json())?.translations?.[0]?.text || "");
  },
});
registerProvider("mymemory", {
  available: () => true,
  async translate(line, lang, fetchImpl) {
    const target = { en: "en", ar: "ar", zh: "zh-CN", ja: "ja", ko: "ko" }[lang];
    const email = process.env.MYMEMORY_EMAIL ? `&de=${encodeURIComponent(process.env.MYMEMORY_EMAIL)}` : "";
    const res = await withTimeout(fetchImpl, `https://api.mymemory.translated.net/get?q=${encodeURIComponent(line)}&langpair=fr|${target}${email}`, {});
    if (res.status === 429) throw new QuotaError();
    if (!res.ok) throw new Error(`mymemory ${res.status}`);
    const data = await res.json();
    const first = String(data?.responseData?.translatedText || "");
    if (data?.quotaFinished || /MYMEMORY WARNING/i.test(first)) throw new QuotaError();
    if (Number(data?.responseStatus) !== 200) throw new Error(`mymemory ${data?.responseStatus}`);
    // Mémoire collaborative polluée (11/12 : « FLEUR ROUGE » → « 人 7264 ») : seules la
    // traduction automatique (« MT ») et les correspondances bien notées sont retenues.
    const good = (Array.isArray(data?.matches) ? data.matches : []).find((m) => /MT/.test(String(m?.["created-by"] || "")) || Number(m?.quality) >= 75);
    return good ? String(good.translation || "") : "";
  },
});
export function activeProvider() {
  const forced = String(process.env.TRANSLATION_PROVIDER || "").trim().toLowerCase();
  return forced && forced !== "none" && PROVIDERS.get(forced)?.available() ? forced : null;
}
/** Mode traduction humaine (aucun logiciel de traduction) : le mode par défaut. */
export const humanOnly = () => !activeProvider();

// ── Traduction d'un texte par le fournisseur ────────────────────────────────
const decode = (s) => String(s).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
function splitLong(line, max = 450) {
  if (line.length <= max) return [line];
  const parts = line.match(/[^.!?;]+[.!?;]*\s*/g) || [line];
  const out = [];
  let cur = "";
  for (const p of parts) { if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = ""; } cur += p; }
  if (cur.trim()) out.push(cur.trim());
  return out.flatMap((x) => (x.length > max ? x.match(new RegExp(`.{1,${max}}(\\s|$)`, "g")) || [x] : [x]));
}
async function providerText(text, lang, name, fetchImpl) {
  const p = PROVIDERS.get(name);
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim() || !hasLetter(line)) { out.push(line); continue; }
    const dict = dictionaryLookup(line, lang);
    if (dict) { out.push(dict); continue; }
    const pieces = [];
    for (const chunk of splitLong(line.trim())) {
      let r = decode(await p.translate(chunk, lang, fetchImpl)).trim();
      if (!r) return "";
      if (!/[.!?…。]$/.test(chunk) && /[.。]$/.test(r) && !/\.\.$/.test(r)) r = r.slice(0, -1).trim();
      pieces.push(r);
    }
    let r = pieces.join(lang === "zh" || lang === "ja" ? "" : " ");
    if (lang === "en" && /\p{Lu}/u.test(line) && line === line.toUpperCase() && line.replace(/[^\p{L}]/gu, "").length > 1) r = r.toUpperCase();
    out.push(r);
  }
  return out.join("\n");
}

const inflight = new Map();
function needsProvider(text, lang, force) {
  const name = activeProvider();
  if (!name) return false;
  if (manualOf(text, lang) || dictionaryLookup(text, lang)) return false;
  const e = store().entries[k2(text, lang)];
  if (!e) return true;
  if (force) return true;
  if (typeof e.t === "string") return name === "deepl" && e.p !== "deepl";
  if (e.p !== name) return true;
  return Date.now() - (e.at || 0) > (e.keep ? RETRY_KEEP_MS : RETRY_FAIL_MS);
}
function work(text, lang, fetchImpl) {
  const key = k2(text, lang);
  if (inflight.has(key)) return inflight.get(key);
  const p = (async () => {
    const name = activeProvider();
    if (!name || (store().quotaUntil && Date.now() < store().quotaUntil)) return;
    const s = store();
    try {
      const r = await providerText(text, lang, name, fetchImpl);
      const ok = r.trim() && (!SCRIPT[lang] || SCRIPT[lang].test(r));
      s.entries[key] = ok ? { t: r, s: text.slice(0, 500), p: name, at: Date.now() } : { keep: true, p: name, at: Date.now() };
    } catch (e) {
      if (e instanceof QuotaError) {
        const d = new Date(); d.setUTCHours(24, 5, 0, 0);
        s.quotaUntil = d.getTime();
        console.warn("[traductions] quota du fournisseur atteint jusqu'à", d.toISOString());
      } else s.entries[key] = { fail: true, p: name, at: Date.now() };
    }
    touch();
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
async function pool(tasks, size = 3) {
  const q = [...tasks];
  await Promise.all(Array.from({ length: Math.min(size, q.length) }, async () => { while (q.length) await q.shift()(); }));
}
/**
 * Demande au fournisseur les textes manquants (ou tous avec force=true, sauf ceux couverts
 * par une correction manuelle ou le dictionnaire). Ne transmet QUE les textes reçus ici :
 * l'appelant est responsable de n'y mettre que des textes autorisés à sortir.
 */
export function requestTranslations(texts, langs = TARGET_LANGS, { fetchImpl = fetch, force = false } = {}) {
  const tasks = [];
  for (const lang of langs) for (const text of new Set(texts)) {
    if (!text || !hasLetter(text)) continue;
    if (needsProvider(text, lang, force)) {
      if (force) delete store().entries[k2(text, lang)];
      tasks.push(() => work(text, lang, fetchImpl));
    }
  }
  return tasks.length ? pool(tasks).catch(() => {}) : Promise.resolve();
}
/** Attend au plus `ms` une promesse (le travail continue ensuite en arrière-plan). */
export async function within(promise, ms) {
  let timer;
  await Promise.race([promise, new Promise((r) => { timer = setTimeout(r, ms); })]);
  clearTimeout(timer);
}

// ── Lecture ─────────────────────────────────────────────────────────────────
function manualOf(text, lang) {
  const m = store().manual[k2(text, lang)];
  if (live(m) && typeof m.t === "string") return m;
  return numberVariantOf(String(text), lang);
}

// V9.1-02 (§023) : une correction reste valable quand seuls les nombres du texte français
// changent (« millésime 2026 » → « millésime 2027 ») : l'année n'est jamais figée dans la
// traduction. Chaque nombre de l'ancien texte doit figurer dans la traduction, sinon rien.
const NUM = /\d+/g;
function numberVariantOf(text, lang) {
  const nums = text.match(NUM);
  if (!nums) return null;
  const tpl = text.replace(NUM, "#");
  for (const [k, m] of Object.entries(store().manual)) {
    if (!k.startsWith(`${lang}:`) || !live(m) || typeof m.t !== "string" || typeof m.s !== "string") continue;
    if (m.s.length >= 500 || m.s.replace(NUM, "#") !== tpl) continue;
    const old = m.s.match(NUM);
    const map = new Map();
    let ok = old.length === nums.length;
    for (let i = 0; ok && i < old.length; i++) {
      if (map.has(old[i]) && map.get(old[i]) !== nums[i]) ok = false;
      map.set(old[i], nums[i]);
    }
    if (!ok || [...map.keys()].some((n) => !(m.t.match(NUM) || []).includes(n))) continue;
    return { ...m, t: m.t.replace(NUM, (d) => (map.has(d) ? map.get(d) : d)) };
  }
  return null;
}
/**
 * Meilleure traduction connue sans appel réseau, avec son statut.
 * legacy : traduction déjà enregistrée dans l'entité (anciennes traductions automatiques).
 */
export function resolveText(text, lang, { legacy = "", allowAuto = true } = {}) {
  if (!text || !hasLetter(text)) return { value: text, status: STATUS.PRESERVED, translated: true };
  const m = manualOf(text, lang);
  if (m) return { value: m.t, status: m.status === "validee" ? STATUS.VALIDATED : STATUS.CORRECTED, translated: true, at: m.at };
  const d = dictionaryLookup(text, lang);
  if (d) return { value: d, status: STATUS.DICTIONARY, translated: true };
  // Traduction humaine : aucune traduction produite par un logiciel n'est affichée.
  if (humanOnly()) return { value: text, status: STATUS.ABSENT, translated: false };
  const e = store().entries[k2(text, lang)];
  if (allowAuto && e && typeof e.t === "string") return { value: e.t, status: STATUS.AUTO, translated: true, provider: e.p, at: e.at };
  if (typeof legacy === "string" && legacy.trim()) return { value: legacy, status: STATUS.LEGACY, translated: true };
  if (e && (e.fail || e.keep)) return { value: text, status: STATUS.FAILED, translated: false, at: e.at };
  return { value: text, status: STATUS.ABSENT, translated: false };
}
/** Proposition automatique (même si une correction manuelle existe), pour l'écran Admin. */
export function autoProposal(text, lang) {
  const e = store().entries[k2(text, lang)];
  return e && typeof e.t === "string" ? e.t : null;
}

// ── Corrections manuelles ───────────────────────────────────────────────────
export function setManual(text, lang, value, status = "corrigee", by = "admin") {
  if (!TARGET_LANGS.includes(lang)) throw new Error("Langue inconnue.");
  const v = String(value || "").trim().slice(0, 5000);
  if (!v) throw new Error("Traduction vide.");
  store().manual[k2(text, lang)] = { t: v, status: status === "validee" ? "validee" : "corrigee", s: String(text).slice(0, 500), by, at: Date.now() };
  touch();
}
export function clearManual(text, lang) {
  store().manual[k2(text, lang)] = { deleted: true, at: Date.now() };
  touch();
}

// ── Champs suivis : traductions devenues obsolètes ──────────────────────────
/**
 * Enregistre le texte français actuel d'un champ. S'il a changé, les corrections manuelles
 * de l'ancien texte sont signalées « obsolètes » (jamais effacées ni recopiées en silence).
 */
export function trackField(fieldKey, text) {
  const s = store();
  const h = hashText(text);
  const prev = s.fields[fieldKey];
  if (live(prev) && prev.h === h) return;
  if (live(prev) && prev.h !== h) {
    for (const lang of TARGET_LANGS) {
      const m = s.manual[`${lang}:${prev.h}`];
      if (live(m) && !manualOf(text, lang)) s.obsolete[`${fieldKey}|${lang}`] = { t: m.t, status: m.status, oldSource: prev.s || "", at: Date.now() };
    }
  }
  s.fields[fieldKey] = { h, s: String(text).slice(0, 500), at: Date.now() };
  touch();
}
export function obsoleteOf(fieldKey, lang) {
  const o = store().obsolete[`${fieldKey}|${lang}`];
  return live(o) ? o : null;
}
export function dismissObsolete(fieldKey, lang) {
  if (obsoleteOf(fieldKey, lang)) { store().obsolete[`${fieldKey}|${lang}`] = { deleted: true, at: Date.now() }; touch(); }
}
export function quotaUntil() { return store().quotaUntil || 0; }
