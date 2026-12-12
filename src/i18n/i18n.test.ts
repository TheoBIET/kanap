import { describe, expect, it } from "vitest";
import { resolveLocale } from "./index";
import fr from "./fr.json";
import en from "./en.json";

function flatten(object: object, prefix = ""): string[] {
  return Object.entries(object).flatMap(([key, value]) =>
    value && typeof value === "object"
      ? flatten(value as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("resolveLocale", () => {
  it("prefers the saved locale", () => {
    expect(resolveLocale("en", "fr-FR")).toBe("en");
    expect(resolveLocale("fr", "en-US")).toBe("fr");
    expect(resolveLocale("EN-gb", "fr-FR")).toBe("en");
  });

  it("falls back to the system language", () => {
    expect(resolveLocale(null, "fr-CA")).toBe("fr");
    expect(resolveLocale("", "en-US")).toBe("en");
    expect(resolveLocale("de", "de-DE")).toBe("en");
  });
});

describe("translations", () => {
  it("define the same keys in French and English", () => {
    expect(flatten(fr).sort()).toEqual(flatten(en).sort());
  });
});
