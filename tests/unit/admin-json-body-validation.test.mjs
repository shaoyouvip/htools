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
async function route(path, depth) {
  const result = await compile(path, {
    [`${"../".repeat(depth)}_shared`]: sharedBuild.url.href,
    [`${"../".repeat(depth)}_telegram`]: telegramBuild.url.href
  });
  return import(result.url.href);
}
const security = await route("../../functions/api/admin/security.ts", 2);
const sourceSettings = await route("../../functions/api/admin/source-settings.ts", 2);
const toolsRoute = await route("../../functions/api/admin/tools/[id].ts", 3);
const contentSources = await route("../../functions/api/admin/content-sources/index.ts", 3);
const categories = await route("../../functions/api/admin/categories.ts", 2);
const telegramSettings = await route("../../functions/api/admin/telegram-settings.ts", 2);
const importTools = await route("../../functions/api/admin/import-tools.ts", 2);
const githubSettings = await route("../../functions/api/admin/github-settings.ts", 2);

after(async () => {
  for (const result of compiled.reverse()) await result.cleanup();
});

function fixture(t) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  t.after(() => sqlite.close());
  const state = { failSql: null };
  const db = {
    prepare(sql) {
      let values = [];
      return {
        bind(...next) {
          values = next;
          return this;
        },
        async first() {
          if (state.failSql?.test(sql)) throw new Error("模拟数据库故障");
          return sqlite.prepare(sql).get(...values) ?? null;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...values) };
        },
        async run() {
          if (state.failSql?.test(sql)) throw new Error("模拟数据库故障");
          return { meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } };
        }
      };
    },
    async batch(statements) {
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

function authRequest(token, path, { method = "POST", body, params = {} } = {}) {
  return {
    params,
    request: new Request(`https://example.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      ...(body === undefined ? {} : { body })
    })
  };
}

test("readJsonObject accepts plain objects and rejects malformed or non-object JSON", async () => {
  assert.deepEqual(
    await shared.readJsonObject(new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ name: "demo" })
    })),
    { name: "demo" }
  );

  for (const body of ["null", "[]", '"text"', "42", "true", "false"]) {
    await assert.rejects(
      () => shared.readJsonObject(new Request("https://example.com", { method: "POST", body })),
      (error) => error instanceof shared.InvalidRequestError &&
        error.message === "Request body must be a JSON object.",
      body
    );
  }
  await assert.rejects(
    () => shared.readJsonObject(new Request("https://example.com", { method: "POST", body: "{" })),
    (error) => error instanceof shared.InvalidRequestError &&
      error.message === "Request body must be valid JSON."
  );
});

test("admin write routes reject non-object JSON bodies with INVALID_REQUEST", async (t) => {
  const { env } = fixture(t);
  const token = await shared.createToken(env);
  const cases = [
    ["security PUT", security.onRequestPut, "/api/admin/security", { method: "PUT" }],
    ["source-settings PUT", sourceSettings.onRequestPut, "/api/admin/source-settings", { method: "PUT" }],
    ["tools PUT", toolsRoute.onRequestPut, "/api/admin/tools/tool-1", { method: "PUT", params: { id: "tool-1" } }],
    ["content-sources POST", contentSources.onRequestPost, "/api/admin/content-sources", { method: "POST" }],
    ["categories POST", categories.onRequestPost, "/api/admin/categories", { method: "POST" }],
    ["telegram-settings PUT", telegramSettings.onRequestPut, "/api/admin/telegram-settings", { method: "PUT" }],
    ["import-tools POST", importTools.onRequestPost, "/api/admin/import-tools", { method: "POST" }]
  ];

  for (const [name, handler, path, options] of cases) {
    for (const body of ["null", "[]", '"text"', "42", "true", "false"]) {
      const context = { env, ...authRequest(token, path, { ...options, body }) };
      const response = await handler(context);
      assert.equal(response.status, 400, `${name}: ${body}`);
      assert.equal((await response.json()).code, "INVALID_REQUEST", `${name}: ${body}`);
    }
  }
});

test("delete and read routes return JSON server errors instead of throwing", async (t) => {
  const { env, state } = fixture(t);
  const token = await shared.createToken(env);

  state.failSql = /DELETE FROM tools/;
  const toolDelete = await toolsRoute.onRequestDelete(
    { env, ...authRequest(token, "/api/admin/tools/tool-1", { method: "DELETE", params: { id: "tool-1" } }) }
  );
  assert.equal(toolDelete.status, 500);
  assert.equal((await toolDelete.json()).code, "SERVER_ERROR");

  state.failSql = /FROM app_settings/;
  const securityGet = await security.onRequestGet(
    { env, ...authRequest(token, "/api/admin/security", { method: "GET" }) }
  );
  assert.equal(securityGet.status, 500);
  assert.equal((await securityGet.json()).code, "SERVER_ERROR");

  const githubGet = await githubSettings.onRequestGet(
    { env, ...authRequest(token, "/api/admin/github-settings", { method: "GET" }) }
  );
  assert.equal(githubGet.status, 500);
  assert.equal((await githubGet.json()).code, "SERVER_ERROR");
});
