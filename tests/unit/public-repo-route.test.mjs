import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const state = { loaderCalls: [], cacheOptions: [], loaderError: "", loaderErrorMessage: "" };
const fakeShared = `data:text/javascript;base64,${Buffer.from(`
export const PUBLIC_API_CACHE_KEYS = { toolRepo: "tool-repo-v2" };
export class GitHubMetadataError extends Error {
  constructor(code, message = code) {
    super(message);
    this.name = "GitHubMetadataError";
    this.code = code;
  }
}
export const getDatabase = async env => env.DB;
export const json = (body, init = {}) => Response.json(body, init);
export const cachedPublicJson = async (_request, load, options) => {
  state.cacheOptions.push(options);
  return Response.json(await load());
};
export const loadGitHubToolMetadata = async (url, options) => {
  state.loaderCalls.push({ url, token: options.token, requirePublic: options.requirePublic });
  if (state.loaderError) throw new GitHubMetadataError(state.loaderError, state.loaderErrorMessage || state.loaderError);
  return {
    owner: "example",
    repo: "project",
    fullName: "example/project",
    name: "project",
    description: "Demo repo",
    url,
    demoUrl: "",
    image: "https://opengraph.githubassets.com/htools/example/project",
    stars: 42,
    forks: 7,
    language: "TypeScript",
    license: "MIT",
    topics: ["tools"],
    pushedAt: "2026-10-01T00:00:00Z"
  };
};
`).toString("base64")}`;
const fakeHelpers = `data:text/javascript;base64,${Buffer.from(`
export const getPublicToolRepo = value => value === "https://github.com/example/project"
  ? { path: "example/project", url: value }
  : null;
`).toString("base64")}`;

const compiledRoute = await compileTypescriptModule(
  new URL("../../functions/api/tools/[id]/repo.ts", import.meta.url),
  {
    importReplacements: {
      "../../../_shared": fakeShared,
      "../../../../src/tool-helpers": fakeHelpers
    }
  }
);
const fakeMetadataToolHelpers = `data:text/javascript;base64,${Buffer.from(`
export const getGitHubRepoPath = () => "";
export const normalizeHttpUrlInput = value => String(value ?? "").trim();
`).toString("base64")}`;
const compiledMetadata = await compileTypescriptModule(
  new URL("../../src/github-metadata.ts", import.meta.url),
  { importReplacements: { "./tool-helpers": fakeMetadataToolHelpers } }
);
const compiledReleasesShared = await compileTypescriptModule(
  new URL("../../shared/github-releases.ts", import.meta.url)
);
const compiledReleasesClient = await compileTypescriptModule(
  new URL("../../src/github-releases.ts", import.meta.url),
  { importReplacements: { "../shared/github-releases": compiledReleasesShared.url.href } }
);

globalThis.state = state;
const route = await import(`${compiledRoute.url.href}?repo-route=1`);
const metadataClient = await import(`${compiledMetadata.url.href}?repo-client=1`);
const releasesClient = await import(`${compiledReleasesClient.url.href}?releases-client=1`);

after(async () => {
  delete globalThis.state;
  delete globalThis.sessionStorage;
  await Promise.all([
    compiledRoute.cleanup(),
    compiledMetadata.cleanup(),
    compiledReleasesShared.cleanup(),
    compiledReleasesClient.cleanup()
  ]);
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => { map.clear(); }
  };
}

function databaseFor(url) {
  return {
    prepare() {
      return {
        bind() { return this; },
        async first() { return url ? { url } : null; }
      };
    }
  };
}

test("repo route validates the current tool, uses GITHUB_TOKEN, requires public repos, and caches for 24 hours", async () => {
  state.loaderCalls = [];
  state.cacheOptions = [];
  state.loaderError = "";
  state.loaderErrorMessage = "";
  const response = await route.onRequestGet({
    request: new Request("https://example.com/api/tools/example/repo"),
    env: { DB: databaseFor("https://github.com/example/project"), GITHUB_TOKEN: "secret" },
    params: { id: "example" },
    waitUntil() {}
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.stars, 42);
  assert.equal(body.language, "TypeScript");
  assert.deepEqual(state.loaderCalls, [{
    url: "https://github.com/example/project",
    token: "secret",
    requirePublic: true
  }]);
  assert.equal(state.cacheOptions[0].cacheKey, "tool-repo-v2:example/project");
  assert.equal(state.cacheOptions[0].cacheVersion, "2");
  assert.equal(state.cacheOptions[0].ttlSeconds, 86400);
});

test("repo route rejects query parameters, non-GitHub tools, and maps metadata errors", async () => {
  state.loaderCalls = [];
  const invalid = await route.onRequestGet({
    request: new Request("https://example.com/api/tools/example/repo?repo=other/repo"),
    env: { DB: databaseFor("https://github.com/example/project") },
    params: { id: "example" },
    waitUntil() {}
  });
  assert.equal(invalid.status, 400);

  const nonGithub = await route.onRequestGet({
    request: new Request("https://example.com/api/tools/example/repo"),
    env: { DB: databaseFor("https://example.org/app") },
    params: { id: "example" },
    waitUntil() {}
  });
  assert.equal(nonGithub.status, 404);
  assert.deepEqual(state.loaderCalls, []);

  const cases = [
    ["not_found", "GitHub repository not found.", 404, "not_found"],
    ["failed", "GitHub API request failed with status 401.", 502, "failed"],
    ["rate_limited", "GitHub API rate limit reached. Try again later.", 503, "rate_limited"],
    ["timed_out", "GitHub metadata request timed out.", 504, "timed_out"]
  ];
  for (const [code, message, status, bodyCode] of cases) {
    state.loaderError = code;
    state.loaderErrorMessage = message;
    const response = await route.onRequestGet({
      request: new Request("https://example.com/api/tools/example/repo"),
      env: { DB: databaseFor("https://github.com/example/project") },
      params: { id: "example" },
      waitUntil() {}
    });
    assert.equal(response.status, status, code);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.equal((await response.json()).code, bodyCode);
  }
  state.loaderError = "";
  state.loaderErrorMessage = "";
});

test("browser loaders cache tool repo and releases in sessionStorage for 10 minutes", async () => {
  globalThis.sessionStorage = createMemoryStorage();
  let repoCalls = 0;
  const repoPayload = {
    owner: "example",
    repo: "project",
    fullName: "example/project",
    name: "project",
    description: "Demo",
    url: "https://github.com/example/project",
    demoUrl: "",
    image: "",
    stars: 100,
    forks: 12,
    language: "Go",
    license: "MIT",
    topics: [],
    pushedAt: "2026-10-01T00:00:00Z"
  };
  const repoFetch = async () => {
    repoCalls += 1;
    return Response.json(repoPayload);
  };

  const first = await metadataClient.loadPublicToolRepo("tool-1", { fetchImpl: repoFetch });
  const second = await metadataClient.loadPublicToolRepo("tool-1", { fetchImpl: repoFetch });
  assert.equal(first.stars, 100);
  assert.equal(second.stars, 100);
  assert.equal(repoCalls, 1, "10 分钟内重复读取应命中 sessionStorage 缓存");
  assert.equal(metadataClient.readCachedPublicToolRepo("tool-1")?.language, "Go");
  assert.equal(
    metadataClient.readCachedPublicToolRepo("tool-1", Date.now() + metadataClient.PUBLIC_TOOL_REPO_CACHE_TTL_MS + 1),
    null,
    "超过 10 分钟应视为过期"
  );

  await metadataClient.loadPublicToolRepo("tool-1", { fetchImpl: repoFetch, forceRefresh: true });
  assert.equal(repoCalls, 2, "forceRefresh 应绕过 10 分钟缓存");

  let releaseCalls = 0;
  const releaseFetch = async () => {
    releaseCalls += 1;
    return Response.json({
      repository: "example/project",
      releases: [
        {
          tagName: "v1.0.0",
          name: "v1.0.0",
          publishedAt: "2026-10-01T00:00:00Z",
          url: "https://github.com/example/project/releases/tag/v1.0.0",
          prerelease: false
        }
      ]
    });
  };
  const r1 = await releasesClient.loadToolReleases("tool-1", new AbortController().signal, releaseFetch);
  const r2 = await releasesClient.loadToolReleases("tool-1", new AbortController().signal, releaseFetch);
  assert.equal(r1.releases.length, 1);
  assert.equal(r2.releases.length, 1);
  assert.equal(releaseCalls, 1, "10 分钟内 Releases 重复读取应命中 sessionStorage 缓存");
});
