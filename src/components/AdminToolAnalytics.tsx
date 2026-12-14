import { useEffect, useId, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Eye, MousePointerClick, RefreshCw, TrendingUp, Users } from "lucide-react";
import type { ToolAnalyticsReport, ToolCounts, TrendDay } from "../../shared/tool-analytics";
import { toolPath } from "../../shared/tool-detail";
import { analyticsText } from "../i18n/tool-analytics";
import type { Locale, Messages } from "../i18n";
import { getLocalizedErrorMessage } from "../site-helpers";
import { getCategoryLabel } from "../tool-helpers";
import { requestJsonWithTimeout } from "../api-client";
import { useToast } from "../toast-context";
import { useLoadingSkeleton } from "../useLoadingSkeleton";
import { AdminEmptyState, AdminInitialLoadError } from "./AdminPanelStates";
import { AdminSkeletonLines, getAdminLoadingProps } from "./admin-skeletons/LoadingSkeleton";
import "../tool-analytics.css";

const clicks = (row: ToolCounts) => row.official + row.github + row.demo;
const conversion = (row: Pick<ToolCounts, "views" | "converted">) => row.views ? row.converted / row.views : 0;
const analyticsReportCache = new Map<string, ToolAnalyticsReport>();

function cacheAnalyticsReport(key: string, report: ToolAnalyticsReport) {
  analyticsReportCache.delete(key);
  analyticsReportCache.set(key, report);
  if (analyticsReportCache.size > 6) {
    const oldest = analyticsReportCache.keys().next().value;
    if (oldest !== undefined) analyticsReportCache.delete(oldest);
  }
}

function Trend({ series, label, sumLabel, peakLabel, value, format, loading, showSkeleton }: {
  series: TrendDay[];
  label: string;
  sumLabel: string;
  peakLabel: string;
  value: (day: TrendDay) => number;
  format: (n: number) => string;
  loading: boolean;
  showSkeleton: boolean;
}) {
  const gradientId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const values = series.map(value);
  const total = values.reduce((acc, n) => acc + n, 0);
  const maxVal = values.length ? Math.max(...values) : 0;
  const peak = Math.max(1, maxVal);
  const left = 38, right = 394, top = 12, bottom = 96;
  const width = right - left, height = bottom - top;
  const count = values.length;
  const coords = values.map((n, i) => ({
    x: left + (count > 1 ? (width * i) / (count - 1) : width / 2),
    y: bottom - (height * n) / peak,
    day: series[i]?.day ?? "",
    val: n
  }));
  const linePoints = coords.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = coords.length > 0
    ? `M ${coords[0].x.toFixed(1)} ${bottom} L ${coords.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ")} L ${coords[coords.length - 1].x.toFixed(1)} ${bottom} Z`
    : "";
  const hovered = activeIndex !== null && activeIndex < coords.length ? coords[activeIndex] : null;
  const midDay = series.length >= 3 ? series[Math.floor((series.length - 1) / 2)]?.day : "";
  const stepWidth = count > 1 ? width / (count - 1) : width;

  return <section className="analytics-card analytics-chart-card" {...getAdminLoadingProps(loading, showSkeleton)}>
    <div className="analytics-card-head">
      <h3>{label}</h3>
      <span className="analytics-chart-meta">
        {hovered
          ? <><strong>{hovered.day}</strong> · {format(hovered.val)}</>
          : <>{sumLabel} <strong>{format(total)}</strong> · {peakLabel} {format(maxVal)}</>}
      </span>
    </div>
    <svg
      viewBox="0 0 400 108"
      role="img"
      aria-label={label}
      onMouseLeave={() => setActiveIndex(null)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.16" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M${left} ${top}H${right} M${left} ${(top + bottom) / 2}H${right} M${left} ${bottom}H${right}`} fill="none" stroke="var(--border-soft)" />
      <g fill="var(--muted)" fontSize="10" className="analytics-axis-labels">
        <text x="0" y={top + 4}>{format(peak)}</text>
        <text x="0" y={(top + bottom) / 2 + 4}>{format(Math.round(peak / 2))}</text>
        <text x="0" y={bottom + 3}>0</text>
      </g>
      {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
      {linePoints && (
        <polyline
          points={linePoints}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {hovered && <>
        <line x1={hovered.x} y1={top} x2={hovered.x} y2={bottom} stroke="var(--muted)" strokeDasharray="3 3" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
        <circle cx={hovered.x} cy={hovered.y} r="4" fill="var(--surface)" stroke="currentColor" strokeWidth="2" />
      </>}
      {coords.map((pt, i) => (
        <rect
          key={pt.day || i}
          x={Math.max(left, pt.x - stepWidth / 2)}
          y={top}
          width={stepWidth}
          height={height}
          fill="transparent"
          className="analytics-chart-hit"
          onMouseEnter={() => setActiveIndex(i)}
          onClick={() => setActiveIndex(curr => curr === i ? null : i)}
        />
      ))}
    </svg>
    <div className="analytics-dates">
      <span>{series[0]?.day}</span>
      {midDay && <span>{midDay}</span>}
      <span>{series.at(-1)?.day}</span>
    </div>
    <AdminSkeletonLines loading={loading} visible={showSkeleton} />
  </section>;
}

export default function AdminToolAnalytics({ token, locale, t }: { token: string; locale: Locale; t: Messages }) {
  const text = analyticsText[locale];
  const notify = useToast();
  const [days, setDays] = useState(7), [reload, setReload] = useState(0);
  const [data, setData] = useState<ToolAnalyticsReport | null>(
    () => analyticsReportCache.get(`${token}:7`) ?? null
  );
  const [error, setError] = useState<Error | null>(null), [loading, setLoading] = useState(true);
  const [topbarTarget, setTopbarTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setTopbarTarget(document.getElementById("admin-analytics-topbar-slot"));
  }, []);
  useEffect(() => {
    const cacheKey = `${token}:${days}`;
    const cached = analyticsReportCache.get(cacheKey);
    if (cached) setData(cached);
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void requestJsonWithTimeout<ToolAnalyticsReport>(`/api/admin/analytics/tools?days=${days}`, {
      headers: { Authorization: `Bearer ${token}` }, signal: controller.signal
    }).then(result => {
      if (!controller.signal.aborted) {
        cacheAnalyticsReport(cacheKey, result);
        setData(result);
      }
    }).catch(reason => {
      if (controller.signal.aborted) return;
      const nextError = reason instanceof Error ? reason : new Error("Request failed");
      if (analyticsReportCache.has(cacheKey)) {
        notify?.({ tone: "error", message: getLocalizedErrorMessage(nextError, t) });
      } else {
        setError(nextError);
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [token, days, reload, notify, t]);

  const isInitialLoading = loading && !data;
  const showSkeleton = useLoadingSkeleton(isInitialLoading);

  const series = data?.trend ?? [], format = new Intl.NumberFormat(locale).format;
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format;
  const sum = (value: (row: TrendDay) => number) => series.reduce((total, row) => total + value(row), 0);
  const views = sum(r => r.views);
  const visitors = sum(r => r.visitors);
  const totalClicks = sum(clicks);
  const converted = sum(r => r.converted);
  const todayViews = series.at(-1)?.views ?? 0;
  const totalTools = data?.totalTools ?? 0;
  const activeTools = data?.activeTools ?? 0;
  const kpis = [
    { label: text.views, value: format(views), sub: text.todayCount(format(todayViews)), Icon: Eye },
    { label: text.visitors, value: format(visitors), sub: text.activeOf(format(activeTools), format(totalTools)), Icon: Users },
    { label: text.clicks, value: format(totalClicks), sub: `${text.github} ${format(sum(r => r.github))} · ${text.official} ${format(sum(r => r.official))}`, Icon: MousePointerClick },
    { label: text.rate, value: percent(conversion({ views, converted })), sub: text.convertedOf(format(converted), format(views)), Icon: TrendingUp }
  ];
  const destinations = [
    { key: "github", label: text.github, count: sum(r => r.github), tone: "is-primary" },
    { key: "official", label: text.official, count: sum(r => r.official), tone: "is-secondary" },
    { key: "demo", label: text.demo, count: sum(r => r.demo), tone: "is-tertiary" }
  ];
  const reloadData = () => setReload(v => v + 1);
  const tables: { title: string; grouped: boolean; rows: (ToolCounts & { category: string; id?: string; name?: string })[] }[] = [
    { title: text.popular, grouped: false, rows: data?.popular ?? [] },
    { title: text.categories, grouped: true, rows: data?.categories ?? [] }
  ];
  const hasActivity = Boolean(data?.activeTools);
  const reversedSeries = [...series].reverse();

  const controls = (
    <div className="analytics-controls">
      <div className="admin-segmented-toggle analytics-period-toggle" role="group" aria-label={text.period}>
        {[7, 30, 90].map(n => (
          <button
            key={n}
            type="button"
            data-days={n}
            className={days === n ? "is-active" : undefined}
            aria-pressed={days === n}
            onClick={() => { if (days !== n) setDays(n); }}
          >
            {text.days(n)}
          </button>
        ))}
      </div>
      <button type="button" className="ghost-button analytics-refresh" disabled={loading} onClick={reloadData}>
        <RefreshCw size={16} />{text.refresh}
      </button>
    </div>
  );

  return <section className="tool-analytics">
    {topbarTarget ? createPortal(controls, topbarTarget) : null}
    {error && !data ? <AdminInitialLoadError t={t} message={getLocalizedErrorMessage(error, t)} onRetry={reloadData} /> :
      <div className="analytics-content" aria-busy={loading || undefined}>
        <div className="analytics-metrics">
          {kpis.map(({ label, value, sub, Icon }) => (
            <article className="analytics-card analytics-kpi-card" key={label} {...getAdminLoadingProps(isInitialLoading, showSkeleton)}>
              <div className="analytics-kpi-head">
                <span>{label}</span>
                <Icon size={16} aria-hidden="true" />
              </div>
              <strong>{value}</strong>
              <small>{sub}</small>
              <AdminSkeletonLines loading={isInitialLoading} visible={showSkeleton} compact />
            </article>
          ))}
        </div>

        <section className="analytics-card analytics-breakdown-card" {...getAdminLoadingProps(isInitialLoading, showSkeleton)}>
          <div className="analytics-card-head">
            <h3>{text.breakdown}</h3>
            <span className="analytics-chart-meta">{text.sum} <strong>{format(totalClicks)}</strong></span>
          </div>
          <div className="analytics-breakdown-bar" aria-hidden="true">
            {totalClicks > 0 && destinations.map(item => item.count > 0 && (
              <span
                key={item.key}
                className={`analytics-breakdown-segment ${item.tone}`}
                style={{ width: `${(item.count / totalClicks) * 100}%` }}
              />
            ))}
          </div>
          <div className="analytics-breakdown-legend">
            {destinations.map(item => (
              <div className="analytics-breakdown-item" key={item.key}>
                <span className={`analytics-breakdown-dot ${item.tone}`} aria-hidden="true" />
                <span className="analytics-breakdown-name">{item.label}</span>
                <strong>{format(item.count)}</strong>
                <small>{totalClicks > 0 ? percent(item.count / totalClicks) : "0%"}</small>
              </div>
            ))}
          </div>
          <AdminSkeletonLines loading={isInitialLoading} visible={showSkeleton} compact />
        </section>

        {!isInitialLoading && !hasActivity ? (
          <AdminEmptyState title={text.none} description={text.noneHelp} />
        ) : (
          <>
            <div className="analytics-charts">
              <Trend series={series} label={text.views} sumLabel={text.sum} peakLabel={text.peak} value={r => r.views} format={format} loading={isInitialLoading} showSkeleton={showSkeleton} />
              <Trend series={series} label={text.clicks} sumLabel={text.sum} peakLabel={text.peak} value={clicks} format={format} loading={isInitialLoading} showSkeleton={showSkeleton} />
            </div>

            <div className="analytics-rankings">
              {tables.map(({ title, grouped, rows }) => {
                const maxViews = Math.max(1, ...rows.map(r => r.views));
                return <section className="analytics-card analytics-ranking-card" key={title} {...getAdminLoadingProps(isInitialLoading, showSkeleton)}>
                  <h3>{title}</h3>
                  <div className="analytics-table"><table>
                    <thead>
                      <tr>
                        <th>{grouped ? text.category : text.tool}</th>
                        {!grouped && <th>{text.category}</th>}
                        <th className="is-num">{text.views}</th>
                        <th className="is-num">{text.clicks}</th>
                        <th className="is-num">{text.rate}</th>
                      </tr>
                    </thead>
                    <tbody>{rows.map((r, idx) => (
                      <tr key={r.id ?? r.category}>
                        <th scope="row">
                          <div className="analytics-rank-cell">
                            <span className="analytics-rank-index">{idx + 1}</span>
                            <div className="analytics-rank-body">
                              <span className="analytics-rank-name">
                                {r.id ? <a href={toolPath(r.id)}>{r.name}</a> : getCategoryLabel(r.category, t)}
                              </span>
                              <span className="analytics-rank-bar" aria-hidden="true">
                                <span style={{ width: `${Math.max(4, (r.views / maxViews) * 100)}%` }} />
                              </span>
                            </div>
                          </div>
                        </th>
                        {!grouped && <td className="analytics-category-cell">{getCategoryLabel(r.category, t)}</td>}
                        <td className="is-num">{format(r.views)}</td>
                        <td className="is-num">{format(clicks(r))}</td>
                        <td className="is-num">{percent(conversion(r))}</td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                  <AdminSkeletonLines loading={isInitialLoading} visible={showSkeleton} />
                </section>;
              })}
            </div>
          </>
        )}

        <details className="analytics-card analytics-daily-card" {...getAdminLoadingProps(isInitialLoading, showSkeleton)}>
          <summary>
            <span className="analytics-daily-title">{text.daily}</span>
            <span className="analytics-daily-meta">{text.days(days)}<ChevronDown size={16} aria-hidden="true" /></span>
          </summary>
          <div className="analytics-table"><table>
            <thead>
              <tr>
                <th>{text.date}</th>
                {[text.views, text.visitors, text.official, text.github, text.demo].map(label => (
                  <th className="is-num" key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>{reversedSeries.map(r => (
              <tr key={r.day}>
                <th scope="row">{r.day}</th>
                {[r.views, r.visitors, r.official, r.github, r.demo].map((v, i) => (
                  <td className="is-num" key={i}>{format(v)}</td>
                ))}
              </tr>
            ))}</tbody>
          </table></div>
          <AdminSkeletonLines loading={isInitialLoading} visible={showSkeleton} compact />
        </details>

        <p className="analytics-note">{text.note}</p>
      </div>}
  </section>;
}
