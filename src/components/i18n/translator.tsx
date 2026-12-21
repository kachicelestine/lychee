"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useStore } from "@/components/providers";
import { startTranslating, type Lookup } from "@/lib/i18n/dom-translator";
import { isLanguageCode, isRtl, pickLanguage } from "@/lib/i18n/languages";
import { useStored } from "@/lib/use-stored";

/** The shopper's choice in Me, or "auto": the language of the country they shop from. */
export const LANGUAGE_KEY = "app.lang";

const noop = () => () => {};

const cacheKey = (lang: string) => `app.i18n.${lang}`;
const BATCH_MS = 500;

type Dictionary = Record<string, string>;

function readCache(lang: string): Dictionary {
  try {
    return (JSON.parse(localStorage.getItem(cacheKey(lang)) ?? "{}") as { entries?: Dictionary }).entries ?? {};
  } catch {
    return {};
  }
}

function writeCache(lang: string, entries: Dictionary) {
  try {
    localStorage.setItem(cacheKey(lang), JSON.stringify({ entries }));
  } catch {
    // Storage full or blocked: the dictionary is fetched again next visit.
  }
}

/** The language the interface uses here: the shopper's pick, or their country's (their browser breaks ties). */
export function useLanguage() {
  const { market } = useStore();
  const [chosen] = useStored<string>(LANGUAGE_KEY, "auto");
  // The server (and hydration) can't know the browser's languages; they count from the next render.
  const browser = useSyncExternalStore(noop, () => navigator.languages.join(","), () => "");
  const auto = pickLanguage(market.code, browser ? browser.split(",") : []);
  return { lang: chosen !== "auto" && isLanguageCode(chosen) ? chosen : auto, auto, chosen };
}

/**
 * Shows the interface in the shopper's language. The words come from a dictionary of the
 * app's own strings (machine-translated once per language on the server, kept on this device);
 * strings it lacks are sent for translation and appear a moment later.
 */
export function Translator() {
  const { lang } = useLanguage();
  const engine = useRef<ReturnType<typeof startTranslating> | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = isRtl(lang) ? "rtl" : "ltr";
    // English is what's rendered: put back anything translated before, and stop there.
    if (lang === "en") {
      engine.current?.refresh((t) => t);
      return;
    }

    const dictionary = new Map(Object.entries(readCache(lang)));
    const unknown = new Set<string>();
    const queued = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const lookup: Lookup = (t) => dictionary.get(t);

    const merge = (entries: Dictionary) => {
      let changed = false;
      for (const [k, v] of Object.entries(entries)) {
        if (dictionary.get(k) !== v) {
          dictionary.set(k, v);
          changed = true;
        }
      }
      if (changed) {
        writeCache(lang, Object.fromEntries(dictionary));
        engine.current?.refresh(lookup);
      }
    };

    const send = () => {
      const texts = [...queued].slice(0, 200);
      texts.forEach((t) => queued.delete(t));
      if (!texts.length || cancelled) return;
      fetch(`/api/i18n/${lang}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts }) })
        .then((r) => (r.ok ? (r.json() as Promise<{ entries: Dictionary; unknown: string[] }>) : null))
        .then((r) => {
          if (!r || cancelled) return;
          r.unknown.forEach((t) => unknown.add(t));
          // Asked but not translated (no model, or it failed): don't ask again this visit.
          texts.filter((t) => !(t in r.entries)).forEach((t) => unknown.add(t));
          merge(r.entries);
        })
        .catch(() => {});
      if (queued.size) timer = setTimeout(send, BATCH_MS);
    };

    const missing = (t: string) => {
      if (unknown.has(t) || queued.has(t)) return;
      queued.add(t);
      clearTimeout(timer);
      timer = setTimeout(send, BATCH_MS);
    };

    if (engine.current) engine.current.refresh(lookup);
    else engine.current = startTranslating(document.body, lookup, (t) => missingRef.current(t));
    missingRef.current = missing;

    // The shared dictionary: everything translated so far for this language.
    fetch(`/api/i18n/${lang}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ entries: Dictionary }>) : null))
      .then((r) => r && !cancelled && merge(r.entries))
      .catch(() => {});

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [lang]);

  useEffect(() => () => engine.current?.stop(), []);
  return null;
}

/** The engine outlives a language switch; what it reports as missing goes to the current language. */
const missingRef: { current: (t: string) => void } = { current: () => {} };
