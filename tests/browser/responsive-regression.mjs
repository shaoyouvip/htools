import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  closeBrowser,
  evaluate,
  launchEdge,
  navigate,
  openPage,
  safeRemove,
  startIsolatedPagesDev,
  stopIsolatedPagesDev
} from "../../scripts/browser-regression.mjs";
import { buildSeed, seed, categories, CRITICAL_FLOW_PASSWORD } from "./responsive-seed.mjs";

const args = process.argv.slice(2);
const DEFAULT_WIDTHS = [320, 360, 419, 640, 641, 768, 900, 920, 921, 1024, 1108, 1200, 1366, 1440];
const widthsArg = args.find((arg) => arg.startsWith("--widths="));
const widths = widthsArg
  ? widthsArg
      .slice("--widths=".length)
      .split(",")
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isInteger(value) && value >= 280 && value <= 2560)
  : DEFAULT_WIDTHS;
if (widths.length === 0) throw new Error("--widths 需要至少一个 280–2560 的整数宽度");
const skipAdmin = args.includes("--no-admin");

const runId = `responsive-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const runtimeDir = resolve("tmp/browser-regression/runtime", runId);
const artifactsDir = resolve("tmp/browser-regression/artifacts", runId);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const BOX = `(el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; }`;

let server;
let browser;
let client;
const checks = [];
const consoleErrors = [];
const seenConsoleErrors = new Set();

async function captureFailureScreenshot(name) {
  if (!client) return;
  try {
    const result = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const file = `failure-${String(checks.length).padStart(3, "0")}-${name.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 60)}.png`;
    await writeFile(join(artifactsDir, file), Buffer.from(result.data, "base64"));
    checks[checks.length - 1].screenshot = file;
  } catch {
    /* 截图失败不影响断言结果。 */
  }
}

async function check(name, fn) {
  try {
    await fn();
    checks.push({ name, status: "passed" });
  } catch (error) {
    checks.push({ name, status: "failed", error: error.message });
    await captureFailureScreenshot(name);
  }
}

async function setViewport(width, height = 900, mobile = width <= 640) {
  await client.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    screenWidth: width,
    screenHeight: height,
    deviceScaleFactor: 1,
    mobile
  });
}

async function restore(origin, token, payload) {
  const response = await fetch(`${origin}/api/admin/backup`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error("restore failed: " + (await response.text()));
}

async function probeSubmit(origin, width) {
  await setViewport(width);
  await navigate(client, `${origin}/submit`);
  await sleep(1200);
  return evaluate(
    client,
    `(() => {
      const box = ${BOX};
      const form = document.querySelector('.public-page-body-form');
      const actions = document.querySelector('.submit-form-actions');
      const verification = document.querySelector('.submit-verification-actions');
      const button = document.querySelector('.submit-submit-button');
      const hint = document.querySelector('.submit-verification-actions p');
      const fr = form?.getBoundingClientRect();
      const hr = hint?.getBoundingClientRect();
      const vr = verification?.getBoundingClientRect();
      return {
        vw: innerWidth,
        docOverflow: document.documentElement.scrollWidth - innerWidth,
        form: box(form), actions: box(actions), verification: box(verification),
        button: box(button), hint: box(hint),
        hintBeyondForm: fr && hr ? Math.round(hr.right - fr.right) : null,
        hintBeyondViewport: hr ? Math.round(hr.right - innerWidth) : null,
        verificationBeyondForm: fr && vr ? Math.round(vr.right - fr.right) : null,
        hintWhiteSpace: hint ? getComputedStyle(hint).whiteSpace : null,
        verificationDir: verification ? getComputedStyle(verification).flexDirection : null,
        buttonWidth: button ? getComputedStyle(button).width : null
      };
    })()`
  );
}

async function probeMeta(origin, path, width) {
  await setViewport(width);
  await navigate(client, `${origin}${path}`);
  await sleep(1200);
  return evaluate(
    client,
    `(() => {
      const box = ${BOX};
      const cards = [...document.querySelectorAll('.blog-card')];
      const metaList = [...document.querySelectorAll('.blog-latest .blog-meta, .blog-card .blog-meta')].filter((meta) => {
        const r = meta.getBoundingClientRect();
        const host = meta.closest('.blog-card, .blog-latest')?.getBoundingClientRect();
        return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && host && host.left >= -1 && host.right <= innerWidth + 1;
      });
      const items = metaList.map((meta) => {
        const host = meta.closest('.blog-card, .blog-latest');
        const mr = meta.getBoundingClientRect();
        const hr = host?.getBoundingClientRect();
        const kids = [...meta.children].map((el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return { cls: typeof el.className === 'string' ? el.className : '', text: (el.textContent || '').trim().slice(0, 16), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), clip: el.scrollWidth - el.clientWidth, ws: s.whiteSpace, ov: s.overflow, to: s.textOverflow, beyondHost: hr ? Math.round(r.right - hr.right) : null };
        });
        const lastKid = meta.lastElementChild?.getBoundingClientRect();
        return {
          host: host?.className || '', meta: box(meta), hostBox: box(host),
          overRight: hr ? Math.round(mr.right - hr.right) : null,
          overLeft: hr ? Math.round(hr.left - mr.left) : null,
          lastKidBeyondHost: lastKid && hr ? Math.round(lastKid.right - hr.right) : null,
          wrap: getComputedStyle(meta).flexWrap, kids
        };
      });
      return { vw: innerWidth, docOverflow: document.documentElement.scrollWidth - innerWidth, cardCount: cards.length, items: items.slice(0, 8) };
    })()`
  );
}

async function probeTopbar(origin, path, width) {
  await setViewport(width);
  await navigate(client, `${origin}${path}`);
  await sleep(1200);
  return evaluate(
    client,
    `(() => {
      const box = ${BOX};
      const brand = document.querySelector('.home-topbar .brand');
      const brandText = brand?.querySelector('span:last-child');
      const nav = document.querySelector('.home-nav');
      const actions = document.querySelector('.home-topbar-actions');
      const search = document.querySelector('.home-topbar .topbar-search');
      const topbar = document.querySelector('.home-topbar');
      const b = box(brand), n = box(nav), a = box(actions), s = box(search), tb = box(topbar);
      const intersects = (x, y) => x && y && x.l < y.r - 1 && x.r > y.l + 1 && x.t < y.b - 1 && x.b > y.t + 1;
      return {
        vw: innerWidth, topbar: tb, brand: b, brandTextW: brandText ? Math.round(brandText.getBoundingClientRect().width) : null,
        brandTextClip: brandText ? brandText.scrollWidth - brandText.clientWidth : null,
        brandMaxW: brand ? getComputedStyle(brand).maxWidth : null,
        brandFlex: brand ? getComputedStyle(brand).flex : null,
        nav: n, actions: a, search: s,
        navToActionsGap: n && a ? Math.round(a.l - n.r) : null,
        brandToNavGap: b && n ? Math.round(n.l - b.r) : null,
        overlapBrandNav: intersects(b, n), overlapNavActions: intersects(n, a),
        docOverflow: document.documentElement.scrollWidth - innerWidth
      };
    })()`
  );
}

const HOME_JS = `(() => {
  const box = ${BOX};
  const rows = [...document.querySelectorAll('.home-bento-row')].map((row) => ({
    cls: row.className,
    box: box(row),
    cards: [...row.querySelectorAll('.home-bento-card')].map((card) => ({ cls: card.className, box: box(card), width: getComputedStyle(card).width }))
  }));
  const suggest = [...document.querySelectorAll('.home-mock-suggest-chip')].map((chip) => {
    const s = getComputedStyle(chip);
    const label = chip.querySelector('.home-mock-suggest-label');
    return { text: (chip.textContent || '').trim(), box: box(chip), clip: chip.scrollWidth - chip.clientWidth, ov: s.overflow, to: s.textOverflow, label: label ? { box: box(label), clip: label.scrollWidth - label.clientWidth, to: getComputedStyle(label).textOverflow, ov: getComputedStyle(label).overflow, ws: getComputedStyle(label).whiteSpace } : null };
  });
  const mockChips = [...document.querySelectorAll('.home-mock-chips')].map((wrap) => ({
    box: box(wrap), overflowX: getComputedStyle(wrap).overflowX,
    chips: [...wrap.children].map((chip) => ({ text: (chip.textContent || '').trim(), box: box(chip) }))
  }));
  const fieldChips = [...document.querySelectorAll('.home-bento-field-chips')].map((wrap) => ({
    box: box(wrap), overflowX: getComputedStyle(wrap).overflowX,
    chips: [...wrap.children].map((chip) => ({ text: (chip.textContent || '').trim(), box: box(chip) }))
  }));
  const paras = [...document.querySelectorAll('.home-bento-article-copy p, .home-bento-article-featured-copy p')].map((p) => {
    const s = getComputedStyle(p);
    return { text: (p.textContent || '').trim().slice(0, 20), box: box(p), clamp: s.webkitLineClamp, display: s.display, overflow: s.overflowY, scrollH: p.scrollHeight, clientH: p.clientHeight };
  });
  const wall = document.querySelector('.home-article-wall');
  const wallInfo = wall ? {
    cls: wall.className, box: box(wall), cols: getComputedStyle(wall).gridTemplateColumns,
    children: [...wall.children].map((el) => ({ cls: el.className, box: box(el) })),
    empty: (() => { const el = wall.querySelector('.article-empty-state'); return el ? box(el) : null; })()
  } : null;
  const marquee = document.querySelector('.home-marquee');
  const marqueeInfo = marquee ? {
    cls: marquee.className,
    staticCls: marquee.querySelector('.home-marquee-static')?.className || null,
    staticBox: box(marquee.querySelector('.home-marquee-static')),
    cards: [...marquee.querySelectorAll('.home-marquee-card')].map((card) => ({ box: box(card), label: (card.querySelector('.home-marquee-card-label')?.textContent || '').trim() })),
    tracks: [...marquee.querySelectorAll('.home-marquee-track')].map((track) => ({
      anim: getComputedStyle(track).animationName,
      groups: [...track.querySelectorAll('.home-marquee-group')].map((g) => [...g.querySelectorAll('.home-marquee-card-label')].map((el) => el.textContent.trim()))
    }))
  } : null;
  return { vw: innerWidth, docOverflow: document.documentElement.scrollWidth - innerWidth, rows, suggest, mockChips, fieldChips, paras, wall: wallInfo, marquee: marqueeInfo };
})()`;

async function probeHome(origin, width) {
  await setViewport(width);
  await navigate(client, `${origin}/`);
  await sleep(1600);
  return evaluate(client, HOME_JS);
}

async function probeAbout(origin, width) {
  await setViewport(width);
  await navigate(client, `${origin}/about`);
  await sleep(1200);
  return evaluate(
    client,
    `(() => {
      const box = ${BOX};
      const hero = document.querySelector('.category-page-hero');
      const h1 = hero?.querySelector('h1');
      const p = hero?.querySelector('p');
      const row = document.querySelector('.is-about .decor-row');
      const visible = (el) => el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
      const r = row ? box(row) : null, hr = h1 ? box(h1) : null, pr = p ? box(p) : null;
      const overlaps = (a, b) => a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
      return {
        vw: innerWidth, decorVisible: visible(row), decorRow: r, h1: hr, p: pr,
        overlapH1: overlaps(r, hr), overlapP: overlaps(r, pr),
        docOverflow: document.documentElement.scrollWidth - innerWidth
      };
    })()`
  );
}

async function probeTouch(origin, width) {
  await setViewport(width);
  const out = {};
  await navigate(client, `${origin}/`);
  await sleep(1500);
  out.home = await evaluate(client, `(() => {
    const box = ${BOX};
    const controls = [...document.querySelectorAll('.home-bento-control')];
    controls[0]?.scrollIntoView({ block: 'center' });
    const hit = (el, dx, dy) => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2 + dx; const y = r.top + r.height / 2 + dy; const top = document.elementFromPoint(x, y); return Boolean(top && (top === el || el.contains(top))); };
    return controls.map((el) => { const r = el.getBoundingClientRect(); const pseudo = getComputedStyle(el, '::before'); return { text: el.textContent.trim(), box: box(el), pseudo: { width: pseudo.width, height: pseudo.height }, hit: { left: hit(el, -r.width / 2 - 2, 0), right: hit(el, r.width / 2 + 2, 0), up: hit(el, 0, -r.height / 2 - 6), down: hit(el, 0, r.height / 2 + 6), center: hit(el, 0, 0) } }; });
  })()`);
  await navigate(client, `${origin}/tools`);
  await sleep(1300);
  out.tools = await evaluate(client, `(() => {
    const box = ${BOX};
    const hit = (el, dx, dy) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2 + dx, r.top + r.height / 2 + dy); return Boolean(top && (top === el || el.contains(top))); };
    return { dots: [...document.querySelectorAll('.tools-featured-dot')].map((el) => { const r = el.getBoundingClientRect(); const pseudo = getComputedStyle(el, '::before'); return { cls: el.className, box: box(el), pseudo: { width: pseudo.width, height: pseudo.height }, hit: { center: hit(el, 0, 0), up: hit(el, 0, -r.height / 2 - 10), down: hit(el, 0, r.height / 2 + 10), nearLeft: hit(el, -5, 0), nearRight: hit(el, 5, 0) } }; }) };
  })()`);
  await navigate(client, `${origin}/submit`);
  await sleep(1200);
  out.submit = await evaluate(client, `(() => { const box = ${BOX}; const input = document.querySelector('.submit-category-section .radio-item input'); return { input: box(input), label: box(input?.closest('.radio-item')), labelCount: document.querySelectorAll('.submit-category-section .radio-item').length }; })()`);
  await navigate(client, `${origin}/tools/review-tool-01`);
  await sleep(1400);
  out.detail = await evaluate(client, `(() => { const box = ${BOX}; const overviewLink = document.querySelector('.tool-overview-facts a'); const pseudo = overviewLink ? getComputedStyle(overviewLink, '::before') : null; return { back: box(document.querySelector('.tool-detail-back')), trailLink: box(document.querySelector('.tool-detail-trail a')), social: [...document.querySelectorAll('.footer-socials a')].map((el) => box(el)), overviewLink: overviewLink ? { box: box(overviewLink), pseudo: { width: pseudo.width, height: pseudo.height } } : null }; })()`);
  await navigate(client, `${origin}/articles`);
  await sleep(1200);
  out.articles = await evaluate(client, `(() => { const box = ${BOX}; return { titles: [...document.querySelectorAll('.blog-card-title')].slice(0, 6).map((el) => box(el)), docOverflow: document.documentElement.scrollWidth - innerWidth }; })()`);
  return out;
}

async function probeFooter(origin) {
  await setViewport(1366, 900, false);
  await navigate(client, `${origin}/`);
  await sleep(1200);
  await evaluate(client, `localStorage.setItem('htools_theme','light')`);
  await navigate(client, `${origin}/`);
  await sleep(1200);
  const light = await evaluate(
    client,
    `(() => {
      const parse = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2] }; };
      const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const contrast = (fg, bg) => { const a = lum(fg), b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
      const bg = parse(getComputedStyle(document.body).backgroundColor);
      const hex = (value) => { const s = String(value || "").trim().replace("#", ""); const v = s.length === 3 ? s.split("").map((x) => x + x).join("") : s; return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) }; };
      const link = document.querySelector('.footer-column a');
      const bottom = document.querySelector('.footer-bottom');
      const faint = getComputedStyle(document.documentElement).getPropertyValue('--faint').trim();
      return {
        bg: getComputedStyle(document.body).backgroundColor,
        linkColor: link ? getComputedStyle(link).color : null,
        linkContrast: link ? contrast(parse(getComputedStyle(link).color), bg) : null,
        bottomColor: bottom ? getComputedStyle(bottom).color : null,
        bottomContrast: bottom ? contrast(parse(getComputedStyle(bottom).color), bg) : null,
        faintColor: faint,
        faintContrast: faint.startsWith("#") ? contrast(hex(faint), bg) : null
      };
    })()`
  );
  await evaluate(client, `localStorage.setItem('htools_theme','dark')`);
  await navigate(client, `${origin}/`);
  await sleep(1200);
  const dark = await evaluate(
    client,
    `(() => {
      const parse = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2] }; };
      const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const contrast = (fg, bg) => { const a = lum(fg), b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
      const hex = (value) => { const s = String(value || "").trim().replace("#", ""); const v = s.length === 3 ? s.split("").map((x) => x + x).join("") : s; return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) }; };
      const bg = parse(getComputedStyle(document.body).backgroundColor);
      const link = document.querySelector('.footer-column a');
      const bottom = document.querySelector('.footer-bottom');
      const faint = getComputedStyle(document.documentElement).getPropertyValue('--faint').trim();
      return { bg: getComputedStyle(document.body).backgroundColor, linkColor: link ? getComputedStyle(link).color : null, bottomColor: bottom ? getComputedStyle(bottom).color : null, faintColor: faint, faintContrast: faint.startsWith("#") ? contrast(hex(faint), bg) : null };
    })()`
  );
  await evaluate(client, `localStorage.setItem('htools_theme','light')`);
  return { light, dark };
}

async function loginAdmin(origin) {
  await navigate(client, `${origin}/admin`);
  await sleep(1400);
  const state = await evaluate(client, `(() => ({ hasPassword: Boolean(document.querySelector('.auth-form input[type=password]')), path: location.pathname }))()`);
  if (!state.hasPassword) return true;
  await evaluate(client, `(() => {
    const input = document.querySelector('.auth-form input[type=password]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(CRITICAL_FLOW_PASSWORD)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const form = input.closest('form');
    form.requestSubmit ? form.requestSubmit() : form.querySelector('button[type=submit]').click();
  })()`);
  await sleep(1800);
  const after = await evaluate(client, `(() => ({ path: location.pathname, loginVisible: Boolean(document.querySelector('.auth-form input[type=password]')) }))()`);
  return !after.loginVisible;
}

async function probeAdminTouch(origin) {
  await setViewport(419, 900, true);
  const ok = await loginAdmin(origin);
  const out = { login: ok };
  await navigate(client, `${origin}/admin/content`);
  await sleep(1800);
  out.content = await evaluate(client, `(() => { const box = ${BOX}; return { toggle: box(document.querySelector('.content-source-group-toggle')), row: box(document.querySelector('.content-source-group')) }; })()`);
  await navigate(client, `${origin}/admin/tools`);
  await sleep(1800);
  const opened = await evaluate(client, `(() => {
    const btn = [...document.querySelectorAll('button')].find((el) => /添加工具|Add Tool/i.test(el.textContent || '') || el.classList.contains('admin-tool-create-button'));
    if (!btn) return { found: false };
    btn.click();
    return { found: true, cls: btn.className };
  })()`);
  await sleep(900);
  out.editorOpen = opened;
  out.editor = await evaluate(client, `(() => { const box = ${BOX}; const dialog = document.querySelector('.tool-editor-dialog'); const footerButtons = dialog ? [...dialog.querySelectorAll('.dialog-footer button')] : []; return { dialog: Boolean(dialog), footerButtons: footerButtons.map((el) => ({ text: el.textContent.trim().slice(0, 14), box: box(el), minH: getComputedStyle(el).minHeight })) }; })()`);
  return out;
}

const pixel = (value) => Number.parseFloat(String(value ?? "0")) || 0;

async function main() {
  await mkdir(runtimeDir, { recursive: true });
  await mkdir(artifactsDir, { recursive: true });
  let runError = null;
  try {
    server = await startIsolatedPagesDev(join(runtimeDir, "d1"));
    const origin = server.origin;
    const token = await seed(origin);
    const base = buildSeed();
    const longName = "一个非常非常长的工具导航站点名称测试站点";
    await restore(origin, token, {
      ...base,
      data: {
        ...base.data,
        settings: [
          ...base.data.settings,
          { key: "site_settings", value: JSON.stringify({ name: longName, subtitle: "这是一个也很长的副标题用于测试布局" }), updated_at: new Date().toISOString() }
        ]
      }
    });

    browser = await launchEdge(join(runtimeDir, "edge"));
    const page = await openPage(browser);
    client = page.client;
    await Promise.all([client.send("Page.enable"), client.send("Runtime.enable")]);
    const recordConsoleError = (message) => {
      const text = String(message || "").trim();
      if (!text || seenConsoleErrors.has(text)) return;
      seenConsoleErrors.add(text);
      consoleErrors.push(text);
    };
    client.on("Runtime.exceptionThrown", (event) =>
      recordConsoleError(event.exceptionDetails?.exception?.description || event.exceptionDetails?.text || "exception")
    );
    client.on("Runtime.consoleAPICalled", (event) => {
      if (event.type === "error") recordConsoleError(event.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
    });

    for (const width of widths) {
      await check(`提交页 ${width}px 不溢出且按钮与提示布局正确`, async () => {
        const data = await probeSubmit(origin, width);
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        assert.ok(data.hintBeyondForm === null || data.hintBeyondForm <= 1, `提示超出表单 ${data.hintBeyondForm}px`);
        assert.ok(data.hintBeyondViewport === null || data.hintBeyondViewport <= 1, `提示超出视口 ${data.hintBeyondViewport}px`);
        assert.ok(data.verificationBeyondForm === null || data.verificationBeyondForm <= 1, `按钮组超出表单 ${data.verificationBeyondForm}px`);
        assert.equal(data.verificationDir, width <= 920 ? "column" : "row", `按钮组方向 ${data.verificationDir}`);
      });

      for (const path of ["/articles", "/tools"]) {
        await check(`列表元信息 ${path} ${width}px 日期完整且不超出卡片`, async () => {
          const data = await probeMeta(origin, path, width);
          assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
          assert.ok(data.cardCount > 0, "列表卡片为空");
          assert.ok(data.items.length > 0, "未找到元信息节点");
          for (const item of data.items) {
            assert.ok(item.overRight <= 1, `元信息超出卡片右侧 ${item.overRight}px`);
            assert.ok(item.overLeft <= 1, `元信息超出卡片左侧 ${item.overLeft}px`);
            assert.ok(item.lastKidBeyondHost <= 1, `末项超出卡片 ${item.lastKidBeyondHost}px`);
            for (const kid of item.kids) {
              assert.ok(kid.beyondHost <= 1, `${kid.cls} 超出卡片 ${kid.beyondHost}px`);
              if (kid.cls.includes("blog-meta-date")) {
                assert.ok(kid.clip <= 1, `日期被截断 ${kid.clip}px`);
              }
            }
          }
        });
      }

      for (const path of ["/", "/tools"]) {
        await check(`顶栏 ${path} ${width}px 长站名不重叠不溢出`, async () => {
          const data = await probeTopbar(origin, path, width);
          assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
          assert.equal(data.overlapBrandNav, false, "站点名与导航重叠");
          assert.equal(data.overlapNavActions, false, "导航与操作区重叠");
          if (width >= 921) {
            assert.ok(data.brand.w > 0 && data.nav.w > 0, "桌面顶栏站点名或导航未渲染");
            assert.ok(data.brandToNavGap >= 0, `站点名与导航间距 ${data.brandToNavGap}px`);
            assert.ok(data.navToActionsGap >= 0, `导航与操作区间距 ${data.navToActionsGap}px`);
          }
          if ((path === "/" && width >= 1024) || (path === "/tools" && width >= 1366)) {
            assert.ok(data.brandTextClip <= 1, `长站名被截断 ${data.brandTextClip}px`);
          }
        });
      }

      let homeData = null;
      await check(`首页 bento ${width}px 对齐且不溢出`, async () => {
        const data = await probeHome(origin, width);
        homeData = data;
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        assert.ok(data.rows.length >= 4, `bento 行数量 ${data.rows.length}`);
        for (const row of data.rows) {
          assert.ok(row.cards.length > 0, `${row.cls} 没有卡片`);
          for (const card of row.cards) {
            assert.ok(card.box.l >= row.box.l - 1, `${card.cls} 左侧超出行 ${card.box.l - row.box.l}px`);
            assert.ok(card.box.r <= row.box.r + 1, `${card.cls} 右侧超出行 ${card.box.r - row.box.r}px`);
          }
          if (width <= 1024) {
            for (const card of row.cards) {
              assert.ok(Math.abs(card.box.w - row.box.w) <= 1, `${card.cls} 卡片 ${card.box.w}px 与行 ${row.box.w}px 未对齐`);
            }
          }
        }
      });

      await check(`首页演示区 ${width}px 可滚动、截断且不溢出`, async () => {
        const data = homeData ?? (await probeHome(origin, width));
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        for (const wrap of [...data.mockChips, ...data.fieldChips]) {
          assert.ok(["auto", "scroll"].includes(wrap.overflowX), `chip 容器 overflowX=${wrap.overflowX}`);
        }
        if (width <= 360) {
          for (const wrap of data.mockChips) {
            const visible = wrap.chips.filter((chip) => chip.box.w > 0);
            assert.ok(visible.length <= 3, `${width}px mock chip 可见数量 ${visible.length}`);
          }
        }
        const visibleSuggest = data.suggest.filter((chip) => chip.box.w > 0);
        assert.ok(visibleSuggest.length > 0, "搜索建议 chip 为空");
        for (const chip of visibleSuggest) {
          assert.ok(chip.box.r <= width + 1, `搜索建议 chip 超出视口 ${chip.box.r - width}px`);
          assert.ok(chip.label && chip.label.ov === "hidden" && chip.label.to === "ellipsis", `搜索建议 chip 未省略 ${chip.text}`);
        }
        if (width <= 640) {
          assert.ok(visibleSuggest.length <= 6, `${width}px 搜索建议可见数量 ${visibleSuggest.length}`);
        }
        const visibleParas = data.paras.filter((p) => p.box.w > 0);
        assert.ok(visibleParas.length >= 1, "文章 mock 没有可见段落");
        for (const p of visibleParas) {
          assert.ok(["1", "2"].includes(p.clamp), `文章 mock 段落 clamp=${p.clamp}`);
          assert.ok(p.overflow === "hidden", `文章 mock 段落 overflow=${p.overflow}`);
        }
      });

      if (width === 1366) {
        await check("首页分类 marquee（10 分类）两行 5/5 且滚动", async () => {
          const data = homeData ?? (await probeHome(origin, width));
          const marquee = data.marquee;
          assert.ok(marquee, "未找到分类 marquee");
          assert.ok(!marquee.cls.includes("is-static"), `10 分类应保留滚动 marquee：${marquee.cls}`);
          assert.equal(marquee.tracks.length, 2, `marquee 行数 ${marquee.tracks.length}`);
          for (const track of marquee.tracks) {
            assert.equal(track.anim, "home-marquee-scroll", `marquee 动画 ${track.anim}`);
            assert.equal(track.groups.length, 2, `marquee 副本数 ${track.groups.length}`);
            assert.equal(new Set(track.groups[0]).size, 5, `marquee 每行唯一分类 ${new Set(track.groups[0]).size}`);
          }
        });
        await check("首页文章墙（多篇）多列且不溢出", async () => {
          const data = homeData ?? (await probeHome(origin, width));
          const wall = data.wall;
          assert.ok(wall, "未找到文章墙");
          assert.ok(!wall.cls.includes("is-single") && !wall.cls.includes("is-empty"), `文章墙布局 ${wall.cls}`);
          assert.ok(wall.children.length >= 2, `文章墙列数 ${wall.children.length}`);
          for (const child of wall.children) {
            assert.ok(child.box.l >= wall.box.l - 1 && child.box.r <= wall.box.r + 1, `文章墙列超出容器 ${JSON.stringify(child.box)}`);
          }
        });
      }
    }

    for (const width of [1024, 1060, 1108, 1200, 1280, 1366, 1440]) {
      await check(`关于页装饰 ${width}px 按断点显示且不遮挡标题`, async () => {
        const data = await probeAbout(origin, width);
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        if (width <= 1024) {
          assert.equal(data.decorVisible, false, "≤1024px 装饰应隐藏");
        } else {
          assert.equal(data.decorVisible, true, `${width}px 装饰应显示`);
          assert.equal(data.overlapH1, false, "装饰与标题重叠");
          assert.equal(data.overlapP, false, "装饰与描述重叠");
        }
      });
    }

    await evaluate(client, `localStorage.setItem('htools_locale','en')`);
    for (const width of [320, 360, 419]) {
      await check(`首页英文演示区 ${width}px 省略号且不溢出`, async () => {
        const data = await probeHome(origin, width);
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        const visibleSuggest = data.suggest.filter((chip) => chip.box.w > 0);
        assert.ok(visibleSuggest.length > 0, "英文搜索建议为空");
        for (const chip of visibleSuggest) {
          assert.ok(chip.box.r <= width + 1, `英文建议 chip 超出视口 ${chip.box.r - width}px`);
          assert.ok(chip.label && chip.label.ov === "hidden" && chip.label.to === "ellipsis", `英文建议 chip 未省略 ${chip.text}`);
        }
        if (width === 320) {
          assert.ok(visibleSuggest.length <= 6, `320 英文建议可见数量 ${visibleSuggest.length}`);
          for (const wrap of data.mockChips) {
            const visible = wrap.chips.filter((chip) => chip.box.w > 0);
            assert.ok(visible.length <= 3, `320 英文 mock chip 可见数量 ${visible.length}`);
          }
        }
      });
    }
    await evaluate(client, `localStorage.setItem('htools_locale','zh')`);

    const withLongName = (articles) => ({
      ...base,
      data: {
        ...base.data,
        articles,
        settings: [
          ...base.data.settings,
          { key: "site_settings", value: JSON.stringify({ name: longName, subtitle: "这是一个也很长的副标题用于测试布局" }), updated_at: new Date().toISOString() }
        ]
      }
    });
    const readHome = async (width) => {
      await setViewport(width, 900, width <= 640);
      await navigate(client, `${origin}/`);
      await sleep(1600);
      return evaluate(client, HOME_JS);
    };

    await restore(origin, token, withLongName(base.data.articles.slice(0, 1)));
    await check("首页文章墙 1 篇为 680px 单列居中", async () => {
      const data = await readHome(1366);
      const wall = data.wall;
      assert.ok(wall, "未找到文章墙");
      assert.ok(wall.cls.includes("is-single"), `1 篇文章墙类名 ${wall.cls}`);
      assert.ok(Math.abs(wall.box.w - 680) <= 1, `1 篇文章墙宽度 ${wall.box.w}`);
      const clientWidth = await evaluate(client, "document.documentElement.clientWidth");
      assert.ok(Math.abs((wall.box.l + wall.box.r) / 2 - clientWidth / 2) <= 2, `1 篇文章墙未居中 ${JSON.stringify(wall.box)} / ${clientWidth}`);
    });

    await restore(origin, token, withLongName(base.data.articles.slice(0, 2)));
    await check("首页文章墙 2 篇为两列", async () => {
      const data = await readHome(1366);
      const wall = data.wall;
      assert.ok(wall, "未找到文章墙");
      assert.ok(!wall.cls.includes("is-single") && !wall.cls.includes("is-empty"), `2 篇文章墙类名 ${wall.cls}`);
      assert.equal(wall.children.length, 2, `2 篇文章墙列数 ${wall.children.length}`);
      const [a, b] = wall.children;
      assert.ok(Math.abs(a.box.t - b.box.t) <= 2, "两列未并排");
      assert.ok(a.box.r <= b.box.l + 1, "两列重叠");
    });

    await restore(origin, token, withLongName([]));
    await check("首页文章墙 0 篇为空态单列", async () => {
      const data = await readHome(1366);
      const wall = data.wall;
      assert.ok(wall, "未找到文章墙");
      assert.ok(wall.cls.includes("is-empty"), `0 篇文章墙类名 ${wall.cls}`);
      assert.ok(wall.empty, "未找到空态");
      assert.ok(Math.abs(wall.empty.w - wall.box.w) <= 1, `空态宽度 ${wall.empty.w} 与容器 ${wall.box.w} 不一致`);
    });

    await restore(origin, token, withLongName(base.data.articles));

    const marqueePayload = (count) => {
      const selected = categories.slice(0, count);
      return {
        ...base,
        data: {
          ...base.data,
          tools: base.data.tools.filter((tool) => selected.includes(tool.category)),
          articles: base.data.articles.filter((article) => ["Blog", "Developer Tools"].includes(article.category)),
          settings: [
            ...base.data.settings,
            { key: "site_settings", value: JSON.stringify({ name: longName, subtitle: "这是一个也很长的副标题用于测试布局" }), updated_at: new Date().toISOString() }
          ].map((item) =>
            item.key === "admin_category_settings"
              ? { ...item, value: JSON.stringify({ ...JSON.parse(item.value), tools: selected }) }
              : item
          )
        }
      };
    };

    await restore(origin, token, marqueePayload(7));
    for (const width of [1440, 1366, 1108, 920, 419]) {
      await check(`分类 7 个 ${width}px 为静态多行且不重复`, async () => {
        const data = await readHome(width);
        assert.ok(data.docOverflow <= 0, `横向溢出 ${data.docOverflow}px`);
        const marquee = data.marquee;
        assert.ok(marquee, "未找到分类 marquee");
        assert.ok(marquee.cls.includes("is-static"), `7 分类应为静态布局：${marquee.cls}`);
        assert.ok(marquee.staticCls?.includes("is-multi"), `7 分类静态容器应带 is-multi：${marquee.staticCls}`);
        assert.equal(marquee.tracks.length, 0, "静态布局不应有滚动轨道");
        assert.equal(marquee.cards.length, 7, `静态卡片数量 ${marquee.cards.length}`);
        const labels = marquee.cards.map((card) => card.label);
        assert.equal(new Set(labels).size, 7, `分类卡片应唯一：${labels.join("/")}`);
        for (const card of marquee.cards) {
          assert.ok(card.box.w > 0 && card.box.h > 0, `分类卡片尺寸异常 ${JSON.stringify(card.box)}`);
          assert.ok(card.box.l >= marquee.staticBox.l - 1 && card.box.r <= marquee.staticBox.r + 1, `分类卡片超出容器 ${JSON.stringify(card.box)} / ${JSON.stringify(marquee.staticBox)}`);
        }
      });
    }

    await restore(origin, token, marqueePayload(5));
    await check("分类 5 个 1440px 为单行静态且不重复", async () => {
      const data = await readHome(1440);
      const marquee = data.marquee;
      assert.ok(marquee, "未找到分类 marquee");
      assert.ok(marquee.cls.includes("is-static"), `5 分类应为静态布局：${marquee.cls}`);
      assert.ok(!marquee.staticCls?.includes("is-multi"), `5 分类不应带 is-multi：${marquee.staticCls}`);
      assert.equal(marquee.cards.length, 5, `静态卡片数量 ${marquee.cards.length}`);
      assert.equal(new Set(marquee.cards.map((card) => card.label)).size, 5, "分类卡片应唯一");
      const tops = marquee.cards.map((card) => card.box.t);
      assert.ok(Math.max(...tops) - Math.min(...tops) <= 2, `5 分类应单行排列：${tops.join("/")}`);
    });

    await restore(origin, token, withLongName(base.data.articles));

    for (const width of [320, 419]) {
      await check(`触控目标 ${width}px 命中区与尺寸达标`, async () => {
        const data = await probeTouch(origin, width);
        assert.ok(data.home.length > 0, "未找到首页主题/语言控件");
        for (const control of data.home) {
          assert.ok(pixel(control.pseudo.width) >= 33, `${control.text} 命中区宽 ${control.pseudo.width}`);
          assert.ok(pixel(control.pseudo.height) >= 36, `${control.text} 命中区高 ${control.pseudo.height}`);
          assert.ok(control.hit.center && control.hit.up && control.hit.down, `${control.text} 上下命中失败`);
          assert.ok(control.hit.left || control.hit.right, `${control.text} 左右命中失败`);
        }
        assert.ok(data.tools.dots.length > 0, "未找到精选圆点");
        for (const dot of data.tools.dots) {
          assert.ok(pixel(dot.pseudo.width) >= 33, `精选圆点命中区宽 ${dot.pseudo.width}`);
          assert.ok(pixel(dot.pseudo.height) >= 33, `精选圆点命中区高 ${dot.pseudo.height}`);
          assert.ok(dot.hit.center && dot.hit.up, `精选圆点命中失败 ${dot.cls}`);
        }
        assert.ok(data.submit.input && data.submit.input.w >= 32 && data.submit.input.h >= 32, `提交页单选输入 ${JSON.stringify(data.submit.input)}`);
        assert.ok(data.submit.label && data.submit.label.w >= 32 && data.submit.label.h >= 32, `提交页单选标签 ${JSON.stringify(data.submit.label)}`);
        assert.ok(data.detail.back && data.detail.back.h >= 36, `详情页返回按钮高度 ${data.detail.back?.h}`);
        assert.ok(data.detail.trailLink && data.detail.trailLink.w >= 32 && data.detail.trailLink.h >= 32, `详情页面包屑 ${JSON.stringify(data.detail.trailLink)}`);
        assert.ok(data.detail.social.length > 0, "未找到页脚社交链接");
        for (const item of data.detail.social) {
          assert.ok(item.w >= 32 && item.h >= 32, `页脚社交链接 ${JSON.stringify(item)}`);
        }
        assert.ok(data.detail.overviewLink, "未找到概览事实分类链接");
        assert.ok(pixel(data.detail.overviewLink.pseudo.height) >= 44, `概览事实链接命中区高 ${data.detail.overviewLink.pseudo.height}`);
        assert.ok(pixel(data.detail.overviewLink.pseudo.width) >= 60, `概览事实链接命中区宽 ${data.detail.overviewLink.pseudo.width}`);
        assert.ok(data.articles.titles.length > 0, "文章卡片标题为空");
        assert.ok(data.articles.docOverflow <= 0, `文章列表横向溢出 ${data.articles.docOverflow}px`);
        for (const title of data.articles.titles) {
          assert.ok(title.h >= 44, `文章卡片标题命中区高 ${title.h}px`);
        }
      });
    }

    await check("浅色页脚对比度达标且深色保持不变", async () => {
      const data = await probeFooter(origin);
      assert.ok(data.light.linkContrast >= 4.5, `浅色页脚链接对比度 ${data.light.linkContrast}`);
      assert.ok(data.light.bottomContrast >= 4.5, `浅色页脚底部对比度 ${data.light.bottomContrast}`);
      assert.ok(data.light.faintContrast >= 4.5, `浅色辅助文字对比度 ${data.light.faintContrast}`);
      assert.equal(data.dark.linkColor, "rgb(168, 176, 196)", `深色页脚链接颜色 ${data.dark.linkColor}`);
      assert.equal(data.dark.bottomColor, "rgb(168, 176, 196)", `深色页脚底部颜色 ${data.dark.bottomColor}`);
      assert.ok(data.dark.faintContrast >= 4.5, `深色辅助文字对比度 ${data.dark.faintContrast}`);
    });

    if (!skipAdmin) {
      await check("后台 419px 触控目标尺寸达标", async () => {
        const data = await probeAdminTouch(origin);
        assert.equal(data.login, true, "后台登录失败");
        assert.ok(data.content.toggle && data.content.toggle.w >= 32 && data.content.toggle.h >= 36, `订阅分组开关 ${JSON.stringify(data.content.toggle)}`);
        assert.equal(data.editorOpen.found, true, "未找到添加工具按钮");
        assert.equal(data.editor.dialog, true, "工具编辑器弹窗未打开");
        assert.ok(data.editor.footerButtons.length > 0, "编辑器底部按钮为空");
        for (const button of data.editor.footerButtons) {
          assert.ok(button.box.h >= 44, `编辑器底部按钮高度 ${button.box.h}px`);
        }
      });
    }

    await check("全流程控制台无错误", async () => {
      assert.deepEqual(consoleErrors, [], `控制台错误：${JSON.stringify(consoleErrors.slice(0, 3))}`);
    });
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
    type: "responsive-regression",
    status: runError || failed.length > 0 ? "failed" : "passed",
    runId,
    widths,
    summary: { checks: checks.length, passed: checks.length - failed.length, failed: failed.length },
    error: runError ? runError.message : null,
    checks,
    consoleErrors
  };
  await mkdir(artifactsDir, { recursive: true });
  await writeFile(join(artifactsDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    `[HTools] 响应式回归${report.status === "passed" ? "通过" : "失败"}：${report.summary.passed}/${report.summary.checks}，` +
      `宽度 ${widths.join("/")}。`
  );
  for (const item of failed) console.log(`  - 失败：${item.name} → ${item.error}`);
  if (runError) console.log(`  - 运行错误：${runError.message}`);
  console.log(`[HTools] 报告：${join(artifactsDir, "report.json")}`);
  if (report.status !== "passed") process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
