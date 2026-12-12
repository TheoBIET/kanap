import { describe, expect, it } from "vitest";
import { resolveCatalogView } from "./catalogView";

const ok = { isPending: false, isError: false };
const pending = { isPending: true, isError: false };
const failed = { isPending: false, isError: true };

const base = {
  scope: "ready" as const,
  categories: ok,
  categoryCount: 4,
  list: ok,
  listEnabled: true,
  itemCount: 12,
  isSearching: false,
};

describe("resolveCatalogView", () => {
  it("shows the grid when everything loaded", () => {
    expect(resolveCatalogView(base)).toBe("ready");
  });

  it("explains a profile without source before anything else", () => {
    expect(resolveCatalogView({ ...base, scope: "no-source", list: failed })).toBe("no-source");
    expect(resolveCatalogView({ ...base, scope: "error" })).toBe("scope-error");
  });

  it("loads while the scope, categories or list are pending", () => {
    expect(resolveCatalogView({ ...base, scope: "loading" })).toBe("loading");
    expect(resolveCatalogView({ ...base, categories: pending })).toBe("loading");
    expect(resolveCatalogView({ ...base, list: pending })).toBe("loading");
  });

  it("reports errors of categories and lists", () => {
    expect(resolveCatalogView({ ...base, categories: failed })).toBe("categories-error");
    expect(resolveCatalogView({ ...base, list: failed, itemCount: 0 })).toBe("list-error");
    // A failed next page keeps the items already shown.
    expect(resolveCatalogView({ ...base, list: failed, itemCount: 12 })).toBe("ready");
  });

  it("is empty without categories or results", () => {
    expect(resolveCatalogView({ ...base, categoryCount: 0, listEnabled: false })).toBe("empty");
    expect(resolveCatalogView({ ...base, itemCount: 0 })).toBe("empty");
  });

  it("ignores categories while searching", () => {
    expect(
      resolveCatalogView({ ...base, isSearching: true, categories: failed, itemCount: 3 }),
    ).toBe("ready");
  });
});
