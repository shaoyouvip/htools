import type { Env } from "./_shared";
import { createPublicUrl, loadPublicSiteIdentity } from "./_public-discovery";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await loadPublicSiteIdentity(env);
  const url = (path: string) => createPublicUrl(request.url, path);

  const markdown = [
    `# ${identity.name} Public API Documentation`,
    "",
    identity.subtitle || "Curated open-source tools and articles directory.",
    "",
    "All public endpoints below are read-only and do not require authentication.",
    "",
    "## Discovery",
    "",
    `- API Catalog (RFC 9727): ${url("/.well-known/api-catalog")}`,
    `- OpenAPI 3.1 Spec: ${url("/openapi.json")}`,
    `- Sitemap: ${url("/sitemap.xml")}`,
    `- RSS 2.0 Feed: ${url("/rss.xml")}`,
    `- JSON Feed: ${url("/rss.json")}`,
    "",
    "## Markdown Content Negotiation",
    "",
    "Send `Accept: text/markdown` to `/`, `/tools`, `/tools/:id`, `/tools/category/:category`, `/tools/page/:page`, `/tools/category/:category/page/:page`, `/articles`, `/articles/:slug`, `/articles/category/:category`, `/articles/page/:page`, or `/articles/category/:category/page/:page` to receive clean Markdown directly.",
    "",
    "## Public Read-Only Endpoints",
    "",
    "- `GET /api/tools` — Paginated tool list (`category`, `featured=1`, `limit`, `page`, `cursor`; `cursor` and `page` are mutually exclusive, `cursor` is recommended for stable paging)",
    "- `GET /api/tools/search?q=<keyword>` — Search listed tools",
    "- `GET /api/tools/:id/repo` — Cached GitHub repository metadata for a listed tool",
    "- `GET /api/tools/:id/releases` — Cached GitHub releases for a listed tool",
    "- `GET /api/tools/:id/readme` — Cached GitHub README for a listed tool",
    "- `GET /api/articles` — Paginated published articles (`category`, `limit`, `page`, `offset`, `cursor`; `cursor` is mutually exclusive with `page` and `offset`, `cursor` is recommended for stable paging)",
    "- `GET /api/articles/:slug` — Single published article with Markdown content",
    "- `GET /api/articles/search?q=<keyword>` — Search published articles",
    "- `GET /api/categories` — Public tool and article categories",
    "- `GET /api/htools.json` — Public tool subscription source (when enabled)",
    ""
  ].join("\n");

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
};
