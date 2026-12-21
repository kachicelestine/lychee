"use client";

import { useMemo } from "react";
import { LANGUAGES, nativeName } from "@/lib/i18n/languages";
import { useStored } from "@/lib/use-stored";
import { LANGUAGE_KEY, useLanguage } from "./translator";

/** The interface language: automatic (the country's) or one the shopper picks. */
export function LanguagePicker() {
  const { auto, chosen } = useLanguage();
  const [, setChosen] = useStored<string>(LANGUAGE_KEY, "auto");
  // Each language in its own words, in an order that's the same everywhere (code points, not locale rules).
  const options = useMemo(() => LANGUAGES.map((l) => ({ id: l, name: nativeName(l) })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)), []);

  return (
    <section aria-labelledby="language" className="glass flex flex-col gap-3 rounded-[28px] p-4">
      <div>
        <h2 id="language" className="text-[17px] font-bold">
          Language
        </h2>
        <p className="text-[13px] text-ink-2">The app speaks the language of the country you shop from. Machine-translated; listings and messages stay as people wrote them.</p>
      </div>
      <label className="glass-inset flex h-12 items-center rounded-2xl px-3">
        <span className="sr-only">Language</span>
        {/* The names stay in their own languages whatever the interface speaks. */}
        <select translate="no" value={chosen === "auto" ? "auto" : chosen} onChange={(e) => setChosen(e.target.value)} className="h-full w-full bg-transparent text-[15px] outline-none">
          <option value="auto">Automatic · {nativeName(auto)}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
