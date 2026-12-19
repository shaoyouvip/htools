import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const [styles, indexHtml, mainSource, detailSource, appSource, articleRouteSource] = await Promise.all([
  readFile(new URL("../../src/styles.css", import.meta.url), "utf8"),
  readFile(new URL("../../index.html", import.meta.url), "utf8"),
  readFile(new URL("../../src/main.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/components/ArticleDetailContent.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../src/App.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../functions/articles/[[path]].ts", import.meta.url), "utf8")
]);

test("article card title clamps to two lines without leaking a third line through vertical padding", () => {
  const match = styles.match(/[^{}]*\.blog-card-title\s*\{([^}]*)\}/);
  assert.ok(match, "missing .blog-card-title rule");
  const rule = match[1];

  assert.ok(rule.includes("display: -webkit-box;"));
  assert.ok(rule.includes("overflow: hidden;"));
  assert.ok(rule.includes("-webkit-line-clamp: 2;"));
  assert.ok(!rule.includes("padding-block: 11px"));
  assert.ok(!rule.includes("margin-block: -11px"));
});

test("article detail keeps the SSR fallback visible until the markdown chunk is ready", () => {
  assert.ok(detailSource.includes("export function preloadArticleMarkdownContent()"));
  assert.ok(detailSource.includes("activeMarkdownModule?.default ?? LazyMarkdownContent"));
  assert.ok(articleRouteSource.includes('e.setAttribute("data-ssr-article", "true")'));
  assert.ok(indexHtml.includes('document.documentElement.dataset.ssrArticle !== "true"'));
  assert.ok(mainSource.includes('document.getElementById("article-detail-data")'));
  assert.ok(mainSource.includes("preloadArticleMarkdownContent().then(renderApp, renderApp)"));
  assert.ok(mainSource.includes("hydrateRoot(appRoot, <App />)"));
  assert.ok(!mainSource.includes("ARTICLE_PRELOAD_TIMEOUT_MS"));
  assert.ok(!mainSource.includes("Promise.race"));
});

test("article detail cover uses intrinsic aspect ratio with a 16:9 placeholder and no client-side ratio swap", () => {
  const coverRule = styles.match(/\.article-detail-cover\s*\{([^}]*)\}/);
  assert.ok(coverRule, "missing .article-detail-cover rule");
  assert.ok(coverRule[1].includes("aspect-ratio: auto 16 / 9;"));
  assert.ok(detailSource.includes('className="article-detail-cover"'));
  assert.ok(!detailSource.includes("setCoverRatio("));
  assert.ok(!detailSource.includes("style={{ aspectRatio"));
  assert.ok(!appSource.includes("cover-size-cache"));
});

test("list covers paint immediately and keep a fixed latest-cover aspect ratio", () => {
  const blogCoverImgRule = styles.match(
    /:is\(\.articles-page, \.tools-page\) \.blog-cover img\s*\{([^}]*)\}/
  );
  assert.ok(blogCoverImgRule, "missing list .blog-cover img rule");
  assert.ok(!blogCoverImgRule[1].includes("opacity: 0"));
  assert.ok(!blogCoverImgRule[1].includes("transition: opacity"));
  assert.ok(!styles.includes(".blog-cover img.is-loaded"));
  assert.ok(!styles.includes(".tool-meta-avatar-image.is-loaded"));

  const latestCoverRule = styles.match(
    /:is\(\.articles-page, \.tools-page\) \.blog-latest-cover\s*\{([^}]*)\}/
  );
  assert.ok(latestCoverRule, "missing .blog-latest-cover rule");
  assert.ok(latestCoverRule[1].includes("aspect-ratio: 1200 / 630;"));
  assert.ok(!latestCoverRule[1].includes("height: 382px"));

  assert.ok(!appSource.includes("latestCoverRatio"));
  assert.ok(!appSource.includes("latestCoverSize"));
  assert.ok(!appSource.includes("onCoverLoad"));
  assert.ok(!appSource.includes("is-loaded"));
});
