import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DOWNLOADS_ENDPOINT,
  STARS_ENDPOINT,
  projectStatsResponse,
} from "./stats";

const url = "https://cva.style/api/stats";
const reports = {
  "class-variance-authority": { downloads: 92_000_000, end: "2027-01-01" },
  cva: { downloads: 4_000_000, end: "2027-01-01" },
};
const stats = {
  downloads: {
    end: "2027-01-01",
    packages: { "class-variance-authority": 92_000_000, cva: 4_000_000 },
  },
  stars: 7_000,
};

function setup({
  npm = () => Response.json(reports),
  github = () => Response.json({ repo: { stars: 7_000 } }),
}: { npm?: () => Response; github?: () => Response } = {}) {
  const entries = new Map<string, Response>();
  const cache = {
    match: vi.fn(async (key: RequestInfo | URL) =>
      entries.get(String(key))?.clone(),
    ),
    put: vi.fn(async (key: RequestInfo | URL, response: Response) => {
      entries.set(String(key), response);
    }),
  };
  const fetchImpl = vi.fn(async (input: string, _init: RequestInit) =>
    input === DOWNLOADS_ENDPOINT ? npm() : github(),
  );
  const waitUntil = vi.fn();
  return {
    entries,
    fetchImpl,
    get: (request = new Request(url)) =>
      projectStatsResponse(request, { cache, waitUntil, fetchImpl }),
  };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("projectStatsResponse", () => {
  it("combines both sources and caches them for a week", async () => {
    const { entries, fetchImpl, get } = setup();
    const response = await get();

    await expect(response.json()).resolves.toEqual(stats);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(entries.get(url)?.headers.get("Cache-Control")).toBe(
      "public, max-age=604800",
    );
    expect(fetchImpl.mock.calls.map(([input]) => input)).toEqual([
      DOWNLOADS_ENDPOINT,
      STARS_ENDPOINT,
    ]);
  });

  it("serves the cached stats whatever the query string", async () => {
    const { entries, fetchImpl, get } = setup();
    await get();
    entries.get(url)?.headers.set("Age", "500000");
    const response = await get(new Request(`${url}?bust=1`));

    await expect(response.json()).resolves.toEqual(stats);
    expect(response.headers.get("Age")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("keeps the working source and retries soon when one fails", async () => {
    const { entries, get } = setup({
      github: () => new Response(null, { status: 403 }),
    });
    const response = await get();

    await expect(response.json()).resolves.toEqual({ ...stats, stars: null });
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(entries.get(url)?.headers.get("Cache-Control")).toBe(
      "public, max-age=300",
    );
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "Could not read GitHub stars: Error: HTTP 403",
    );
  });

  it.each([
    ["a missing package", { cva: reports.cva }],
    [
      "a missing beta report",
      { "class-variance-authority": reports["class-variance-authority"] },
    ],
    [
      "an invalid date",
      {
        ...reports,
        "class-variance-authority": { downloads: 92_000_000, end: "soon" },
      },
    ],
    [
      "an implausibly low count",
      { ...reports, cva: { downloads: 0, end: "2027-01-01" } },
    ],
    [
      "a count that is not a number",
      { ...reports, cva: { downloads: "4000000", end: "2027-01-01" } },
    ],
  ])("rejects npm data with %s", async (_label, data) => {
    const { get } = setup({ npm: () => Response.json(data) });

    await expect((await get()).json()).resolves.toEqual({
      ...stats,
      downloads: null,
    });
  });

  it("rejects a star response without a repository", async () => {
    const { get } = setup({ github: () => Response.json({}) });

    await expect((await get()).json()).resolves.toEqual({
      ...stats,
      stars: null,
    });
  });

  it("uses the global fetch by default", async () => {
    const { fetchImpl } = setup();
    vi.stubGlobal("fetch", fetchImpl);
    const response = await projectStatsResponse(new Request(url), {
      cache: { match: async () => undefined, put: async () => {} },
      waitUntil: () => {},
    });

    await expect(response.json()).resolves.toEqual(stats);
  });

  it("allows only GET", async () => {
    const { fetchImpl, get } = setup();
    const response = await get(new Request(url, { method: "POST" }));

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
