import {
  PUBLIC_API_CACHE_KEYS,
  cachedPublicJson,
  getDatabase,
  json,
  loadGitHubToolMetadata,
  type Env
} from "../../../_shared";
import { getPublicToolRepo } from "../../../../src/tool-helpers";

const PUBLIC_TOOL_REPO_TTL_SECONDS = 60 * 60 * 24;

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
      () => loadGitHubToolMetadata(repository.url, { token: env.GITHUB_TOKEN, cacheBaseUrl: request.url }),
      {
        cacheKey: `${PUBLIC_API_CACHE_KEYS.toolRepo}:${repository.path.toLowerCase()}`,
        cacheVersion: "1",
        ttlSeconds: PUBLIC_TOOL_REPO_TTL_SECONDS,
        waitUntil
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("not found")) return unavailable(404, "not_found");
    if (message.includes("rate limit")) return unavailable(503, "rate_limited");
    if (message.includes("timed out")) return unavailable(504, "timed_out");
    return unavailable(502, "failed");
  }
};
