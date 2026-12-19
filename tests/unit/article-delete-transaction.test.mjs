import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const schema = await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8");
const compiled = [];
async function compile(path, importReplacements = {}) {
  const result = await compileTypescriptModule(
    new URL(path, import.meta.url),
    { importReplacements }
  );
  compiled.push(result);
  return result;
}
const sharedBuild = await compile("../../functions/_shared.ts");
const shared = await import(sharedBuild.url.href);
const tagsBuild = await compile("../../shared/effective-tags.ts");
const telegramBuild = await compile("../../functions/_telegram.ts", {
  "./_shared": sharedBuild.url.href,
  "../shared/effective-tags": tagsBuild.url.href
});
const articleRoute = await import((await compile(
  "../../functions/api/admin/articles/[id].ts",
  { "../../../_shared": sharedBuild.url.href }
)).url.href);
const categories = await import((await compile(
  "../../functions/api/admin/categories.ts",
  {
    "../../_shared": sharedBuild.url.href,
    "../../_telegram": telegramBuild.url.href
  }
)).url.href);

after(async () => {
  for (const result of compiled.reverse()) await result.cleanup();
});

function fixture(t) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  t.after(() => sqlite.close());
  const state = { failSql: null, batchSizes: [] };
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
          return { results: sqlite.prepare(sql).all(...values) };
        },
        async run() {
          if (state.failSql?.test(sql)) throw new Error("模拟关联写入失败");
          return { meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } };
        }
      };
    },
    async batch(statements) {
      state.batchSizes.push(statements.length);
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    }
  };
  return { sqlite, db, state, env: { DB: db, ADMIN_PASSWORD: "test-initial-password" } };
}

function seedArticle(sqlite, { id, category }) {
  const itemId = `item-${id}`;
  sqlite.prepare(
    "INSERT OR IGNORE INTO content_sources (id, title, url, category) VALUES (?, ?, ?, ?)"
  ).run("source-1", "Source", "https://example.com/feed.xml", "News");
  sqlite.prepare(
    "INSERT INTO articles (id, slug, title, summary, content, category, content_item_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, id, "Article", "", "Body", category, itemId);
  sqlite.prepare(
    "INSERT INTO content_items (id, source_id, external_id, title, url, category, article_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(itemId, "source-1", itemId, "Item", `https://example.com/${itemId}`, category, id);
  return itemId;
}

async function adminContext(env, path, params, method, body) {
  const token = await shared.createToken(env);
  return {
    env,
    params,
    request: new Request(`https://example.com${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    })
  };
}

test("文章删除与解除内容引用在同一批次提交", async (t) => {
  const { sqlite, env, state } = fixture(t);
  const itemId = seedArticle(sqlite, { id: "article-1", category: "News" });

  const response = await articleRoute.onRequestDelete(
    await adminContext(env, "/api/admin/articles/article-1", { id: "article-1" }, "DELETE")
  );

  assert.equal(response.status, 200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS total FROM articles").get().total, 0);
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = ?").get(itemId).article_id,
    null
  );
  assert.deepEqual(state.batchSizes, [2]);
});

test("文章删除不存在时返回 404 且不残留引用", async (t) => {
  const { sqlite, env } = fixture(t);
  seedArticle(sqlite, { id: "article-1", category: "News" });

  const response = await articleRoute.onRequestDelete(
    await adminContext(env, "/api/admin/articles/missing", { id: "missing" }, "DELETE")
  );

  assert.equal(response.status, 404);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS total FROM articles").get().total, 1);
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = 'item-article-1'").get().article_id,
    "article-1"
  );
});

test("文章删除的关联解除失败时整批回滚", async (t) => {
  const { sqlite, env, state } = fixture(t);
  seedArticle(sqlite, { id: "article-1", category: "News" });
  state.failSql = /UPDATE content_items SET article_id = NULL/;

  const response = await articleRoute.onRequestDelete(
    await adminContext(env, "/api/admin/articles/article-1", { id: "article-1" }, "DELETE")
  );
  assert.equal(response.status, 500);
  assert.equal((await response.json()).code, "SERVER_ERROR");
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS total FROM articles").get().total, 1);
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = 'item-article-1'").get().article_id,
    "article-1"
  );
});

test("分类删除指定文章时原子解除引用并保留 affected 统计", async (t) => {
  const { sqlite, env, state } = fixture(t);
  const newsItem = seedArticle(sqlite, { id: "article-news", category: "News" });
  const otherItem = seedArticle(sqlite, { id: "article-other", category: "Other" });

  const response = await categories.onRequestPost(
    await adminContext(env, "/api/admin/categories", undefined, "POST", {
      action: "delete",
      scope: "articles",
      category: "News"
    })
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.affected, 1);
  assert.equal(
    sqlite.prepare("SELECT COUNT(*) AS total FROM articles WHERE category = 'News'").get().total,
    0
  );
  assert.equal(
    sqlite.prepare("SELECT COUNT(*) AS total FROM articles WHERE id = 'article-other'").get().total,
    1
  );
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = ?").get(newsItem).article_id,
    null
  );
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = ?").get(otherItem).article_id,
    "article-other"
  );
  assert.ok(state.batchSizes.includes(2));
});

test("分类删除全部文章时原子解除引用并返回删除数量", async (t) => {
  const { sqlite, env } = fixture(t);
  const firstItem = seedArticle(sqlite, { id: "article-1", category: "News" });
  const secondItem = seedArticle(sqlite, { id: "article-2", category: "Other" });

  const response = await categories.onRequestPost(
    await adminContext(env, "/api/admin/categories", undefined, "POST", {
      action: "delete",
      scope: "articles",
      category: "All"
    })
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.affected, 2);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS total FROM articles").get().total, 0);
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = ?").get(firstItem).article_id,
    null
  );
  assert.equal(
    sqlite.prepare("SELECT article_id FROM content_items WHERE id = ?").get(secondItem).article_id,
    null
  );
});

test("分类删除文章的关联解除失败时整批回滚", async (t) => {
  for (const category of ["News", "All"]) {
    const { sqlite, env, state } = fixture(t);
    seedArticle(sqlite, { id: "article-1", category: "News" });
    state.failSql = /UPDATE content_items\s+SET article_id = NULL/;

    const response = await categories.onRequestPost(
      await adminContext(env, "/api/admin/categories", undefined, "POST", {
        action: "delete",
        scope: "articles",
        category
      })
    );

    assert.equal(response.status, 500, category);
    assert.equal(
      sqlite.prepare("SELECT COUNT(*) AS total FROM articles").get().total,
      1,
      category
    );
    assert.equal(
      sqlite.prepare("SELECT article_id FROM content_items WHERE id = 'item-article-1'").get().article_id,
      "article-1",
      category
    );
  }
});
