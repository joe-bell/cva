import snapshot from "../content/project-stats.json";
import type { ProjectStats, WeeklyDownloads } from "../lib/project-stats";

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

function jsonResponse(stats: ProjectStats, maxAge: number) {
  return Response.json(stats, {
    headers: { "Cache-Control": `public, max-age=${maxAge}` },
  });
}

/**
 * Serves weekly npm downloads and GitHub stars, cached at the edge for a week.
 * A source that fails returns its checked-in value and is retried after five
 * minutes, so an outage does not cause a call on every request.
 */
export async function statsResponse(
  request: Request,
  { cache, waitUntil, fetchImpl = fetch }: StatsContext,
) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });

  // Drop the query string so that it cannot bypass the cache.
  const key = new URL(new URL(request.url).pathname, request.url).toString();
  const cached = await cache.match(key);
  // Build a new response instead of returning the cached one: its `Age` header
  // would make browsers treat the stats as already stale.
  if (cached) return jsonResponse(await cached.json(), BROWSER_TTL);

  let edgeTtl = EDGE_TTL;
  function useCheckedIn<T>(name: string, value: T) {
    return (error: unknown) => {
      console.warn(`Could not read ${name}: ${error}`);
      edgeTtl = RETRY_TTL;
      return value;
    };
  }
  const [downloads, stars] = await Promise.all([
    fetchDownloads(fetchImpl).catch(
      useCheckedIn("npm downloads", snapshot.downloads),
    ),
    fetchStars(fetchImpl).catch(useCheckedIn("GitHub stars", snapshot.stars)),
  ]);
  const stats = { downloads, stars };
  waitUntil(cache.put(key, jsonResponse(stats, edgeTtl)));
  return jsonResponse(stats, BROWSER_TTL);
}
