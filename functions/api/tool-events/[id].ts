import { getDatabase, requireDatabaseVersion, type Env } from "../../_shared";
import { beijingDay } from "../../../shared/beijing-time";
import { toolLinks, type ToolEvent } from "../../../shared/tool-detail";

const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
const events = new Set<ToolEvent>(["detail_view", "official_click", "github_click", "demo_click"]);
const TOOL_ANALYTICS_DATABASE_VERSION = 19;

async function dailyKey(db: D1Database, day: string) {
  const select = db.prepare("SELECT salt FROM tool_analytics_keys WHERE day = ?").bind(day);
  const existing = await select.first<string>("salt");
  if (existing) return existing;
  // 每日首次事件轮换密钥、清理去重明细；不存原始网络地址或浏览器标识。
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO tool_analytics_keys(day,salt) VALUES (?, hex(randomblob(32)))").bind(day),
    ...["tool_analytics_keys", "tool_analytics_seen", "tool_analytics_visits"].map(table => db.prepare(`DELETE FROM ${table} WHERE day < ?`).bind(day)),
    ...["tool_analytics_daily", "tool_analytics_audience"].map(table => db.prepare(`DELETE FROM ${table} WHERE day < date(?, '-89 days')`).bind(day))
  ]);
  return select.first<string>("salt");
}

async function visitorHash(key: string, ip: string, ua: string) {
  const enc = new TextEncoder();
  const secret = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = await crypto.subtle.sign("HMAC", secret, enc.encode(`${ip}\n${ua.slice(0,512)}`));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env, params }) => {
  const url = new URL(request.url), h = request.headers;
  if (h.get("Origin") !== url.origin || h.get("Sec-Fetch-Site") === "cross-site") return reply(403);
  const ua = h.get("User-Agent") || "";
  if (!ua || /bot\b|bot[\s/;)]|crawler|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl\/|wget\//i.test(ua) ||
    /prefetch|prerender|preview/i.test([h.get("Purpose"), h.get("Sec-Purpose"), h.get("X-Moz")].join(" ")) || h.get("DNT") === "1" || h.get("Sec-GPC") === "1") return reply(204);
  const event = url.searchParams.get("event") as ToolEvent, visit = h.get("X-Tool-Visit") || "";
  const id = String(params.id ?? "");
  if (!events.has(event) || !id || id.length > 256 || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(visit)) return reply(400);
  const instant = Date.now(), day = beijingDay(instant);
  try {
    const unavailable = await requireDatabaseVersion(env, TOOL_ANALYTICS_DATABASE_VERSION);
    if (unavailable) return reply(503);
    const db = await getDatabase(env);
    const tool = await db.prepare("SELECT url, demo_url AS demoUrl FROM tools WHERE id = ?").bind(id).first<{ url: string; demoUrl: string }>();
    if (!tool) return reply(404);
    const isView = event === "detail_view";
    if (!isView && !toolLinks(tool).some(x => x.event === event)) return reply(400);
    const now = new Date(instant).toISOString();
    const salt = await dailyKey(db, day);
    if (!salt) return reply(503);
    const keys = [day, id, visit];
    const view = Number(isView), click = 1 - view;
    // 只有同一访问同时拥有 viewed/clicked 才计转化；单独点击或跨日点击不算，重复点击仍分别计数。
    const writes = [
      db.prepare("INSERT OR IGNORE INTO tool_analytics_visits(day,tool_id,visit) VALUES (?,?,?)").bind(...keys),
      db.prepare(`INSERT INTO tool_analytics_daily(day,tool_id,views,converted,official,github,demo,last_at)
        SELECT day, tool_id, ?*(1-viewed), ?*clicked*(1-viewed) + ?*viewed*(1-clicked), ?,?,?,? FROM tool_analytics_visits
        WHERE day=? AND tool_id=? AND visit=? ON CONFLICT(day,tool_id) DO UPDATE SET
        views=views+excluded.views, converted=converted+excluded.converted, official=official+excluded.official,
        github=github+excluded.github, demo=demo+excluded.demo, last_at=max(last_at,excluded.last_at)`)
        .bind(view, view, click, Number(event === "official_click"), Number(event === "github_click"), Number(event === "demo_click"), now, ...keys),
      db.prepare("UPDATE tool_analytics_visits SET viewed=max(viewed,?), clicked=max(clicked,?) WHERE day=? AND tool_id=? AND visit=?").bind(view, click, ...keys)
    ];
    const ip = h.get("CF-Connecting-IP");
    if (isView && ip) writes.push(db.prepare("INSERT OR IGNORE INTO tool_analytics_seen(day,visitor) VALUES (?,?)").bind(day, await visitorHash(salt, ip, ua)));
    await db.batch(writes);
    return reply(204);
  } catch { return reply(503); }
};
