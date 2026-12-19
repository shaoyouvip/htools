import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?github-metadata-public=1`);
const originalCaches = globalThis.caches;

after(async () => {
  if (originalCaches === undefined) delete globalThis.caches;
  else globalThis.caches = originalCaches;
  await compiledShared.cleanup();
});

class FakeCache {
  constructor() {
    this.entries = new Map();
    this.matches = [];
    this.puts = [];
  }

  async match(request) {
    this.matches.push(request.url);
    return this.entries.get(request.url)?.clone();
  }

  async put(request, response) {
    this.puts.push(request.url);
    this.entries.set(request.url, response.clone());
  }
}

let cache;
beforeEach(() => {
  cache = new FakeCache();
  globalThis.caches = { default: cache };
});

const publicRepo = (overrides = {}) => ({
  full_name: "example/project",
  name: "project",
  owner: { login: "example" },
  html_url: "https://github.com/example/project",
  description: "Public project",
  private: false,
  visibility: "public",
  stargazers_count: 7,
  forks_count: 2,
  language: "TypeScript",
  license: { spdx_id: "MIT" },
  topics: ["tools"],
  pushed_at: "2026-10-01T00:00:00Z",
  ...overrides
});

test("public metadata skips the inner cache, disables redirects, and validates public identity", async (context) => {
  const cacheKey = "https://example.com/__htools-cache/github-metadata-v2/example/project";
  cache.entries.set(cacheKey, Response.json({
    metadata: { fullName: "stale/private", stars: 999 },
    etag: "\"stale\"",
    cachedAt: Date.now()
  }));

  let request;
  context.mock.method(globalThis, "fetch", async (url, init) => {
    request = { url: String(url), headers: new Headers(init.headers), redirect: init.redirect };
    return Response.json(publicRepo(), { headers: { etag: "\"new\"" } });
  });

  const metadata = await shared.loadGitHubToolMetadata("https://github.com/example/project", {
    token: "secret",
    cacheBaseUrl: "https://example.com/api/tools/example/repo",
    requirePublic: true
  });

  assert.equal(request.url, "https://api.github.com/repos/example/project");
  assert.equal(request.redirect, "manual");
  assert.equal(request.headers.get("Authorization"), "Bearer secret");
  assert.equal(request.headers.has("If-None-Match"), false);
  assert.equal(metadata.stars, 7);
  assert.equal(metadata.fullName, "example/project");
  assert.equal(cache.matches.length, 0);
  assert.equal(cache.puts.length, 0);
});

test("public metadata rejects private, renamed, missing, redirected, and not-found repositories", async (context) => {
  const cases = [
    () => Response.json(publicRepo({ private: true })),
    () => Response.json(publicRepo({ visibility: "private" })),
    () => Response.json(publicRepo({ full_name: "other/project" })),
    () => Response.json(publicRepo({ full_name: undefined })),
    () => new Response(null, { status: 301 }),
    () => new Response(null, { status: 302 }),
    () => new Response("{}", { status: 404 })
  ];

  let responder = () => Response.json(publicRepo({ private: true }));
  context.mock.method(globalThis, "fetch", async () => responder());

  for (const respond of cases) {
    responder = respond;
    await assert.rejects(
      shared.loadGitHubToolMetadata("https://github.com/example/project", {
        token: "secret",
        requirePublic: true
      }),
      (error) => error instanceof shared.GitHubMetadataError && error.code === "not_found"
    );
    assert.equal(cache.puts.length, 0);
  }
});

test("public metadata maps invalid URLs, authentication, rate limits, and timeouts", async (context) => {
  await assert.rejects(
    shared.loadGitHubToolMetadata("https://example.com/not-github", { requirePublic: true }),
    (error) => error instanceof shared.GitHubMetadataError && error.code === "invalid_url"
  );

  const statusCases = [
    [400, {}, "{}", "failed"],
    [401, {}, "{}", "failed"],
    [403, { "x-ratelimit-remaining": "0" }, "{}", "rate_limited"],
    [403, { "retry-after": "30" }, "{}", "rate_limited"],
    [403, {}, JSON.stringify({ message: "You have exceeded a secondary rate limit" }), "rate_limited"],
    [403, {}, "{}", "not_found"],
    [429, {}, "{}", "rate_limited"],
    [500, {}, "{}", "failed"]
  ];
  let responder = async () => new Response("{}", { status: 401 });
  context.mock.method(globalThis, "fetch", async () => responder());
  for (const [status, headers, body, code] of statusCases) {
    responder = async () => new Response(body, { status, headers });
    await assert.rejects(
      shared.loadGitHubToolMetadata("https://github.com/example/project", {
        token: "secret",
        requirePublic: true
      }),
      (error) => error instanceof shared.GitHubMetadataError && error.code === code
    );
  }

  responder = async () => {
    throw new DOMException("Aborted", "AbortError");
  };
  await assert.rejects(
    shared.loadGitHubToolMetadata("https://github.com/example/project", {
      token: "secret",
      requirePublic: true
    }),
    (error) => error instanceof shared.GitHubMetadataError && error.code === "timed_out"
  );
});

test("metadata rejects non-object JSON responses for public and admin paths", async (context) => {
  let body = null;
  context.mock.method(globalThis, "fetch", async () => Response.json(body));

  for (const value of [null, [], "not-an-object"]) {
    body = value;
    for (const requirePublic of [true, false]) {
      await assert.rejects(
        shared.loadGitHubToolMetadata("https://github.com/example/project", {
          token: "secret",
          requirePublic,
          cacheBaseUrl: "https://example.com/api/tools/example/repo"
        }),
        (error) => error instanceof shared.GitHubMetadataError &&
          error.code === "failed" &&
          error.message === "GitHub API response was invalid."
      );
    }
  }
  assert.equal(cache.puts.length, 0);
});

test("admin metadata keeps the inner cache and may load private repositories", async (context) => {
  let calls = 0;
  context.mock.method(globalThis, "fetch", async (_url, init) => {
    calls += 1;
    assert.equal(init.redirect, "manual");
    return Response.json(publicRepo({ private: true, visibility: "private" }), {
      headers: { etag: "\"etag\"" }
    });
  });

  const first = await shared.loadGitHubToolMetadata("https://github.com/example/project", {
    token: "secret",
    cacheBaseUrl: "https://example.com/api/tools/example/repo"
  });
  const second = await shared.loadGitHubToolMetadata("https://github.com/example/project", {
    token: "secret",
    cacheBaseUrl: "https://example.com/api/tools/example/repo"
  });

  assert.equal(first.stars, 7);
  assert.deepEqual(second, first);
  assert.equal(calls, 1);
  assert.equal(cache.puts.length, 1);
  assert.equal(cache.matches.length, 2);
});
