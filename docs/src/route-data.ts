import { defineRouteMiddleware } from "@astrojs/starlight/route-data";
import { markdownPathFromEntryId } from "./lib/docs-routes";
import { structuredDataScript } from "./lib/structured-data";

// Make the header logo/title link version-aware: on the beta docs it points to
// the beta home (`/beta/`), otherwise the stable home (`/`, Starlight's default).
export const onRequest = defineRouteMiddleware((context) => {
  const { entry, head } = context.locals.starlightRoute;

  // Describe the project and its author on the stable home page, so search
  // engines and AI assistants can tell what the site is and who makes it.
  if (context.url.pathname === "/" && context.site) {
    head.push({
      tag: "script",
      attrs: { type: "application/ld+json" },
      content: structuredDataScript({
        site: context.site,
        siteTitle: context.locals.starlightRoute.siteTitle,
        description: entry.data.description,
      }),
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
