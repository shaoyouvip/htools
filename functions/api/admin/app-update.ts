import {
  PUBLIC_API_CACHE_KEYS,
  cachedPublicJson,
  json,
  requireAdmin,
  type Env
} from "../../_shared";
import { GitHubReleasesError, loadPublicGitHubReleases } from "../../_public-releases";

const APP_REPOSITORY = "shaoyouvip/htools";
const APP_UPDATE_CACHE_TTL_SECONDS = 60 * 60 * 6;

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  const unavailable = (status: number, code: string) =>
    json({ error: code, code }, { status, headers: { "Cache-Control": "no-store" } });

  try {
    const forceRefresh = new URL(request.url).searchParams.get("refresh") === "1";
    const loadReleases = () =>
      loadPublicGitHubReleases(APP_REPOSITORY, {
        token: env.GITHUB_TOKEN,
        includeBody: true
      });
    if (forceRefresh) {
      const payload = await loadReleases();
      return json(payload, {
        headers: { "Cache-Control": "private, no-store" }
      });
    }
    return await cachedPublicJson(
      request,
      loadReleases,
      {
        cacheKey: PUBLIC_API_CACHE_KEYS.appUpdate,
        cacheVersion: "1",
        ttlSeconds: APP_UPDATE_CACHE_TTL_SECONDS,
        responseCacheControl: "private, no-cache, max-age=0",
        waitUntil
      }
    );
  } catch (error) {
    if (error instanceof GitHubReleasesError) {
      if (error.code === "not_found") return unavailable(404, "not_found");
      if (error.code === "rate_limited") return unavailable(503, "rate_limited");
      if (error.code === "timed_out") return unavailable(504, "timed_out");
    }
    return unavailable(502, "failed");
  }
};
