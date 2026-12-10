export type PublicToolRelease = {
  tagName: string;
  name: string;
  publishedAt: string;
  url: string;
  prerelease: boolean;
  body?: string;
};

export type PublicToolReleases = {
  repository: string;
  releases: PublicToolRelease[];
};

const MAX_RELEASES = 5;
const MAX_TAG_LENGTH = 128;
const MAX_NAME_LENGTH = 200;
const MAX_BODY_LENGTH = 8_000;
const REPOSITORY_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/[\w.-]+$/i;
const SEMVER_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)/i;

export function parseSemver(version: string): [number, number, number] | null {
  const match = SEMVER_PATTERN.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemver(left: string, right: string): number {
  const a = parseSemver(left);
  const b = parseSemver(right);
  if (!a || !b) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

export function getLatestStableRelease(releases: readonly PublicToolRelease[]): PublicToolRelease | null {
  return releases.find((item) => !item.prerelease && parseSemver(item.tagName) !== null) ?? null;
}

export function hasNewerStableRelease(currentVersion: string, releases: readonly PublicToolRelease[]): boolean {
  const latest = getLatestStableRelease(releases);
  if (!latest) return false;
  return compareSemver(latest.tagName, currentVersion) > 0;
}

export function isPublicToolRelease(value: unknown): value is PublicToolRelease {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const release = value as Partial<PublicToolRelease>;
  return typeof release.tagName === "string" &&
    Boolean(release.tagName.trim()) &&
    release.tagName.length <= MAX_TAG_LENGTH &&
    typeof release.name === "string" &&
    release.name.length <= MAX_NAME_LENGTH &&
    typeof release.publishedAt === "string" &&
    Number.isFinite(Date.parse(release.publishedAt)) &&
    typeof release.url === "string" &&
    isGitHubReleaseUrl(release.url) &&
    typeof release.prerelease === "boolean" &&
    (release.body === undefined || (typeof release.body === "string" && release.body.length <= MAX_BODY_LENGTH));
}

export function isPublicToolReleases(value: unknown): value is PublicToolReleases {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const payload = value as Partial<PublicToolReleases>;
  return typeof payload.repository === "string" &&
    REPOSITORY_PATTERN.test(payload.repository) &&
    Array.isArray(payload.releases) &&
    payload.releases.length <= MAX_RELEASES &&
    payload.releases.every(isPublicToolRelease);
}

export function normalizeGitHubReleases(
  value: unknown,
  options: { includeBody?: boolean } = {}
): PublicToolRelease[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const release = item as Record<string, unknown>;
    if (release.draft === true) return [];
    const tagName = readText(release.tag_name, MAX_TAG_LENGTH);
    const publishedAt = readText(release.published_at, 64);
    const url = readText(release.html_url, 2048);
    if (!tagName || !publishedAt || !Number.isFinite(Date.parse(publishedAt)) || !isGitHubReleaseUrl(url)) return [];
    const body = options.includeBody ? readText(release.body, MAX_BODY_LENGTH) : undefined;
    return [{
      tagName,
      name: readText(release.name, MAX_NAME_LENGTH) || tagName,
      publishedAt,
      url,
      prerelease: release.prerelease === true,
      ...(body !== undefined ? { body } : {})
    }];
  })
    .sort((left, right) => Date.parse(right.publishedAt) - Date.parse(left.publishedAt))
    .slice(0, MAX_RELEASES);
}

function readText(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function isGitHubReleaseUrl(value: string) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) &&
      !url.username &&
      !url.password &&
      (url.hostname.toLowerCase() === "github.com" || url.hostname.toLowerCase() === "www.github.com") &&
      /^\/[^/]+\/[^/]+\/releases(?:\/|$)/i.test(url.pathname);
  } catch {
    return false;
  }
}
