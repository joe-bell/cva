export const PROJECT_STATS_PATH = "/api/stats";
export const REPOSITORY = "joe-bell/cva";

export type WeeklyDownloads = {
  end: string;
  packages: Record<"class-variance-authority" | "cva", number>;
};

/** A source that could not be read is `null`, so the page keeps its own value. */
export type ProjectStats = {
  downloads: WeeklyDownloads | null;
  stars: number | null;
};

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const compactLongNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "long",
  maximumFractionDigits: 1,
});
const utcDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

// Keys match the `data-stat` attributes that the homepage script updates.
export function formatDownloads({ end, packages }: WeeklyDownloads) {
  const stable = packages["class-variance-authority"];
  return {
    "downloads-total": compactLongNumber.format(stable + packages.cva),
    "downloads-stable": compactNumber.format(stable),
    "downloads-beta": compactNumber.format(packages.cva),
    "downloads-end": utcDate.format(new Date(end)),
  };
}

export function formatStars(stars: number) {
  return { stars: compactNumber.format(stars) };
}
