import { describe, expect, it } from "vitest";
import { sameSelection } from "./categorySelection";

describe("sameSelection", () => {
  it("ignores order and does not mutate", () => {
    const a = { live: ["2", "1"], vod: [], series: ["9"] };
    const b = { live: ["1", "2"], vod: [], series: ["9"] };
    expect(sameSelection(a, b)).toBe(true);
    expect(a.live).toEqual(["2", "1"]);
  });

  it("detects added or removed categories", () => {
    expect(
      sameSelection(
        { live: ["1"], vod: [], series: [] },
        { live: ["1", "2"], vod: [], series: [] },
      ),
    ).toBe(false);
    expect(
      sameSelection({ live: [], vod: ["3"], series: [] }, { live: [], vod: ["4"], series: [] }),
    ).toBe(false);
  });
});
