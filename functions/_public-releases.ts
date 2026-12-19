import { normalizeGitHubReleases, type PublicToolReleases } from "../shared/github-releases";

type GitHubReleaseErrorCode = "not_found" | "rate_limited" | "timed_out" | "failed";
type Options = {
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  includeBody?: boolean;
};

const GITHUB_RELEASES_TIMEOUT_MS = 10_000;
const GITHUB_RELEASES_QUERY = `query PublicReleases($owner: String!, $name: String!, $includeBody: Boolean!) {
  repository(owner: $owner, name: $name) {
    isPrivate
    visibility
    nameWithOwner
    releases(first: 20, orderBy: { field: CREATED_AT, direction: DESC }) {
      nodes {
        tagName
        name
        publishedAt
        url
        isPrerelease
        isDraft
        description @include(if: $includeBody)
      }
    }
  }
}`;

export class GitHubReleasesError extends Error {
  constructor(readonly code: GitHubReleaseErrorCode) {
    super(code);
    this.name = "GitHubReleasesError";
  }
}

export async function loadPublicGitHubReleases(
  repository: string,
  options: Options = {}
): Promise<PublicToolReleases> {
  const [owner, repo] = repository.split("/");
  if (!owner || !repo) throw new GitHubReleasesError("failed");
  const token = options.token?.trim();
  const releases = token
    ? await loadAuthenticatedReleases(repository, owner, repo, token, options)
    : await loadAnonymousReleases(owner, repo, options);

  return {
    repository,
    releases: normalizeGitHubReleases(releases, { includeBody: options.includeBody })
  };
}

async function loadAuthenticatedReleases(
  repository: string,
  owner: string,
  name: string,
  token: string,
  options: Options
) {
  const includeBody = Boolean(options.includeBody);
  const response = await requestGitHub(
    "https://api.github.com/graphql",
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "HTools GitHub Releases",
        "X-GitHub-Api-Version": "2022-11-28"
      },
      body: JSON.stringify({
        query: GITHUB_RELEASES_QUERY,
        variables: { owner, name, includeBody }
      })
    },
    options
  );

  if (!response.ok) await throwForStatus(response);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new GitHubReleasesError(isAbortError(error) ? "timed_out" : "failed");
  }

  const root = readObject(payload) ?? {};
  const errors = Array.isArray(root.errors) ? root.errors : [];
  if (errors.length) {
    if (errors.some(isRateLimitError)) throw new GitHubReleasesError("rate_limited");
    if (errors.some(isNotFoundError)) throw new GitHubReleasesError("not_found");
    throw new GitHubReleasesError("failed");
  }

  const data = readObject(root.data) ?? {};
  const repo = readObject(data.repository);
  if (
    !repo ||
    repo.isPrivate !== false ||
    repo.visibility !== "PUBLIC" ||
    typeof repo.nameWithOwner !== "string" ||
    repo.nameWithOwner.toLowerCase() !== repository.toLowerCase()
  ) {
    throw new GitHubReleasesError("not_found");
  }

  const nodes = readObject(repo.releases)?.nodes;
  const list = Array.isArray(nodes) ? nodes : [];
  return list.flatMap((node) => {
    const release = readObject(node);
    if (!release || release.isDraft === true) return [];
    return [{
      tag_name: release.tagName,
      name: release.name,
      published_at: release.publishedAt,
      html_url: release.url,
      prerelease: release.isPrerelease === true,
      ...(includeBody ? { body: release.description } : {})
    }];
  });
}

async function loadAnonymousReleases(
  owner: string,
  repo: string,
  options: Options
) {
  const response = await requestGitHub(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=10`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "HTools GitHub Releases",
        "X-GitHub-Api-Version": "2022-11-28"
      }
    },
    options
  );

  if (!response.ok) await throwForStatus(response);

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new GitHubReleasesError(isAbortError(error) ? "timed_out" : "failed");
  }

  return Array.isArray(data) ? data : [];
}

async function requestGitHub(
  url: string,
  init: RequestInit,
  options: Options
) {
  try {
    return await (options.fetchImpl ?? fetch)(url, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(options.timeoutMs ?? GITHUB_RELEASES_TIMEOUT_MS)
    });
  } catch (error) {
    throw new GitHubReleasesError(isAbortError(error) ? "timed_out" : "failed");
  }
}

async function throwForStatus(response: Response) {
  if (response.status === 401) throw new GitHubReleasesError("failed");
  if (await isRateLimitedResponse(response)) {
    throw new GitHubReleasesError("rate_limited");
  }
  if (
    response.status === 403 ||
    response.status === 404 ||
    response.status === 410 ||
    response.status === 451 ||
    response.status === 301 ||
    response.status === 302 ||
    response.status === 303 ||
    response.status === 307 ||
    response.status === 308
  ) {
    throw new GitHubReleasesError("not_found");
  }
  throw new GitHubReleasesError("failed");
}

async function isRateLimitedResponse(response: Response) {
  if (response.status === 429) {
    return true;
  }
  if (response.status !== 403) {
    return false;
  }
  if (
    response.headers.get("x-ratelimit-remaining") === "0" ||
    response.headers.get("retry-after") !== null
  ) {
    return true;
  }
  try {
    const text = await response.text();
    return /secondary rate limit|api rate limit exceeded/i.test(text);
  } catch {
    return false;
  }
}

function readObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isRateLimitError(value: unknown) {
  const error = readObject(value) ?? {};
  return error.type === "RATE_LIMITED" ||
    (typeof error.message === "string" && /rate limit/i.test(error.message));
}

function isNotFoundError(value: unknown) {
  const error = readObject(value) ?? {};
  return error.type === "NOT_FOUND" ||
    (typeof error.message === "string" && /not found|could not resolve to a repository/i.test(error.message));
}

function isAbortError(error: unknown) {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}
