import { describe, expect, it } from "vitest";
import catalog from "@/i18n/catalog.json";
import { extractCatalog } from "./extract";
import { isLanguageCode, isRtl, languageName, LANGUAGES, languagesOf, nativeName, pickLanguage } from "./languages";

describe("the interface catalog", () => {
  it("is up to date with the source (run pnpm i18n:extract after changing what screens say)", () => {
    expect(extractCatalog()).toEqual(catalog);
  });

  it("holds what screens say, not class names, codes or paths", () => {
    const strings = new Set(catalog.strings);
    for (const s of ["Add to bag", "Delivery to", "Continue with Google", "Write a message", "Mark as shipped"]) expect(strings.has(s), s).toBe(true);
    for (const s of catalog.strings) {
      expect(s, s).not.toMatch(/^(flex|grid|glass|rounded|text-|bg-|h-\d)/);
      expect(s, s).not.toMatch(/^\/|^https?:|^[a-z]+_[a-z_]+$/);
    }
  });
});

describe("languages", () => {
  it("speaks the language of the shopper's country", () => {
    expect(pickLanguage("FR")).toBe("fr");
    expect(pickLanguage("BR")).toBe("pt");
    expect(pickLanguage("EG")).toBe("ar");
    expect(pickLanguage("NG")).toBe("en");
    expect(pickLanguage("ZZ")).toBe("en");
  });

  it("lets the browser choose between a country's languages, and only those", () => {
    expect(pickLanguage("CA", ["fr-CA", "en"])).toBe("fr");
    expect(pickLanguage("CA", ["de-DE"])).toBe("en");
    expect(pickLanguage("BE", ["fr-BE"])).toBe("fr");
    expect(pickLanguage("CH", ["it-CH"])).toBe("it");
    expect(pickLanguage("TW", ["zh-TW"])).toBe("zh-TW");
    expect(pickLanguage("FR", ["en-GB"])).toBe("fr");
  });

  it("knows which languages read right to left, and names each in its own words", () => {
    expect(isRtl("ar")).toBe(true);
    expect(isRtl("he")).toBe(true);
    expect(isRtl("fr")).toBe(false);
    expect(nativeName("fr")).toBe("Français");
    expect(nativeName("ka")).toBe("ქართული");
    // Every language the picker offers has its own name written out.
    expect(LANGUAGES.filter((l) => nativeName(l) === l)).toEqual([]);
    expect(languageName("de", "en")).toBe("German");
    expect(LANGUAGES.every(isLanguageCode)).toBe(true);
    expect(languagesOf("MA")).toEqual(["ar", "fr"]);
  });
});
