import snapshot from "../content/project-stats.json";
import type { WeeklyDownloads } from "../lib/project-stats";

export const DOWNLOADS_ENDPOINT =
  "https://api.npmjs.org/downloads/point/last-week/class-variance-authority,cva";

const REQUEST_TIMEOUT_MS = 5_000;
const DAY = 86_400;
const RETRY = 300;
// A count below half of the checked-in one is more likely bad data than a real
// drop.
const MINIMUM_RATIO = 0.5;

type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

type DownloadsContext = {
  cache: Pick<Cache, "match" | "put">;
  waitUntil: (promise: Promise<unknown>) => void;
  fetchImpl?: FetchImpl;
};

function plausibleCount(value: unknown, baseline: number) {
  if (!Number.isSafeInteger(value) || Number(value) < baseline * MINIMUM_RATIO)
    throw new Error(`Implausible count: ${value}`);
  return Number(value);
}

async function fetchDownloads(fetchImpl: FetchImpl): Promise<WeeklyDownloads> {
  const response = await fetchImpl(DOWNLOADS_ENDPOINT, {
    redirect: "manual",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const reports = (await response.json()) as Record<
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

function jsonResponse(downloads: WeeklyDownloads | null, maxAge: number) {
  return Response.json(downloads, {
    headers: { "Cache-Control": `public, max-age=${maxAge}` },
  });
}

/**
 * Serves weekly npm downloads, cached at the edge for a week. A failure is
 * cached as `null` for five minutes, so the page keeps its own number and the
 * Worker does not call npm on every request while it is down.
 */
export async function downloadsResponse(
  request: Request,
  { cache, waitUntil, fetchImpl = fetch }: DownloadsContext,
) {
  if (request.method !== "GET")
    return new Response(null, { status: 405, headers: { Allow: "GET" } });

  // Drop the query string so that it cannot bypass the cache.
  const key = new URL(new URL(request.url).pathname, request.url).toString();
  const cached = await cache.match(key);
  let downloads: WeeklyDownloads | null;

  if (cached) {
    downloads = await cached.json();
  } else {
    downloads = await fetchDownloads(fetchImpl).catch((error: unknown) => {
      console.warn(`Could not read npm downloads: ${error}`);
      return null;
    });
    waitUntil(
      cache.put(key, jsonResponse(downloads, downloads ? 7 * DAY : RETRY)),
    );
  }

  // Build a new response instead of returning the cached one: its `Age` header
  // would make browsers treat the downloads as stale after the first day.
  return jsonResponse(downloads, downloads ? DAY : RETRY);
}
