import {
  articleFromRow,
  getDatabase,
  type ArticleRow,
  type Env
} from "../_shared";
import { beijingDay } from "../../shared/beijing-time";
import {
  cleanArticleDisplayText,
  getArticleDisplayTitle,
  getArticleText
} from "../../src/article-helpers";
import {
  createPublicArticleMetadata,
  loadPublicSiteIdentity,
  parsePublicDate
} from "../_public-discovery";
import {
  appendVaryHeader,
  markdownResponse,
  prefersMarkdown,
  renderArticleDetailMarkdown,
  renderArticlesListMarkdown
} from "../_agent-markdown";

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const scriptData = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

function formatArticleDate(value?: string) {
  const date = parsePublicDate(value);
  if (!value || !date) return "";
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : beijingDay(date.getTime());
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!["GET", "HEAD"].includes(request.method)) {
    return context.next();
  }
  if (path === "/articles") {
    if (prefersMarkdown(request)) {
      const markdown = await renderArticlesListMarkdown(request, env);
      return markdownResponse(request, markdown, { canonical: new URL("/articles", url.origin).href });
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

  const locale = url.searchParams.get("lang")?.toLowerCase() === "en" ? "en" : "zh";
  const articleText = getArticleText(locale);
  const homeLabel = locale === "en" ? "Home" : "首页";
  const articlesLabel = locale === "en" ? "Articles" : "文章";
  const unavailableTitle = locale === "en" ? "Article temporarily unavailable" : "暂时无法读取文章";

  let status = 404;
  let row: ArticleRow | null = null;
  let site = "HTools";

  if (slug && slug.length <= 256) {
    try {
      const db = await getDatabase(env);
      row = await db
        .prepare("SELECT * FROM articles WHERE slug = ? AND published = 1")
        .bind(slug)
        .first<ArticleRow>();
      if (row) {
        const identity = await loadPublicSiteIdentity(env);
        site = identity.name;
        status = 200;
      }
    } catch {
      row = null;
      status = 503;
    }
  }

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

  const backLink = `<a class="ghost-button tool-detail-back" href="/articles">← ${escape(articleText.backToArticles)}</a>`;
  const paragraphs = article
    ? article.content
        .split(/\n{2,}/)
        .map((block) => block.trim())
        .filter(Boolean)
        .slice(0, 80)
        .map((block) => `<p>${escape(block)}</p>`)
        .join("")
    : "";
  const html = article
    ? `<main class="content-page article-detail-page"><article class="article-detail"><div class="article-detail-topbar">${backLink}${displayDate ? `<time>${escape(displayDate)}</time>` : ""}${article.category ? `<span>${escape(article.category)}</span>` : ""}</div><h1>${escape(displayTitle)}</h1>${summary ? `<p class="article-detail-summary">${escape(summary)}</p>` : ""}${article.tags.length ? `<ul class="article-detail-tags">${article.tags.map((tag) => `<li>${escape(tag)}</li>`).join("")}</ul>` : ""}${article.coverImage && /^https?:\/\//i.test(article.coverImage) ? `<figure><img src="${escape(article.coverImage)}" alt="${escape(displayTitle)}" referrerpolicy="no-referrer"></figure>` : ""}<div class="markdown-content">${paragraphs}</div></article></main>`
    : `<main class="content-page article-detail-page">${backLink}<h1>${escape(displayTitle)}</h1></main>`;

  const asset = await env.ASSETS.fetch(new URL("/index.html", request.url));
  if (!asset.ok) {
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }
    });
  }

  const transformed = new HTMLRewriter()
    .on("html", { element: (e) => { e.setAttribute("lang", locale === "zh" ? "zh-CN" : "en"); } })
    .on("title", { element: (e) => { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element: (e) => { e.setAttribute("content", desc); } })
    .on('meta[name="robots"]', { element: (e) => { e.setAttribute("content", article ? "index,follow" : "noindex,nofollow"); } })
    .on("head", {
      element: (e) => {
        e.append(
          `${head}<script type="application/json" id="article-detail-data">${scriptData({ article, status, slug })}</script>`,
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
