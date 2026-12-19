import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledDiscovery = await compileTypescriptModule(
  new URL("../../functions/_public-discovery.ts", import.meta.url),
  {
    importReplacements: {
      "./_shared": `data:text/javascript;base64,${Buffer.from(
        `export const getDatabase = async () => null; export const getSiteSettings = async () => ({ name: "HTools", subtitle: "Directory", iconUrl: "" });`
      ).toString("base64")}`,
      "../shared/effective-tags": `data:text/javascript;base64,${Buffer.from(
        `export const getEffectiveTags = (tags) => tags ?? [];`
      ).toString("base64")}`
    }
  }
);
const compiledRobots = await compileTypescriptModule(
  new URL("../../functions/robots.txt.ts", import.meta.url),
  { importReplacements: { "./_public-discovery": compiledDiscovery.url.href } }
);
const compiledCatalog = await compileTypescriptModule(
  new URL("../../functions/.well-known/api-catalog.ts", import.meta.url),
  { importReplacements: { "../_public-discovery": compiledDiscovery.url.href } }
);
const compiledMiddleware = await compileTypescriptModule(
  new URL("../../functions/_middleware.ts", import.meta.url)
);
const compiledAgentMd = await compileTypescriptModule(
  new URL("../../functions/_agent-markdown.ts", import.meta.url),
  {
    importReplacements: {
      "./_shared": `data:text/javascript;base64,${Buffer.from(
        `export const getDatabase = async () => null; export const toolFromRow = (x) => x; export const articleFromRow = (x) => x;`
      ).toString("base64")}`,
      "./_public-discovery": compiledDiscovery.url.href,
      "../src/article-helpers": `data:text/javascript;base64,${Buffer.from(
        `export const cleanArticleDisplayText = (s) => String(s ?? "").trim(); export const getArticleDisplayTitle = (a) => a.title || "Untitled";`
      ).toString("base64")}`,
      "../shared/tool-detail": `data:text/javascript;base64,${Buffer.from(
        `export const toolPath = (id) => "/tools/" + encodeURIComponent(id); export const toolCategoryPath = (c) => { const v = String(c || "").trim(); if (!v || v.toLowerCase() === "all" || v === "全部") return "/tools"; if (v === "__admin_featured__" || v.toLowerCase() === "featured" || v === "精选") return "/tools/category/featured"; return "/tools/category/" + encodeURIComponent(v); }; export const toolLinks = (t) => t.url ? [{ event: "official_click", url: t.url }] : [];`
      ).toString("base64")}`
    }
  }
);

const [robots, catalog, middleware, agentMd] = await Promise.all([
  import(`${compiledRobots.url.href}?agent=1`),
  import(`${compiledCatalog.url.href}?agent=1`),
  import(`${compiledMiddleware.url.href}?agent=1`),
  import(`${compiledAgentMd.url.href}?agent=1`)
]);

after(async () => {
  await Promise.all([
    compiledDiscovery.cleanup(),
    compiledRobots.cleanup(),
    compiledCatalog.cleanup(),
    compiledMiddleware.cleanup(),
    compiledAgentMd.cleanup()
  ]);
});

test("robots.txt declares Content-Signal, AI crawler rules, and Sitemap", async () => {
  const response = await robots.onRequestGet({
    request: new Request("https://htools.example/robots.txt")
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type") ?? "", /text\/plain/);
  const text = await response.text();
  assert.match(text, /Content-Signal:\s*search=yes,\s*ai-input=yes,\s*ai-train=no/);
  assert.match(text, /User-agent:\s*OAI-SearchBot[\s\S]*?Allow:\s*\//);
  assert.match(text, /User-agent:\s*GPTBot\r?\nDisallow:\s*\//);
  assert.match(text, /User-agent:\s*ClaudeBot\r?\nDisallow:\s*\//);
  assert.match(text, /User-agent:\s*Google-Extended\r?\nDisallow:\s*\//);
  assert.match(text, /Sitemap:\s*https:\/\/htools\.example\/sitemap\.xml/);
});

test("prefersMarkdown honors Accept quality values without affecting browser requests", () => {
  const check = (accept, method = "GET") =>
    agentMd.prefersMarkdown(
      new Request("https://htools.example/", {
        method,
        headers: accept ? { Accept: accept } : {}
      })
    );

  assert.equal(check("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"), false);
  assert.equal(check("*/*"), false);
  assert.equal(check(""), false);
  assert.equal(check("text/markdown"), true);
  assert.equal(check("text/markdown, text/html;q=0.8"), true);
  assert.equal(check("text/markdown;q=0.9, text/html;q=0.9"), true);
  assert.equal(check("text/html, text/markdown;q=0.5"), false);
  assert.equal(check("text/markdown;q=0"), false);
  assert.equal(check("text/markdown", "POST"), false);
  assert.equal(check("text/markdown", "HEAD"), true);
});

test("API Catalog follows RFC 9727 linkset+json structure", async () => {
  const response = await catalog.onRequestGet({
    request: new Request("https://htools.example/.well-known/api-catalog")
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type") ?? "", /application\/linkset\+json/);
  const body = await response.json();
  assert.equal(Array.isArray(body.linkset), true);
  assert.equal(body.linkset[0].anchor, "https://htools.example/api/");
  assert.equal(body.linkset[0]["service-desc"][0].href, "https://htools.example/openapi.json");
  assert.equal(body.linkset[0]["service-doc"][0].href, "https://htools.example/api-docs.md");
});

test("homepage middleware appends RFC 8288 / 9727 Link discovery headers only on root", async () => {
  const home = await middleware.onRequest({
    request: new Request("https://htools.example/"),
    async next() {
      return new Response("ok", { status: 200, headers: { "Content-Type": "text/html" } });
    }
  });
  const link = home.headers.get("Link") ?? "";
  assert.match(link, /<\/\.well-known\/api-catalog>;\s*rel="api-catalog"/);
  assert.match(link, /<\/openapi\.json>;\s*rel="service-desc"/);
  assert.match(link, /<\/api-docs\.md>;\s*rel="service-doc"/);
  assert.match(link, /<\/sitemap\.xml>;\s*rel="describedby"/);

  const admin = await middleware.onRequest({
    request: new Request("https://htools.example/admin"),
    async next() {
      return new Response("ok", { status: 200, headers: { "Content-Type": "text/html" } });
    }
  });
  assert.equal(admin.headers.get("Link"), null);
});
