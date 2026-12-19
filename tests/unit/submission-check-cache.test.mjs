import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const schema = await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8");
const sharedBuild = await compileTypescriptModule(new URL("../../functions/_shared.ts", import.meta.url));
const shared = await import(`${sharedBuild.url.href}?submission-cache=shared`);
const routeBuild = await compileTypescriptModule(
  new URL("../../functions/api/submission-check.ts", import.meta.url),
  { importReplacements: { "../_shared": sharedBuild.url.href } }
);
const route = await import(`${routeBuild.url.href}?submission-cache=route`);

after(async () => {
  await Promise.all([sharedBuild.cleanup(), routeBuild.cleanup()]);
});

test("公开提交查重按公开缓存版本缓存归一化 URL 集合，避免每次全表扫描", async (t) => {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  t.after(() => sqlite.close());
  sqlite.prepare(
    "INSERT INTO tools (id, name, description, url, demo_url, image, category, tags) VALUES (?, ?, '', ?, ?, '', 'Tools', '[]')"
  ).run("one", "One", "https://github.com/Example/Repo.git", "https://demo.example.com/app");
  const scans = { count: 0 };
  const db = {
    prepare(sql) {
      let values = [];
      return {
        bind(...next) {
          values = next;
          return this;
        },
        async first() {
          return sqlite.prepare(sql).get(...values) ?? null;
        },
        async all() {
          if (/SELECT url, demo_url FROM tools/.test(sql)) scans.count += 1;
          return { results: sqlite.prepare(sql).all(...values) };
        },
        async run() {
          return { meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } };
        }
      };
    }
  };
  const env = { DB: db };

  const originalCaches = globalThis.caches;
  const store = new Map();
  globalThis.caches = {
    default: {
      async match(request) {
        const hit = store.get(request.url);
        return hit
          ? new Response(hit.body, { status: 200, headers: hit.headers })
          : undefined;
      },
      async put(request, response) {
        store.set(request.url, {
          body: await response.text(),
          headers: Object.fromEntries(response.headers.entries())
        });
      }
    }
  };
  t.after(() => {
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  });

  const check = (url) => route.onRequestPost({
    env,
    request: new Request("https://example.com/api/submission-check", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": "192.0.2.30",
        "User-Agent": "submission-cache-test"
      },
      body: JSON.stringify({ url })
    })
  });

  const first = await check("https://github.com/example/repo");
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { exists: true });
  assert.equal(scans.count, 1);

  const second = await check("https://demo.example.com/app/?utm_source=x");
  assert.equal(second.status, 200);
  assert.deepEqual(await second.json(), { exists: true });
  assert.equal(scans.count, 1);

  const third = await check("https://unlisted.example.com/project");
  assert.equal(third.status, 200);
  assert.deepEqual(await third.json(), { exists: false });
  assert.equal(scans.count, 1);

  await shared.invalidatePublicApiCache(env);
  const afterInvalidation = await check("https://unlisted.example.com/project");
  assert.equal(afterInvalidation.status, 200);
  assert.equal(scans.count, 2);
});
