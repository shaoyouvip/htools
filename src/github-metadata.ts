import type { GitHubToolMetadata } from "./types";
import { getGitHubRepoPath, normalizeHttpUrlInput } from "./tool-helpers";

type GitHubRepositoryResponse = {
  description?: string | null;
  forks_count?: number;
  full_name?: string;
  homepage?: string | null;
  html_url?: string;
  language?: string | null;
  license?: { name?: string | null; spdx_id?: string | null } | null;
  name?: string;
  owner?: { login?: string };
  private?: boolean;
  stargazers_count?: number;
  topics?: unknown;
  pushed_at?: string;
};

type BrowserGitHubMetadataOptions = {
  fetchImpl?: typeof fetch;
  forceRefresh?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export class BrowserGitHubMetadataError extends Error {
  constructor(
    readonly code:
      | "GITHUB_URL_INVALID"
      | "GITHUB_REPOSITORY_NOT_FOUND"
      | "GITHUB_RATE_LIMITED"
      | "GITHUB_METADATA_TIMEOUT"
      | "GITHUB_REQUEST_FAILED",
    message: string
  ) {
    super(message);
    this.name = "BrowserGitHubMetadataError";
  }
}

const browserGitHubMetadataCache = new Map<string, GitHubToolMetadata>();
export const GITHUB_METADATA_REQUEST_TIMEOUT_MS = 10_000;
export const PUBLIC_TOOL_REPO_CACHE_TTL_MS = 10 * 60 * 1000;
const PUBLIC_TOOL_REPO_CACHE_PREFIX = "htools_tool_repo_v1:";

function isGitHubToolMetadata(value: unknown): value is GitHubToolMetadata {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    ["owner", "repo", "fullName", "name", "description", "url", "demoUrl", "image", "language", "license"].every(
      (key) => typeof item[key] === "string"
    ) &&
    (item.stars === null || (typeof item.stars === "number" && Number.isSafeInteger(item.stars) && item.stars >= 0)) &&
    (item.forks === null || (typeof item.forks === "number" && Number.isSafeInteger(item.forks) && item.forks >= 0)) &&
    Array.isArray(item.topics) &&
    item.topics.every((topic) => typeof topic === "string") &&
    (item.pushedAt === undefined || typeof item.pushedAt === "string")
  );
}

export function readCachedPublicToolRepo(
  toolId: string,
  now = Date.now()
): GitHubToolMetadata | null {
  if (!toolId || typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(PUBLIC_TOOL_REPO_CACHE_PREFIX + toolId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const entry = parsed as { cachedAt?: unknown; data?: unknown };
    if (
      typeof entry.cachedAt !== "number" ||
      now - entry.cachedAt >= PUBLIC_TOOL_REPO_CACHE_TTL_MS ||
      !isGitHubToolMetadata(entry.data)
    ) {
      sessionStorage.removeItem(PUBLIC_TOOL_REPO_CACHE_PREFIX + toolId);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeCachedPublicToolRepo(toolId: string, data: GitHubToolMetadata, now = Date.now()) {
  if (!toolId || typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(
      PUBLIC_TOOL_REPO_CACHE_PREFIX + toolId,
      JSON.stringify({ cachedAt: now, data })
    );
  } catch {
    // 会话存储不可用或超限时直接跳过缓存写入。
  }
}

export async function loadPublicToolRepo(
  toolId: string,
  options: BrowserGitHubMetadataOptions = {}
): Promise<GitHubToolMetadata> {
  if (!options.forceRefresh) {
    const cached = readCachedPublicToolRepo(toolId);
    if (cached) return cached;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? GITHUB_METADATA_REQUEST_TIMEOUT_MS;
  const cancel = () => controller.abort();
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timeout = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await (options.fetchImpl ?? fetch)(
      `/api/tools/${encodeURIComponent(toolId)}/repo`,
      {
        headers: { Accept: "application/json" },
        credentials: "omit",
        signal: controller.signal
      }
    );
    if (response.status === 404) {
      throw new BrowserGitHubMetadataError("GITHUB_REPOSITORY_NOT_FOUND", "GitHub repository not found.");
    }
    if (response.status === 429 || response.status === 503) {
      throw new BrowserGitHubMetadataError("GITHUB_RATE_LIMITED", "GitHub API rate limit reached. Try again later.");
    }
    if (!response.ok) {
      throw new BrowserGitHubMetadataError("GITHUB_REQUEST_FAILED", `GitHub API request failed with status ${response.status}.`);
    }
    const data: unknown = await response.json();
    if (!isGitHubToolMetadata(data)) {
      throw new BrowserGitHubMetadataError("GITHUB_REQUEST_FAILED", "Invalid repository data.");
    }
    writeCachedPublicToolRepo(toolId, data);
    return data;
  } catch (error) {
    if (timedOut) {
      throw new BrowserGitHubMetadataError("GITHUB_METADATA_TIMEOUT", "GitHub metadata request timed out.");
    }
    if (error instanceof BrowserGitHubMetadataError) throw error;
    throw new BrowserGitHubMetadataError("GITHUB_REQUEST_FAILED", "Unable to load GitHub metadata.");
  } finally {
    globalThis.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", cancel);
  }
}

export async function loadBrowserGitHubMetadata(
  value: string,
  options: BrowserGitHubMetadataOptions = {}
): Promise<GitHubToolMetadata> {
  const normalizedUrl = normalizeHttpUrlInput(value);
  const repoPath = getGitHubRepoPath(normalizedUrl);
  if (!repoPath) {
    throw new BrowserGitHubMetadataError(
      "GITHUB_URL_INVALID",
      "URL must be a GitHub repository."
    );
  }

  const cacheKey = repoPath.toLowerCase();
  const cached = browserGitHubMetadataCache.get(cacheKey);
  if (cached && !options.forceRefresh) return cached;

  const [owner, repo] = repoPath.split("/");
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? GITHUB_METADATA_REQUEST_TIMEOUT_MS;
  const cancel = () => controller.abort();
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timeout = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  let data: GitHubRepositoryResponse;

  try {
    const response = await (options.fetchImpl ?? fetch)(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28"
        },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal
      }
    );

    if (response.status === 404) {
      throw new BrowserGitHubMetadataError(
        "GITHUB_REPOSITORY_NOT_FOUND",
        "GitHub repository not found."
      );
    }
    if (
      response.status === 429 ||
      (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")
    ) {
      throw new BrowserGitHubMetadataError(
        "GITHUB_RATE_LIMITED",
        "GitHub API rate limit reached. Try again later."
      );
    }
    if (!response.ok) {
      throw new BrowserGitHubMetadataError(
        "GITHUB_REQUEST_FAILED",
        `GitHub API request failed with status ${response.status}.`
      );
    }

    data = (await response.json()) as GitHubRepositoryResponse;
  } catch (error) {
    if (timedOut) {
      throw new BrowserGitHubMetadataError(
        "GITHUB_METADATA_TIMEOUT",
        "GitHub metadata request timed out."
      );
    }
    if (error instanceof BrowserGitHubMetadataError) throw error;
    throw new BrowserGitHubMetadataError(
      "GITHUB_REQUEST_FAILED",
      "Unable to load GitHub metadata."
    );
  } finally {
    globalThis.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", cancel);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) throw new BrowserGitHubMetadataError("GITHUB_REQUEST_FAILED", "Invalid repository data.");
  if (data.private === true) {
    throw new BrowserGitHubMetadataError(
      "GITHUB_REPOSITORY_NOT_FOUND",
      "GitHub repository not found."
    );
  }

  const fullName = readText(data.full_name) || repoPath;
  const repoName = readText(data.name) || repo;
  const repoOwner = readText(data.owner?.login) || owner;
  const metadata: GitHubToolMetadata = {
    owner: repoOwner,
    repo: repoName,
    fullName,
    name: repoName,
    description: readText(data.description) || fullName,
    url: normalizeUrl(data.html_url) || `https://github.com/${repoPath}`,
    demoUrl: normalizeUrl(data.homepage),
    image: `https://opengraph.githubassets.com/htools/${repoPath}`,
    stars: readCount(data.stargazers_count),
    forks: readCount(data.forks_count),
    language: readText(data.language),
    license: normalizeLicense(data.license),
    topics: normalizeTopics(data.topics),
    pushedAt: readText(data.pushed_at)
  };

  browserGitHubMetadataCache.set(cacheKey, metadata);
  return metadata;
}

function readCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeUrl(value: unknown) {
  const normalized = normalizeHttpUrlInput(readText(value));
  if (!normalized) return "";
  try {
    const url = new URL(normalized);
    return /^https?:$/.test(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeLicense(value: GitHubRepositoryResponse["license"]) {
  const spdxId = readText(value?.spdx_id);
  return spdxId && spdxId.toUpperCase() !== "NOASSERTION"
    ? spdxId
    : readText(value?.name);
}

function normalizeTopics(value: unknown) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((topic): topic is string => typeof topic === "string")
        .map((topic) => topic.trim())
        .filter(Boolean)
    )
  ).slice(0, 12);
}
