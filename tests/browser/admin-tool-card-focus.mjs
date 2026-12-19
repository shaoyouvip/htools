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

const id = `admin-tool-card-focus-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const base = resolve("tmp/browser-regression/runtime");
const runtime = join(base, id);
const out = resolve("tmp/browser-regression/artifacts", id);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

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

async function readLayout() {
  return evaluate(client, `(() => {
    const card = document.querySelector('.admin-tool-card');
    const title = card.querySelector('.admin-tool-title');
    const name = card.querySelector('.admin-tool-title-row');
    const date = card.querySelector('.admin-tool-title-meta');
    const description = card.querySelector('.admin-tool-description');
    const actions = card.querySelector('.admin-tool-card-actions');
    const cardRect = card.getBoundingClientRect();
    const rect = element => {
      const box = element.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, height: box.height };
    };
    const style = getComputedStyle(card);
    return {
      active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className || '',
      card: rect(card),
      title: rect(title),
      name: rect(name),
      date: rect(date),
      description: rect(description),
      actions: rect(actions),
      toolName: card.querySelector('h2')?.textContent?.trim() || '',
      columns: style.gridTemplateColumns,
      contain: style.contain,
      contentVisibility: style.contentVisibility,
      scrollHeight: cardRect.height
    };
  })()`);
}

async function settleFrames() {
  await evaluate(
    client,
    "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))",
    { awaitPromise: true }
  );
}

async function clearFocus() {
  await evaluate(client, "document.activeElement instanceof HTMLElement && document.activeElement.blur()");
  await settleFrames();
}

async function focusControl(selector) {
  await clearFocus();
  const found = await evaluate(client, `Boolean(document.querySelector(${JSON.stringify(selector)}))`);
  assert.equal(found, true, `缺少控件：${selector}`);
  await evaluate(client, `document.querySelector(${JSON.stringify(selector)}).focus()`);
  await settleFrames();
}

async function clickControl(selector) {
  const point = await evaluate(client, `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    const box = element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  })()`);
  await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
  await client.send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, ...point });
  await client.send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, ...point });
  await settleFrames();
}

function assertStable(before, after, label) {
  const fields = ["card", "title", "name", "date", "description"];
  for (const field of fields) {
    for (const edge of ["top", "bottom", "height"]) {
      assert.ok(
        Math.abs(after[field][edge] - before[field][edge]) <= 0.5,
        `${label} 导致 ${field}.${edge} 位移：${before[field][edge]} -> ${after[field][edge]}`
      );
    }
  }
  for (const field of ["columns", "contain", "contentVisibility"]) {
    assert.equal(after[field], before[field], `${label} 改变了卡片渲染模式 ${field}`);
  }
  assert.equal(after.toolName, before.toolName, `${label} 改变了卡片顺序`);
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

  const settings = await fetch(`${origin}/api/admin/telegram-settings`, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      enabled: true,
      target: "-1001234567890",
      footerMarkdown: ""
    })
  });
  assert.equal(settings.status, 200);

  for (let index = 1; index <= 24; index += 1) {
    const response = await post("/api/admin/tools", {
      name: `Focus tool ${String(index).padStart(2, "0")}`,
      description: `用于验证右上角操作按钮不会让文字上下移动 ${index}`,
      category: "Focus QA",
      url: `https://github.com/example/focus-${index}`,
      demoUrl: "",
      tags: ["Focus", "Layout"],
      image: "",
      featured: index === 1
    }, auth);
    assert.equal(response.status, 201);
  }

  browser = await launchEdge(join(runtime, "edge"));
  ({ client } = await openPage(browser));
  await Promise.all([
    client.send("Page.enable"),
    client.send("Runtime.enable"),
    client.send("Network.enable")
  ]);
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 768,
    mobile: false,
    deviceScaleFactor: 1
  });
  await client.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `if (location.origin === ${JSON.stringify(origin)}) {
      localStorage.setItem('htools_token', ${JSON.stringify(token)});
      localStorage.setItem('htools_locale', 'zh');
      localStorage.setItem('htools_theme', 'light');
    }`
  });

  await navigate(client, `${origin}/admin/tools`);
  await until(
    () => evaluate(client, "document.querySelectorAll('.admin-tool-card').length === 24"),
    "后台工具卡片"
  );
  await until(
    () => evaluate(client, `Boolean(
      document.querySelector('.admin-telegram-button') &&
      document.querySelector('.admin-featured-badge') &&
      document.querySelector('.admin-tool-menu-trigger')
    )`),
    "三个卡片操作按钮"
  );
  await settleFrames();
  const initial = await readLayout();
  results.push({ state: "initial", ...initial });

  for (const [name, selector] of [
    ["telegram", ".admin-telegram-button"],
    ["featured", ".admin-featured-badge"],
    ["menu", ".admin-tool-menu-trigger"]
  ]) {
    await focusControl(selector);
    const focused = await readLayout();
    results.push({ state: name, ...focused });
    assertStable(initial, focused, name);
  }

  await clearFocus();
  assertStable(initial, await readLayout(), "失焦恢复");

  await clickControl(".admin-tool-menu-trigger");
  await until(
    () => evaluate(client, "Boolean(document.querySelector('.admin-tool-action-menu'))"),
    "工具卡操作菜单"
  );
  assertStable(initial, await readLayout(), "打开操作菜单");
  await clickControl(".admin-tool-menu-trigger");
  await until(
    () => evaluate(client, "!document.querySelector('.admin-tool-action-menu')"),
    "关闭工具卡操作菜单"
  );

  await clickControl(".admin-featured-badge");
  await until(
    () => evaluate(client, "!document.querySelector('.admin-featured-badge').disabled"),
    "精选状态保存"
  );
  assertStable(initial, await readLayout(), "切换精选状态");

  const offscreenFocus = await evaluate(client, `(() => {
    const cards = [...document.querySelectorAll('.admin-tool-card')];
    const card = cards.at(-1);
    const button = card.querySelector('.admin-tool-menu-trigger');
    button.focus();
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      const box = card.getBoundingClientRect();
      resolve({
        activeInside: card.contains(document.activeElement),
        height: box.height,
        top: box.top,
        bottom: box.bottom,
        viewportHeight: innerHeight,
        contain: getComputedStyle(card).contain,
        contentVisibility: getComputedStyle(card).contentVisibility
      });
    })));
  })()`, { awaitPromise: true });
  assert.equal(offscreenFocus.activeInside, true, "屏外卡片菜单无法获得键盘焦点");
  assert.ok(offscreenFocus.height > 0, "聚焦屏外卡片后仍未渲染");
  assert.ok(offscreenFocus.top < offscreenFocus.viewportHeight && offscreenFocus.bottom > 0, "聚焦屏外卡片后未滚动到可见区域");
  assert.equal(offscreenFocus.contain, "inline-size");
  assert.equal(offscreenFocus.contentVisibility, "auto");
  results.push({ state: "offscreen-focus", ...offscreenFocus });

  await writeFile(
    join(out, "report.json"),
    JSON.stringify({ passed: true, version: 19, results }, null, 2)
  );
  console.log("[通过] 工具卡三个操作按钮聚焦和失焦时，文字与卡片高度均不发生位移");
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
