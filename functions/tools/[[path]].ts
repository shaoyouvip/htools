import {
  getDatabase,
  getProxySettings,
  getSiteSettings,
  toolFromRow,
  type Env,
  type ToolRow
} from "../_shared";
import { beijingMinute } from "../../shared/beijing-time";
import { translations } from "../../src/i18n";
import { getCategoryLabel } from "../../src/tool-helpers";
import { parsePublicDate } from "../_public-discovery";
import {
  appendVaryHeader,
  markdownResponse,
  prefersMarkdown,
  renderToolDetailMarkdown,
  renderToolsListMarkdown
} from "../_agent-markdown";
import { toolCategoryPath, toolLinks, toolPath, type RelatedToolSummary } from "../../shared/tool-detail";
import { toolDetailText } from "../../src/i18n/tool-detail";
import { DEFAULT_SITE_SETTINGS, getSiteDisplayName } from "../../src/site-helpers";
import type { ProxySettings } from "../../src/types";
import { renderToolDetailPage, resolveDetailLocale } from "../_detail-ssr";
import {
  loadToolsListBootstrap,
  renderToolsListPage,
  TOOLS_LIST_TAG_FIT_SCRIPT
} from "../_list-ssr";

const DEFAULT_PROXY_SETTINGS: ProxySettings = {
  enabled: false,
  baseUrl: "",
  mode: "prefix",
  scope: "all"
};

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
  const isToolsListPath =
    path === "/tools" ||
    /^\/tools\/page\/\d+$/.test(path) ||
    /^\/tools\/category\/[^/]+(?:\/page\/\d+)?$/.test(path);
  if (isToolsListPath) {
    if (prefersMarkdown(request)) {
      let categoryOverride: string | undefined;
      const categoryMatch = /^\/tools\/category\/([^/]+)/.exec(path);
      if (categoryMatch) {
        try {
          categoryOverride = decodeURIComponent(categoryMatch[1]);
        } catch {
          /* 无效分类编码按全部处理。 */
        }
      }
      const markdown = await renderToolsListMarkdown(request, env, categoryOverride);
      return markdownResponse(request, markdown, { canonical: new URL(path, url.origin).href });
    }
    const locale = resolveDetailLocale(request, url);
    const [siteSettings, proxy, bootstrap] = await Promise.all([
      getSiteSettings(env).catch(() => DEFAULT_SITE_SETTINGS),
      getProxySettings(env).catch(() => DEFAULT_PROXY_SETTINGS),
      loadToolsListBootstrap({ env, pathname: path, request }).catch(() => null)
    ]);
    if (!bootstrap) {
      const response = await context.next();
      const nextHeaders = new Headers(response.headers);
      appendVaryHeader(nextHeaders, "Accept");
      return new Response(response.body, {
        headers: nextHeaders,
        status: response.status,
        statusText: response.statusText
      });
    }
    const { html, preloads } = renderToolsListPage({
      bootstrap,
      locale,
      proxySettings: proxy,
      siteSettings
    });
    const asset = await env.ASSETS.fetch(new URL("/index.html", request.url));
    if (!asset.ok) {
      return new Response(null, {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
      });
    }
    const transformed = new HTMLRewriter()
      .on("html", {
        element: (e) => {
          e.setAttribute("lang", locale === "zh" ? "zh-CN" : "en");
          e.setAttribute("data-ssr-list", "true");
        }
      })
      .on("head", {
        element: (e) => {
          e.append(
            `${preloads}<script type="application/json" id="page-bootstrap-data">${scriptData({ locale, siteSettings, proxySettings: proxy, toolsList: bootstrap })}</script><script>${TOOLS_LIST_TAG_FIT_SCRIPT}</script>`,
            { html: true }
          );
        }
      })
      .on("#root", {
        element: (e) => {
          e.setAttribute("data-ssr-fallback", "true");
          e.setInnerContent(html, { html: true });
        }
      })
      .transform(asset);
    const headers = new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
      Vary: "Accept"
    });
    if (request.method === "HEAD") await transformed.body?.cancel();
    return new Response(request.method === "HEAD" ? null : transformed.body, {
      status: 200,
      headers
    });
  }
  const raw = /^\/tools\/([^/]+)$/.exec(path)?.[1];
  let id = "";
  try { id = raw ? decodeURIComponent(raw) : ""; } catch { /* 无效路径按未找到处理。 */ }
  const locale = resolveDetailLocale(request, url);
  const text = toolDetailText[locale];
  let status = 404;
  let row: ToolRow | null = null;
  let relatedTools: RelatedToolSummary[] = [];
  const settingsPromise = getSiteSettings(env).catch(() => DEFAULT_SITE_SETTINGS);
  const proxyPromise = getProxySettings(env).catch(() => DEFAULT_PROXY_SETTINGS);
  if (id && id.length <= 256 && !id.includes("/")) {
    try {
      const db = await getDatabase(env);
      row = await db.prepare("SELECT * FROM tools WHERE id = ?").bind(id).first<ToolRow>();
      if (row) {
        const relatedResult = await db
          .prepare("SELECT id, name, description FROM tools WHERE category = ? AND id != ? ORDER BY created_at DESC, id DESC LIMIT 6")
          .bind(row.category, row.id)
          .all<RelatedToolSummary>();
        relatedTools = relatedResult.results ?? [];
        status = 200;
      }
    } catch { row = null; relatedTools = []; status = 503; }
  }
  const [siteSettings, proxy] = await Promise.all([settingsPromise, proxyPromise]);
  const site = getSiteDisplayName(siteSettings);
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
  let backHref = "/tools";
  try {
    const refererUrl = new URL(request.headers.get("Referer") || "");
    const refererPath = refererUrl.pathname.replace(/\/+$/, "") || "/";
    if (
      refererUrl.origin === url.origin &&
      (refererPath === "/tools" ||
        /^\/tools\/page\/\d+$/.test(refererPath) ||
        /^\/tools\/category\/[^/]+(?:\/page\/\d+)?$/.test(refererPath))
    ) {
      backHref = refererPath;
    }
  } catch {
    /* 无效来源按工具首页处理。 */
  }
  const detail = { tool, status, proxy, created, updated, relatedTools };
  const { html, preloads } = renderToolDetailPage({
    backHref,
    detail,
    locale,
    proxySettings: proxy,
    siteSettings
  });
  const asset = await env.ASSETS.fetch(new URL("/index.html", request.url));
  if (!asset.ok) return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  const transformed = new HTMLRewriter()
    .on("html", { element: e => { e.setAttribute("lang", locale === "zh" ? "zh-CN" : "en"); e.setAttribute("data-ssr-tool", "true"); } })
    .on("title", { element: e => { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element: e => { e.setAttribute("content", desc); } })
    .on('meta[name="robots"]', { element: e => { e.setAttribute("content", tool ? "index,follow" : "noindex,nofollow"); } })
    .on("head", { element: e => { e.append(`${preloads}<script type="application/json" id="page-bootstrap-data">${scriptData({ locale, siteSettings, proxySettings: proxy })}</script>${head}<script type="application/json" id="tool-detail-data">${scriptData({ ...detail, backHref })}</script>`, { html: true }); } })
    .on("#root", { element: e => { e.setAttribute("data-ssr-fallback", "true"); e.setInnerContent(html, { html: true }); } }).transform(asset);
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", Vary: "Accept" });
  if (!tool) { headers.set("X-Robots-Tag", "noindex, nofollow"); headers.set("Cache-Control", "no-store"); }
  if (request.method === "HEAD") await transformed.body?.cancel();
  return new Response(request.method === "HEAD" ? null : transformed.body, { status, headers });
};
