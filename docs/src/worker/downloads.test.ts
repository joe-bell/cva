import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DOWNLOADS_ENDPOINT, downloadsResponse } from "./downloads";

const url = "https://cva.style/api/downloads";
const reports = {
  "class-variance-authority": { downloads: 92_000_000, end: "2027-01-01" },
  cva: { downloads: 4_000_000, end: "2027-01-01" },
};
const downloads = {
  end: "2027-01-01",
  packages: { "class-variance-authority": 92_000_000, cva: 4_000_000 },
};

function setup(npm = () => Response.json(reports)) {
  const entries = new Map<string, Response>();
  const cache = {
    match: async (key: RequestInfo | URL) => entries.get(String(key))?.clone(),
    put: async (key: RequestInfo | URL, response: Response) => {
      entries.set(String(key), response);
    },
  };
  const fetchImpl = vi.fn(async (_input: string, _init: RequestInit) => npm());
  return {
    entries,
    fetchImpl,
    get: (request = new Request(url)) =>
      downloadsResponse(request, { cache, waitUntil: () => {}, fetchImpl }),
  };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("downloadsResponse", () => {
  it("reads npm and caches the result for a week", async () => {
    const { entries, fetchImpl, get } = setup();
    const response = await get();

    await expect(response.json()).resolves.toEqual(downloads);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(entries.get(url)?.headers.get("Cache-Control")).toBe(
      "public, max-age=604800",
    );
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith(DOWNLOADS_ENDPOINT, {
      redirect: "manual",
      signal: expect.any(AbortSignal),
    });
  });

  it("serves the cached result whatever the query string", async () => {
    const { entries, fetchImpl, get } = setup();
    await get();
    entries.get(url)?.headers.set("Age", "500000");
    const response = await get(new Request(`${url}?bust=1`));

    await expect(response.json()).resolves.toEqual(downloads);
    expect(response.headers.get("Age")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("returns null and retries soon when npm fails", async () => {
    const { entries, get } = setup(() => new Response(null, { status: 503 }));
    const response = await get();

    await expect(response.json()).resolves.toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(entries.get(url)?.headers.get("Cache-Control")).toBe(
      "public, max-age=300",
    );
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "Could not read npm downloads: Error: HTTP 503",
    );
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
    ["an implausibly low count", { ...reports, cva: { downloads: 0 } }],
    ["a count that is not a number", { ...reports, cva: { downloads: "4M" } }],
  ])("rejects %s", async (_label, data) => {
    const { get } = setup(() => Response.json(data));

    await expect((await get()).json()).resolves.toBeNull();
  });

  it("uses the global fetch by default", async () => {
    vi.stubGlobal("fetch", async () => Response.json(reports));
    const response = await downloadsResponse(new Request(url), {
      cache: { match: async () => undefined, put: async () => {} },
      waitUntil: () => {},
    });

    await expect(response.json()).resolves.toEqual(downloads);
  });

  it("allows only GET", async () => {
    const { fetchImpl, get } = setup();
    const response = await get(new Request(url, { method: "POST" }));

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
