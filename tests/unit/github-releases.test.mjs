import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../shared/github-releases.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?github-releases=shared`);
const compiledLoader = await compileTypescriptModule(
  new URL("../../functions/_public-releases.ts", import.meta.url),
  { importReplacements: { "../shared/github-releases": compiledShared.url.href } }
);
const loader = await import(`${compiledLoader.url.href}?github-releases=loader`);

after(async () => {
  await Promise.all([compiledShared.cleanup(), compiledLoader.cleanup()]);
});

test("GitHub releases normalize drafts, dates, URLs, order, and limit", () => {
  const releases = shared.normalizeGitHubReleases([
    {
      tag_name: "v1.0.0",
      name: "First",
      published_at: "2026-01-01T00:00:00Z",
      html_url: "https://github.com/example/project/releases/tag/v1.0.0",
      draft: false,
      prerelease: false
    },
    {
      tag_name: "draft",
      published_at: "2026-02-01T00:00:00Z",
      html_url: "https://github.com/example/project/releases/tag/draft",
      draft: true
    },
    {
      tag_name: "v2.0.0-beta.1",
      name: "",
      published_at: "2026-03-01T00:00:00Z",
      html_url: "https://github.com/example/project/releases/tag/v2.0.0-beta.1",
      prerelease: true
    },
    {
      tag_name: "bad-url",
      published_at: "2026-04-01T00:00:00Z",
      html_url: "javascript:alert(1)"
    },
    {
      tag_name: "bad-date",
      published_at: "not a date",
      html_url: "https://github.com/example/project/releases/tag/bad-date"
    },
    ...Array.from({ length: 5 }, (_, index) => ({
      tag_name: `v3.0.${index}`,
      name: `Stable ${index}`,
      published_at: `2026-05-0${index + 1}T00:00:00Z`,
      html_url: `https://github.com/example/project/releases/tag/v3.0.${index}`,
      prerelease: false
    }))
  ]);

  assert.equal(releases.length, 5);
  assert.deepEqual(releases.map((release) => release.tagName), [
    "v3.0.4",
    "v3.0.3",
    "v3.0.2",
    "v3.0.1",
    "v3.0.0"
  ]);
  assert.equal(releases[0].name, "Stable 4");
  assert.equal(shared.normalizeGitHubReleases([
    {
      tag_name: "v2.0.0-beta.1",
      name: "",
      published_at: "2026-03-01T00:00:00Z",
      html_url: "https://github.com/example/project/releases/tag/v2.0.0-beta.1",
      prerelease: true
    }
  ])[0].name, "v2.0.0-beta.1");
});

test("GitHub release payload validation only accepts the public API shape", () => {
  assert.equal(shared.isPublicToolReleases({
    repository: "example/project",
    releases: [{
      tagName: "v1.0.0",
      name: "Version 1",
      publishedAt: "2026-01-01T00:00:00Z",
      url: "https://github.com/example/project/releases/tag/v1.0.0",
      prerelease: false
    }]
  }), true);
  assert.equal(shared.isPublicToolReleases({ repository: "example/project", releases: [{ tagName: "v1" }] }), false);
  assert.equal(shared.isPublicToolReleases({ repository: "wrong", releases: [] }), false);
});

test("GitHub release loader sends the token and normalizes the upstream list", async () => {
  let request;
  const result = await loader.loadPublicGitHubReleases("example/project", {
    token: "secret-token",
    fetchImpl: async (url, init) => {
      request = { url: String(url), headers: new Headers(init.headers) };
      return Response.json([{
        tag_name: "v2.0.0",
        name: "Version 2",
        published_at: "2026-02-02T00:00:00Z",
        html_url: "https://github.com/example/project/releases/tag/v2.0.0",
        prerelease: false
      }]);
    }
  });

  assert.equal(request.url, "https://api.github.com/repos/example/project/releases?per_page=10");
  assert.equal(request.headers.get("Authorization"), "Bearer secret-token");
  assert.deepEqual(result, {
    repository: "example/project",
    releases: [{
      tagName: "v2.0.0",
      name: "Version 2",
      publishedAt: "2026-02-02T00:00:00Z",
      url: "https://github.com/example/project/releases/tag/v2.0.0",
      prerelease: false
    }]
  });
});

test("GitHub release loader reports rate limits and timeouts", async () => {
  await assert.rejects(
    loader.loadPublicGitHubReleases("example/project", {
      fetchImpl: async () => new Response("{}", {
        status: 403,
        headers: { "x-ratelimit-remaining": "0" }
      })
    }),
    (error) => error.code === "rate_limited"
  );

  await assert.rejects(
    loader.loadPublicGitHubReleases("example/project", {
      timeoutMs: 20,
      fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
        const keepAlive = setTimeout(() => reject(new Error("expected abort")), 1000);
        init.signal?.addEventListener("abort", () => {
          clearTimeout(keepAlive);
          reject(new DOMException("Aborted", "AbortError"));
        }, { once: true });
      })
    }),
    (error) => error.code === "timed_out"
  );
});
