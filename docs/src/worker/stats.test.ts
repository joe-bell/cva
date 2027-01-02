import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import snapshot from "../content/project-stats.json";
import { DOWNLOADS_ENDPOINT, STARS_ENDPOINT, statsResponse } from "./stats";

const url = "https://cva.style/api/stats";
const reports = {
  "class-variance-authority": { downloads: 92_000_000, end: "2027-01-08" },
  cva: { downloads: 4_000_000, end: "2027-01-08" },
};
const stats = {
  downloads: {
    end: "2027-01-08",
    packages: { "class-variance-authority": 92_000_000, cva: 4_000_000 },
  },
  stars: 7_000,
};

function setup({
  npm = () => Response.json(reports),
  github = () => Response.json({ stargazers_count: 7_000 }),
} = {}) {
  const entries = new Map<string, Response>();
  const waitUntil = vi.fn();
  const cache = {
    match: async (key: RequestInfo | URL) => entries.get(String(key))?.clone(),
    put: async (key: RequestInfo | URL, response: Response) => {
      entries.set(String(key), response);
    },
  };
  const fetchImpl = vi.fn(async (input: string, _init: RequestInit) =>
    input === DOWNLOADS_ENDPOINT ? npm() : github(),
  );
  return {
    expire: (name: string) => entries.delete(`${url}/${name}`),
    edgeCache: (name: string) =>
      entries.get(`${url}/${name}`)?.headers.get("Cache-Control"),
    fetchImpl,
    waitUntil,
    get: (request = new Request(url)) =>
      statsResponse(request, { cache, waitUntil, fetchImpl }),
  };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("statsResponse", () => {
  it("combines both sources and caches them for a week", async () => {
    const { edgeCache, fetchImpl, get, waitUntil } = setup();
    const response = await get();

    await expect(response.json()).resolves.toEqual(stats);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(edgeCache("downloads")).toBe("public, max-age=604800");
    expect(edgeCache("stars")).toBe("public, max-age=604800");
    expect(waitUntil.mock.calls).toEqual([
      [expect.any(Promise)],
      [expect.any(Promise)],
    ]);
    const init = {
      headers: { "User-Agent": "cva.style" },
      redirect: "manual",
      signal: expect.any(AbortSignal),
    };
    expect(fetchImpl.mock.calls).toEqual([
      [DOWNLOADS_ENDPOINT, init],
      [STARS_ENDPOINT, init],
    ]);
  });

  it("serves the cached stats whatever the query string", async () => {
    const { fetchImpl, get } = setup();
    await get();
    const response = await get(new Request(`${url}?bust=1`));

    await expect(response.json()).resolves.toEqual(stats);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("returns the checked-in stars and retries only GitHub soon when it fails", async () => {
    const { edgeCache, expire, fetchImpl, get } = setup({
      github: () => new Response(null, { status: 403 }),
    });

    await expect((await get()).json()).resolves.toEqual({
      ...stats,
      stars: snapshot.stars,
    });
    expect(edgeCache("stars")).toBe("public, max-age=300");
    expect(edgeCache("downloads")).toBe("public, max-age=604800");
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "Could not read stars: Error: HTTP 403",
    );

    expire("stars");
    await get();
    expect(fetchImpl.mock.calls.map(([input]) => input)).toEqual([
      DOWNLOADS_ENDPOINT,
      STARS_ENDPOINT,
      STARS_ENDPOINT,
    ]);
  });

  it.each([
    ["a missing stable report", { cva: reports.cva }],
    ["a missing beta report", { ...reports, cva: undefined }],
    [
      "an invalid date",
      {
        ...reports,
        "class-variance-authority": { downloads: 92_000_000, end: "soon" },
      },
    ],
    [
      "different weeks",
      { ...reports, cva: { ...reports.cva, end: "2027-01-07" } },
    ],
    [
      "an implausibly low count",
      { ...reports, cva: { ...reports.cva, downloads: 0 } },
    ],
    [
      "a count that is not a number",
      { ...reports, cva: { ...reports.cva, downloads: "4M" } },
    ],
  ])("returns the checked-in downloads for %s", async (_label, data) => {
    const { get } = setup({ npm: () => Response.json(data) });

    await expect((await get()).json()).resolves.toEqual({
      ...stats,
      downloads: snapshot.downloads,
    });
  });

  it("uses the global fetch by default", async () => {
    const { fetchImpl } = setup();
    vi.stubGlobal("fetch", fetchImpl);
    const response = await statsResponse(new Request(url), {
      cache: { match: async () => undefined, put: async () => {} },
      waitUntil: () => {},
    });

    await expect(response.json()).resolves.toEqual(stats);
  });

  it("answers HEAD without a body", async () => {
    const response = await setup().get(new Request(url, { method: "HEAD" }));

    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
  });

  it("rejects other methods", async () => {
    const { fetchImpl, get } = setup();
    const response = await get(new Request(url, { method: "POST" }));

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, HEAD");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
