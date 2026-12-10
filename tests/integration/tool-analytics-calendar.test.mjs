import assert from "node:assert/strict";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

test("北京时间跨年零点：事件、访客、密钥、查询窗口、清理和备份使用同一日界", { timeout: 60_000 }, async t => {
  const runtime = new Miniflare({ host: "127.0.0.1", port: 0, cf: false, telemetry: { enabled: false }, workers: [{
    config: { name: "analytics-calendar", compatibilityDate: "2026-06-30",
      manifest: { mainModule: "index.mjs", modules: { "index.mjs": { type: "esm", contents: "export default {fetch(){return new Response()}}" } } },
      env: { DB: { type: "d1", id: "calendar-test" } } }, dev: { unsafeRegisterWorker: false }
  }] });
  const modules = [];
  async function compile(path, importReplacements = {}) {
    const module = await compileTypescriptModule(new URL(path, import.meta.url), { importReplacements });
    modules.push(module); return module.url.href;
  }
  try {
    const sharedUrl = await compile("../../functions/_shared.ts"), shared = await import(sharedUrl);
    const detail = await compile("../../shared/tool-detail.ts");
    const events = await import(await compile("../../functions/api/tool-events/[id].ts", { "../../_shared": sharedUrl, "../../../shared/tool-detail": detail }));
    const report = await import(await compile("../../functions/api/admin/analytics/tools.ts", { "../../../_shared": sharedUrl }));
    const backup = await import(await compile("../../functions/api/admin/backup.ts", { "../../_shared": sharedUrl }));
    const db = await runtime.getD1Database("DB"), env = { DB: db };
    await shared.ensureDatabaseSchema(db);
    await db.prepare("INSERT INTO tools(id,name,description,url,image,category,tags) VALUES ('one','One','Test','https://example.invalid','','Dev','[]')").run();
    const before = "2026-12-31T15:59:59.999Z", after = "2026-12-31T16:00:00.000Z";
    t.mock.timers.enable({ apis: ["Date"], now: Date.parse(before) });
    const auth = { Authorization: `Bearer ${await shared.createToken(env)}`, "Content-Type": "application/json" };
    const visit = crypto.randomUUID(), origin = "https://test.invalid";
    async function hit(event, visitId = visit) {
      const request = new Request(`${origin}/api/tool-events/one?event=${event}`, { method: "POST", headers: {
        Origin: origin, "User-Agent": "Calendar test browser", "X-Tool-Visit": visitId, "CF-Connecting-IP": "192.0.2.1"
      } });
      assert.equal((await events.onRequestPost({ request, env, params: { id: "one" } })).status, 204);
    }
    const key = () => db.prepare("SELECT salt FROM tool_analytics_keys").first("salt");
    const load = async days => { const r = await report.onRequestGet({ env, request: new Request(`${origin}/report?days=${days}`, { headers: auth }) }); assert.equal(r.status, 200); return r.json(); };
    await hit("detail_view"); await hit("detail_view");
    assert.equal((await load(7)).trend.at(-1).day, "2026-12-31");
    const oldKey = await key();
    await db.prepare("INSERT INTO tool_analytics_audience VALUES (date('2026-12-31','-89 days'), 8)").run();
    t.mock.timers.setTime(Date.parse(after));
    assert.equal((await load(7)).trend.at(-1).day, "2027-01-01", "尚无事件也应显示北京的今天");
    await hit("official_click");
    let crossDayRow = await db.prepare("SELECT views, converted, official FROM tool_analytics_daily WHERE day = ? AND tool_id = 'one'").bind("2027-01-01").first();
    assert.deepEqual(crossDayRow, { views: 0, converted: 0, official: 1 }, "跨日点击不能沿用前一天的浏览");
    await hit("detail_view");
    crossDayRow = await db.prepare("SELECT views, converted, official FROM tool_analytics_daily WHERE day = ? AND tool_id = 'one'").bind("2027-01-01").first();
    assert.deepEqual(crossDayRow, { views: 1, converted: 1, official: 1 }, "同一天内浏览和点击都到齐后只转化一次");
    assert.notEqual(await key(), oldKey);
    assert.equal(await db.prepare("SELECT count(*) n FROM tool_analytics_keys").first("n"), 1);
    assert.equal(await db.prepare("SELECT count(*) n FROM tool_analytics_audience WHERE visitors=8").first("n"), 0);
    for (const [days, first] of [[7,"2026-12-26"], [30,"2026-12-03"], [90,"2026-10-04"]]) {
      const r = await load(days); assert.equal(r.trend.length, days); assert.equal(r.trend[0].day, first);
      assert.deepEqual(r.trend.slice(-2).map(x => [x.day,x.views,x.visitors,x.converted]), [["2026-12-31",1,1,0],["2027-01-01",1,1,1]]);
    }
    const clickOnly = crypto.randomUUID();
    await hit("official_click", clickOnly);
    let conversionRow = await db.prepare("SELECT views, converted, official FROM tool_analytics_daily WHERE day = ? AND tool_id = 'one'").bind("2027-01-01").first();
    assert.deepEqual(conversionRow, { views: 1, converted: 1, official: 2 }, "单独点击不能增加转化");

    const clickThenView = crypto.randomUUID();
    await hit("official_click", clickThenView);
    conversionRow = await db.prepare("SELECT views, converted, official FROM tool_analytics_daily WHERE day = ? AND tool_id = 'one'").bind("2027-01-01").first();
    assert.deepEqual(conversionRow, { views: 1, converted: 1, official: 3 }, "点击先到但浏览未到仍不能转化");
    await hit("detail_view", clickThenView);
    conversionRow = await db.prepare("SELECT views, converted, official FROM tool_analytics_daily WHERE day = ? AND tool_id = 'one'").bind("2027-01-01").first();
    assert.deepEqual(conversionRow, { views: 2, converted: 2, official: 3 }, "同一访问的点击和浏览都到齐后只转化一次");
    const request = new Request(`${origin}/backup`, { headers: auth });
    const saved = await (await backup.onRequestGet({ request, env })).json();
    assert.equal(saved.data.toolAnalytics.at(-1).last_at, after, "存储的绝对时间不应人为加 8 小时");
    const restore = payload => backup.onRequestPost({ env, request: new Request(request.url, { method: "POST", headers: auth, body: JSON.stringify(payload) }) });
    assert.equal((await restore(saved)).status, 200);
    const legacy = structuredClone(saved); legacy.data.toolAnalytics[0].last_at = "2026-12-31T18:20:00.000Z";
    assert.equal((await restore(legacy)).status, 200, "已合并的旧 UTC 桶保留原日期");
    legacy.data.toolAnalytics[0].last_at = "2026-12-31T18:20:00";
    assert.equal((await restore(legacy)).status, 200, "旧记录省略时区时按 UTC 解析，不依赖主机时区");
    legacy.data.toolAnalytics[0].day = "2027-01-03";
    assert.equal((await restore(legacy)).status, 400, "与两种日界均不匹配的备份必须拒绝");
    const legacyV4 = structuredClone(saved); legacyV4.version = "4";
    delete legacyV4.data.toolAnalytics; delete legacyV4.data.toolAudience;
    assert.equal((await restore(legacyV4)).status, 200, "实际版本 4 备份应把缺失的统计字段按空数组恢复");
    assert.equal(await db.prepare("SELECT count(*) AS total FROM tool_analytics_daily").first("total"), 0);
    assert.equal(await db.prepare("SELECT count(*) AS total FROM tools").first("total"), 1, "旧备份的其他数据仍应完整恢复");
    const reexported = await (await backup.onRequestGet({ request, env })).json();
    assert.equal(reexported.version, "5", "恢复旧备份后重新导出应使用当前格式");
    assert.deepEqual(reexported.data.toolAnalytics, []);
    assert.deepEqual(reexported.data.toolAudience, []);
    const missingV5 = structuredClone(reexported); delete missingV5.data.toolAnalytics; delete missingV5.data.toolAudience;
    assert.equal((await restore(missingV5)).status, 400, "版本 5 缺少统计字段时必须拒绝");
  } finally {
    t.mock.timers.reset(); await runtime.dispose(); await Promise.all(modules.map(m => m.cleanup()));
  }
});
