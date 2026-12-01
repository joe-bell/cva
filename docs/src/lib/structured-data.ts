import stable from "../../../packages/class-variance-authority/package.json" with { type: "json" };
import beta from "../../../packages/cva/package.json" with { type: "json" };

interface Manifest {
  name: string;
  description: string;
  repository: string;
  license: string;
  author: string;
}

interface StructuredDataOptions {
  site: URL;
  siteTitle: string;
  description: string | undefined;
  packages?: { stable: Manifest; beta: Manifest };
}

// Parse npm's `Name <email> (url)` author shorthand.
export function parseAuthor(author: string) {
  const match = /^([^<(]+?)\s*(?:<[^>]*>)?\s*(?:\(([^)]+)\))?$/.exec(author);
  return { name: match?.[1] ?? author, url: match?.[2] };
}

// Describe the site, the library and its author for search engines and AI
// assistants. Every value comes from the Astro config or the package
// manifests, so changing a name, license or repository there updates it here.
export function structuredData({
  site,
  siteTitle,
  description,
  packages = { stable, beta },
}: StructuredDataOptions) {
  const siteUrl = new URL("/", site).href;
  const repository = packages.beta.repository.replace(/\.git$/, "");
  const author = parseAuthor(packages.beta.author);
  const authorId = author.url
    ? `${new URL("/", author.url).href}#person`
    : `${siteUrl}#author`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        name: siteTitle,
        alternateName: packages.beta.description,
        url: siteUrl,
        description,
        inLanguage: "en",
        publisher: { "@id": authorId },
      },
      {
        "@type": "SoftwareSourceCode",
        "@id": `${siteUrl}#software`,
        name: packages.beta.name,
        alternateName: packages.stable.name,
        description,
        url: siteUrl,
        codeRepository: repository,
        programmingLanguage: "TypeScript",
        runtimePlatform: "JavaScript",
        license: `https://spdx.org/licenses/${packages.beta.license}.html`,
        author: { "@id": authorId },
        sameAs: [
          repository,
          ...[packages.stable, packages.beta].map(
            ({ name }) => `https://www.npmjs.com/package/${name}`,
          ),
        ],
      },
      {
        "@type": "Person",
        "@id": authorId,
        name: author.name,
        url: author.url,
      },
    ],
  };
}

// Serialize for a `<script type="application/ld+json">` element, escaping `<`
// so frontmatter text can never close the script element.
export function structuredDataScript(options: StructuredDataOptions) {
  return JSON.stringify(structuredData(options)).replace(/</g, "\\u003c");
}
