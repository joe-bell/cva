import { describe, expect, it } from "vitest";
import { formatDownloads, formatStars } from "./project-stats";

describe("project stats formatting", () => {
  it("formats the combined and per-package downloads", () => {
    expect(
      formatDownloads({
        end: "2026-12-26",
        packages: { "class-variance-authority": 91_012_316, cva: 3_935_193 },
      }),
    ).toEqual({
      "downloads-total": "94.9 million",
      "downloads-stable": "91M",
      "downloads-beta": "3.9M",
      "downloads-end": "December 26, 2026",
    });
  });

  it("formats stars", () => {
    expect(formatStars(6_933)).toEqual({ stars: "6.9K" });
  });
});
