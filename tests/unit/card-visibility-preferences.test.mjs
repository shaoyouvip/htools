import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const appSource = await readFile(new URL("../../src/App.tsx", import.meta.url), "utf8");
const stylesSource = await readFile(new URL("../../src/styles.css", import.meta.url), "utf8");
const zhSource = await readFile(new URL("../../src/i18n/zh.ts", import.meta.url), "utf8");
const enSource = await readFile(new URL("../../src/i18n/en.ts", import.meta.url), "utf8");
const typeSource = await readFile(new URL("../../src/i18n/type.ts", import.meta.url), "utf8");

test("列表卡片开关使用独立的本地存储键并默认开启", () => {
  assert.match(appSource, /TOOLS_FEATURED_CARD_STORAGE_KEY = "htools_tools_featured_card"/);
  assert.match(appSource, /ARTICLES_LATEST_CARD_STORAGE_KEY = "htools_articles_latest_card"/);
  assert.match(
    appSource,
    /readLocalStorage\(TOOLS_FEATURED_CARD_STORAGE_KEY\) !== "0"/
  );
  assert.match(
    appSource,
    /readLocalStorage\(ARTICLES_LATEST_CARD_STORAGE_KEY\) !== "0"/
  );
  assert.match(
    appSource,
    /writeLocalStorage\(TOOLS_FEATURED_CARD_STORAGE_KEY, visible \? "1" : "0"\)/
  );
  assert.match(
    appSource,
    /writeLocalStorage\(ARTICLES_LATEST_CARD_STORAGE_KEY, visible \? "1" : "0"\)/
  );
});

test("工具页精选卡片在开关开启时始终展示，排除精选分类与第二页起", () => {
  const page = appSource.slice(
    appSource.indexOf("function CategoryPage("),
    appSource.indexOf("function BlogCover(")
  );
  assert.match(
    page,
    /const showFeaturedCarousel =\s*showFeaturedCard &&\s*currentPage === 1 &&\s*!isFeaturedCategory &&\s*!isLoading &&\s*hasFeaturedTools &&\s*featuredTools\.length > 0;/
  );
  assert.match(page, /const showFeaturedCardToggle = hasFeaturedTools;/);
  assert.match(page, /const featuredCardToggleVisible = hasFeaturedTools && !isFeaturedCategory;/);
  assert.match(page, /<CardVisibilitySwitch\b/);
  assert.match(page, /placeholder=\{!featuredCardToggleVisible\}/);
  assert.match(appSource, /role="switch"/);
  assert.match(appSource, /aria-checked=\{checked\}/);
  assert.match(appSource, /is-placeholder/);
  assert.match(stylesSource, /\.blog-card-switch\.is-placeholder\s*\{[^}]*visibility: hidden;/);

  const featuredEffect = appSource.slice(
    appSource.indexOf("const featured = isCategoryRoute && isFeaturedCategoryValue(activeCategory);"),
    appSource.indexOf("useEffect(() => {\n    if (!shouldLoadPublicArticles)")
  );
  assert.match(featuredEffect, /toolPage === 1 && showToolsFeaturedCard/);
  assert.match(featuredEffect, /featuredToolsLoadedRef\.current/);
  assert.match(featuredEffect, /featured: true/);
  assert.doesNotMatch(appSource, /if \(!isAllCategoryValue\(normalized\)\) setFeaturedTools\(\[\]\)/);
  assert.doesNotMatch(appSource, /if \(!isAllCategoryValue\(nextCategory\)\) setFeaturedTools\(\[\]\)/);
});

test("文章页最新文章卡片开关关闭时回到网格第一张并重算分页", () => {
  const page = appSource.slice(
    appSource.indexOf("function ArticlesPage("),
    appSource.indexOf("function readInitialArticleDetail(")
  );
  assert.match(
    page,
    /Math\.max\(totalArticleCount - \(showLatestCard \? ARTICLES_FEATURED_EXTRA : 0\), 0\)/
  );
  assert.match(
    page,
    /showLatestCard && currentPage === 1 && isAllCategory && !isLoading && articles\.length > 0/
  );
  assert.match(page, /<CardVisibilitySwitch\b/);
  assert.match(page, /const showLatestCardToggle = totalArticleCount > 0;/);
  assert.match(page, /const latestCardToggleVisible = isAllCategory && totalArticleCount > 0;/);
  assert.match(page, /placeholder=\{!latestCardToggleVisible\}/);
  assert.match(page, /t\.articlesPage\.showLatestCard/);
  assert.match(
    appSource,
    /const showFeaturedLatest =\s*isAllCategoryValue\(activeArticleCategory\) && showArticlesLatestCard;/
  );
  assert.match(appSource, /latestCard: showFeaturedLatest/);
  assert.match(appSource, /latestCard: Boolean\(parsed\.latestCard\)/);
});

test("中英文均提供卡片开关文案", () => {
  assert.match(zhSource, /showLatestCard: "文章卡片"/);
  assert.match(zhSource, /showFeaturedCard: "精选卡片"/);
  assert.match(enSource, /showLatestCard: "Latest post card"/);
  assert.match(enSource, /showFeaturedCard: "Featured card"/);
  assert.match(typeSource, /showLatestCard: string;/);
  assert.match(typeSource, /showFeaturedCard: string;/);
});

test("卡片开关位于标题行上方，且不影响分类筛选条布局", () => {
  assert.match(appSource, /<div className="blog-all-toolbar">\s*<CardVisibilitySwitch/);
  assert.match(stylesSource, /\.blog-all-toolbar\s*\{[^}]*flex: 0 0 100%;[^}]*justify-content: flex-end;/);
  const mobile = stylesSource.slice(stylesSource.indexOf("@media (max-width: 640px)"));
  assert.match(mobile, /\.blog-all-toolbar\s*\{[^}]*display: contents;/);
});

test("卡片开关样式支持亮暗主题、键盘焦点与移动端换行", () => {
  assert.match(stylesSource, /\.blog-card-switch:focus-visible\s*\{[^}]*outline: 2px solid var\(--text\)/);
  assert.match(stylesSource, /\.blog-card-switch\.is-on \.blog-card-switch-track\s*\{[^}]*background: var\(--blog-pagination-active\)/);
  const mobile = stylesSource.slice(stylesSource.indexOf("@media (max-width: 640px)"));
  assert.match(mobile, /\.blog-card-switch\s*\{[^}]*order: 2;/);
  assert.match(mobile, /\.blog-filters\s*\{[^}]*order: 3;/);
});
