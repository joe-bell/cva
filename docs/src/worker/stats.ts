import snapshot from "../content/project-stats.json";
import {
  REPOSITORY,
  type ProjectStats,
  type WeeklyDownloads,
} from "../lib/project-stats";

export const DOWNLOADS_ENDPOINT =
  "https://api.npmjs.org/downloads/point/last-week/class-variance-authority,cva";
export const STARS_ENDPOINT = `https://api.github.com/repos/${REPOSITORY}`;

const REQUEST_TIMEOUT_MS = 5_000;
const DAY = 86_400;
const RETRY = 300;
// A count below half of the checked-in one is more likely bad data than a real
// drop.
const MINIMUM_RATIO = 0.5;

type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

type StatsContext = {
  cache: Pick<Cache, "match" | "put">;
  waitUntil: (promise: Promise<unknown>) => void;
  fetchImpl?: FetchImpl;
};

function plausibleCount(value: unknown, baseline: number) {
  if (!Number.isSafeInteger(value) || Number(value) < baseline * MINIMUM_RATIO)
    throw new Error(`Implausible count: ${value}`);
  return Number(value);
}

async function fetchJson(url: string, fetchImpl: FetchImpl) {
  const response = await fetchImpl(url, {
    // GitHub rejects requests without a User-Agent.
    headers: { Accept: "application/json", "User-Agent": "cva.style" },
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function fetchDownloads(fetchImpl: FetchImpl): Promise<WeeklyDownloads> {
  const reports = (await fetchJson(DOWNLOADS_ENDPOINT, fetchImpl)) as Record<
    string,
    { downloads?: unknown; end?: unknown } | undefined
  >;
  const stable = reports["class-variance-authority"];
  const end = stable?.end;
  if (typeof end !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(end))
    throw new Error(`Invalid end date: ${end}`);

  const baseline = snapshot.downloads.packages;
  return {
    end,
    packages: {
      "class-variance-authority": plausibleCount(
        stable?.downloads,
        baseline["class-variance-authority"],
      ),
      cva: plausibleCount(reports["cva"]?.downloads, baseline.cva),
    },
  };
}

async function fetchStars(fetchImpl: FetchImpl) {
  const repository = (await fetchJson(STARS_ENDPOINT, fetchImpl)) as {
    stargazers_count?: unknown;
  };
  return plausibleCount(repository.stargazers_count, snapshot.stars);
}

function settledValue<T>(name: string, result: PromiseSettledResult<T>) {
  if (result.status === "fulfilled") return result.value;
  console.warn(`Could not read ${name}: ${result.reason}`);
  return null;
}

function statsResponse(stats: ProjectStats, maxAge: number) {
  return Response.json(stats, {
    headers: { "Cache-Control": `public, max-age=${maxAge}` },
  });
}

/**
 * Serves npm downloads and GitHub stars, cached at the edge for a week.
 * A failed source is `null` and retried after five minutes, which also keeps
 * the Worker from repeatedly calling an API that is rate limiting it.
 */
export async function projectStatsResponse(
  request: Request,
  { cache, waitUntil, fetchImpl = fetch }: StatsContext,
) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });

  // Drop the query string so that it cannot bypass the cache.
  const key = new URL(new URL(request.url).pathname, request.url).toString();
  const cached = await cache.match(key);
  let stats: ProjectStats;

  if (cached) {
    stats = await cached.json();
  } else {
    const [downloads, stars] = await Promise.allSettled([
      fetchDownloads(fetchImpl),
      fetchStars(fetchImpl),
    ]);
    stats = {
      downloads: settledValue("npm downloads", downloads),
      stars: settledValue("GitHub stars", stars),
    };
    waitUntil(
      cache.put(key, statsResponse(stats, isComplete(stats) ? 7 * DAY : RETRY)),
    );
  }

  // Build a new response instead of returning the cached one: its `Age` header
  // would make browsers treat the stats as stale after the first day.
  return statsResponse(stats, isComplete(stats) ? DAY : RETRY);
}

function isComplete({ downloads, stars }: ProjectStats) {
  return downloads !== null && stars !== null;
}
