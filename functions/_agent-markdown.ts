import {
  articleFromRow,
  getDatabase,
  toolFromRow,
  type ArticleRow,
  type Env,
  type ToolRow
} from "./_shared";
import {
  createPublicArticleMetadata,
  createPublicUrl,
  loadPublicSiteIdentity
} from "./_public-discovery";
import { cleanArticleDisplayText, getArticleDisplayTitle } from "../src/article-helpers";
import { toolCategoryPath, toolLinks, toolPath, type RelatedToolSummary } from "../shared/tool-detail";

const CONTENT_SIGNAL_HEADER = "search=yes, ai-input=yes, ai-train=no";

function parseAcceptQuality(acceptHeader: string, targetType: string): number {
  const parts = acceptHeader.split(",");
  let best = -1;
  for (const rawPart of parts) {
    const [rawRange, ...params] = rawPart.split(";").map((segment) => segment.trim());
    if (!rawRange) continue;
    const range = rawRange.toLowerCase();
    if (range !== targetType) continue;
    let q = 1;
    for (const param of params) {
      const match = /^q\s*=\s*([0-9.]+)$/i.exec(param);
      if (match) {
        const parsed = Number(match[1]);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) q = parsed;
      }
    }
    if (q > best) best = q;
  }
  return best;
}

export function prefersMarkdown(request: Request): boolean {
  if (!["GET", "HEAD"].includes(request.method)) return false;
  const accept = request.headers.get("Accept") ?? "";
  if (!accept || !/text\/markdown/i.test(accept)) return false;
  const mdQ = parseAcceptQuality(accept, "text/markdown");
  if (mdQ <= 0) return false;
  const htmlQ = parseAcceptQuality(accept, "text/html");
  return htmlQ < 0 || mdQ >= htmlQ;
}

export function appendVaryHeader(headers: Headers, value: string) {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", value);
    return;
  }
  const items = existing.split(",").map((item) => item.trim().toLowerCase());
  if (!items.includes(value.toLowerCase())) {
    headers.set("Vary", `${existing}, ${value}`);
  }
}

export function markdownResponse(
  request: Request,
  markdown: string,
  options: {
    status?: number;
    cacheControl?: string;
    robots?: string;
    canonical?: string;
  } = {}
): Response {
  const status = options.status ?? 200;
  const headers = new Headers({
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": options.cacheControl ?? (status === 200 ? "public, max-age=300" : "no-store"),
    Vary: "Accept",
    "Content-Signal": CONTENT_SIGNAL_HEADER
  });
  if (options.robots) {
    headers.set("X-Robots-Tag", options.robots);
  }
  if (options.canonical) {
    headers.set("Link", `<${options.canonical}>; rel="canonical"`);
  }
  return new Response(request.method === "HEAD" ? null : markdown, { status, headers });
}

export async function renderHomeMarkdown(request: Request, env: Env): Promise<string> {
  const identity = await loadPublicSiteIdentity(env);
  const siteUrl = createPublicUrl(request.url, "/");
  let tools: ReturnType<typeof toolFromRow>[] = [];
  let articles: ReturnType<typeof articleFromRow>[] = [];

  try {
    const db = await getDatabase(env);
    const [toolRows, articleRows] = await Promise.all([
      db.prepare("SELECT * FROM tools ORDER BY created_at DESC, id DESC LIMIT 8").all<ToolRow>(),
      db
        .prepare(
          `SELECT * FROM articles
           WHERE published = 1
           ORDER BY COALESCE(published_at, created_at) DESC, id DESC
           LIMIT 4`
        )
        .all<ArticleRow>()
    ]);
    tools = toolRows.results.map(toolFromRow);
    articles = articleRows.results.map(articleFromRow);
  } catch {
    // 数据库未就绪时仍返回基础站点说明与导航链接。
  }

  const lines: string[] = [
    `# ${identity.name}`,
    "",
    identity.subtitle || "Curated open-source tools and articles directory.",
    "",
    `- Home: ${siteUrl}`,
    `- Tools directory: ${createPublicUrl(request.url, "/tools")}`,
    `- Articles: ${createPublicUrl(request.url, "/articles")}`,
    `- API Catalog: ${createPublicUrl(request.url, "/.well-known/api-catalog")}`,
    `- OpenAPI: ${createPublicUrl(request.url, "/openapi.json")}`,
    `- Sitemap: ${createPublicUrl(request.url, "/sitemap.xml")}`,
    `- RSS: ${createPublicUrl(request.url, "/rss.xml")}`
  ];

  if (tools.length) {
    lines.push("", "## Latest Tools", "");
    for (const tool of tools) {
      const detailUrl = createPublicUrl(request.url, toolPath(tool.id));
      lines.push(`- [${tool.name}](${detailUrl}) (${tool.category}): ${tool.description}`);
    }
  }

  if (articles.length) {
    lines.push("", "## Latest Articles", "");
    for (const article of articles) {
      const meta = createPublicArticleMetadata(request.url, {
        slug: article.slug,
        cover_image: article.coverImage,
        published_at: article.published_at ?? article.publishedAt ?? null,
        updated_at: article.updated_at ?? "",
        created_at: article.created_at ?? ""
      });
      const title = getArticleDisplayTitle(article);
      const summary = cleanArticleDisplayText(article.summary);
      lines.push(`- [${title}](${meta.url})${summary ? `: ${summary}` : ""}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export async function renderToolsListMarkdown(
  request: Request,
  env: Env,
  categoryOverride?: string
): Promise<string> {
  const rawCategory = (categoryOverride ?? "").trim().slice(0, 48);
  const normalizedCategory = rawCategory.toLowerCase();
  const featured =
    normalizedCategory === "featured" ||
    rawCategory === "精选";
  const all = normalizedCategory === "all" || rawCategory === "全部";
  const category = featured || all ? "" : rawCategory;
  const identity = await loadPublicSiteIdentity(env);
  let tools: ReturnType<typeof toolFromRow>[] = [];

  try {
    const db = await getDatabase(env);
    const query = featured
      ? db.prepare("SELECT * FROM tools WHERE featured = 1 ORDER BY created_at DESC, id DESC LIMIT 50").all<ToolRow>()
      : category
        ? db.prepare("SELECT * FROM tools WHERE category = ? ORDER BY created_at DESC, id DESC LIMIT 50").bind(category).all<ToolRow>()
        : db.prepare("SELECT * FROM tools ORDER BY created_at DESC, id DESC LIMIT 50").all<ToolRow>();
    tools = (await query).results.map(toolFromRow);
  } catch {
    tools = [];
  }

  const heading = category
    ? `${identity.name} · ${category}`
    : featured
      ? `${identity.name} · Featured Tools`
      : `${identity.name} · Tools`;
  const lines: string[] = [
    `# ${heading}`,
    "",
    `- Directory URL: ${createPublicUrl(request.url, featured ? toolCategoryPath("featured") : category ? toolCategoryPath(category) : "/tools")}`,
    `- JSON API: ${createPublicUrl(request.url, "/api/tools")}`,
    `- Count shown: ${tools.length}`,
    ""
  ];

  for (const tool of tools) {
    const detailUrl = createPublicUrl(request.url, toolPath(tool.id));
    const tags = tool.tags.length ? ` [${tool.tags.join(", ")}]` : "";
    lines.push(`- [${tool.name}](${detailUrl}) (${tool.category})${tags}: ${tool.description}`);
  }

  return `${lines.join("\n")}\n`;
}

export async function renderArticlesListMarkdown(
  request: Request,
  env: Env,
  categoryOverride?: string
): Promise<string> {
  const rawCategory = (categoryOverride ?? "").trim().slice(0, 48);
  const normalizedCategory = rawCategory.toLowerCase();
  const category =
    normalizedCategory === "all" || rawCategory === "全部" ? "" : rawCategory;
  const identity = await loadPublicSiteIdentity(env);
  let articles: ReturnType<typeof articleFromRow>[] = [];

  try {
    const db = await getDatabase(env);
    const query = category
      ? db
          .prepare(
            `SELECT * FROM articles
             WHERE published = 1 AND category = ?
             ORDER BY COALESCE(published_at, created_at) DESC, id DESC
             LIMIT 30`
          )
          .bind(category)
          .all<ArticleRow>()
      : db
          .prepare(
            `SELECT * FROM articles
             WHERE published = 1
             ORDER BY COALESCE(published_at, created_at) DESC, id DESC
             LIMIT 30`
          )
          .all<ArticleRow>();
    articles = (await query).results.map(articleFromRow);
  } catch {
    articles = [];
  }

  const lines: string[] = [
    `# ${identity.name} · ${category ? `Articles (${category})` : "Articles"}`,
    "",
    `- Articles URL: ${createPublicUrl(request.url, category ? `/articles/category/${encodeURIComponent(category)}` : "/articles")}`,
    `- JSON API: ${createPublicUrl(request.url, "/api/articles")}`,
    `- Count shown: ${articles.length}`,
    ""
  ];

  for (const article of articles) {
    const meta = createPublicArticleMetadata(request.url, {
      slug: article.slug,
      cover_image: article.coverImage,
      published_at: article.published_at ?? article.publishedAt ?? null,
      updated_at: article.updated_at ?? "",
      created_at: article.created_at ?? ""
    });
    const title = getArticleDisplayTitle(article);
    const summary = cleanArticleDisplayText(article.summary);
    lines.push(`- [${title}](${meta.url})${article.category ? ` (${article.category})` : ""}${summary ? `: ${summary}` : ""}`);
  }

  return `${lines.join("\n")}\n`;
}

export function renderToolDetailMarkdown(params: {
  requestUrl: string;
  site: string;
  tool: ReturnType<typeof toolFromRow>;
  canonical: string;
  created: string;
  updated: string;
  relatedTools: RelatedToolSummary[];
}): string {
  const { requestUrl, site, tool, canonical, created, updated, relatedTools } = params;
  const links = toolLinks(tool);
  const lines: string[] = [
    `# ${tool.name}`,
    "",
    tool.description,
    "",
    `- Site: ${site}`,
    `- Canonical: ${canonical}`,
    `- Category: ${tool.category} (${createPublicUrl(requestUrl, toolCategoryPath(tool.category))})`
  ];

  if (tool.tags.length) lines.push(`- Tags: ${tool.tags.join(", ")}`);
  if (tool.githubLanguage) lines.push(`- Language: ${tool.githubLanguage}`);
  if (tool.githubLicense) lines.push(`- License: ${tool.githubLicense}`);
  if (created) lines.push(`- First listed (UTC+8): ${created}`);
  if (updated) lines.push(`- Last updated (UTC+8): ${updated}`);

  if (links.length) {
    lines.push("", "## Links", "");
    for (const link of links) {
      const label =
        link.event === "github_click"
          ? "GitHub Repository"
          : link.event === "demo_click"
            ? "Live Demo"
            : "Official Website";
      lines.push(`- ${label}: ${link.url}`);
    }
  }

  if (relatedTools.length) {
    lines.push("", "## Related Tools", "");
    for (const item of relatedTools) {
      lines.push(`- [${item.name}](${createPublicUrl(requestUrl, toolPath(item.id))}): ${item.description}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function renderArticleDetailMarkdown(params: {
  site: string;
  title: string;
  summary: string;
  canonical: string;
  category: string;
  tags: string[];
  publishedDate: string;
  content: string;
}): string {
  const { site, title, summary, canonical, category, tags, publishedDate, content } = params;
  const lines: string[] = [
    `# ${title}`,
    "",
    `- Site: ${site}`,
    `- Canonical: ${canonical}`
  ];
  if (publishedDate) lines.push(`- Published (UTC+8): ${publishedDate}`);
  if (category) lines.push(`- Category: ${category}`);
  if (tags.length) lines.push(`- Tags: ${tags.join(", ")}`);
  if (summary) lines.push("", `> ${summary}`);
  lines.push("", content.trim());
  return `${lines.join("\n")}\n`;
}
