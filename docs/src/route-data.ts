import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { markdownPathFromEntryId } from "./lib/docs-routes";

// Make the header logo/title link version-aware: on the beta docs it points to
// the beta home (`/beta/`), otherwise the stable home (`/`, Starlight's default).
export const onRequest = defineRouteMiddleware((context) => {
  const { entry, head } = context.locals.starlightRoute;

  // Describe the project and its author on the stable home page, so search
  // engines and AI assistants can tell what the site is and who makes it.
  if (context.url.pathname === "/") {
    head.push({
      tag: "script",
      attrs: { type: "application/ld+json" },
      // Escape `<` so frontmatter text can never close the script element.
      content: JSON.stringify(structuredData(entry.data.description)).replace(
        /</g,
        "\\u003c",
      ),
    });
  }

  if (context.url.pathname.startsWith("/beta")) {
    context.locals.starlightRoute.siteTitleHref = "/beta/";
  }

  if (!entry.data.draft && entry.id !== "404" && !entry.id.endsWith("/404")) {
    head.push({
      tag: "link",
      attrs: {
        rel: "alternate",
        type: "text/markdown",
        href: markdownPathFromEntryId(entry.id),
      },
    });
  }
});

const site = "https://cva.style/";
const author = "https://joebell.studio/#person";

const structuredData = (description?: string) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site}#website`,
      name: "cva",
      alternateName: "Class Variance Authority",
      url: site,
      description,
      inLanguage: "en",
      publisher: { "@id": author },
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${site}#software`,
      name: "cva",
      alternateName: "class-variance-authority",
      description,
      url: site,
      codeRepository: "https://github.com/joe-bell/cva",
      programmingLanguage: "TypeScript",
      runtimePlatform: "JavaScript",
      license: "https://www.apache.org/licenses/LICENSE-2.0",
      author: { "@id": author },
      sameAs: [
        "https://github.com/joe-bell/cva",
        "https://www.npmjs.com/package/class-variance-authority",
        "https://www.npmjs.com/package/cva",
      ],
    },
    {
      "@type": "Person",
      "@id": author,
      name: "Joe Bell",
      url: "https://joebell.studio/",
    },
  ],
});
