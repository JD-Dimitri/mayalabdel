// MyMemory API — gratuit, sans clé, 1 000 mots/jour en usage anonyme
const LANG_MAP = { fr: "fr", en: "en", ar: "ar", ko: "ko", zh: "zh-cn", ja: "ja" };

const TARGET_SCRIPT = {
  ar: /\p{Script=Arabic}/u,
  ko: /\p{Script=Hangul}/u,
  zh: /\p{Script=Han}/u,
  ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
};

export class TranslationError extends Error {
  constructor(message = "Aucune traduction fiable n'a été obtenue.") {
    super(message);
    this.name = "TranslationError";
  }
}

export function isPlausibleTranslation(text, to) {
  const value = String(text || "").trim();
  if (!value) return false;
  const expectedScript = TARGET_SCRIPT[to];
  if (expectedScript && !expectedScript.test(value)) return false;
  return true;
}

function bestTranslation(data, source, to) {
  const candidates = [
    data?.responseData?.translatedText,
    ...(Array.isArray(data?.matches) ? data.matches.map((match) => match?.translation) : []),
  ];
  return candidates.find((candidate) =>
    candidate && candidate.trim() !== source.trim() && isPlausibleTranslation(candidate, to)
  );
}

function splitChunks(text, max = 480) {
  if (text.length <= max) return [text];
  const chunks = [];
  let rest = text;
  while (rest.length > 0) {
    if (rest.length <= max) { chunks.push(rest); break; }
    let cut = rest.lastIndexOf(" ", max);
    if (cut < 1) cut = max;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  return chunks;
}

export async function translate(text, from = "fr", to = "fr") {
  if (!text?.trim() || from === to) return text;
  const src = LANG_MAP[from] || from;
  const tgt = LANG_MAP[to] || to;
  const parts = splitChunks(text);
  const results = [];
  for (const part of parts) {
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(part)}&langpair=${src}|${tgt}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new TranslationError();
      const data = await res.json();
      const translated = data.responseStatus === 200
        ? bestTranslation(data, part, to)
        : null;
      if (!translated) throw new TranslationError();
      results.push(translated);
    } catch (error) {
      if (error instanceof TranslationError) throw error;
      throw new TranslationError();
    }
  }
  return results.join(" ");
}
