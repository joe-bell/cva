import { file, glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";
import { docsVersionsLoader } from "starlight-versions/loader";
import { format } from "date-fns";

const DECIMAL_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"] as const;
const NONBREAKING_SPACE = "\u00a0";
const decimalNumber = new Intl.NumberFormat("en-US", {
  maximumSignificantDigits: 3,
});

const bundleSizeSchema = z
  .object({
    passed: z.literal(true),
    size: z.int().positive(),
    sizeLimit: z.int().positive(),
  })
  .strict()
  .refine(({ size, sizeLimit }) => size <= sizeLimit, {
    message: "Bundle size must not exceed its limit.",
    path: ["size"],
  })
  .transform((data) => {
    const magnitude = Math.min(
      Math.floor(Math.log10(data.size) / 3),
      DECIMAL_UNITS.length - 1,
    );
    const value = data.size / 1000 ** magnitude;

    return {
      ...data,
      formattedSize: `${decimalNumber.format(value)}${NONBREAKING_SPACE}${DECIMAL_UNITS[magnitude]}`,
    };
  });

const countSchema = z.int().nonnegative();

// Shown until the homepage script loads newer stats from the Worker.
const projectStatsSchema = z
  .object({
    downloads: z
      .object({
        end: z.iso.date(),
        packages: z
          .object({
            "class-variance-authority": countSchema,
            cva: countSchema,
          })
          .strict(),
      })
      .strict(),
    stars: countSchema,
  })
  .strict();

export const collections = {
  docs: defineCollection({
    loader: docsLoader(),
    // Require a `description` on every page — Starlight's own schema leaves
    // it optional, but every page here needs one for SEO/OG meta.
    schema: docsSchema({ extend: z.object({ description: z.string() }) }),
  }),
  versions: defineCollection({ loader: docsVersionsLoader() }),
  bundleSizes: defineCollection({
    loader: file("./.generated/bundle-sizes.json"),
    schema: bundleSizeSchema,
  }),
  projectStats: defineCollection({
    loader: glob({ pattern: "project-stats.json", base: "./src/content" }),
    schema: projectStatsSchema,
  }),
  tutorials: defineCollection({
    loader: glob({ pattern: "**/*.json", base: "./src/content/tutorials" }),
    schema: () => {
      const common = z.object({
        title: z.string(),
        author: z.string(),
        date: z.string().transform((string) => {
          const date = new Date(string);
          return {
            string,
            localeString: format(date, "do MMMM y"),
            object: date,
          };
        }),
        language: z.enum(["en"]),
        package: z.enum(["class-variance-authority", "cva"]),
      });

      return z.discriminatedUnion("format", [
        common.extend({ format: z.literal("Audio"), url: z.url() }),
        common.extend({ format: z.literal("Article"), url: z.url() }),
        common.extend({ format: z.literal("YouTube"), youtubeId: z.string() }),
      ]);
    },
  }),
};
