import { getDatabase, getProxySettings, toolFromRow, type Env, type ToolRow } from "../_shared";
import { beijingMinute } from "../../shared/beijing-time";
import { translations } from "../../src/i18n";
import { getCategoryLabel, getPublicToolRepo, getToolInitials } from "../../src/tool-helpers";
import { loadPublicSiteIdentity, parsePublicDate } from "../_public-discovery";
import {
  appendVaryHeader,
  markdownResponse,
  prefersMarkdown,
  renderToolDetailMarkdown,
  renderToolsListMarkdown
} from "../_agent-markdown";
import { toolCategoryPath, toolLinks, toolOverviewFacts, toolPath, type RelatedToolSummary, type ToolOverviewFactKey } from "../../shared/tool-detail";
import { toolDetailText } from "../../src/i18n/tool-detail";
import { proxifyUrl } from "../../src/proxy";

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const scriptData = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

function displayTime(value?: string) {
  const date = parsePublicDate(value);
  if (!value || !date) return "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : beijingMinute(date.getTime());
}

export const onRequest: PagesFunction<Env> = async context => {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!["GET", "HEAD"].includes(request.method)) return context.next();
  if (path === "/tools") {
    if (prefersMarkdown(request)) {
      const markdown = await renderToolsListMarkdown(request, env);
      return markdownResponse(request, markdown, { canonical: new URL("/tools", url.origin).href });
    }
    const response = await context.next();
    const nextHeaders = new Headers(response.headers);
    appendVaryHeader(nextHeaders, "Accept");
    return new Response(response.body, {
      headers: nextHeaders,
      status: response.status,
      statusText: response.statusText
    });
  }
  const raw = /^\/tools\/([^/]+)$/.exec(path)?.[1];
  let id = "";
  try { id = raw ? decodeURIComponent(raw) : ""; } catch { /* 无效路径按未找到处理。 */ }
  const locale = url.searchParams.get("lang")?.toLowerCase() === "en" ? "en" : "zh";
  const text = toolDetailText[locale];
  let status = 404;
  let row: ToolRow | null = null;
  let relatedTools: RelatedToolSummary[] = [];
  let site = "HTools";
  let proxy: Awaited<ReturnType<typeof getProxySettings>> | undefined;
  if (id && id.length <= 256 && !id.includes("/")) {
    try {
      const db = await getDatabase(env);
      row = await db.prepare("SELECT * FROM tools WHERE id = ?").bind(id).first<ToolRow>();
      if (row) {
        const [identity, settings, relatedResult] = await Promise.all([
          loadPublicSiteIdentity(env),
          getProxySettings(env),
          db
            .prepare("SELECT id, name, description FROM tools WHERE category = ? AND id != ? ORDER BY created_at DESC, id DESC LIMIT 6")
            .bind(row.category, row.id)
            .all<RelatedToolSummary>()
        ]);
        site = identity.name;
        proxy = settings;
        relatedTools = relatedResult.results ?? [];
        status = 200;
      }
    } catch { row = null; relatedTools = []; status = 503; }
  }
  const tool = row ? toolFromRow(row) : null;
  const title = `${tool?.name ?? (status === 404 ? text.missing : text.unavailable)} · ${site}`;
  const desc = tool?.description || title;
  const canonical = new URL(tool ? toolPath(tool.id) : path, url.origin).href;
  const links = tool ? toolLinks(tool) : [];
  const created = displayTime(tool?.created_at), updated = displayTime(tool?.updated_at);
  if (prefersMarkdown(request)) {
    if (!tool) {
      return markdownResponse(request, `# ${status === 404 ? text.missing : text.unavailable}\n`, {
        status,
        robots: "noindex, nofollow"
      });
    }
    const markdown = renderToolDetailMarkdown({
      requestUrl: request.url,
      site,
      tool,
      canonical,
      created,
      updated,
      relatedTools
    });
    return markdownResponse(request, markdown, { status, canonical });
  }
  const image = tool && /^https?:\/\//i.test(tool.image) ? tool.image : new URL("/htools-logo.png", url.origin).href;
  const categoryLabel = tool ? getCategoryLabel(tool.category, translations[locale]) : "";
  const breadcrumbData = tool ? {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: text.home, item: new URL("/", url.origin).href },
      { "@type": "ListItem", position: 2, name: text.tools, item: new URL("/tools", url.origin).href },
      { "@type": "ListItem", position: 3, name: categoryLabel, item: new URL(toolCategoryPath(tool.category), url.origin).href },
      { "@type": "ListItem", position: 4, name: tool.name, item: canonical }
    ]
  } : null;
  const head = tool ? `<link rel="canonical" href="${escape(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(desc)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(desc)}"><meta name="twitter:image" content="${escape(image)}"><script type="application/ld+json">${scriptData({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: tool.name, description: desc, url: canonical, applicationCategory: tool.category, image, sameAs: links.filter(x => x.event !== "demo_click").map(x => x.url) })}</script><script type="application/ld+json">${scriptData(breadcrumbData)}</script>` : "";
  const back = `<a class="ghost-button tool-detail-back" href="/tools">← ${text.back}</a>`;
  const linkHref = (href: string) => escape(proxy ? proxifyUrl(href, proxy) : href);
  const repository = getPublicToolRepo(links.find(x => x.event === "github_click")?.url);
  const avatar = repository && (proxy ? proxifyUrl(repository.avatar, proxy, { resourceType: "image" }) : repository.avatar);
  const category = escape(categoryLabel);
  const categoryAnchor = tool ? `<a href="${escape(toolCategoryPath(tool.category))}">${category}</a>` : "";
  const pendingOverviewKeys: ToolOverviewFactKey[] = repository ? ["stars", "forks", "language", "license", "lastCommit"] : [];
  const overviewFacts = tool ? toolOverviewFacts(tool, {
    name: text.name, summary: text.summary, category: text.category, tags: text.tags,
    stars: text.stars, forks: text.forks, language: text.language, license: text.license,
    lastCommit: text.lastCommit, created: text.created, updated: text.updated
  }, {
    categoryLabel, categoryHref: toolCategoryPath(tool.category),
    stars: "", forks: "", language: tool.githubLanguage, license: tool.githubLicense, lastCommit: "",
    created, updated
  }, pendingOverviewKeys) : [];
  const overviewFactsHtml = overviewFacts.map(fact => {
    const value = pendingOverviewKeys.includes(fact.key) && !fact.value
      ? "—"
      : fact.href ? `<a href="${linkHref(fact.href)}">${escape(fact.value)}</a>` : escape(fact.value);
    return `<div class="tool-overview-fact is-${fact.key}${fact.wide ? " is-wide" : ""}" data-fact="${fact.key}"><dt>${escape(fact.label)}</dt><dd>${value}</dd></div>`;
  }).join("");
  const relatedHtml = relatedTools.length ? `<section class="tool-related-section"><h2>${text.related}</h2><div class="tool-related-grid">${relatedTools.map(item => `<a class="tool-related-card" href="${escape(toolPath(item.id))}"><span class="tool-related-head"><strong>${escape(item.name)}</strong>↗</span><p>${escape(item.description)}</p></a>`).join("")}</div></section>` : "";
  const html = tool ? `<main class="tool-detail-wrap">
    <header class="tool-detail-hero"><div class="tool-detail-frame">
      <nav class="tool-detail-crumb" aria-label="${text.detail}">${back}<span class="tool-detail-trail">${categoryAnchor} / <strong aria-current="page">${escape(tool.name)}</strong></span></nav>
      <div class="tool-detail-heading"><div class="tool-detail-badges"><span>${repository ? text.repository : text.website}</span>${categoryAnchor}</div>
        <div class="tool-detail-title"><span class="tool-detail-mark" aria-hidden="true">${escape(getToolInitials(tool.name))}${avatar ? `<img src="${escape(avatar)}" alt="" referrerpolicy="no-referrer" decoding="async">` : ""}</span><h1>${escape(tool.name)}</h1></div>
        <p class="tool-detail-description">${escape(desc)}</p></div>
      <div class="tool-detail-strip">${(repository ? [[text.stars,"—"],[text.forks,"—"],[text.language,tool.githubLanguage || "—"],[text.license,tool.githubLicense || "—"],[text.lastCommit,"—"]] : [[text.language,tool.githubLanguage],[text.license,tool.githubLicense],[text.updated,updated.slice(0,10)]]).filter(([,v]) => v).map(([k,v]) => `<span><small>${k}</small><b>${escape(v)}</b></span>`).join("")}</div>
      <nav class="tool-detail-actions">${links.map((x,i) => `<a class="${i ? "ghost-button" : "primary-button"}" href="${linkHref(x.url)}" rel="noreferrer">${text[x.event]} ↗</a>`).join("")}</nav>
    </div></header>
    <div class="tool-detail-band"><div class="tool-detail-frame"><div class="tool-detail-grid">
      <section class="tool-detail-panel tool-detail-resources"><h2>${text.resources}</h2><dl class="tool-overview-facts"${repository ? ' aria-busy="true"' : ""}>${overviewFactsHtml}</dl>${repository ? `<p class="tool-overview-loading visually-hidden" role="status">${text.repoLoading}</p>` : ""}${links.length ? `<div class="tool-resource-list">${links.map(x => `<a class="tool-resource-row" href="${linkHref(x.url)}" rel="noreferrer"><span class="tool-resource-caption"><strong>${text.destinations[x.event]}</strong><small>${escape(new URL(x.url).host)}</small></span>↗</a>`).join("")}</div>` : ""}</section>
      <aside class="tool-detail-side"><section class="tool-detail-panel"><h2>${text.classification}</h2><p class="tool-detail-taxonomy">${categoryAnchor}</p><ul class="tool-detail-topics">${tool.tags.map(tag => `<li>${escape(tag)}</li>`).join("")}</ul></section>
      ${updated || created ? `<section class="tool-detail-panel"><h2>${text.timeline}</h2><dl class="tool-detail-timeline">${[[text.updated,updated],[text.created,created]].filter(([,v]) => v).map(([k,v]) => `<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join("")}</dl><small class="tool-detail-zone">${text.zone}</small></section>` : ""}</aside>
    </div>${relatedHtml}</div></div></main>` : `<main class="tool-detail-wrap tool-detail-error"><div class="tool-detail-frame">${back}<h1>${status === 404 ? text.missing : text.unavailable}</h1></div></main>`;
  const asset = await env.ASSETS.fetch(new URL("/index.html", request.url));
  if (!asset.ok) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  const transformed = new HTMLRewriter()
    .on("html", { element: e => { e.setAttribute("lang", locale === "zh" ? "zh-CN" : "en"); } })
    .on("title", { element: e => { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element: e => { e.setAttribute("content", desc); } })
    .on('meta[name="robots"]', { element: e => { e.setAttribute("content", tool ? "index,follow" : "noindex,nofollow"); } })
    .on("head", { element: e => { e.append(`${head}<script type="application/json" id="tool-detail-data">${scriptData({ tool, status, proxy, created, updated, relatedTools })}</script>`, { html: true }); } })
    .on("#root", { element: e => { e.setAttribute("data-ssr-fallback", "true"); e.setInnerContent(html, { html: true }); } }).transform(asset);
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", Vary: "Accept" });
  if (!tool) { headers.set("X-Robots-Tag", "noindex, nofollow"); headers.set("Cache-Control", "no-store"); }
  if (request.method === "HEAD") await transformed.body?.cancel();
  return new Response(request.method === "HEAD" ? null : transformed.body, { status, headers });
};
