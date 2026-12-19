import {
  PUBLIC_API_CACHE_KEYS,
  cachedPublicJson,
  getDatabase,
  json,
  type Env
} from "../../../_shared";
import { GitHubReleasesError, loadPublicGitHubReleases } from "../../../_public-releases";
import { getPublicToolRepo } from "../../../../src/tool-helpers";

export const onRequestGet: PagesFunction<Env> = async ({ request, env, params, waitUntil }) => {
  const unavailable = (status: number, code: string) =>
    json({ error: code, code }, { status, headers: { "Cache-Control": "no-store" } });
  const id = String(params.id ?? "");
  if (!id || id.length > 256 || new URL(request.url).search) return unavailable(400, "invalid_request");

  try {
    const db = await getDatabase(env);
    const row = await db.prepare("SELECT url FROM tools WHERE id = ?").bind(id).first<{ url: string }>();
    const repository = getPublicToolRepo(row?.url);
    if (!repository) return unavailable(404, "not_found");

    return await cachedPublicJson(
      request,
      () => loadPublicGitHubReleases(repository.path, { token: env.GITHUB_TOKEN }),
      {
        cacheKey: `${PUBLIC_API_CACHE_KEYS.toolReleases}:${repository.path.toLowerCase()}`,
        cacheVersion: "2",
        ttlSeconds: 60 * 60 * 24,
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
