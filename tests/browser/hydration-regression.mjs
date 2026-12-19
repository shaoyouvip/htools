import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  closeBrowser,
  evaluate,
  launchEdge,
  navigate,
  openPage,
  pruneArtifacts,
  safeRemove,
  startIsolatedPagesDev,
  stopIsolatedPagesDev
} from "../../scripts/browser-regression.mjs";
import { buildSeed, categories, CRITICAL_FLOW_PASSWORD } from "./responsive-seed.mjs";

const runId = `hydration-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const runtimeDir = resolve("tmp/browser-regression/runtime", runId);
const artifactsDir = resolve("tmp/browser-regression/artifacts", runId);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const ARTICLE_CATEGORIES = ["Blog", "Developer Tools", "AI 工具与自动化工作流"];
const TOOL_PAGE_COUNT = 4;
const ARTICLE_PAGE_COUNT = 5;
const CATEGORY_PAGE_COUNT = 2;

function buildHydrationSeed() {
  const payload = buildSeed();
  const now = new Date("2026-12-17T08:00:00.000Z").toISOString();

  for (let index = payload.data.tools.length; index < 48; index += 1) {
    const number = index + 1;
    payload.data.tools.push({
      id: `hydration-tool-${String(number).padStart(2, "0")}`,
      name: `Hydration Tool ${number}`,
      description: "Hydration regression fixture",
      url: `https://example.com/hydration-tool-${number}`,
      demo_url: "",
      image: "",
      category: categories[index % categories.length],
      tags: "[]",
      github_language: "",
      github_license: "",
      featured: 0,
      created_at: now,
      updated_at: now
    });
  }

  for (let index = payload.data.articles.length; index < 40; index += 1) {
    const number = index + 1;
    payload.data.articles.push({
      id: `hydration-article-${String(number).padStart(2, "0")}`,
      slug: `hydration-article-${String(number).padStart(2, "0")}`,
      title: `Hydration Article ${number}`,
      summary: "Hydration regression fixture",
      content: `# Hydration Article ${number}\n\nFixture content.`,
      cover_image: "",
      category: ARTICLE_CATEGORIES[index % ARTICLE_CATEGORIES.length],
      tags: "[]",
      published: 1,
      created_at: now,
      updated_at: now,
      published_at: now
    });
  }

  for (const tool of payload.data.tools) {
    if (String(tool.image ?? "").startsWith("data:")) tool.image = "";
  }
  for (const article of payload.data.articles) {
    if (String(article.cover_image ?? "").startsWith("data:")) article.cover_image = "";
  }
  for (const item of payload.data.contentItems ?? []) {
    if (String(item.cover_image ?? "").startsWith("data:")) item.cover_image = "";
  }

  return payload;
}

async function seedHydrationData(origin) {
  const loginResponse = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: CRITICAL_FLOW_PASSWORD })
  });
  const login = await loginResponse.json();
  if (!loginResponse.ok || !login.token) {
    throw new Error(`login failed: ${JSON.stringify(login)}`);
  }
  const restore = await fetch(`${origin}/api/admin/backup`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${login.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(buildHydrationSeed())
  });
  if (!restore.ok) throw new Error(`restore failed: ${await restore.text()}`);
}

const EARLY_CAPTURE_SCRIPT = `(() => {
  const probe = window.__hydrationProbe = { shell: null, root: null, card: null, pagination: null, ssrList: null };
  const capture = () => {
    if (!probe.shell) probe.shell = document.querySelector('.home-shell');
    if (!probe.root) probe.root = document.getElementById('root');
    if (!probe.card) probe.card = document.querySelector('.blog-card:not(.blog-card-skeleton)');
    if (!probe.pagination) probe.pagination = document.querySelector('.blog-pagination');
    if (probe.ssrList === null && document.documentElement) {
      probe.ssrList = document.documentElement.dataset.ssrList ?? null;
    }
    return Boolean(probe.shell && probe.root && probe.card);
  };
  try {
    new MutationObserver(capture).observe(document, { childList: true, subtree: true });
  } catch {}
  const timer = setInterval(() => {
    if (capture()) clearInterval(timer);
  }, 0);
  document.addEventListener('DOMContentLoaded', capture);
  capture();
})();`;

const HYDRATION_ERROR_PATTERN =
  /Minified React error #(418|419|421|422|423|425)|hydration|hydrating|did not match|server rendered HTML|server HTML/i;

const SCENARIOS = [
  {
    name: "桌面端工具列表 /tools",
    path: "/tools",
    width: 1366,
    height: 768,
    mobile: false,
    expectedPages: TOOL_PAGE_COUNT,
    expectedPageNumbers: ["1", "2", "3", "4"],
    compact: false
  },
  {
    name: "桌面端文章列表 /articles",
    path: "/articles",
    width: 1366,
    height: 768,
    mobile: false,
    expectedPages: ARTICLE_PAGE_COUNT,
    expectedPageNumbers: ["1", "2", "3", "5"],
    compact: false
  },
  {
    name: "桌面端文章分类页 /articles/category/Developer Tools",
    path: "/articles/category/Developer%20Tools",
    width: 1366,
    height: 768,
    mobile: false,
    expectedPages: CATEGORY_PAGE_COUNT,
    expectedPageNumbers: ["1", "2"],
    compact: false
  },
  {
    name: "手机端工具列表 /tools",
    path: "/tools",
    width: 419,
    height: 790,
    mobile: true,
    expectedPages: TOOL_PAGE_COUNT,
    expectedPageNumbers: ["1", "2", "4"],
    compact: true
  },
  {
    name: "手机端文章列表 /articles",
    path: "/articles",
    width: 419,
    height: 790,
    mobile: true,
    expectedPages: ARTICLE_PAGE_COUNT,
    expectedPageNumbers: ["1", "2", "5"],
    compact: true
  }
];

let server;
let browser;
let client;

async function readProbe() {
  return evaluate(
    client,
    `(() => {
      const probe = window.__hydrationProbe || {};
      const root = document.getElementById('root');
      const shell = document.querySelector('.home-shell');
      const card = document.querySelector('.blog-card:not(.blog-card-skeleton)');
      const pagination = document.querySelector('.blog-pagination');
      const rootStyle = root ? getComputedStyle(root) : null;
      const pageNumbers = pagination
        ? [...pagination.querySelectorAll('.blog-pagination-page')].map((button) => button.textContent.trim())
        : [];
      return {
        captured: {
          shell: Boolean(probe.shell),
          root: Boolean(probe.root),
          card: Boolean(probe.card),
          pagination: Boolean(probe.pagination),
          ssrList: probe.ssrList
        },
        same: {
          root: Boolean(probe.root) && probe.root === root,
          shell: Boolean(probe.shell) && probe.shell === shell,
          card: Boolean(probe.card) && probe.card === card,
          pagination: Boolean(probe.pagination) && probe.pagination === pagination
        },
        rootHidden: !root || !rootStyle || rootStyle.display === 'none' || rootStyle.visibility === 'hidden' || rootStyle.opacity === '0',
        hasShell: Boolean(shell),
        hasPagination: Boolean(pagination),
        pageNumbers
      };
    })()`
  );
}

async function waitForHydrationBoot() {
  return evaluate(
    client,
    `(() => new Promise((resolve) => {
      const startedAt = Date.now();
      const check = () => {
        const root = document.getElementById('root');
        const mounted = Boolean(
          root &&
          Object.getOwnPropertyNames(root).some((key) =>
            key.startsWith('__reactContainer$') || key.startsWith('__reactFiber$')
          )
        );
        const fallbackCleared = Boolean(root && !root.hasAttribute('data-ssr-fallback'));
        const bootCleared = !document.documentElement.dataset.jsBoot;
        if (mounted && fallbackCleared && bootCleared) {
          requestAnimationFrame(() => requestAnimationFrame(() =>
            resolve({ ok: true, elapsed: Date.now() - startedAt, mounted, fallbackCleared, bootCleared })
          ));
          return;
        }
        if (Date.now() - startedAt >= 8000) {
          resolve({ ok: false, elapsed: Date.now() - startedAt, mounted, fallbackCleared, bootCleared });
          return;
        }
        setTimeout(check, 25);
      };
      check();
    }))()`,
    { awaitPromise: true }
  );
}

async function main() {
  await mkdir(runtimeDir, { recursive: true });
  await mkdir(artifactsDir, { recursive: true });
  const checks = [];
  const scenarioReports = [];
  let runError = null;

  try {
    server = await startIsolatedPagesDev(join(runtimeDir, "d1"));
    const origin = server.origin;
    await seedHydrationData(origin);

    browser = await launchEdge(join(runtimeDir, "edge"));
    const page = await openPage(browser);
    client = page.client;
    await Promise.all([
      client.send("Page.enable"),
      client.send("Runtime.enable"),
      client.send("Page.addScriptToEvaluateOnNewDocument", { source: EARLY_CAPTURE_SCRIPT })
    ]);

    for (const scenario of SCENARIOS) {
      const errors = [];
      const onException = (event) => {
        errors.push(event.exceptionDetails?.exception?.description || event.exceptionDetails?.text || "exception");
      };
      const onConsole = (event) => {
        if (event.type !== "error" && event.type !== "warning") return;
        errors.push(`[console.${event.type}] ` + event.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
      };
      const removeExceptionListener = client.on("Runtime.exceptionThrown", onException);
      const removeConsoleListener = client.on("Runtime.consoleAPICalled", onConsole);

      try {
        await client.send("Emulation.setDeviceMetricsOverride", {
          width: scenario.width,
          height: scenario.height,
          screenWidth: scenario.width,
          screenHeight: scenario.height,
          deviceScaleFactor: 1,
          mobile: scenario.mobile
        });
        await navigate(client, `${origin}${scenario.path}`);
        const boot = await waitForHydrationBoot();
        await sleep(250);
        const probe = await readProbe();
        const hydrationErrors = errors.filter((message) => HYDRATION_ERROR_PATTERN.test(message));
        const checkResults = [];

        try {
          assert.equal(boot.ok, true, `未等到 hydration 启动信号：${JSON.stringify(boot)}`);
        } catch (error) {
          checkResults.push({ name: "hydration 启动信号", error: error.message });
        }
        try {
          assert.equal(probe.captured.shell, true, "未在 hydration 前捕获到 SSR 的 .home-shell");
          assert.equal(probe.captured.card, true, "未在 hydration 前捕获到 SSR 的 .blog-card");
          assert.equal(probe.captured.pagination, true, "未在 hydration 前捕获到 SSR 分页");
          assert.equal(probe.captured.ssrList, "true", "列表页未标记 data-ssr-list");
        } catch (error) {
          checkResults.push({ name: "SSR 首帧标记", error: error.message });
        }
        try {
          assert.equal(hydrationErrors.length, 0, `出现 hydration 错误：${JSON.stringify(hydrationErrors.slice(0, 2))}`);
          assert.equal(errors.length, 0, `控制台出现错误：${JSON.stringify(errors.slice(0, 3))}`);
        } catch (error) {
          checkResults.push({ name: "无 hydration / 控制台错误", error: error.message });
        }
        try {
          assert.equal(probe.rootHidden, false, "#root 被隐藏");
          assert.equal(probe.same.root, true, "#root 节点被替换");
          assert.equal(probe.same.shell, true, ".home-shell 节点被替换");
          assert.equal(probe.same.card, true, "列表卡片节点被替换");
        } catch (error) {
          checkResults.push({ name: "SSR DOM 节点保留", error: error.message });
        }
        try {
          assert.equal(probe.same.pagination, true, "分页 nav 节点被替换");
          assert.deepEqual(
            probe.pageNumbers,
            scenario.expectedPageNumbers,
            scenario.compact
              ? "手机端分页未切换为紧凑模式"
              : "桌面端分页页码与预期不一致"
          );
        } catch (error) {
          checkResults.push({
            name: scenario.compact ? "手机端紧凑分页" : "桌面端非紧凑分页",
            error: error.message
          });
        }

        checks.push({
          name: scenario.name,
          status: checkResults.length === 0 ? "passed" : "failed",
          errors: checkResults
        });
        scenarioReports.push({
          ...scenario,
          boot,
          probe,
          errors,
          hydrationErrors,
          checkResults
        });
      } finally {
        removeExceptionListener();
        removeConsoleListener();
      }
    }
  } catch (error) {
    runError = error;
  } finally {
    if (browser) await closeBrowser(browser);
    if (server) await stopIsolatedPagesDev(server.child);
    try {
      await safeRemove(runtimeDir);
    } catch {
      /* 沙箱可能拦截批量删除，运行目录保留在 tmp。 */
    }
  }

  const failed = checks.filter((item) => item.status === "failed");
  const report = {
    version: 1,
    type: "hydration-regression",
    status: runError || failed.length > 0 ? "failed" : "passed",
    runId,
    summary: { checks: checks.length, passed: checks.length - failed.length, failed: failed.length },
    error: runError ? runError.message : null,
    checks,
    scenarios: scenarioReports
  };
  await mkdir(artifactsDir, { recursive: true });
  await writeFile(join(artifactsDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await pruneArtifacts({ currentRun: runId });
  console.log(
    `[HTools] hydration 回归${report.status === "passed" ? "通过" : "失败"}：${report.summary.passed}/${report.summary.checks}。`
  );
  for (const item of failed) {
    console.log(`  - 失败：${item.name} → ${item.errors.map((error) => `${error.name}: ${error.error}`).join("；")}`);
  }
  if (runError) console.log(`  - 运行错误：${runError.message}`);
  console.log(`[HTools] 报告：${join(artifactsDir, "report.json")}`);
  if (report.status !== "passed") process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
