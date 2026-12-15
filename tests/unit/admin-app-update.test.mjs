import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledReleases = await compileTypescriptModule(
  new URL("../../shared/github-releases.ts", import.meta.url)
);

const state = { authorized: true, loaderCalls: [], cacheOptions: [], loaderError: "" };
const fakeShared = `data:text/javascript;base64,${Buffer.from(`
export const PUBLIC_API_CACHE_KEYS = { appUpdate: "app-update-v1" };
export const json = (body, init = {}) => Response.json(body, init);
export const requireAdmin = async () => state.authorized ? null : Response.json({ error: "Unauthorized" }, { status: 401 });
export const cachedPublicJson = async (_request, load, options) => {
  state.cacheOptions.push(options);
  return Response.json(await load());
};
`).toString("base64")}`;
const fakeLoader = `data:text/javascript;base64,${Buffer.from(`
export class GitHubReleasesError extends Error {
  constructor(code) { super(code); this.code = code; }
}
export const loadPublicGitHubReleases = async (repository, options) => {
  state.loaderCalls.push({ repository, token: options.token, includeBody: options.includeBody });
  if (state.loaderError) throw new GitHubReleasesError(state.loaderError);
  return {
    repository,
    releases: [{
      tagName: "v1.0.36",
      name: "v1.0.36",
      publishedAt: "2026-12-14T00:00:00Z",
      url: "https://github.com/shaoyouvip/htools/releases/tag/v1.0.36",
      prerelease: false,
      body: "## 更新内容\\n- 修复问题"
    }]
  };
};
`).toString("base64")}`;

const compiledRoute = await compileTypescriptModule(
  new URL("../../functions/api/admin/app-update.ts", import.meta.url),
  {
    importReplacements: {
      "../../_shared": fakeShared,
      "../../_public-releases": fakeLoader
    }
  }
);

globalThis.state = state;
const [releases, route] = await Promise.all([
  import(`${compiledReleases.url.href}?app-update=1`),
  import(`${compiledRoute.url.href}?app-update=1`)
]);

after(async () => {
  delete globalThis.state;
  await Promise.all([compiledReleases.cleanup(), compiledRoute.cleanup()]);
});

test("about history only labels prereleases after the latest row moved above", async () => {
  const [componentSource, stylesSource] = await Promise.all([
    readFile(new URL("../../src/components/AdminAppUpdateButton.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/styles.css", import.meta.url), "utf8")
  ]);
  assert.doesNotMatch(componentSource, /latestBadge|admin-about-badge is-latest/);
  assert.match(componentSource, /data\.releases\.map\(\(release\) =>/);
  assert.match(componentSource, /release\.prerelease[\s\S]*?text\.prereleaseBadge/);
  assert.doesNotMatch(stylesSource, /\.admin-about-badge\.is-latest/);
});

test("semver comparison detects newer stable releases and ignores prereleases", () => {
  assert.deepEqual(releases.parseSemver("v1.0.35"), [1, 0, 35]);
  assert.equal(releases.compareSemver("v1.0.36", "1.0.35"), 1);
  assert.equal(releases.compareSemver("v1.0.35", "1.0.35"), 0);
  assert.equal(releases.compareSemver("v1.0.34", "1.0.35"), -1);

  const sample = [
    {
      tagName: "v2.0.0-beta.1",
      name: "beta",
      publishedAt: "2026-12-15T00:00:00Z",
      url: "https://github.com/shaoyouvip/htools/releases/tag/v2.0.0-beta.1",
      prerelease: true
    },
    {
      tagName: "v1.0.35",
      name: "v1.0.35",
      publishedAt: "2026-12-14T00:00:00Z",
      url: "https://github.com/shaoyouvip/htools/releases/tag/v1.0.35",
      prerelease: false
    }
  ];
  assert.equal(releases.hasNewerStableRelease("1.0.35", sample), false);
  assert.equal(releases.hasNewerStableRelease("1.0.34", sample), true);
  assert.equal(releases.getLatestStableRelease(sample)?.tagName, "v1.0.35");

  const withBody = releases.normalizeGitHubReleases(
    [
      {
        tag_name: "v1.0.36",
        name: "Release 1.0.36",
        published_at: "2026-12-14T00:00:00Z",
        html_url: "https://github.com/shaoyouvip/htools/releases/tag/v1.0.36",
        prerelease: false,
        body: "  - 修复细节  "
      }
    ],
    { includeBody: true }
  );
  assert.equal(withBody[0].body, "- 修复细节");
  assert.equal(releases.isPublicToolReleases({ repository: "shaoyouvip/htools", releases: withBody }), true);
});

test("admin app-update endpoint requires admin auth and caches upstream releases for 6 hours", async () => {
  state.authorized = false;
  state.loaderCalls = [];
  const denied = await route.onRequestGet({
    request: new Request("https://example.com/api/admin/app-update"),
    env: {},
    waitUntil() {}
  });
  assert.equal(denied.status, 401);
  assert.equal(state.loaderCalls.length, 0);

  state.authorized = true;
  state.cacheOptions = [];
  state.loaderError = "";
  const ok = await route.onRequestGet({
    request: new Request("https://example.com/api/admin/app-update"),
    env: { GITHUB_TOKEN: "tok" },
    waitUntil() {}
  });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.releases[0].tagName, "v1.0.36");
  assert.deepEqual(state.loaderCalls, [
    { repository: "shaoyouvip/htools", token: "tok", includeBody: true }
  ]);
  assert.equal(state.cacheOptions[0].cacheKey, "app-update-v1");
  assert.equal(state.cacheOptions[0].ttlSeconds, 21600);
});
