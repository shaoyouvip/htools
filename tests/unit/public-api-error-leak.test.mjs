import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?public-error=1`);

after(async () => {
  await compiledShared.cleanup();
});

test("公开接口服务端错误只返回通用文案和稳定错误码", async () => {
  const response = shared.publicServerError({ "Cache-Control": "no-store" });
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(body, {
    error: shared.PUBLIC_SERVER_ERROR_MESSAGE,
    code: "SERVER_ERROR"
  });
  assert.doesNotMatch(body.error, /D1|SQL|database|table|stack/i);
});

test("公开接口不把内部异常信息写进响应", async () => {
  const publicEndpoints = [
    "../../functions/api/tools/index.ts",
    "../../functions/api/tools/search.ts",
    "../../functions/api/articles/index.ts",
    "../../functions/api/articles/search.ts",
    "../../functions/api/articles/[slug].ts",
    "../../functions/api/site-settings.ts",
    "../../functions/api/proxy-settings.ts",
    "../../functions/api/htools.json.ts",
    "../../functions/api/categories.ts",
    "../../functions/api/auth/login.ts"
  ];

  for (const path of publicEndpoints) {
    const source = await read(path);
    assert.match(source, /publicServerError\(/, `${path} 应复用通用服务端错误响应`);
    assert.doesNotMatch(
      source,
      /error instanceof Error\s*\?\s*error\.message/,
      `${path} 不应直接返回内部 error.message`
    );
  }

  const login = await read("../../functions/api/auth/login.ts");
  assert.match(login, /error instanceof SyntaxError \|\| error instanceof InvalidRequestError/);
  assert.match(login, /"INVALID_REQUEST", \{ status: 400 \}/);

  const sourceApi = await read("../../functions/api/htools.json.ts");
  assert.match(sourceApi, /jsonError\("Public source is disabled\.", "NOT_FOUND", \{/);
});

test("数据库异常触发公开搜索接口时响应不包含内部错误详情", async () => {
  const stub = (body) => `data:text/javascript,${encodeURIComponent(body)}`;
  const compiled = await compileTypescriptModule(
    new URL("../../functions/api/tools/search.ts", import.meta.url),
    {
      importReplacements: {
        "../../_shared": stub(`
          export async function getDatabase() {
            throw new Error("D1_ERROR: SELECT password_hash FROM internal_settings");
          }
          export function createSearchTerms() { return { likePattern: "%x%" }; }
          export function toolFromRow(row) { return row; }
          export function json(data, init = {}) {
            return new Response(JSON.stringify(data), {
              ...init,
              headers: { "Content-Type": "application/json; charset=utf-8", ...init.headers }
            });
          }
          export function publicServerError(headers) {
            return json(
              { error: "The service is temporarily unavailable. Please try again later.", code: "SERVER_ERROR" },
              { status: 500, headers }
            );
          }
        `)
      }
    }
  );
  try {
    const route = await import(compiled.url.href);
    const response = await route.onRequestGet({
      request: new Request("https://example.com/api/tools/search?q=test"),
      env: {}
    });
    const body = await response.json();

    assert.equal(response.status, 500);
    assert.equal(body.code, "SERVER_ERROR");
    assert.doesNotMatch(JSON.stringify(body), /D1_ERROR|password_hash|internal_settings/);
  } finally {
    await compiled.cleanup();
  }
});
