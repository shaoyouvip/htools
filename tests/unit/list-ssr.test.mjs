import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const [
  listSsrSource,
  toolRouteSource,
  articleRouteSource,
  appSource,
  mainSource,
  indexHtml
] = await Promise.all([
  readFile(new URL("../../functions/_list-ssr.ts", import.meta.url), "utf8"),
  readFile(new URL("../../functions/tools/[[path]].ts", import.meta.url), "utf8"),
  readFile(new URL("../../functions/articles/[[path]].ts", import.meta.url), "utf8"),
  readFile(new URL("../../src/App.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/main.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../index.html", import.meta.url), "utf8")
]);

test("list pages server-render the same React components that the client hydrates", () => {
  assert.ok(listSsrSource.includes('from "react-dom/server"'));
  assert.ok(listSsrSource.includes("renderToString("));
  assert.ok(!listSsrSource.includes("renderToStaticMarkup"));
  assert.ok(listSsrSource.includes("CategoryPage"));
  assert.ok(listSsrSource.includes("ArticlesPage"));
  assert.ok(listSsrSource.includes("SiteSettingsContext.Provider"));
  assert.ok(listSsrSource.includes("ProxySettingsContext.Provider"));
  assert.ok(listSsrSource.includes("loadToolsListBootstrap"));
  assert.ok(listSsrSource.includes("loadArticlesListBootstrap"));
  assert.ok(listSsrSource.includes("showFeaturedCard"));
  assert.ok(listSsrSource.includes("showLatestCard"));

  assert.ok(appSource.includes("export function CategoryPage"));
  assert.ok(appSource.includes("export function ArticlesPage"));
  assert.ok(appSource.includes("export function parseToolsListPath"));
  assert.ok(appSource.includes("export function parseArticlesListPath"));
  assert.ok(appSource.includes("export type ToolsListBootstrap"));
  assert.ok(appSource.includes("export type ArticlesListBootstrap"));
  assert.ok(appSource.includes("pageBootstrap?.toolsList ?? readToolsListCacheForLocation()"));
  assert.ok(appSource.includes("pageBootstrap?.articlesList ?? readArticlesListCacheForLocation()"));
  assert.ok(appSource.includes("htools_tools_featured_card"));
  assert.ok(appSource.includes("htools_articles_latest_card"));

  assert.ok(toolRouteSource.includes("loadToolsListBootstrap({"));
  assert.ok(toolRouteSource.includes("renderToolsListPage({"));
  assert.ok(toolRouteSource.includes('id="page-bootstrap-data"'));
  assert.ok(toolRouteSource.includes("toolsList: bootstrap"));
  assert.ok(toolRouteSource.includes('setAttribute("data-ssr-list", "true")'));
  assert.ok(toolRouteSource.includes("TOOLS_LIST_TAG_FIT_SCRIPT"));
  assert.ok(toolRouteSource.includes("<script>${TOOLS_LIST_TAG_FIT_SCRIPT}</script>"));
  assert.ok(articleRouteSource.includes("loadArticlesListBootstrap({"));
  assert.ok(articleRouteSource.includes("renderArticlesListPage({"));
  assert.ok(articleRouteSource.includes("articlesList: bootstrap"));
  assert.ok(articleRouteSource.includes('setAttribute("data-ssr-list", "true")'));

  assert.ok(mainSource.includes("bootstrap.toolsList"));
  assert.ok(mainSource.includes("bootstrap.articlesList"));
  assert.ok(indexHtml.includes('document.documentElement.dataset.ssrList !== "true"'));
});

test("article category SSR totals match the active category count used by the client", () => {
  assert.match(
    listSsrSource,
    /const totalArticleCount = isAllCategoryValue\(bootstrap\.category\)\s*\?\s*Object\.values\(bootstrap\.categoryCounts\)\.reduce\([\s\S]*?\)\s*:\s*Number\(bootstrap\.categoryCounts\[bootstrap\.category\] \?\? 0\);/
  );
});

test("proxy settings are cached before first paint so list images keep one URL", () => {
  assert.ok(appSource.includes('const PROXY_SETTINGS_CACHE_KEY = "htools_proxy_settings_cache"'));
  assert.ok(appSource.includes("function readCachedProxySettings()"));
  assert.ok(appSource.includes("function writeCachedProxySettings("));
  assert.ok(appSource.includes("pageBootstrap?.proxySettings ?? readCachedProxySettings()"));
  assert.ok(appSource.includes("writeCachedProxySettings(normalized)"));
  assert.ok(appSource.includes("if (!cachedProxySettings)"));
});

test("tool card tags are fitted before first paint and keep the same state after hydration", () => {
  assert.ok(listSsrSource.includes("export const TOOLS_LIST_TAG_FIT_SCRIPT"));
  assert.ok(listSsrSource.includes(".tools-card-tags"));
  assert.ok(listSsrSource.includes("getBoundingClientRect().right"));
  assert.ok(listSsrSource.includes("visibility='hidden'"));
  assert.ok(listSsrSource.includes("MutationObserver"));
  assert.ok(appSource.includes("function readToolCardTagsVisibleCount("));
  assert.ok(appSource.includes("data-tool-tags={toolId}"));
  assert.ok(appSource.includes("<ToolCardTags tags={tool.tags} toolId={tool.id} />"));
  assert.ok(appSource.includes("readToolCardTagsVisibleCount(toolId, tags.length)"));
  assert.ok(appSource.includes('child.style.visibility !== "hidden"'));
});
