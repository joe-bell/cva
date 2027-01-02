import snapshot from "../content/project-stats.json";
import {
  STATS_PATH,
  type ProjectStats,
  type WeeklyDownloads,
} from "../lib/project-stats";

export const DOWNLOADS_ENDPOINT =
  "https://api.npmjs.org/downloads/point/last-week/class-variance-authority,cva";
export const STARS_ENDPOINT = "https://api.github.com/repos/joe-bell/cva";

const REQUEST_TIMEOUT_MS = 5_000;
const BROWSER_TTL = 3_600;
const EDGE_TTL = 604_800;
const RETRY_TTL = 300;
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

async function fetchJson(url: string, fetchImpl: FetchImpl): Promise<unknown> {
  const response = await fetchImpl(url, {
    // GitHub rejects requests without a User-Agent.
    headers: { "User-Agent": "cva.style" },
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
  if (reports["cva"]?.end !== end)
    throw new Error("The cva report is missing or covers a different week.");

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

function jsonResponse(value: unknown, maxAge: number) {
  return Response.json(value, {
    headers: { "Cache-Control": `public, max-age=${maxAge}` },
  });
}

/**
 * Serves weekly npm downloads and GitHub stars. Each source is cached at the
 * edge for a week under its own key, so one failing does not expire the other.
 * A failure is cached as the checked-in value for five minutes, so an outage
 * does not cause a call on every request.
 */
export async function statsResponse(
  request: Request,
  { cache, waitUntil, fetchImpl = fetch }: StatsContext,
) {
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });

  async function cachedSource<T>(
    name: string,
    load: (fetchImpl: FetchImpl) => Promise<T>,
    checkedIn: T,
  ): Promise<T> {
    const key = new URL(`${STATS_PATH}/${name}`, request.url).toString();
    const cached = await cache.match(key);
    if (cached) return cached.json();

    let value = checkedIn;
    let maxAge = RETRY_TTL;
    try {
      value = await load(fetchImpl);
      maxAge = EDGE_TTL;
    } catch (error) {
      console.warn(`Could not read ${name}: ${error}`);
    }
    waitUntil(cache.put(key, jsonResponse(value, maxAge)));
    return value;
  }

  const [downloads, stars] = await Promise.all([
    cachedSource("downloads", fetchDownloads, snapshot.downloads),
    cachedSource("stars", fetchStars, snapshot.stars),
  ]);
  const stats: ProjectStats = { downloads, stars };
  const response = jsonResponse(stats, BROWSER_TTL);
  return request.method === "HEAD" ? new Response(null, response) : response;
}
