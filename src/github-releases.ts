import { isPublicToolReleases, type PublicToolReleases } from "../shared/github-releases";

export const PUBLIC_TOOL_RELEASES_CACHE_TTL_MS = 10 * 60 * 1000;
const PUBLIC_TOOL_RELEASES_CACHE_PREFIX = "htools_tool_releases_v1:";

export class GitHubReleasesRequestError extends Error {
  constructor(readonly code: "missing" | "limited" | "failed") {
    super(code);
    this.name = "GitHubReleasesRequestError";
  }
}

export function readCachedToolReleases(
  toolId: string,
  now = Date.now()
): PublicToolReleases | null {
  if (!toolId || typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PUBLIC_TOOL_RELEASES_CACHE_PREFIX + toolId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const entry = parsed as { cachedAt?: unknown; data?: unknown };
    if (
      typeof entry.cachedAt !== "number" ||
      now - entry.cachedAt >= PUBLIC_TOOL_RELEASES_CACHE_TTL_MS ||
      !isPublicToolReleases(entry.data)
    ) {
      sessionStorage.removeItem(PUBLIC_TOOL_RELEASES_CACHE_PREFIX + toolId);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeCachedToolReleases(toolId: string, data: PublicToolReleases, now = Date.now()) {
  if (!toolId || typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(
      PUBLIC_TOOL_RELEASES_CACHE_PREFIX + toolId,
      JSON.stringify({ cachedAt: now, data })
    );
  } catch {
    // 会话存储不可用或超限时直接跳过缓存写入。
  }
}

export async function loadToolReleases(
  toolId: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch
): Promise<PublicToolReleases> {
  const cached = readCachedToolReleases(toolId);
  if (cached) return cached;

  const response = await fetchImpl(`/api/tools/${encodeURIComponent(toolId)}/releases`, {
    signal,
    credentials: "omit",
    headers: { Accept: "application/json" }
  });
  if (!response.ok) {
    throw new GitHubReleasesRequestError(
      response.status === 404
        ? "missing"
        : response.status === 429 || response.status === 503
          ? "limited"
          : "failed"
    );
  }

  const data: unknown = await response.json();
  if (!isPublicToolReleases(data)) throw new GitHubReleasesRequestError("failed");
  writeCachedToolReleases(toolId, data);
  return data;
}
