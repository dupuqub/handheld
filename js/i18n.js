// i18n.js: the console's language and its texts.
// Every language is a dictionary in i18n/<code>.json with the same keys (check them with
// python3 tools/i18n_check.py). The first language in LANGUAGES is the fallback for a
// missing key. "@html" is the value for <html lang>. Texts may have {placeholders}.
// To add a language: write i18n/<code>.json, add the code here and to sw.js.

export const LANGUAGES = ['pt', 'en'];
const STORAGE = 'poketo-language-v1';
const dictionaries = {};
const listeners = new Set();
let current = LANGUAGES[0];

// Loads every dictionary and picks the language: the saved choice, else the first of the
// browser's languages that exists here, else the fallback.
export async function loadLanguages(base = 'i18n/') {
  await Promise.all(LANGUAGES.map(async (code) => {
    dictionaries[code] = await fetch(`${base}${code}.json`, { cache: 'no-cache' }).then((response) => response.json());
  }));
  let saved = null;
  try { saved = localStorage.getItem(STORAGE); } catch { /* Storage can be unavailable. */ }
  const browser = (navigator.languages || [navigator.language])
    .map((tag) => String(tag).slice(0, 2).toLowerCase())
    .find((code) => LANGUAGES.includes(code));
  current = LANGUAGES.includes(saved) ? saved : browser ?? LANGUAGES[0];
  document.documentElement.lang = t('@html');
}

export function language() {
  return current;
}

export function setLanguage(code) {
  if (!LANGUAGES.includes(code) || code === current) return;
  current = code;
  try { localStorage.setItem(STORAGE, code); } catch { /* Keep it for this session. */ }
  document.documentElement.lang = t('@html');
  for (const listener of listeners) listener(code);
}

// The language after the current one, in LANGUAGES order (the settings item cycles them).
export function nextLanguage() {
  setLanguage(LANGUAGES[(LANGUAGES.indexOf(current) + 1) % LANGUAGES.length]);
}

export function t(key, values = {}) {
  const text = dictionaries[current]?.[key] ?? dictionaries[LANGUAGES[0]]?.[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
}

export function onLanguage(listener) {
  listeners.add(listener);
}
