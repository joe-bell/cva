import { defineConfig, fontProviders } from "astro/config";
import starlight from "@astrojs/starlight";
import cloudflare from "@astrojs/cloudflare";
import starlightLlmsTxt from "starlight-llms-txt";
import starlightVersions from "starlight-versions";
import { satteri } from "@astrojs/markdown-satteri";
import tailwindcss from "@tailwindcss/vite";
import { orderRedirects } from "./src/integrations/order-redirects";
import { markdownMirrors } from "./src/integrations/markdown-mirrors";
import { versionRedirects } from "./src/integrations/version-redirects";
import { workerEntrypoint } from "./src/integrations/worker-entrypoint";
import cloudflareConfig from "./cloudflare.config";

const site = "https://cva.style";
const googleAnalyticsId = "G-E8Z8HL9WXF";

const config = {
  title: "cva",
  favicon: "/assets/img/favicon.png",
  editLink: {
    baseUrl: "https://github.com/joe-bell/cva/tree/main/docs/",
  },
};

const versions = [{ slug: "beta", label: "Beta" }] as const;

export default defineConfig({
  site,
  output: "static",
  session: false,
  // Starlight 0.43 follows Astro's scoped style strategy instead of forcing
  // `where`; keep `where` so scoped styles keep their low specificity.
  scopedStyleStrategy: "where",
  adapter: cloudflare({
    imageService: "compile",
    prerenderEnvironment: "node",
  }),
  redirects: {
    "/sponsors": "https://github.com/sponsors/joe-bell",
    "/beta/sponsors": "https://github.com/sponsors/joe-bell",
    // Preserve inbound links from the previous Nextra docs, which served pages
    // under `/docs/*`.
    // Note: the `/docs/*` catch-all is defined in `public/_redirects`; a
    // spread redirect here would compile to an `/index.html` target which
    // Cloudflare rejects as a loop.
    "/docs": "/",
    // The beta "Utilities" page became "Tools" when the `cva/tools` entry
    // point landed.
    "/beta/getting-started/utilities": "/beta/getting-started/tools",
  },
  markdown: {
    processor: satteri({ features: { smartPunctuation: true } }),
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Inter",
      cssVariable: "--font-inter",
      options: {
        variants: [
          {
            weight: "100 900",
            style: "normal",
            src: ["./src/assets/fonts/inter-var-latin.woff2"],
            display: "optional",
            unicodeRange: [
              "U+0000-00FF",
              "U+0131",
              "U+0152-0153",
              "U+02BB-02BC",
              "U+02C6",
              "U+02DA",
              "U+02DC",
              "U+2000-206F",
              "U+2074",
              "U+20AC",
              "U+2122",
              "U+2191",
              "U+2193",
              "U+2212",
              "U+2215",
              "U+FEFF",
              "U+FFFD",
            ],
          },
        ],
      },
    },
  ],
  integrations: [
    starlight({
      ...config,
      routeMiddleware: "./src/route-data.ts",
      components: {
        Head: "./src/components/head.astro",
        PageTitle: "./src/components/page-title.astro",
        SiteTitle: "./src/components/site-title.astro",
      },
      description: "Class Variance Authority",
      credits: false,
      logo: { src: "./src/assets/logo.svg", replacesTitle: true },
      social: [
        {
          icon: "heart",
          label: "Sponsors",
          href: "/sponsors",
        },
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/joe-bell/cva",
        },
        {
          icon: "x.com",
          label: "X",
          href: "https://joebell.studio/x",
        },
        {
          icon: "blueSky",
          label: "Bluesky",
          href: "https://joebell.studio/bluesky",
        },
      ],
      // Sidebar for the current (stable) version.
      // Each archived version (e.g. `beta`) defines its own sidebar in
      // `src/content/versions/*.json`.
      sidebar: [
        {
          label: "Introduction",
          link: "/",
        },
        {
          label: "Getting Started",
          items: [
            { label: "Installation", link: "/getting-started/installation" },
            { label: "Variants", link: "/getting-started/variants" },
            { label: "TypeScript", link: "/getting-started/typescript" },
            {
              label: "Extending Components",
              link: "/getting-started/extending-components",
            },
            {
              label: "Composing Components",
              link: "/getting-started/composing-components",
            },
          ],
        },
        {
          label: "Examples",
          items: [
            {
              label: "11ty",
              link: "/examples/11ty",
            },
            {
              label: "Astro",
              link: "/examples/astro",
            },
            {
              label: "BEM",
              link: "/examples/bem",
            },
            {
              label: "React",
              items: [
                { label: "CSS Modules", link: "/examples/react/css-modules" },
                { label: "Tailwind CSS", link: "/examples/react/tailwind-css" },
              ],
            },
            {
              label: "Svelte",
              link: "/examples/svelte",
            },
            {
              label: "Vue",
              link: "/examples/vue",
            },
            {
              label: "Other Use Cases",
              link: "/examples/other-use-cases",
            },
          ],
        },
        {
          label: "API Reference",
          link: "/api-reference",
        },
        {
          label: "Tutorials",
          link: "/tutorials",
        },
        {
          label: "FAQs",
          link: "/faqs",
        },
        {
          label: "Sponsor",
          link: "/sponsors",
          attrs: {
            target: "_blank",
          },
        },
        {
          label: "llms.txt",
          link: "/llms.txt",
        },
      ],
      plugins: [
        starlightLlmsTxt({
          exclude: versions.map((version) => `${version.slug}/**`),
          description:
            "Class Variance Authority documentation for the stable class-variance-authority package and the cva beta package.",
          details:
            "The abridged bundle contains stable documentation only. The complete bundle contains stable and beta documentation. Each page links to a Markdown mirror with a text/markdown alternate link. The home-page mirrors are /index.md and /beta/index.md; other pages use their path without a trailing slash followed by .md. You can also request a page with Accept: text/markdown.",
          // Match iframe removal in src/lib/html-to-markdown.ts.
          customSelectors: { all: ["iframe"] },
          optionalLinks: [
            {
              label: "Markdown mirrors",
              url: "https://cva.style/index.md",
              description:
                "Each documentation page is available as generated Markdown",
            },
          ],
          customSets: versions.map((version) => ({
            label: `cva@${version.slug}`,
            description: `Abridged documentation for the cva@${version.slug} release (https://cva.style/${version.slug})`,
            paths: [`${version.slug}/**`],
          })),
        }),
        starlightVersions({
          current: { label: "Latest" },
          versions: versions.map((version) => ({
            slug: version.slug,
            label: version.label,
          })),
        }),
      ],
      customCss: ["./src/styles/main.css"],
      head: [
        // Open Graph
        {
          tag: "meta",
          attrs: { property: "og:title", content: config.title },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image",
            content: new URL("/assets/img/og.png", site).toString(),
          },
        },
        {
          tag: "meta",
          attrs: {
            property: "og:image:alt",
            content:
              "Interweaving circle, upside-down triangle and triangle: forming the letters CVA",
          },
        },
        {
          tag: "meta",
          attrs: { property: "og:image:type", content: "image/png" },
        },
        {
          tag: "meta",
          attrs: { property: "og:image:width", content: "1280" },
        },
        {
          tag: "meta",
          attrs: { property: "og:image:height", content: "640" },
        },
        // iOS
        {
          tag: "link",
          attrs: { rel: "apple-touch-icon", content: config.favicon },
        },
        {
          tag: "meta",
          attrs: { name: "apple-mobile-web-app-title", content: config.title },
        },
        // Misc
        // Override Starlight's auto `twitter:site`, which it derives from the
        // X social link's path (`joebell.studio/x` → `@x`).
        {
          tag: "meta",
          attrs: { name: "twitter:site", content: "@joebell_" },
        },
        {
          tag: "meta",
          attrs: { name: "twitter:creator", content: "@joebell_" },
        },
        // Analytics: commands queue in `dataLayer` straight away, but gtag.js
        // itself only loads once the page has loaded and the main thread is
        // idle, so it never competes with the page's own resources.
        {
          tag: "script",
          content: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${googleAnalyticsId}');
              addEventListener('load', function () {
                var load = function () {
                  var script = document.createElement('script');
                  script.async = true;
                  script.src = 'https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}';
                  document.head.appendChild(script);
                };
                if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 3000 });
                else setTimeout(load, 0);
              }, { once: true });
            `,
        },
      ],
    }),
    orderRedirects(),
    markdownMirrors(),
    workerEntrypoint(cloudflareConfig.worker.entrypoint),
    versionRedirects({
      docs: "src/content/docs",
      versions: versions.map(({ slug }) => slug),
      versionedRedirectsToRoot: ["llms.txt"],
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
