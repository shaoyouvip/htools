import assert from "node:assert/strict";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

test("真实 workerd D1 验证 Telegram 空白 limit 与订阅源带账号密码 URL 拒绝", { timeout: 60_000 }, async (t) => {
  const compiled = [];
  const runtime = new Miniflare({
    host: "127.0.0.1",
    port: 0,
    cf: false,
    telemetry: { enabled: false },
    workers: [{
      config: {
        name: "htools-api-validation-test",
        compatibilityDate: "2026-06-30",
        manifest: {
          mainModule: "worker.mjs",
          modules: {
            "worker.mjs": { type: "esm", contents: "export default { fetch() { return new Response('integration'); } };" }
          }
        },
        env: { DB: { type: "d1", id: "api-validation-db" } }
      },
      dev: { unsafeRegisterWorker: false }
    }]
  });

  try {
    const sharedBuild = await compileTypescriptModule(new URL("../../functions/_shared.ts", import.meta.url));
    compiled.push(sharedBuild);
    const shared = await import(sharedBuild.url.href);
    const tagsBuild = await compileTypescriptModule(new URL("../../shared/effective-tags.ts", import.meta.url));
    compiled.push(tagsBuild);
    const telegramBuild = await compileTypescriptModule(new URL("../../functions/_telegram.ts", import.meta.url), {
      importReplacements: { "./_shared": sharedBuild.url.href, "../shared/effective-tags": tagsBuild.url.href }
    });
    compiled.push(telegramBuild);
    const routeImports = {
      "../../../_shared": sharedBuild.url.href,
      "../../../_telegram": telegramBuild.url.href
    };
    const loginBuild = await compileTypescriptModule(new URL("../../functions/api/auth/login.ts", import.meta.url), {
      importReplacements: { "../../_shared": sharedBuild.url.href }
    });
    compiled.push(loginBuild);
    const telegramRouteBuild = await compileTypescriptModule(
      new URL("../../functions/api/admin/telegram-messages/index.ts", import.meta.url),
      { importReplacements: routeImports }
    );
    compiled.push(telegramRouteBuild);
    const contentSourcesBuild = await compileTypescriptModule(
      new URL("../../functions/api/admin/content-sources/index.ts", import.meta.url),
      { importReplacements: routeImports }
    );
    compiled.push(contentSourcesBuild);
    const contentSourceIdBuild = await compileTypescriptModule(
      new URL("../../functions/api/admin/content-sources/[id].ts", import.meta.url),
      { importReplacements: routeImports }
    );
    compiled.push(contentSourceIdBuild);

    const login = await import(loginBuild.url.href);
    const telegramRoute = await import(telegramRouteBuild.url.href);
    const contentSources = await import(contentSourcesBuild.url.href);
    const contentSourceId = await import(contentSourceIdBuild.url.href);
    const db = await runtime.getD1Database("DB");
    await shared.ensureDatabaseSchema(db);
    const env = { DB: db, ADMIN_PASSWORD: "integration-api-validation-password" };
    const loginResponse = await login.onRequestPost({
      env,
      request: new Request("https://example.com/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.20" },
        body: JSON.stringify({ password: env.ADMIN_PASSWORD })
      })
    });
    assert.equal(loginResponse.status, 200);
    const { token } = await loginResponse.json();
    const authHeaders = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

    await t.test("Telegram 列表 limit 为空或空白时返回默认 30 条", async () => {
      for (let index = 1; index <= 35; index += 1) {
        await db.prepare(
          `INSERT INTO telegram_messages
            (id, resource_type, resource_id, chat_id, message_id, updated_at)
           VALUES (?, 'custom', ?, 'chat-1', ?, ?)`
        )
          .bind(
            `validation-telegram-${index}`,
            `validation-resource-${index}`,
            `validation-message-${index}`,
            new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString()
          )
          .run();
      }

      const list = async (search) => {
        const response = await telegramRoute.onRequestGet({
          env,
          request: new Request(`https://example.com/api/admin/telegram-messages${search}`, {
            headers: authHeaders
          })
        });
        assert.equal(response.status, 200);
        return response.json();
      };

      const missing = await list("");
      assert.equal(missing.limit, 30);
      assert.equal(missing.records.length, 30);
      assert.equal(missing.hasMore, true);

      for (const search of ["?limit=", "?limit=%20%20"]) {
        const blank = await list(search);
        assert.equal(blank.limit, 30, search);
        assert.equal(blank.records.length, 30, search);
        assert.equal(blank.hasMore, true, search);
      }

      const explicit = await list("?limit=5");
      assert.equal(explicit.limit, 5);
      assert.equal(explicit.records.length, 5);
      assert.equal(explicit.hasMore, true);

      const zero = await list("?limit=0");
      assert.equal(zero.limit, 1);
      assert.equal(zero.records.length, 1);
    });

    await t.test("订阅源新建和修改都拒绝带账号密码的 URL，普通 URL 仍可保存", async (t) => {
      const fetchMock = t.mock.method(globalThis, "fetch", async (url) => {
        assert.equal(String(url), "https://example.com/feed.xml");
        return new Response(
          `<rss version="2.0"><channel><title>Validation Feed</title><link>https://example.com/</link><description>Feed</description><item><guid>item-1</guid><title>Item 1</title><link>https://example.com/item/1</link></item></channel></rss>`,
          { status: 200, headers: { "Content-Type": "application/rss+xml" } }
        );
      });
      const post = (payload) =>
        contentSources.onRequestPost({
          env,
          request: new Request("https://example.com/api/admin/content-sources", {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify(payload)
          })
        });

      const rejected = await post({
        title: "Credential feed",
        url: "https://user:pass@example.com/feed.xml",
        category: "News"
      });
      assert.equal(rejected.status, 400);
      const rejectedBody = await rejected.json();
      assert.equal(rejectedBody.code, "INVALID_REQUEST");
      assert.equal(rejectedBody.error, "url must be a valid URL.");
      assert.equal(fetchMock.mock.callCount(), 0);

      const created = await post({
        title: "Valid feed",
        url: "https://example.com/feed.xml",
        category: "News"
      });
      assert.equal(created.status, 201);
      const { source } = await created.json();
      assert.equal(source.url, "https://example.com/feed.xml");
      assert.equal(fetchMock.mock.callCount(), 1);

      const put = (id, payload) =>
        contentSourceId.onRequestPut({
          env,
          params: { id },
          request: new Request(`https://example.com/api/admin/content-sources/${id}`, {
            method: "PUT",
            headers: authHeaders,
            body: JSON.stringify(payload)
          })
        });

      const rejectedUpdate = await put(source.id, {
        title: "Credential update",
        url: "https://user:pass@example.com/other.xml",
        category: "News"
      });
      assert.equal(rejectedUpdate.status, 400);
      assert.equal((await rejectedUpdate.json()).error, "url must be a valid URL.");
      assert.equal(fetchMock.mock.callCount(), 1);

      const renamed = await put(source.id, {
        title: "Renamed feed",
        url: "https://example.com/feed.xml",
        category: "News"
      });
      assert.equal(renamed.status, 200);
      assert.equal((await renamed.json()).source.title, "Renamed feed");
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  } finally {
    for (const module of compiled.reverse()) await module.cleanup();
    await runtime.dispose();
  }
});
