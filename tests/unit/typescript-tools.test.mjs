import assert from "node:assert/strict";
import { mkdtemp, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isFunctionDeclaration } from "typescript/unstable/ast";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";
import { parseTypeScript, transpileTypeScript } from "../helpers/typescript.mjs";

test("测试转译执行真实 TypeScript 并支持两种 JSX 模式", async () => {
  const compiled = transpileTypeScript("export function total(values: number[]): number { return values.reduce((sum, value) => sum + value, 0); }");
  const module = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
  assert.equal(module.total([2, 3, 7]), 12);
  const source = 'function Button({ title }: { title: string }) { return <button>{title}</button>; }';
  const classic = transpileTypeScript(source, { fileName: "Button.tsx", jsx: "classic" });
  const Button = new Function("React", `${classic}; return Button;`)({ createElement });
  assert.equal(renderToStaticMarkup(createElement(Button, { title: "确认" })), "<button>确认</button>");
  const automatic = transpileTypeScript(`export ${source}`, { fileName: "Button.tsx" })
    .replaceAll('from "react/jsx-runtime"', `from "${import.meta.resolve("react/jsx-runtime")}"`);
  const automaticModule = await import(`data:text/javascript;base64,${Buffer.from(automatic).toString("base64")}`);
  assert.equal(renderToStaticMarkup(createElement(automaticModule.Button, { title: "取消" })), "<button>取消</button>");
});

test("原生 AST 保留中文与 JSX 位置，并隔离同名源码的后续解析", () => {
  const source = 'const title = "中文😀"; function Panel() { return <button>{title}</button>; }';
  const parsed = parseTypeScript("Panel.tsx", source);
  const panel = parsed.statements.find(isFunctionDeclaration);
  assert.equal(panel.getText(parsed), "function Panel() { return <button>{title}</button>; }");
  const next = parseTypeScript("Panel.tsx", "function Replacement() { return 42; }");
  assert.equal(next.statements[0].name.text, "Replacement");
  assert.equal(panel.name.text, "Panel");
});

test("转译和 AST 遇到无效源码会失败，随后仍能正常解析", () => {
  assert.throws(() => transpileTypeScript("const broken: = ;"));
  assert.throws(() => parseTypeScript("broken.tsx", "function broken( {"), /语法错误/);
  assert.equal(parseTypeScript("valid.tsx", "const value = 42;").statements.length, 1);
});

test("模块转译失败会清理本次依赖的临时文件，不影响另一轮成功转译", async () => {
  const base = await realpath(tmpdir());
  const dir = await mkdtemp(join(base, "htools-compile-test-"));
  const key = process.platform === "win32" ? "TEMP" : "TMPDIR";
  const previous = process.env[key];
  try {
    process.env[key] = dir;
    const parent = new URL("../../src/category-icon-settings.ts", import.meta.url);
    const keep = await compileTypescriptModule(parent);
    const expected = (await readdir(dir)).sort();
    assert.ok(expected.length > 1, "样本应包含父模块和已写出的子模块");
    for (const [suffix, error] of [
      ["const broken: = ;", /PARSE_ERROR/],
      ['import { missing } from "./missing/category-svg";', { code: "ENOENT" }]
    ]) {
      await assert.rejects(compileTypescriptModule(parent, { transformSource: (source) => `${source}\n${suffix}` }), error);
      assert.deepEqual((await readdir(dir)).sort(), expected, "失败后只应保留另一轮转译的文件");
    }
    await keep.cleanup();
    assert.deepEqual(await readdir(dir), []);
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
    assert.equal(dirname(await realpath(dir)), base);
    await rm(dir, { recursive: true, force: true });
  }
});
