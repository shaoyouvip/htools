import type { Env } from "./_shared";
import { createPublicUrl, getPublicSiteUrl, loadPublicSiteIdentity } from "./_public-discovery";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const identity = await loadPublicSiteIdentity(env);
  const siteUrl = getPublicSiteUrl(request.url).replace(/\/$/, "");
  const spec = {
    openapi: "3.1.0",
    info: {
      title: `${identity.name} Public Read-Only API`,
      version: "1.0.0",
      description:
        identity.subtitle ||
        "Public read-only endpoints for discovering curated tools, categories, articles, and feeds."
    },
    servers: [{ url: siteUrl }],
    paths: {
      "/api/tools": {
        get: {
          summary: "List public tools",
          parameters: [
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "featured", in: "query", schema: { type: "string", enum: ["1"] } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50 } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1 }, description: "Page number (clamped to 2001). Cannot be combined with cursor." },
            { name: "cursor", in: "query", schema: { type: "string" }, description: "Opaque cursor from nextCursor. Recommended for stable pagination. Cannot be combined with page." }
          ],
          responses: {
            "200": { description: "Paginated tool list" }
          }
        }
      },
      "/api/tools/search": {
        get: {
          summary: "Search public tools",
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string" } }
          ],
          responses: {
            "200": { description: "Matching tools" }
          }
        }
      },
      "/api/tools/{id}/repo": {
        get: {
          summary: "Get cached GitHub repository metadata for a listed tool",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": { description: "Repository metadata" },
            "404": { description: "Tool or GitHub repository not found" }
          }
        }
      },
      "/api/tools/{id}/releases": {
        get: {
          summary: "Get cached GitHub releases for a listed tool",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": { description: "Recent public releases" },
            "404": { description: "Tool or GitHub repository not found" }
          }
        }
      },
      "/api/tools/{id}/readme": {
        get: {
          summary: "Get cached GitHub README for a listed tool",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": { description: "Markdown README payload" },
            "404": { description: "Tool or README not found" }
          }
        }
      },
      "/api/articles": {
        get: {
          summary: "List published articles",
          parameters: [
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50 } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1 }, description: "Page number (clamped to 2001). Cannot be combined with cursor." },
            { name: "offset", in: "query", schema: { type: "integer", minimum: 0, maximum: 100000 }, description: "Zero-based offset. Cannot be combined with cursor." },
            { name: "cursor", in: "query", schema: { type: "string" }, description: "Opaque cursor from nextCursor. Recommended for stable pagination. Cannot be combined with page or offset." }
          ],
          responses: {
            "200": { description: "Paginated article summaries" }
          }
        }
      },
      "/api/articles/{slug}": {
        get: {
          summary: "Get a published article by slug",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            "200": { description: "Published article with Markdown content" },
            "404": { description: "Article not found" }
          }
        }
      },
      "/api/articles/search": {
        get: {
          summary: "Search published articles",
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string" } }
          ],
          responses: {
            "200": { description: "Matching article summaries" }
          }
        }
      },
      "/api/categories": {
        get: {
          summary: "List public tool and article categories",
          responses: {
            "200": { description: "Category lists and icon settings" }
          }
        }
      },
      "/api/htools.json": {
        get: {
          summary: "Public tool subscription source JSON",
          responses: {
            "200": { description: "Public tools feed when enabled" },
            "404": { description: "Public source feed is disabled" }
          }
        }
      }
    },
    externalDocs: {
      description: "Markdown API documentation",
      url: createPublicUrl(request.url, "/api-docs.md")
    }
  };

  return new Response(JSON.stringify(spec, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/openapi+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
};
