import {
  articleFromRow,
  getDatabase,
  getProxySettings,
  getSiteSettings,
  type ArticleRow,
  type Env
} from "../_shared";
import { beijingDay } from "../../shared/beijing-time";
import { COMPACT_TAG_FIT_SCRIPT } from "../../shared/compact-tag-fit";
import {
  cleanArticleDisplayText,
  getArticleDisplayTitle,
  getArticleText
} from "../../src/article-helpers";
import {
  createPublicArticleMetadata,
  parsePublicDate
} from "../_public-discovery";
import {
  appendVaryHeader,
  markdownResponse,
  prefersMarkdown,
  renderArticleDetailMarkdown,
  renderArticlesListMarkdown
} from "../_agent-markdown";
import { DEFAULT_SITE_SETTINGS, getSiteDisplayName } from "../../src/site-helpers";
import type { ProxySettings } from "../../src/types";
import { renderArticleDetailPage, resolveDetailLocale } from "../_detail-ssr";
import { loadArticlesListBootstrap, renderArticlesListPage } from "../_list-ssr";

const DEFAULT_PROXY_SETTINGS: ProxySettings = {
  enabled: false,
  baseUrl: "",
  mode: "prefix",
  scope: "all"
};

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const scriptData = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

function formatArticleDate(value?: string) {
  const date = parsePublicDate(value);
  if (!value || !date) return "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : beijingDay(date.getTime());
}

function articleBackHref(request: Request, origin: string) {
  if (!request.headers.get("Referer")) return "/articles";
  try {
    const referrer = new URL(request.headers.get("Referer") || "");
    if (referrer.origin !== origin) return "/articles";
    const refererPath = referrer.pathname.replace(/\/+$/, "") || "/";
    if (
      refererPath === "/articles" ||
      /^\/articles\/page\/\d+$/.test(refererPath) ||
      /^\/articles\/category\/[^/]+(?:\/page\/\d+)?$/.test(refererPath)
    ) {
      return refererPath;
    }
  } catch {
    /* 无效来源按文章列表处理。 */
  }
  return "/articles";
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!["GET", "HEAD"].includes(request.method)) {
    return context.next();
  }
  const isArticlesListPath =
    path === "/articles" ||
    /^\/articles\/page\/\d+$/.test(path) ||
    /^\/articles\/category\/[^/]+(?:\/page\/\d+)?$/.test(path);
  if (isArticlesListPath) {
    if (prefersMarkdown(request)) {
      let categoryOverride: string | undefined;
      const categoryMatch = /^\/articles\/category\/([^/]+)/.exec(path);
      if (categoryMatch) {
        try {
          categoryOverride = decodeURIComponent(categoryMatch[1]);
        } catch {
          /* 无效分类编码按全部处理。 */
        }
      }
      const markdown = await renderArticlesListMarkdown(request, env, categoryOverride);
      return markdownResponse(request, markdown, { canonical: new URL(path, url.origin).href });
    }
    const locale = resolveDetailLocale(request, url);
    const [siteSettings, proxy, bootstrap] = await Promise.all([
      getSiteSettings(env).catch(() => DEFAULT_SITE_SETTINGS),
      getProxySettings(env).catch(() => DEFAULT_PROXY_SETTINGS),
      loadArticlesListBootstrap({ env, pathname: path, request }).catch(() => null)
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
    const { html, preloads } = renderArticlesListPage({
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
            `${preloads}<script type="application/json" id="page-bootstrap-data">${scriptData({ locale, siteSettings, proxySettings: proxy, articlesList: bootstrap })}</script>`,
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
  if (url.searchParams.has("preview") || url.searchParams.has("contentItem")) {
    const asset = await env.ASSETS.fetch(new URL("/index.html", request.url));
    if (!asset.ok) {
      return new Response(null, {
        status: 503,
        headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow, noarchive" }
      });
    }
    const previewHeaders = new Headers(asset.headers);
    previewHeaders.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    previewHeaders.set("Cache-Control", "no-store");
    if (request.method === "HEAD") await asset.body?.cancel();
    return new Response(request.method === "HEAD" ? null : asset.body, {
      status: asset.status,
      headers: previewHeaders
    });
  }

  const rawSlug = /^\/articles\/(.+)$/.exec(path)?.[1];
  let slug = "";
  try {
    slug = rawSlug ? decodeURIComponent(rawSlug) : "";
  } catch {
    /* 无效路径编码按未找到处理。 */
  }

  const locale = resolveDetailLocale(request, url);
  const articleText = getArticleText(locale);
  const homeLabel = locale === "en" ? "Home" : "首页";
  const articlesLabel = locale === "en" ? "Articles" : "文章";
  const unavailableTitle = locale === "en" ? "Article temporarily unavailable" : "暂时无法读取文章";

  let status = 404;
  let row: ArticleRow | null = null;
  const settingsPromise = getSiteSettings(env).catch(() => DEFAULT_SITE_SETTINGS);
  const proxyPromise = getProxySettings(env).catch(() => DEFAULT_PROXY_SETTINGS);

  if (slug && slug.length <= 256) {
    try {
      const db = await getDatabase(env);
      row = await db
        .prepare("SELECT * FROM articles WHERE slug = ? AND published = 1")
        .bind(slug)
        .first<ArticleRow>();
      if (row) {
        status = 200;
      }
    } catch {
      row = null;
      status = 503;
    }
  }
  const [siteSettings, proxy] = await Promise.all([settingsPromise, proxyPromise]);
  const site = getSiteDisplayName(siteSettings);

  const article = row ? articleFromRow(row) : null;
  const displayTitle = article
    ? getArticleDisplayTitle(article)
    : status === 404
      ? articleText.notFoundTitle
      : unavailableTitle;
  const title = `${displayTitle} · ${site}`;
  const summary = article ? cleanArticleDisplayText(article.summary) : "";
  const desc = summary || title;
  const meta = row ? createPublicArticleMetadata(request.url, row) : null;
  const canonical = meta?.url ?? new URL(path, url.origin).href;
  const image =
    meta?.image && /^https?:\/\//i.test(meta.image)
      ? meta.image
      : new URL("/htools-logo.png", url.origin).href;
  const displayDate = formatArticleDate(
    article?.published_at ?? article?.publishedAt ?? article?.created_at ?? article?.updated_at
  );

  if (prefersMarkdown(request)) {
    if (!article) {
      return markdownResponse(request, `# ${displayTitle}\n`, {
        status,
        robots: "noindex, nofollow"
      });
    }
    const markdown = renderArticleDetailMarkdown({
      site,
      title: displayTitle,
      summary,
      canonical,
      category: article.category,
      tags: article.tags,
      publishedDate: displayDate,
      content: article.content
    });
    return markdownResponse(request, markdown, { status, canonical });
  }

  const blogPosting = article
    ? {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: displayTitle,
        description: desc,
        url: canonical,
        mainEntityOfPage: canonical,
        image: [image],
        ...(meta?.datePublished ? { datePublished: meta.datePublished } : {}),
        ...(meta?.dateModified ? { dateModified: meta.dateModified } : {}),
        publisher: { "@type": "Organization", name: site }
      }
    : null;
  const breadcrumb = article
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: homeLabel, item: new URL("/", url.origin).href },
          { "@type": "ListItem", position: 2, name: articlesLabel, item: new URL("/articles", url.origin).href },
          { "@type": "ListItem", position: 3, name: displayTitle, item: canonical }
        ]
      }
    : null;

  const head = article
    ? `<link rel="canonical" href="${escape(canonical)}"><meta property="og:type" content="article"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(desc)}"><meta property="og:url" content="${escape(canonical)}"><meta property="og:image" content="${escape(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(desc)}"><meta name="twitter:image" content="${escape(image)}"><script type="application/ld+json">${scriptData(blogPosting)}</script><script type="application/ld+json">${scriptData(breadcrumb)}</script>`
    : "";

  const backHref = articleBackHref(request, url.origin);
  const { html, preloads } = renderArticleDetailPage({
    article,
    backHref,
    locale,
    notFound: status === 404,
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
    .on("html", { element: (e) => { e.setAttribute("lang", locale === "zh" ? "zh-CN" : "en"); e.setAttribute("data-ssr-article", "true"); } })
    .on("title", { element: (e) => { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element: (e) => { e.setAttribute("content", desc); } })
    .on('meta[name="robots"]', { element: (e) => { e.setAttribute("content", article ? "index,follow" : "noindex,nofollow"); } })
    .on("head", {
      element: (e) => {
        e.append(
          `${preloads}<script type="application/json" id="page-bootstrap-data">${scriptData({ locale, siteSettings, proxySettings: proxy })}</script>${head}<script type="application/json" id="article-detail-data">${scriptData({ article, status, slug, backHref })}</script><script>${COMPACT_TAG_FIT_SCRIPT}</script>`,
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
  if (!article) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Cache-Control", "no-store");
  }
  if (request.method === "HEAD") await transformed.body?.cancel();
  return new Response(request.method === "HEAD" ? null : transformed.body, { status, headers });
};
