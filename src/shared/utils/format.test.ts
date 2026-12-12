import { describe, expect, it } from "vitest";
import { formatBytes, formatRelativeTime, parseUtcTimestamp } from "./format";

describe("formatBytes", () => {
  it("uses the locale's units", () => {
    expect(formatBytes(0, "en")).toBe("0 byte");
    expect(formatBytes(1536, "en")).toBe("1.5 kB");
    expect(formatBytes(5 * 1024 * 1024, "fr")).toMatch(/^5\sMo$/);
  });

  it("ignores invalid sizes", () => {
    expect(formatBytes(Number.NaN, "en")).toBe("0 byte");
  });
});

describe("parseUtcTimestamp", () => {
  it("reads SQLite timestamps as UTC", () => {
    expect(parseUtcTimestamp("2026-01-02 03:04:05").toISOString()).toBe("2026-01-02T03:04:05.000Z");
    expect(parseUtcTimestamp("2026-01-02T03:04:05Z").toISOString()).toBe(
      "2026-01-02T03:04:05.000Z",
    );
  });
});

describe("formatRelativeTime", () => {
  const now = Date.parse("2026-01-02T12:00:00Z");

  it("picks a readable unit", () => {
    expect(formatRelativeTime("2026-01-02 11:55:00", "en", now)).toBe("5 minutes ago");
    expect(formatRelativeTime("2026-01-02 09:00:00", "en", now)).toBe("3 hours ago");
    expect(formatRelativeTime("2025-12-30 12:00:00", "fr", now)).toBe("il y a 3 jours");
  });
});
