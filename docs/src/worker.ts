import {
  acceptsMarkdown,
  markdownAssetRequests,
  markdownResponse,
  isHtmlResponse,
  withAcceptVary,
} from "./worker/negotiate";
import { PROJECT_STATS_PATH } from "./lib/project-stats";
import { projectStatsResponse } from "./worker/stats";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === PROJECT_STATS_PATH) {
      return projectStatsResponse(request, {
        cache: await caches.open("project-stats"),
        waitUntil: (promise) => ctx.waitUntil(promise),
      });
    }

    if (url.pathname.endsWith(".md")) {
      const response = await env.ASSETS.fetch(request);
      if (response.status === 200 || response.status === 304) {
        return markdownResponse(response, request.method);
      }
      return response;
    }

    if (acceptsMarkdown(request)) {
      for (const markdownRequest of markdownAssetRequests(request)) {
        const response = await env.ASSETS.fetch(markdownRequest);
        if (response.status === 200 || response.status === 304) {
          return markdownResponse(response, request.method);
        }
      }
    }

    const response = await env.ASSETS.fetch(request);
    return (response.status === 200 || response.status === 304) &&
      isHtmlResponse(response)
      ? withAcceptVary(response)
      : response;
  },
};
