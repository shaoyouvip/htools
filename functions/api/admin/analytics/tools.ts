import {
  badRequest,
  getDatabase,
  json,
  jsonError,
  requireAdmin,
  requireDatabaseVersion,
  type Env
} from "../../../_shared";
import { recentBeijingDays } from "../../../../shared/beijing-time";
import type { DailyAudience, ToolAnalyticsReport, TrendDay } from "../../../../shared/tool-analytics";

const sums = "SUM(d.views) AS views, SUM(d.converted) AS converted, SUM(d.official) AS official, SUM(d.github) AS github, SUM(d.demo) AS demo";
const TOOL_ANALYTICS_DATABASE_VERSION = 19;
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const raw = new URL(request.url).searchParams.get("days") ?? "7";
  if (!["7", "30", "90"].includes(raw)) return badRequest("Invalid period.");
  try {
    const unavailable = await requireDatabaseVersion(env, TOOL_ANALYTICS_DATABASE_VERSION);
    if (unavailable) return unavailable;
    const db = await getDatabase(env), days = Number(raw);
    const dates = recentBeijingDays(Date.now(), days);
    const where = "d.day BETWEEN ? AND ?", range = [dates[0], dates[dates.length - 1]];
    const [daily, audience, categories, popular, counts] = await db.batch([
      db.prepare(`SELECT d.day, ${sums} FROM tool_analytics_daily d WHERE ${where} GROUP BY d.day`).bind(...range),
      db.prepare("SELECT day, visitors FROM tool_analytics_audience WHERE day BETWEEN ? AND ?").bind(...range),
      db.prepare(`SELECT t.category, ${sums} FROM tool_analytics_daily d JOIN tools t ON t.id=d.tool_id WHERE ${where} GROUP BY t.category ORDER BY views DESC, t.category`).bind(...range),
      db.prepare(`SELECT t.id,t.name,t.category, ${sums} FROM tool_analytics_daily d JOIN tools t ON t.id=d.tool_id WHERE ${where} GROUP BY t.id ORDER BY views DESC,(SUM(d.official)+SUM(d.github)+SUM(d.demo)) DESC,t.id LIMIT 20`).bind(...range),
      db.prepare(`SELECT (SELECT count(*) FROM tools) AS totalTools, count(DISTINCT d.tool_id) AS activeTools FROM tool_analytics_daily d WHERE ${where}`).bind(...range)
    ]);
    const byDay = new Map((daily.results as Omit<TrendDay,"visitors">[]).map(row => [row.day,row]));
    const people = new Map((audience.results as DailyAudience[]).map(row => [row.day,row.visitors]));
    const totals = counts.results[0] as Pick<ToolAnalyticsReport, "totalTools" | "activeTools">;
    const report: ToolAnalyticsReport = {
      trend: dates.map(day => ({ ...(byDay.get(day) ?? { day, views: 0, converted: 0, official: 0, github: 0, demo: 0 }), visitors: people.get(day) ?? 0 })),
      totalTools: totals.totalTools, activeTools: totals.activeTools,
      categories: categories.results as ToolAnalyticsReport["categories"], popular: popular.results as ToolAnalyticsReport["popular"]
    };
    return json(report, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return jsonError("Unable to load tool statistics.", "SERVER_ERROR", { status: 500 }); }
};
