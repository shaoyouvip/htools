import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const state = { loaderCalls: [], cacheOptions: [] };
const fakeShared = `data:text/javascript;base64,${Buffer.from(`
export const PUBLIC_API_CACHE_KEYS = { toolReleases: "tool-releases-v2" };
export const getDatabase = async env => env.DB;
export const json = (body, init = {}) => Response.json(body, init);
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
  state.loaderCalls.push({ repository, token: options.token });
  if (state.loaderError) throw new GitHubReleasesError(state.loaderError);
  return { repository, releases: [] };
};
`).toString("base64")}`;
const fakeHelpers = `data:text/javascript;base64,${Buffer.from(`
export const getPublicToolRepo = value => value === "https://github.com/example/project"
  ? { path: "example/project", url: value }
  : null;
`).toString("base64")}`;
const compiled = await compileTypescriptModule(
  new URL("../../functions/api/tools/[id]/releases.ts", import.meta.url),
  {
    importReplacements: {
      "../../../_shared": fakeShared,
      "../../../_public-releases": fakeLoader,
      "../../../../src/tool-helpers": fakeHelpers
    }
  }
);
globalThis.state = state;
const route = await import(`${compiled.url.href}?release-route=1`);

after(async () => {
  delete globalThis.state;
  await compiled.cleanup();
});

function databaseFor(url) {
  return {
    prepare() {
      return {
        bind() {
          return this;
        },
        async first() {
          return url ? { url } : null;
        }
      };
    }
  };
}

function request(path = "/api/tools/example/releases") {
  return new Request(`https://example.com${path}`);
}

test("release route validates the current tool and caches by repository", async () => {
  state.loaderCalls = [];
  state.cacheOptions = [];
  state.loaderError = "";
  const response = await route.onRequestGet({
    request: request(),
    env: { DB: databaseFor("https://github.com/example/project"), GITHUB_TOKEN: "secret" },
    params: { id: "example" },
    waitUntil() {}
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { repository: "example/project", releases: [] });
  assert.deepEqual(state.loaderCalls, [{ repository: "example/project", token: "secret" }]);
  assert.equal(state.cacheOptions[0].cacheKey, "tool-releases-v2:example/project");
  assert.equal(state.cacheOptions[0].cacheVersion, "2");
  assert.equal(state.cacheOptions[0].ttlSeconds, 86400);
});

test("release route rejects queries and non-GitHub tools", async () => {
  state.loaderCalls = [];
  const invalid = await route.onRequestGet({
    request: request("/api/tools/example/releases?repo=other"),
    env: { DB: databaseFor("https://github.com/example/project") },
    params: { id: "example" },
    waitUntil() {}
  });
  assert.equal(invalid.status, 400);

  const missing = await route.onRequestGet({
    request: request(),
    env: { DB: databaseFor("https://example.com/project") },
    params: { id: "example" },
    waitUntil() {}
  });
  assert.equal(missing.status, 404);
  assert.deepEqual(state.loaderCalls, []);
});

test("release route maps upstream errors without caching an error", async () => {
  const cases = [
    ["not_found", 404, "not_found"],
    ["rate_limited", 503, "rate_limited"],
    ["timed_out", 504, "timed_out"],
    ["failed", 502, "failed"]
  ];
  for (const [code, status, bodyCode] of cases) {
    state.loaderError = code;
    const response = await route.onRequestGet({
      request: request(),
      env: { DB: databaseFor("https://github.com/example/project") },
      params: { id: "example" },
      waitUntil() {}
    });
    assert.equal(response.status, status, code);
    assert.deepEqual(await response.json(), { error: bodyCode, code: bodyCode });
  }
  state.loaderError = "";
});
