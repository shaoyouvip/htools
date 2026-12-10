import { normalizeGitHubReleases, type PublicToolReleases } from "../shared/github-releases";

type GitHubReleaseErrorCode = "not_found" | "rate_limited" | "timed_out" | "failed";
type Options = {
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  includeBody?: boolean;
};

const GITHUB_RELEASES_TIMEOUT_MS = 10_000;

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
  const headers = new Headers({
    Accept: "application/vnd.github+json",
    "User-Agent": "HTools GitHub Releases",
    "X-GitHub-Api-Version": "2022-11-28"
  });
  const token = options.token?.trim();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=10`,
      {
        headers,
        signal: AbortSignal.timeout(options.timeoutMs ?? GITHUB_RELEASES_TIMEOUT_MS)
      }
    );
  } catch (error) {
    throw new GitHubReleasesError(isAbortError(error) ? "timed_out" : "failed");
  }

  if (response.status === 404) throw new GitHubReleasesError("not_found");
  if (
    response.status === 429 ||
    (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")
  ) {
    throw new GitHubReleasesError("rate_limited");
  }
  if (!response.ok) throw new GitHubReleasesError("failed");

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new GitHubReleasesError(isAbortError(error) ? "timed_out" : "failed");
  }

  return {
    repository,
    releases: normalizeGitHubReleases(data, { includeBody: options.includeBody })
  };
}

function isAbortError(error: unknown) {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}
