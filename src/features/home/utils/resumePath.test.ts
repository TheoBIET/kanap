import { describe, expect, it } from "vitest";
import { resumePath } from "./resumePath";

describe("resumePath", () => {
  it("plays a movie directly", () => {
    expect(resumePath({ stream_type: "vod", stream_id: 12 })).toBe("/movies/12/play");
  });

  it("resumes the episode of a series", () => {
    expect(resumePath({ stream_type: "series", stream_id: 3, episode_id: 77 })).toBe(
      "/series/3/77",
    );
  });

  it("opens the series when the episode is unknown", () => {
    expect(resumePath({ stream_type: "series", stream_id: 3, episode_id: null })).toBe("/series/3");
    expect(resumePath({ stream_type: "series", stream_id: 3 })).toBe("/series/3");
  });
});
