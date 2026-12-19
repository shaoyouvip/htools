import "../tool-detail.css";
import { useEffect, useState, type MouseEvent } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, CalendarDays, ChevronRight, Clock3, Code2, Copy, GitFork, Globe, Layers, Monitor, Scale, Star, Tag } from "lucide-react";
import { Github } from "./BrandIcons";
import type { Locale, Messages } from "../i18n";
import { toolDetailText } from "../i18n/tool-detail";
import { beijingDay } from "../../shared/beijing-time";
import { loadPublicToolRepo, readCachedPublicToolRepo } from "../github-metadata";
import ToolReadme from "./ToolReadme";
import ToolReleases from "./ToolReleases";
import { toolCategoryListPath, toolLinks, toolOverviewFacts, toolPath, type RelatedToolSummary, type ToolClick, type ToolOverviewFactKey } from "../../shared/tool-detail";
import type { GitHubToolMetadata, ProxySettings, Tool } from "../types";
import { createToolPreviewSource, getCategoryLabel, getPublicToolRepo, getToolInitials, githubOwnerAvatar } from "../tool-helpers";
import { proxifyUrl } from "../proxy";
import { useToolAnalytics } from "../useToolAnalytics";
import { copyTextToClipboard } from "../clipboard";
import { rememberRecentDestination } from "../search-recent";
import { useToast } from "../toast-context";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isTool(value: unknown): value is Tool {
  return isRecord(value) && typeof value.featured === "boolean" && Array.isArray(value.tags) &&
    value.tags.every(tag => typeof tag === "string") &&
    ["id", "name", "description", "category", "url", "demoUrl", "image", "githubLanguage", "githubLicense"].every(k => typeof value[k] === "string") &&
    ["created_at", "updated_at"].every(k => value[k] === undefined || typeof value[k] === "string");
}
function isProxy(value: unknown): value is ProxySettings {
  return isRecord(value) && typeof value.enabled === "boolean" && typeof value.baseUrl === "string" &&
    (value.scope === "all" || value.scope === "images") &&
    (value.mode === "prefix" || value.mode === "edgeone-proxy" || value.mode === "edgeone-advanced");
}
function isRelatedTool(value: unknown): value is RelatedToolSummary {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string" && typeof value.description === "string";
}
export type ToolDetailInitialData = { tool: Tool | null; proxy?: ProxySettings; status: number; created?: string; updated?: string; relatedTools: RelatedToolSummary[] };

function readDetail(): ToolDetailInitialData {
  try {
    const data: unknown = JSON.parse(document.getElementById("tool-detail-data")?.textContent || "null");
    if (isRecord(data)) {
      if (data.status === 404) return { tool: null, status: 404, relatedTools: [] };
      if (data.status === 200 && isTool(data.tool) && isProxy(data.proxy)) {
        return { tool: data.tool, proxy: data.proxy, status: 200,
          created: typeof data.created === "string" ? data.created : undefined,
          updated: typeof data.updated === "string" ? data.updated : undefined,
          relatedTools: Array.isArray(data.relatedTools) ? data.relatedTools.filter(isRelatedTool) : [] };
      }
    }
  } catch { /* 损坏的页面数据走可重试错误态。 */ }
  return { tool: null, status: 503, relatedTools: [] };
}

function usePublicRepoInfo(toolId?: string, enabled?: boolean) {
  const key = enabled && toolId ? toolId : "";
  const [result, setResult] = useState<{ key: string; metadata: GitHubToolMetadata | null } | null>(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!key) return;
    if (refresh === 0) {
      const cached = readCachedPublicToolRepo(key);
      if (cached) {
        setResult({ key, metadata: cached });
        return;
      }
    }
    const controller = new AbortController();
    void loadPublicToolRepo(key, { signal: controller.signal, forceRefresh: refresh > 0 })
      .then(metadata => { if (!controller.signal.aborted) setResult({ key, metadata }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, metadata: null }); });
    return () => controller.abort();
  }, [key, refresh]);
  const current = result && result.key === key ? result : null;
  return { metadata: current?.metadata, loading: !!key && !current, failed: !!current && !current.metadata,
    retry: () => { setResult(null); setRefresh(n => n + 1); } };
}

const linkIcons = { github_click: Github, official_click: Globe, demo_click: Monitor };

export default function ToolDetailContent({ backHref = "/tools", initialDetail, locale, t }: { backHref?: string; initialDetail?: ToolDetailInitialData; locale: Locale; t: Messages }) {
  const [{ tool, proxy, status, created, updated, relatedTools }] = useState(() => initialDetail ?? readDetail());
  const record = useToolAnalytics(tool?.id), notify = useToast();
  const [imageFailed, setImageFailed] = useState(false);
  const links = tool ? toolLinks(tool) : [];
  const repository = getPublicToolRepo(links.find(link => link.event === "github_click")?.url);
  const info = usePublicRepoInfo(tool?.id, Boolean(repository));
  const [failedAvatar, setFailedAvatar] = useState("");
  const [tab, setTab] = useState<"overview" | "readme" | null>(null);
  useEffect(() => {
    if (!tool) return;
    rememberRecentDestination({
      href: toolPath(tool.id),
      label: tool.name,
      description: tool.description,
      kind: "tool"
    });
  }, [tool]);
  const text = toolDetailText[locale];
  if (!tool) return <main className="tool-detail-wrap tool-detail-error"><div className="tool-detail-frame">
    <a className="ghost-button tool-detail-back" href={backHref}><ArrowLeft size={15} />{text.back}</a>
    <h1>{status === 404 ? text.missing : text.unavailable}</h1>
    {status !== 404 && <button type="button" className="ghost-button" onClick={() => location.reload()}>{text.retry}</button>}
  </div></main>;

  const category = getCategoryLabel(tool.category, t), categoryHref = toolCategoryListPath(tool.category);
  const avatarUrl = (info.metadata && githubOwnerAvatar(info.metadata.owner)) || repository?.avatar || "";
  const avatar = proxy ? proxifyUrl(avatarUrl, proxy, { resourceType: "image" }) : avatarUrl;
  const { metadata } = info;
  const language = metadata ? metadata.language : tool.githubLanguage;
  const license = metadata ? metadata.license : tool.githubLicense;
  const stamp = Date.parse(metadata?.pushedAt ?? "");
  const lastCommitDate = Number.isFinite(stamp) ? beijingDay(stamp) : "";
  const pendingOverviewKeys: ToolOverviewFactKey[] = repository && info.loading
    ? ["stars", "forks", "language", "license", "lastCommit"]
    : [];
  const number = new Intl.NumberFormat(locale).format;
  const currentTab = tab ?? "overview";
  const SourceIcon = repository ? Github : Globe;
  const image = createToolPreviewSource(tool);
  const overviewFacts = toolOverviewFacts(tool, {
    name: text.name, summary: text.summary, category: text.category, tags: text.tags,
    stars: text.stars, forks: text.forks, language: text.language, license: text.license,
    lastCommit: text.lastCommit, created: text.created, updated: text.updated
  }, {
    categoryLabel: category, categoryHref,
    stars: metadata?.stars != null ? number(metadata.stars) : "",
    forks: metadata?.forks != null ? number(metadata.forks) : "",
    language, license, lastCommit: repository ? lastCommitDate : "",
    created: created || "", updated: updated || ""
  }, pendingOverviewKeys);
  const origin = typeof location !== "undefined" ? location.origin : "https://htools.local";
  const canonical = new URL(toolPath(tool.id), origin).href;
  const outbound = (link: { event: ToolClick; url: string }) => ({
    href: proxy ? proxifyUrl(link.url, proxy) : link.url, target: "_blank", rel: "noreferrer",
    onClick: () => record(link.event), onAuxClick: (e: MouseEvent<HTMLAnchorElement>) => { if (e.button === 1) record(link.event); }
  });
  async function copyLink() {
    try { await copyTextToClipboard(canonical); notify?.({ tone: "success", message: text.copied }); }
    catch { notify?.({ tone: "error", message: text.copyFailed }); }
  }

  return <main className="tool-detail-wrap">
    <header className="tool-detail-hero"><div className="tool-detail-frame">
      <nav className="tool-detail-crumb" aria-label={text.detail}>
        <a className="ghost-button tool-detail-back" href={backHref}><ArrowLeft size={15} />{text.back}</a>
        <span className="tool-detail-trail"><a href={categoryHref}>{category}</a><ChevronRight size={13} /><strong aria-current="page">{tool.name}</strong></span>
      </nav>
      <div className="tool-detail-heading">
        <div className="tool-detail-badges">
          <span><SourceIcon size={14} />{repository ? text.repository : text.website}</span>
          <a href={categoryHref}><Layers size={14} />{category}</a>
          {tool.featured && <span><Star size={14} />{text.featured}</span>}
        </div>
        <div className="tool-detail-title"><span className="tool-detail-mark" aria-hidden="true">{getToolInitials(tool.name)}{avatar && avatar !== failedAvatar && <img src={avatar} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedAvatar(avatar)} />}</span><h1>{tool.name}</h1></div>
        <p className="tool-detail-description">{tool.description}</p>
      </div>
      {(repository || language || license || updated) && <div className="tool-detail-strip" aria-busy={info.loading || undefined}>
        {repository && <>
          <span><Star size={16}/><small>{text.stars}</small><b>{metadata?.stars != null ? number(metadata.stars) : "—"}</b></span>
          <span><GitFork size={16}/><small>{text.forks}</small><b>{metadata?.forks != null ? number(metadata.forks) : "—"}</b></span>
        </>}
        {(repository || language) && <span><Code2 size={16}/><small>{text.language}</small><b>{language || "—"}</b></span>}
        {(repository || license) && <span><Scale size={16}/><small>{text.license}</small><b>{license || "—"}</b></span>}
        {(repository || updated) && <span><CalendarDays size={16}/><small>{repository ? text.lastCommit : text.updated}</small><b>{repository ? lastCommitDate || "—" : updated?.slice(0,10) || "—"}</b></span>}
        {info.loading && <small className="visually-hidden" role="status">{text.repoLoading}</small>}
        {info.failed && <span className="tool-repo-notice"><small>{text.repoFailed}</small><button className="ghost-button" type="button" onClick={info.retry}>{text.retry}</button></span>}
      </div>}
      <div className="tool-detail-actions">
        {links.map((link, i) => <a key={link.event} className={i ? "ghost-button" : "primary-button"} {...outbound(link)}>{text[link.event]}<ArrowUpRight size={15}/></a>)}
        <button type="button" className="ghost-button tool-detail-copy" onClick={() => void copyLink()}><Copy size={15}/>{text.copy}</button>
      </div>
    </div></header>
    <div className="tool-detail-band"><div className="tool-detail-frame">
      {repository && <div className="tool-document-tabs" role="tablist" aria-label={text.detail}>
        {(["overview", "readme"] as const).map(key => <button key={key} type="button" role="tab" id={"tab-" + key}
          aria-selected={currentTab === key} aria-controls={"panel-" + key} tabIndex={currentTab === key ? 0 : -1}
          onClick={() => { if (currentTab !== key) setTab(key); }} onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? "overview" : event.key === "End" ? "readme" : key === "readme" ? "overview" : "readme";
            if (currentTab !== next) setTab(next);
            document.getElementById("tab-" + next)?.focus();
          }}>{key === "overview" ? <Layers size={15}/> : <BookOpen size={15}/>} {text[key]}</button>)}
      </div>}
      <div className="tool-detail-grid">
      <section className="tool-detail-panel tool-detail-resources" hidden={currentTab !== "overview"} id="panel-overview"
        role={repository ? "tabpanel" : undefined} aria-labelledby={repository ? "tab-overview" : undefined}>
        <h2><Layers size={19} />{text.resources}</h2>
        <dl className="tool-overview-facts" aria-busy={info.loading || undefined}>
          {overviewFacts.map(fact => <div className={`tool-overview-fact is-${fact.key}${fact.wide ? " is-wide" : ""}`} data-fact={fact.key} key={fact.key}>
            <dt>{fact.label}</dt>
            <dd>{pendingOverviewKeys.includes(fact.key) && !fact.value
              ? "—"
              : fact.href ? <a href={fact.href}>{fact.value}</a> : fact.value}</dd>
          </div>)}
        </dl>
        {repository && info.loading && <p className="tool-overview-loading visually-hidden" role="status">{text.repoLoading}</p>}
        {links.length > 0 && <div className="tool-resource-list">{links.map(link => {
          const Icon = linkIcons[link.event], url = new URL(link.url);
          return <a className="tool-resource-row" key={link.event} {...outbound(link)}>
            <span className="tool-resource-symbol"><Icon size={19} /></span>
            <span className="tool-resource-caption"><strong>{text.destinations[link.event]}</strong><small>{url.host}{url.pathname === "/" ? "" : url.pathname}</small></span>
            <ArrowUpRight size={16} />
          </a>;
        })}</div>}
        {image && !imageFailed && <figure className="tool-detail-media"><img
          src={proxy ? proxifyUrl(image, proxy, { resourceType: "image" }) : image}
          loading="lazy" alt={t.tool.previewAlt(tool.name)} onError={() => setImageFailed(true)} /></figure>}
      </section>
      {repository && <section className="tool-detail-panel tool-readme-panel" role="tabpanel" aria-labelledby="tab-readme" id="panel-readme" hidden={currentTab !== "readme"}>
        {tab !== null && <ToolReadme key={repository.path} toolId={tool.id} locale={locale} proxy={proxy} />}
      </section>}
      <aside className="tool-detail-side">
        <section className="tool-detail-panel"><h2><Tag size={18}/>{text.classification}</h2>
          <p className="tool-detail-taxonomy"><a href={categoryHref}><Layers size={14} />{category}</a></p>
          {tool.tags.length > 0 && <ul className="tool-detail-topics">{tool.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>}
        </section>
        {(created || updated) && <section className="tool-detail-panel"><h2><Clock3 size={18}/>{text.timeline}</h2>
          <dl className="tool-detail-timeline">{[[text.updated, updated],[text.created, created]].map(([label, value]) => value && <div key={label}>
            <dt>{label}</dt><dd>{value}</dd>
          </div>)}</dl><small className="tool-detail-zone">{text.zone}</small>
        </section>}
        {repository && <ToolReleases key={repository.path} toolId={tool.id} locale={locale} proxy={proxy} onOpenGithub={() => record("github_click")} />}
      </aside>
    </div>
    {relatedTools.length > 0 && <section className="tool-related-section">
      <h2><Layers size={18} />{text.related}</h2>
      <div className="tool-related-grid">
        {relatedTools.map(item => <a className="tool-related-card" href={toolPath(item.id)} key={item.id}>
          <span className="tool-related-head"><strong>{item.name}</strong><ArrowUpRight size={15} /></span>
          <p>{item.description}</p>
        </a>)}
      </div>
    </section>}
    </div></div>
  </main>;
}
