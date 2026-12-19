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
import { publicGitHubFixture } from "./tool-github.mjs";

const id = `tool-releases-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const base = resolve("tmp/browser-regression/runtime");
const runtime = join(base, id);
const out = resolve("tmp/browser-regression/artifacts", id);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const github = "https://github.com/test-org/sample";

let server;
let browser;
let client;
const results = [];

async function until(check, label) {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    if (await check()) return;
    await sleep(75);
  }
  throw new Error(`等待超时：${label}`);
}

async function screenshot(name) {
  const shot = await client.send("Page.captureScreenshot", { format: "png" });
  await writeFile(join(out, name + ".png"), Buffer.from(shot.data, "base64"));
}

try {
  await mkdir(runtime, { recursive: true });
  await mkdir(out, { recursive: true });
  server = await startIsolatedPagesDev(join(runtime, "d1"));
  const { origin } = server;
  const login = await fetch(origin + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: CRITICAL_FLOW_PASSWORD })
  });
  const { token } = await login.json();
  assert.ok(token);
  const seed = await fetch(origin + "/api/admin/tools", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Repo releases fixture",
      description: "GitHub releases card layout",
      category: "Release QA",
      url: github,
      demoUrl: "",
      tags: ["Releases"],
      image: "",
      featured: false
    })
  });
  assert.equal(seed.status, 201);
  const { tool } = await seed.json();
  const detail = `/tools/${encodeURIComponent(tool.id)}`;
  const fixture = publicGitHubFixture();
  fixture.state.repoUrl = origin + `/api/tools/${encodeURIComponent(tool.id)}/repo`;
  fixture.state.releasesUrl = origin + `/api/tools/${encodeURIComponent(tool.id)}/releases`;
  let emptyReleaseResponse = false;
  const hiddenReleasesLayout = () => evaluate(client, `(() => {
    const side = document.querySelector('.tool-detail-side');
    const panel = document.querySelector('.tool-releases-panel');
    return {
      panel: Boolean(panel),
      rows: document.querySelectorAll('.tool-release-row').length,
      skeleton: Boolean(document.querySelector('.tool-release-skeleton-list')),
      sideTitles: side ? [...side.children].map(section => section.querySelector('h2')?.textContent.trim()) : [],
      firstTitle: side?.firstElementChild?.querySelector('h2')?.textContent.trim() ?? '',
      overflow: document.documentElement.scrollWidth - innerWidth,
      sideOverflow: side ? side.scrollWidth - side.clientWidth : 0
    };
  })()`);
  const assertHiddenReleases = (layout) => {
    assert.equal(layout.panel, false);
    assert.equal(layout.rows, 0);
    assert.equal(layout.skeleton, false);
    assert.deepEqual(layout.sideTitles, ["Category & topics", "Listing timeline"]);
    assert.equal(layout.firstTitle, "Category & topics");
    assert.ok(layout.overflow <= 1);
    assert.ok(layout.sideOverflow <= 1);
  };

  browser = await launchEdge(join(runtime, "edge"));
  ({ client } = await openPage(browser));
  await Promise.all([
    client.send("Page.enable"),
    client.send("Runtime.enable"),
    client.send("Network.enable")
  ]);
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  client.on("Fetch.requestPaused", (event) => {
    if (emptyReleaseResponse && event.request.url === fixture.state.releasesUrl) {
      fixture.state.releaseReads += 1;
      fixture.state.sensitive ||= Object.keys(event.request.headers).some((key) =>
        ["authorization", "cookie"].includes(key.toLowerCase())
      );
      const body = Buffer.from(JSON.stringify({ repository: "test-org/sample", releases: [] })).toString("base64");
      void client.send("Fetch.fulfillRequest", {
        requestId: event.requestId,
        responseCode: 200,
        responseHeaders: [
          { name: "Content-Type", value: "application/json" },
          { name: "Cache-Control", value: "no-store" }
        ],
        body
      }).catch(() => {});
      return;
    }
    if (fixture.intercept(client, event)) return;
    const url = new URL(event.request.url);
    void client.send(url.origin === origin ? "Fetch.continueRequest" : "Fetch.failRequest", {
      requestId: event.requestId,
      ...(url.origin === origin ? {} : { errorReason: "BlockedByClient" })
    }).catch(() => {});
  });
  await client.send("Fetch.enable", { patterns: [{ urlPattern: "http*" }] });
  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `if (location.origin === ${JSON.stringify(origin)}) {
      localStorage.setItem('htools_locale', new URLSearchParams(location.search).get('lang') || 'zh');
      localStorage.setItem('htools_theme', 'light');
    }`
  });

  for (const [width, height, mobile, lang] of [
    [1366, 768, false, "zh"],
    [419, 790, true, "en"]
  ]) {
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
    await navigate(client, `${origin}${detail}?lang=${lang}`);
    await until(
      () => evaluate(client, "document.querySelectorAll('.tool-release-row').length === 3"),
      "GitHub 版本发布"
    );
    const layout = await evaluate(client, `(() => {
      const side = document.querySelector('.tool-detail-side');
      const panel = side.querySelector('.tool-releases-panel');
      return {
        sideTitles: [...side.children].map(section => section.querySelector('h2')?.textContent.trim()),
        last: side.lastElementChild === panel,
        title: panel.querySelector('h2')?.textContent.trim(),
        versions: [...panel.querySelectorAll('.tool-release-heading strong')].map(node => node.textContent.trim()),
        dates: [...panel.querySelectorAll('.tool-release-row time')].map(node => node.textContent.trim()),
        badges: [...panel.querySelectorAll('.tool-release-badge')].map(node => node.textContent.trim()),
        links: [...panel.querySelectorAll('.tool-release-row')].map(node => node.getAttribute('href')),
        all: panel.querySelector('.tool-release-all')?.getAttribute('href'),
        overflow: document.documentElement.scrollWidth - innerWidth,
        panelOverflow: panel.scrollWidth - panel.clientWidth,
        panelHeight: panel.getBoundingClientRect().height
      };
    })()`);
    const english = lang === "en";
    assert.equal(layout.last, true);
    assert.deepEqual(layout.sideTitles, english
      ? ["Category & topics", "Listing timeline", "Releases"]
      : ["分类与标签", "收录时间线", "版本发布"]);
    assert.equal(layout.title, english ? "Releases" : "版本发布");
    assert.deepEqual(layout.versions, ["v2.4.0", "v2.4.0-beta.1", "v2.3.0"]);
    assert.deepEqual(layout.dates, ["2026-10-04", "2026-09-20", "2026-09-16"]);
    assert.deepEqual(layout.badges, english ? ["Latest", "Pre-release"] : ["最新", "预发布"]);
    assert.deepEqual(layout.links, ["v2.4.0", "v2.4.0-beta.1", "v2.3.0"].map((tag) => `${github}/releases/tag/${tag}`));
    assert.equal(layout.all, `${github}/releases`);
    assert.ok(layout.overflow <= 1);
    assert.ok(layout.panelOverflow <= 1);
    assert.ok(layout.panelHeight >= 240);
    results.push({ width, height, lang, ...layout });
    await evaluate(client, "document.querySelector('.tool-releases-panel')?.scrollIntoView({ block: 'center' })");
    await sleep(100);
    await screenshot(`releases-${width}-${lang}`);
  }

  // Second viewport reuses 10-minute sessionStorage cache on same tab
  assert.equal(fixture.state.releaseReads, 1, "同一会话 10 分钟内刷新应命中浏览器 Releases 缓存");
  assert.equal(fixture.state.reads, 1, "同一会话 10 分钟内刷新应命中浏览器仓库信息缓存");

  await evaluate(client, "sessionStorage.clear()");
  emptyReleaseResponse = true;
  await navigate(client, `${origin}${detail}?lang=en&empty=1`);
  await until(
    async () => {
      const layout = await hiddenReleasesLayout();
      return !layout.panel && layout.firstTitle === "Category & topics";
    },
    "GitHub 空版本隐藏"
  );
  const emptyLayout = await hiddenReleasesLayout();
  assertHiddenReleases(emptyLayout);
  results.push({ width: 419, height: 790, lang: "en", empty: true, ...emptyLayout });
  await evaluate(client, "document.querySelector('.tool-detail-side')?.firstElementChild?.scrollIntoView({ block: 'center' })");
  await sleep(100);
  await screenshot("releases-hidden-empty-419-en");

  await evaluate(client, "sessionStorage.clear()");
  emptyReleaseResponse = false;
  fixture.state.releasesStatus = 503;
  await navigate(client, `${origin}${detail}?lang=en&failure=1`);
  await until(
    async () => {
      const layout = await hiddenReleasesLayout();
      return !layout.panel && layout.firstTitle === "Category & topics";
    },
    "GitHub 版本失败隐藏"
  );
  const failureLayout = await hiddenReleasesLayout();
  assertHiddenReleases(failureLayout);
  results.push({ width: 419, height: 790, lang: "en", failed: true, ...failureLayout });
  await evaluate(client, "document.querySelector('.tool-detail-side')?.firstElementChild?.scrollIntoView({ block: 'center' })");
  await sleep(100);
  await screenshot("releases-hidden-failure-419-en");

  assert.equal(fixture.state.releaseReads, 3);
  assert.equal(fixture.state.sensitive, false, "版本请求不能携带 Authorization 或 Cookie");
  await writeFile(
    join(out, "report.json"),
    JSON.stringify({ passed: true, version: 19, results }, null, 2)
  );
  console.log("[通过] GitHub 版本卡位于右栏底部，无加载假骨架，版本、日期、预发布标记和全部版本链接正确，空结果与请求失败时整卡隐藏");
  console.log("报告：", out);
} catch (error) {
  console.error(error);
  await writeFile(
    join(out, "report.json"),
    JSON.stringify({ passed: false, version: 19, results, error: String(error?.stack || error) }, null, 2)
  );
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
