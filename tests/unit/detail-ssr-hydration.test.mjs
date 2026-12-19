import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const [
  ssrSource,
  toolRouteSource,
  articleRouteSource,
  appSource,
  mainSource,
  toolDetailSource,
  toolReleasesSource,
  articleDetailSource,
  indexHtml
] = await Promise.all([
  readFile(new URL("../../functions/_detail-ssr.ts", import.meta.url), "utf8"),
  readFile(new URL("../../functions/tools/[[path]].ts", import.meta.url), "utf8"),
  readFile(new URL("../../functions/articles/[[path]].ts", import.meta.url), "utf8"),
  readFile(new URL("../../src/App.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/main.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/components/ToolDetailContent.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/components/ToolReleases.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/components/ArticleDetailContent.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../index.html", import.meta.url), "utf8")
]);

test("detail pages server-render the same React shell that the client hydrates", () => {
  assert.ok(ssrSource.includes('from "react-dom/server"'));
  assert.ok(ssrSource.includes("renderToString("));
  assert.ok(!ssrSource.includes("renderToStaticMarkup"));
  assert.ok(ssrSource.includes("HomeHeader"));
  assert.ok(ssrSource.includes("HomeFooter"));
  assert.ok(ssrSource.includes("SiteSettingsContext.Provider"));
  assert.ok(ssrSource.includes("ProxySettingsContext.Provider"));
  assert.ok(ssrSource.includes("ToolDetailContent"));
  assert.ok(ssrSource.includes("ArticleDetailContent"));
  assert.ok(ssrSource.includes("MarkdownModule"));
  assert.ok(ssrSource.includes('rel="preload"'));
  assert.ok(ssrSource.includes("htools_locale="));

  assert.ok(toolRouteSource.includes("renderToolDetailPage({"));
  assert.ok(toolRouteSource.includes("resolveDetailLocale(request, url)"));
  assert.ok(toolRouteSource.includes('id="page-bootstrap-data"'));
  assert.ok(toolRouteSource.includes("backHref }"));
  assert.ok(articleRouteSource.includes("renderArticleDetailPage({"));
  assert.ok(articleRouteSource.includes("resolveDetailLocale(request, url)"));
  assert.ok(articleRouteSource.includes('id="page-bootstrap-data"'));
  assert.ok(articleRouteSource.includes("backHref }"));
  assert.ok(articleRouteSource.includes("articleBackHref(request, url.origin)"));
});

test("client boot hydrates SSR detail markup and keeps bootstrap settings stable", () => {
  assert.ok(appSource.includes('document.getElementById("page-bootstrap-data")'));
  assert.ok(appSource.includes("pageBootstrap?.siteSettings ?? readCachedSiteSettings()"));
  assert.ok(appSource.includes("pageBootstrap?.proxySettings ?? readCachedProxySettings()"));
  assert.ok(appSource.includes("initialToolDetailBackHref()"));
  assert.ok(appSource.includes("initialDetail?.backHref ?? articleListReturnHref()"));
  assert.ok(appSource.includes('document.cookie = `htools_locale=${locale};'));
  assert.ok(appSource.includes("export function HomeHeader"));
  assert.ok(appSource.includes("export function HomeFooter"));
  assert.ok(appSource.includes("export { ProxySettingsContext }"));

  assert.ok(mainSource.includes("hydrateRoot(appRoot, <App />)"));
  assert.ok(mainSource.includes("createRoot(appRoot).render(<App />)"));
  assert.ok(mainSource.includes("canHydrateSsr()"));
  assert.ok(mainSource.includes("const hydrate = canHydrateSsr();"));
  assert.ok(mainSource.includes('appRoot.removeAttribute("data-ssr-fallback");'));
  assert.ok(indexHtml.includes('document.documentElement.dataset.ssrTool !== "true"'));
  assert.ok(indexHtml.includes('document.documentElement.dataset.ssrList !== "true"'));

  assert.ok(toolDetailSource.includes("initialDetail?: ToolDetailInitialData"));
  assert.ok(toolDetailSource.includes("useState(() => initialDetail ?? readDetail())"));
  assert.ok(toolDetailSource.includes('typeof location !== "undefined"'));
  assert.ok(toolDetailSource.includes("useState<{ key: string; metadata: GitHubToolMetadata | null } | null>(null)"));
  assert.ok(toolReleasesSource.includes("useState<PublicToolReleases | null>(null)"));
  assert.ok(articleDetailSource.includes("markdownModule?: MarkdownContentModule"));
  assert.ok(articleDetailSource.includes("const activeMarkdownModule = markdownModule ?? markdownContentModule;"));
});
