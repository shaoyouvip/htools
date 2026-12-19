import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  CRITICAL_FLOW_PASSWORD,
  closeBrowser,
  evaluate,
  launchEdge,
  navigate,
  openPage,
  safeRemove,
  startIsolatedPagesDev,
  stopIsolatedPagesDev
} from "../../scripts/browser-regression.mjs";

const id = `tool-sort-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const base = resolve("tmp/browser-regression/runtime");
const runtime = join(base, id);
const out = resolve("tmp/browser-regression/artifacts", id);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

let server;
let browser;
let client;
const results = [];

async function until(check, label) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await check()) return;
    await sleep(75);
  }
  throw new Error(`等待超时：${label}`);
}

async function visible(selector) {
  await until(
    () => evaluate(client, `Boolean(document.querySelector(${JSON.stringify(selector)}))`),
    selector
  );
}

async function readToolOrder() {
  await until(
    () => evaluate(client, "document.querySelectorAll('.blog-grid .blog-card-title').length === 3"),
    "三个排序工具卡片"
  );
  return evaluate(
    client,
    "[...document.querySelectorAll('.blog-grid .blog-card-title')].map(link => link.getAttribute('href'))"
  );
}

try {
  await mkdir(runtime, { recursive: true });
  await mkdir(out, { recursive: true });
  server = await startIsolatedPagesDev(join(runtime, "d1"));
  const { origin } = server;
  const post = (url, body, headers = {}) =>
    fetch(origin + url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body)
    });
  const { token } = await (await post("/api/auth/login", { password: CRITICAL_FLOW_PASSWORD })).json();
  assert.ok(token);
  const auth = { Authorization: `Bearer ${token}` };

  const tools = [];
  for (const name of ["排序最老", "排序中间", "排序最新"]) {
    await sleep(20);
    const response = await post("/api/admin/tools", {
      name,
      description: `${name} 的顺序验证`,
      category: "Sort QA",
      url: "https://example.com/" + encodeURIComponent(name),
      demoUrl: "",
      tags: ["排序"],
      image: "",
      featured: true
    }, auth);
    assert.equal(response.status, 201);
    tools.push((await response.json()).tool);
  }

  const expected = [...tools].reverse().map((tool) => `/tools/${encodeURIComponent(tool.id)}`);
  const oldTool = tools[0];
  const update = await fetch(`${origin}/api/admin/tools/${encodeURIComponent(oldTool.id)}`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `${oldTool.name}（已修改）`,
      description: oldTool.description,
      category: oldTool.category,
      url: oldTool.url,
      demoUrl: oldTool.demoUrl,
      tags: oldTool.tags,
      image: oldTool.image,
      githubLanguage: oldTool.githubLanguage,
      githubLicense: oldTool.githubLicense,
      featured: oldTool.featured
    })
  });
  assert.equal(update.status, 200);

  browser = await launchEdge(join(runtime, "edge"));
  ({ client } = await openPage(browser));
  await Promise.all([
    client.send("Page.enable"),
    client.send("Runtime.enable"),
    client.send("Network.enable")
  ]);
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `if (location.origin === ${JSON.stringify(origin)}) {
      localStorage.setItem('htools_locale', 'zh');
      localStorage.setItem('htools_theme', 'light');
    }`
  });

  for (const [width, height, mobile] of [[1366, 768, false], [419, 790, true]]) {
    await client.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      mobile,
      deviceScaleFactor: 1
    });
    await client.send("Emulation.setTouchEmulationEnabled", {
      enabled: mobile,
      maxTouchPoints: 1
    });

    await navigate(client, `${origin}/tools`);
    const all = await readToolOrder();
    assert.deepEqual(all, expected, `${width}px 全部视图应保持添加顺序`);

    await navigate(client, `${origin}/tools/category/Sort%20QA`);
    const category = await readToolOrder();
    assert.deepEqual(category, expected, `${width}px 分类视图应保持添加顺序`);

    await navigate(client, `${origin}/tools/category/featured`);
    const featured = await readToolOrder();
    assert.deepEqual(featured, expected, `${width}px 精选视图应保持添加顺序`);

    results.push({ width, height, all, category, featured });
  }

  await writeFile(
    join(out, "report.json"),
    JSON.stringify({ passed: true, version: 19, results }, null, 2)
  );
  console.log("[通过] 全部、分类和精选均按添加时间排序，编辑最老工具后位置不变");
  console.log("报告：", out);
} catch (error) {
  console.error(error);
  if (browser?.stderr?.()) console.error(browser.stderr());
  process.exitCode = 1;
} finally {
  try {
    client?.close();
    await closeBrowser(browser);
  } finally {
    try {
      await stopIsolatedPagesDev(server?.child);
    } finally {
      try {
        await safeRemove(base, runtime);
      } catch {
        /* 沙箱可能拦截批量删除，运行目录保留在 tmp。 */
      }
    }
  }
}
