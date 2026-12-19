import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const appSource = await readFile(
  new URL("../../src/App.tsx", import.meta.url),
  "utf8"
);
const markdownSource = await readFile(
  new URL("../../src/components/MarkdownContent.tsx", import.meta.url),
  "utf8"
);
const articleDetailSource = await readFile(
  new URL("../../src/components/ArticleDetailContent.tsx", import.meta.url),
  "utf8"
);
const siteHelpersSource = await readFile(
  new URL("../../src/site-helpers.ts", import.meta.url),
  "utf8"
);
const utilityMenuSource = await readFile(
  new URL("../../src/components/UtilityMenuControls.tsx", import.meta.url),
  "utf8"
);
const categoryFiltersSource = await readFile(
  new URL("../../src/components/BlogCategoryFilters.tsx", import.meta.url),
  "utf8"
);
const zhMessagesSource = await readFile(
  new URL("../../src/i18n/zh.ts", import.meta.url),
  "utf8"
);
const enMessagesSource = await readFile(
  new URL("../../src/i18n/en.ts", import.meta.url),
  "utf8"
);
const submitPageSource = await readFile(
  new URL("../../src/SubmitPage.tsx", import.meta.url),
  "utf8"
);

test("首页 FAQ 与提交页说明跟随站点名称而不是写死 HTools", () => {
  assert.match(appSource, /<h2>\{t\.home\.faqTitle\}<\/h2>/);
  assert.match(appSource, /\{t\.home\.faqItems\(siteName\)\.map\(/);
  assert.match(submitPageSource, /t\.submitPage\.guideIntroDescription\(siteName\)/);
  assert.match(submitPageSource, /t\.submitPage\.guideReviewDescription\(siteName\)/);
  for (const source of [zhMessagesSource, enMessagesSource]) {
    assert.doesNotMatch(source, /"关于 HTools"|"About HTools"|"HTools 是什么？"|"What is HTools\?"/);
    assert.doesNotMatch(source, /"HTools (?:通过|accepts|first checks)/);
  }
});

test("homepage hero always resolves copy from the active locale", () => {
  assert.match(appSource, /getLocalizedHomeHeroContent\(siteSettings, locale, t\)/);
  assert.match(appSource, /useSiteSettings\(\)/);
  assert.match(appSource, /onLocaleChange=\{onLocaleChange\}/);
  assert.match(utilityMenuSource, /onLocaleChange\(option\.code\)/);
});

test("homepage hero keeps the original secondary action styling with the submit destination", () => {
  assert.match(
    appSource,
    /<PublicGlowAction href="\/tools">[\s\S]*?t\.home\.exploreAll[\s\S]*?<\/PublicGlowAction>/
  );
  assert.match(
    appSource,
    /className="ghost-button hero-ghost" href="\/submit">[\s\S]*?t\.actions\.submitTool[\s\S]*?<\/a>/
  );
  const submitAction = appSource.match(
    /<a className="ghost-button hero-ghost" href="\/submit">([\s\S]*?)<\/a>/
  )?.[1];
  assert.doesNotMatch(submitAction ?? "", /ArrowUpRight/);
});

test("homepage article action uses article-specific wording", () => {
  assert.match(appSource, /<PublicGlowAction href="\/articles">[\s\S]*?t\.home\.moreArticles/);
  assert.doesNotMatch(appSource, /t\.home\.morePosts/);
});

test("public tool cards and article views use the shared category fallback outside the single-line search results", () => {
  assert.doesNotMatch(appSource, /function getToolDisplayTags/);
  assert.equal(
    (appSource.match(/fallbackCategory=\{tool\.category\}/g) ?? []).length,
    0
  );
  const toolMeta = appSource.slice(
    appSource.indexOf("function ToolMeta("),
    appSource.indexOf("function ToolGridCard(")
  );
  assert.match(toolMeta, /<CategoryIcon category=\{tool\.category\}/);
  assert.equal(
    (appSource.match(/fallbackCategory=\{article\.category\}/g) ?? []).length +
      (articleDetailSource.match(/fallbackCategory=\{article\.category\}/g) ?? []).length,
    2
  );
  const articleCard = appSource.slice(
    appSource.indexOf("function ArticleListItem"),
    appSource.indexOf("function ArticleItemSkeleton")
  );
  assert.match(articleCard, /<CategoryIcon[\s\S]*?category=\{article\.category\}/);
  assert.match(
    articleCard,
    /<CompactTagRow fallbackCategory=\{article\.category\} tags=\{article\.tags\} \/>/
  );
  const homePage = appSource.slice(
    appSource.indexOf("function HomePage("),
    appSource.indexOf("function ArticlesPage(")
  );
  assert.doesNotMatch(homePage, /<CompactTagRow/);
});

test("公开文章卡片骨架保留真实内容区并只显示通用细线", () => {
  const skeleton = appSource.slice(
    appSource.indexOf("function ArticleItemSkeleton("),
    appSource.indexOf("function AboutPage(")
  );
  assert.equal(
    (skeleton.match(/className="article-item article-item-skeleton" aria-hidden="true"/g) ?? []).length,
    2
  );
  for (const className of [
    "article-card-foot",
    "article-card-source-copy",
    "article-date",
    "tag-row-shell",
    "tag-row"
  ]) {
    assert.match(skeleton, new RegExp(`className="${className}"`));
  }
  assert.match(skeleton, /<h3><span className="skeleton-shimmer skeleton-line/);
  assert.match(skeleton, /<p>[\s\S]*?<span className="skeleton-shimmer skeleton-line/);
  assert.doesNotMatch(skeleton, /SkeletonLayoutMask|CompactTagRow|placeholder|<img|<button|<a\s/);
  assert.equal((appSource.match(/<ArticleItemSkeleton\b/g) ?? []).length, 1);
  assert.equal((appSource.match(/<ArticleBlogSkeleton\b/g) ?? []).length, 3);
});

test("文章页使用博客式卡片布局（英雄区 + 最新文章 + 三列卡片）", () => {
  const page = appSource.slice(
    appSource.indexOf("function ArticlesPage("),
    appSource.indexOf("function readInitialArticleDetail(")
  );
  for (const className of [
    "blog-hero",
    "blog-latest",
    "blog-latest-label",
    "blog-all-head",
    "blog-grid",
    "blog-card",
    "blog-card-title",
    "blog-card-summary"
  ]) {
    assert.ok(page.includes(className), `ArticlesPage should use ${className}`);
  }
  assert.match(page, /<BlogCategoryFilters\b/);
  assert.match(page, /<BlogMeta\b/);
  assert.match(appSource.slice(appSource.indexOf("function BlogMeta("), appSource.indexOf("function ArticleBlogSkeleton(")), /className="blog-meta"/);
  assert.match(page, /t\.articlesPage\.latestPost/);
  assert.match(page, /t\.articlesPage\.allPosts/);
});

test("工具页使用与文章页一致的卡片布局（英雄区 + 精选工具 + 三列卡片）", () => {
  const page = appSource.slice(
    appSource.indexOf("function CategoryPage("),
    appSource.indexOf("function BlogCover(")
  );
  for (const className of ["blog-hero", "blog-all-head", "blog-grid"]) {
    assert.ok(page.includes(className), `CategoryPage should use ${className}`);
  }
  assert.match(page, /<ToolFeaturedCarousel\b/);
  assert.match(page, /<ToolGridCard\b/);
  assert.match(page, /<BlogCategoryFilters\b/);
  assert.match(page, /<BlogPagination\b/);
  assert.match(page, /t\.toolsPage\.allTools/);

  const carousel = appSource.slice(
    appSource.indexOf("function ToolFeaturedCarousel("),
    appSource.indexOf("function CategoryPage(")
  );
  for (const className of [
    "blog-latest",
    "tools-featured-carousel",
    "tools-featured-track",
    "tools-featured-controls"
  ]) {
    assert.ok(carousel.includes(className), `ToolFeaturedCarousel should use ${className}`);
  }
  assert.match(carousel, /t\.toolsPage\.featuredTool/);
  assert.match(carousel, /translateX/);

  const card = appSource.slice(
    appSource.indexOf("function ToolGridCard("),
    appSource.indexOf("function ToolFeaturedCarousel(")
  );
  for (const className of ["blog-card", "blog-card-title", "blog-card-summary"]) {
    assert.ok(card.includes(className), `ToolGridCard should use ${className}`);
  }
  assert.match(card, /<ToolCover\b/);
  assert.match(card, /<ToolMeta\b/);
  assert.match(card, /<ToolCardTags\b/);

  const toolTags = appSource.slice(
    appSource.indexOf("function ToolCardTags("),
    appSource.indexOf("function ToolMeta(")
  );
  assert.match(toolTags, /className="tools-card-tags"/);
  assert.match(toolTags, /className="tools-card-tag"/);
  assert.match(toolTags, /ResizeObserver/);
  assert.equal((appSource.match(/<ToolFeaturedCarousel\b/g) ?? []).length, 2);
  assert.equal((appSource.match(/<ToolGridCard\b/g) ?? []).length, 2);
});

test("分类胶囊单行滚动并由箭头按钮切换方向（文章页与工具页共用）", () => {
  assert.match(categoryFiltersSource, /className="blog-filters"/);
  assert.match(categoryFiltersSource, /className="blog-filters-track"/);
  assert.match(categoryFiltersSource, /className="blog-filter-arrow"/);
  assert.match(categoryFiltersSource, /scrollBy\(/);
  assert.match(categoryFiltersSource, /setDirection\("left"\)/);
  assert.match(categoryFiltersSource, /setDirection\("right"\)/);
  assert.equal((appSource.match(/<BlogCategoryFilters\b/g) ?? []).length, 2);
});

test("关于和法律页面的加载共用通用正文骨架", () => {
  const skeleton = appSource.slice(
    appSource.indexOf("function AboutContentSkeleton()"),
    appSource.indexOf("function LegalPage(")
  );
  assert.match(skeleton, /return <ArticleBodySkeleton \/>/);
  assert.doesNotMatch(skeleton, /content|\.split\(|SkeletonLayoutMask/);
  assert.equal((appSource.match(/<AboutContentSkeleton \/>/g) ?? []).length, 4);
  assert.doesNotMatch(appSource, /<AboutContentSkeleton content=/);
});

test("locale selection persists globally and markdown controls follow document language", () => {
  assert.match(appSource, /writeLocalStorage\("htools_locale", locale\)/);
  assert.match(markdownSource, /document\.documentElement\.lang/);
  assert.match(markdownSource, /startsWith\("zh"\)/);
});

test("markdown controls accept the active locale directly from each page", () => {
  assert.match(markdownSource, /locale\?: Locale/);
  assert.match(markdownSource, /getMarkdownCodeBlockLabels\(locale\)/);
  assert.match(articleDetailSource, /<MarkdownContent[\s\S]*locale=\{locale\}/);
  assert.match(appSource, /writeLocalStorage\("htools_locale", locale\)/);
});

test("public routes synchronize localized document metadata through one helper", () => {
  assert.match(appSource, /syncDocumentMetadata\(\{/);
  assert.match(appSource, /t\.publicMeta\.aboutDescription/);
  assert.match(appSource, /t\.publicMeta\.privacyDescription/);
  assert.match(appSource, /t\.publicMeta\.termsDescription/);
  assert.doesNotMatch(appSource, /document\.title\s*=/);
  assert.match(siteHelpersSource, /export function syncDocumentMetadata/);
  assert.match(siteHelpersSource, /syncMetadataTag\("name", "description"/);
  assert.match(siteHelpersSource, /syncMetadataTag\("property", "og:title"/);
  assert.match(siteHelpersSource, /syncMetadataTag\("name", "twitter:title"/);
});

test("article detail metadata covers loading, success, and missing states", () => {
  assert.match(
    appSource,
    /if \(isLoading\) \{[\s\S]*t\.articlesPage\.description[\s\S]*if \(article\) \{/
  );
  assert.match(appSource, /description: articleDisplaySummary \|\| t\.articlesPage\.description/);
  assert.match(appSource, /type: "article"/);
  assert.match(appSource, /image: article\.coverImage/);
  assert.match(appSource, /imageAlt: articleDisplayTitle/);
  assert.match(appSource, /articleText\.notFoundDescription/);
});

test("public metadata keeps canonical URLs clean and removes stale share images", () => {
  assert.match(siteHelpersSource, /url\.search = ""/);
  assert.match(siteHelpersSource, /url\.hash = ""/);
  assert.match(siteHelpersSource, /link\[rel="canonical"\]/);
  assert.match(siteHelpersSource, /syncMetadataTag\("property", "og:url", canonicalUrl\)/);
  assert.match(siteHelpersSource, /"summary_large_image" : "summary"/);
  assert.match(siteHelpersSource, /syncMetadataTag\("property", "og:image"/);
  assert.match(siteHelpersSource, /removeMetadataTag\("property", "og:image"\)/);
  assert.match(siteHelpersSource, /removeMetadataTag\("name", "twitter:image"\)/);
});

test("homepage and article detail synchronize one reusable JSON-LD script", () => {
  assert.match(siteHelpersSource, /export function createWebsiteStructuredData/);
  assert.match(siteHelpersSource, /export function createArticleStructuredData/);
  assert.match(siteHelpersSource, /"@type": "WebSite"/);
  assert.match(siteHelpersSource, /"@type": "Article"/);
  assert.match(siteHelpersSource, /data-htools-structured-data/);
  assert.match(siteHelpersSource, /existingScripts\.forEach\(\(script\) => script\.remove\(\)\)/);
  assert.match(siteHelpersSource, /JSON\.stringify\(structuredData\)\.replace/);
  assert.match(appSource, /structuredData:[\s\S]*createWebsiteStructuredData/);
  assert.match(
    appSource,
    /structuredData:[\s\S]*isPreviewDocument[\s\S]*createArticleStructuredData/
  );
  assert.match(
    appSource,
    /publishedAt:[\s\S]*article\.published_at \?\?[\s\S]*article\.publishedAt/
  );
  assert.match(
    appSource,
    /modifiedAt:[\s\S]*article\.updated_at/
  );
});

test("homepage directory preview wires search, developer avatars, cards and all-tools link", () => {
  assert.match(appSource, /<div className="home-preview">/);
  assert.doesNotMatch(appSource, /className="home-preview" aria-hidden/);
  assert.match(appSource, /className="home-preview-search"[\s\S]*?type="button"/);
  assert.match(appSource, /searchOpenRequest=\{previewSearchOpenRequest\}/);
  assert.match(appSource, /if \(!searchOpenRequest\) return;[\s\S]*?openSearch\(\)/);
  assert.match(appSource, /className="home-preview-main-link" href="\/tools#tools-list"/);
  assert.match(appSource, /className="home-preview-card" href=\{toolPath\(tool\.id\)\}/);
  assert.match(appSource, /getPublicToolRepo\(tool\.url\)/);
  assert.match(appSource, /createToolSiteIconPath\(tool\.url\)/);
  assert.match(appSource, /className=\{`home-preview-card-avatar\$\{showAvatar \? " has-image" : ""\}`\}/);
  assert.match(appSource, /getCategoryLabel\("All", t\)[\s\S]*?previewCategories\.map/);
  assert.doesNotMatch(appSource, /<a[^>]*className="home-preview-side-item"/);
});
