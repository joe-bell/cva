import { describe, expect, it } from "vitest";
import stable from "class-variance-authority/package.json" with { type: "json" };
import beta from "cva/package.json" with { type: "json" };
import {
  parseAuthor,
  structuredData,
  structuredDataScript,
} from "./structured-data";

const site = new URL("https://example.com");

const packages = {
  stable: {
    name: "stable-pkg",
    description: "Stable",
    repository: "https://github.com/owner/repo.git",
    author: "Ada Lovelace <ada@example.com> (https://ada.example)",
  },
  beta: {
    name: "beta-pkg",
    description: "Beta Package",
    repository: "https://github.com/owner/repo.git",
    author: "Ada Lovelace <ada@example.com> (https://ada.example)",
  },
};

describe("parseAuthor", () => {
  it("reads npm's author shorthand", () => {
    expect(parseAuthor("Ada Lovelace (https://ada.example)")).toEqual({
      name: "Ada Lovelace",
      url: "https://ada.example",
    });
    expect(parseAuthor("Ada Lovelace <ada@example.com>")).toEqual({
      name: "Ada Lovelace",
      url: undefined,
    });
  });

  it("falls back to the raw string when it cannot be parsed", () => {
    expect(parseAuthor("(https://ada.example)")).toEqual({
      name: "(https://ada.example)",
      url: undefined,
    });
  });
});

describe("structuredData", () => {
  it("derives every value from the site and package manifests", () => {
    expect(
      structuredData({
        site,
        siteTitle: "Site",
        description: "About",
        packages,
      }),
    ).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": "https://example.com/#website",
          name: "Site",
          alternateName: "Beta Package",
          url: "https://example.com/",
          description: "About",
          inLanguage: "en",
          publisher: { "@id": "https://ada.example/#person" },
        },
        {
          "@type": "SoftwareSourceCode",
          "@id": "https://example.com/#software",
          name: "beta-pkg",
          alternateName: "stable-pkg",
          description: "About",
          url: "https://example.com/",
          codeRepository: "https://github.com/owner/repo",
          programmingLanguage: "TypeScript",
          runtimePlatform: "JavaScript",
          license: "https://github.com/owner/repo/blob/HEAD/LICENSE",
          author: { "@id": "https://ada.example/#person" },
          sameAs: [
            "https://github.com/owner/repo",
            "https://www.npmjs.com/package/stable-pkg",
            "https://www.npmjs.com/package/beta-pkg",
          ],
        },
        {
          "@type": "Person",
          "@id": "https://ada.example/#person",
          name: "Ada Lovelace",
          url: "https://ada.example",
        },
      ],
    });
  });

  it("identifies an author without a URL against the site", () => {
    const author = "Ada Lovelace";
    const graph = structuredData({
      site,
      siteTitle: "Site",
      description: undefined,
      packages: {
        stable: { ...packages.stable, author },
        beta: { ...packages.beta, author },
      },
    })["@graph"];

    expect(graph[2]).toEqual({
      "@type": "Person",
      "@id": "https://example.com/#author",
      name: "Ada Lovelace",
      url: undefined,
    });
  });

  it("reads the workspace package manifests by default", () => {
    const [, software] = structuredData({
      site,
      siteTitle: "Site",
      description: undefined,
    })["@graph"];

    expect(software).toMatchObject({
      name: beta.name,
      alternateName: stable.name,
      codeRepository: beta.repository.replace(/\.git$/, ""),
      license: `${beta.repository.replace(/\.git$/, "")}/blob/HEAD/LICENSE`,
    });
  });
});

describe("structuredDataScript", () => {
  it("escapes `<` so the JSON can't close its script element", () => {
    const script = structuredDataScript({
      site,
      siteTitle: "Site",
      description: "</script><script>alert(1)</script>",
      packages,
    });

    expect(script).not.toContain("<");
    expect(JSON.parse(script)["@graph"][0].description).toBe(
      "</script><script>alert(1)</script>",
    );
  });
});
