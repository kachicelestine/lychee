// Which language the interface speaks: the shopper's country decides, their browser breaks
// ties in countries with several (Canada, Belgium, Switzerland…), and they can pick another.

/** The languages people read in each country, most widely read first. Unlisted: English. */
const BY_LANGUAGE: Record<string, string> = {
  fr: "FR MC BJ BF CI CF CG CD GA GN ML NE SN TG BI HT NC PF WF RE YT GP MQ GF BL MF PM",
  "fr en": "CM",
  "en fr": "CA SC MU VU",
  "fr ar": "TD KM DJ",
  "ar fr": "DZ MA TN MR",
  ar: "AE SA QA KW BH OM YE JO LB SY IQ PS EG LY SD EH",
  "so ar": "SO",
  es: "ES MX AR BO CL CO CR CU DO EC SV GQ GT HN NI PA PY PE UY VE",
  "es en": "PR",
  pt: "PT BR AO MZ CV GW ST TL",
  "zh pt": "MO",
  de: "DE AT LI",
  "de fr it": "CH",
  "fr de": "LU",
  "nl fr": "BE",
  nl: "NL SR AW CW SX BQ",
  it: "IT SM VA",
  ru: "RU BY KZ KG",
  uk: "UA",
  uz: "UZ",
  tg: "TJ",
  tk: "TM",
  ro: "RO MD",
  pl: "PL",
  cs: "CZ",
  sk: "SK",
  hu: "HU",
  bg: "BG",
  el: "GR CY",
  hr: "HR",
  bs: "BA",
  sr: "RS ME",
  mk: "MK",
  sq: "AL XK",
  sl: "SI",
  et: "EE",
  lv: "LV",
  lt: "LT",
  fi: "FI",
  "sv fi": "AX",
  sv: "SE",
  nb: "NO SJ",
  da: "DK GL FO",
  is: "IS",
  tr: "TR",
  he: "IL",
  fa: "IR",
  "fa ps": "AF",
  "ur en": "PK",
  "en hi": "IN",
  bn: "BD",
  "si ta": "LK",
  ne: "NP",
  dz: "BT",
  dv: "MV",
  "zh-CN": "CN",
  "zh-TW": "TW",
  "zh-HK en": "HK",
  "en zh-CN ms": "SG",
  ja: "JP",
  ko: "KR KP",
  vi: "VN",
  th: "TH",
  id: "ID",
  ms: "MY BN",
  "en fil": "PH",
  km: "KH",
  lo: "LA",
  my: "MM",
  mn: "MN",
  ka: "GE",
  hy: "AM",
  az: "AZ",
  "sw en": "TZ",
  "en sw": "KE UG",
  am: "ET",
  ti: "ER",
  "rw en fr": "RW",
  "mg fr": "MG",
};

const COUNTRY_LANGUAGES: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries(BY_LANGUAGE).flatMap(([langs, countries]) => countries.split(" ").map((c) => [c, langs.split(" ")] as const)),
);

/** Written right to left: the layout mirrors for them. */
const RTL = new Set(["ar", "he", "fa", "ur", "ps", "dv", "yi"]);

export const isRtl = (lang: string) => RTL.has(lang.split("-")[0]);

export const languagesOf = (country: string): readonly string[] => COUNTRY_LANGUAGES[country] ?? ["en"];

/**
 * The language to show: one the browser asks for that the country uses, else the country's
 * main one. English when in doubt.
 */
export function pickLanguage(country: string, browser: readonly string[] = []): string {
  const local = languagesOf(country);
  for (const wanted of browser) {
    const exact = local.find((l) => l.toLowerCase() === wanted.toLowerCase());
    if (exact) return exact;
    const base = wanted.split("-")[0].toLowerCase();
    const match = local.find((l) => l.split("-")[0] === base);
    if (match) return match;
  }
  return local[0] ?? "en";
}

/** Every language some country uses, plus English: what the picker offers. */
export const LANGUAGES: readonly string[] = [...new Set(["en", ...Object.values(COUNTRY_LANGUAGES).flat()])];

/**
 * Each language in its own words. Written out rather than asked of Intl, because browsers and
 * the server name some differently (or in English), and the page must read the same on both.
 */
const NATIVE: Record<string, string> = {
  en: "English", fr: "Français", ar: "العربية", es: "Español", pt: "Português", de: "Deutsch", nl: "Nederlands", it: "Italiano", ru: "Русский",
  uk: "Українська", uz: "Oʻzbekcha", tg: "Тоҷикӣ", tk: "Türkmençe", ro: "Română", pl: "Polski", cs: "Čeština", sk: "Slovenčina", hu: "Magyar",
  bg: "Български", el: "Ελληνικά", hr: "Hrvatski", bs: "Bosanski", sr: "Српски", mk: "Македонски", sq: "Shqip", sl: "Slovenščina", et: "Eesti",
  lv: "Latviešu", lt: "Lietuvių", fi: "Suomi", sv: "Svenska", nb: "Norsk bokmål", da: "Dansk", is: "Íslenska", tr: "Türkçe", he: "עברית",
  fa: "فارسی", ps: "پښتو", ur: "اردو", hi: "हिन्दी", bn: "বাংলা", si: "සිංහල", ta: "தமிழ்", ne: "नेपाली", dz: "རྫོང་ཁ", dv: "ދިވެހި", zh: "中文",
  "zh-CN": "简体中文", "zh-TW": "繁體中文（台灣）", "zh-HK": "繁體中文（香港）", ms: "Bahasa Melayu", ja: "日本語", ko: "한국어", vi: "Tiếng Việt", th: "ไทย",
  id: "Bahasa Indonesia", fil: "Filipino", km: "ខ្មែរ", lo: "ລາວ", my: "မြန်မာ", mn: "Монгол", ka: "ქართული", hy: "Հայերեն", az: "Azərbaycanca",
  sw: "Kiswahili", am: "አማርኛ", ti: "ትግርኛ", rw: "Ikinyarwanda", mg: "Malagasy", so: "Soomaali",
};

/** A language in its own words, the same on the server and in every browser. */
export const nativeName = (lang: string) => NATIVE[lang] ?? lang;

/** "Français", "German": a language named in a given language (by Intl; for prompts, not the page). */
export function languageName(lang: string, inLanguage = lang) {
  try {
    const name = new Intl.DisplayNames([inLanguage], { type: "language" }).of(lang) ?? lang;
    return name.charAt(0).toLocaleUpperCase(inLanguage) + name.slice(1);
  } catch {
    return lang;
  }
}

/** Interface languages are codes like "fr", "zh-TW": checked before anything uses one. */
export const isLanguageCode = (value: string) => /^[a-z]{2,3}(-[A-Z]{2})?$/.test(value);
