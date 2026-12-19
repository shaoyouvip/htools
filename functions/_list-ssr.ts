import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import {
  ARTICLES_FEATURED_EXTRA,
  ARTICLES_PAGE_SIZE,
  ArticlesPage,
  CATEGORY_PAGE_SIZE,
  CategoryPage,
  ProxySettingsContext,
  parseArticlesListPath,
  parseToolsListPath,
  type ArticlesListBootstrap,
  type ToolsListBootstrap
} from "../src/App";
import { SiteSettingsContext } from "../src/shared-ui";
import { ToastContext } from "../src/toast-context";
import { translations, type Locale, type Messages } from "../src/i18n";
import {
  ADMIN_FEATURED_CATEGORY,
  isAllCategoryValue,
  isFeaturedCategoryValue,
  sortCategoriesBySettings
} from "../src/admin-helpers";
import type { ProxySettings, SiteSettings, Tool } from "../src/types";
import {
  articleSummaryFromRow,
  getAdminCategorySettings,
  getDatabase,
  toolFromRow,
  type ArticleSummaryRow,
  type Env,
  type ToolRow
} from "./_shared";
import { getCategoryIconSettings } from "./_category-icons";

const noop = () => undefined;

// 工具列表 SSR 在卡片解析过程中逐批隐藏放不下的标签，赶在首帧绘制前完成，避免先露出半截再被客户端隐藏。
export const TOOLS_LIST_TAG_FIT_SCRIPT =
  "(function(){function fit(){var tracks=document.querySelectorAll('.tools-card-tags');for(var i=0;i<tracks.length;i++){var track=tracks[i];var right=track.getBoundingClientRect().right;var overflow=false;for(var j=0;j<track.children.length;j++){var tag=track.children[j];if(!overflow&&tag.getBoundingClientRect().right>right+0.5)overflow=true;if(overflow&&j>0)tag.style.visibility='hidden';}}}if(typeof MutationObserver==='undefined'){fit();return;}var observer=new MutationObserver(function(){var root=document.getElementById('root');if(root&&!root.hasAttribute('data-ssr-fallback')){observer.disconnect();return;}fit();});observer.observe(document.documentElement,{childList:true,subtree:true});fit();})();";

type ToolCountRow = {
  category: string;
  total: number;
  featured_total: number;
};

type ArticleCountRow = {
  category: string;
  total: number;
};

function readToggleCookie(request: Request, name: string) {
  const cookie = request.headers.get("Cookie") || "";
  const match = new RegExp(`(?:^|;\\s*)${name}=(0|1)(?:;|$)`).exec(cookie);
  if (!match) return true;
  return match[1] !== "0";
}

function toolCategories(
  categoryCounts: Record<string, number>,
  featuredTotal: number,
  settings: ToolsListBootstrap["settings"],
  t: Messages
) {
  const names = sortCategoriesBySettings(
    Object.keys(categoryCounts).filter((category) => Number(categoryCounts[category] ?? 0) > 0),
    settings.tools,
    t
  );
  return featuredTotal > 0
    ? [ADMIN_FEATURED_CATEGORY, "All", ...names]
    : ["All", ...names];
}

function articleCategories(
  categoryCounts: Record<string, number>,
  settings: ArticlesListBootstrap["settings"],
  t: Messages
) {
  const names = sortCategoriesBySettings(
    Object.keys(categoryCounts).filter((category) => Number(categoryCounts[category] ?? 0) > 0),
    settings.articles,
    t
  );
  return ["All", ...names];
}

export async function loadToolsListBootstrap({
  env,
  pathname,
  request
}: {
  env: Env;
  pathname: string;
  request: Request;
}): Promise<ToolsListBootstrap | null> {
  const parsed = parseToolsListPath(pathname);
  if (!parsed) return null;
  const { category, page } = parsed;
  const db = await getDatabase(env);
  const isFeatured = isFeaturedCategoryValue(category);
  const isAll = isAllCategoryValue(category);
  const conditions: string[] = [];
  const params: Array<string | number> = [];
  if (isFeatured) {
    conditions.push("featured = 1");
  } else if (!isAll) {
    conditions.push("category = ?");
    params.push(category);
  }
  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const offset = (page - 1) * CATEGORY_PAGE_SIZE;
  const [result, countResult, settings, icons] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM tools
         ${whereClause}
         ORDER BY created_at DESC, id DESC
         LIMIT ?${page > 1 ? " OFFSET ?" : ""}`
      )
      .bind(...params, CATEGORY_PAGE_SIZE + 1, ...(page > 1 ? [offset] : []))
      .all<ToolRow>(),
    db
      .prepare(
        `SELECT category, COUNT(*) AS total,
                SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END) AS featured_total
         FROM tools
         GROUP BY category`
      )
      .all<ToolCountRow>(),
    getAdminCategorySettings(env),
    getCategoryIconSettings(env)
  ]);
  const rows = result.results ?? [];
  const hasMore = rows.length > CATEGORY_PAGE_SIZE;
  const items = rows.slice(0, CATEGORY_PAGE_SIZE).map(toolFromRow);
  const categoryCounts = Object.fromEntries(
    (countResult.results ?? []).map((row) => [row.category, Number(row.total ?? 0)])
  );
  const featuredTotal = (countResult.results ?? []).reduce(
    (sum, row) => sum + Number(row.featured_total ?? 0),
    0
  );
  const showFeaturedCard = readToggleCookie(request, "htools_tools_featured_card");
  let featuredTools: Tool[] = [];
  if (showFeaturedCard && !isFeatured && page === 1 && featuredTotal > 0) {
    const featuredResult = await db
      .prepare("SELECT * FROM tools WHERE featured = 1 ORDER BY created_at DESC, id DESC LIMIT 50")
      .all<ToolRow>();
    featuredTools = (featuredResult.results ?? []).map(toolFromRow);
  }
  return {
    category,
    page,
    items,
    hasMore,
    categoryCounts,
    featuredTotal,
    featuredTools,
    settings,
    icons,
    showFeaturedCard
  };
}

export async function loadArticlesListBootstrap({
  env,
  pathname,
  request
}: {
  env: Env;
  pathname: string;
  request: Request;
}): Promise<ArticlesListBootstrap | null> {
  const parsed = parseArticlesListPath(pathname);
  if (!parsed) return null;
  const { category, page } = parsed;
  const db = await getDatabase(env);
  const isAll = isAllCategoryValue(category);
  const showLatestCard = readToggleCookie(request, "htools_articles_latest_card");
  const showFeaturedLatest = isAll && showLatestCard;
  const limit =
    ARTICLES_PAGE_SIZE +
    (page === 1 && showFeaturedLatest ? ARTICLES_FEATURED_EXTRA : 0);
  const offset = showFeaturedLatest
    ? page === 1
      ? 0
      : ARTICLES_PAGE_SIZE +
        ARTICLES_FEATURED_EXTRA +
        (page - 2) * ARTICLES_PAGE_SIZE
    : (page - 1) * ARTICLES_PAGE_SIZE;
  const conditions = ["published = 1"];
  const params: Array<string | number> = [];
  if (!isAll) {
    conditions.push("category = ?");
    params.push(category);
  }
  const [result, countResult, settings, icons] = await Promise.all([
    db
      .prepare(
        `SELECT id, slug, title, summary, cover_image, category, tags,
                published, created_at, updated_at, published_at
         FROM articles
         WHERE ${conditions.join(" AND ")}
         ORDER BY COALESCE(published_at, updated_at, created_at) DESC, id DESC
         LIMIT ?${offset > 0 ? " OFFSET ?" : ""}`
      )
      .bind(...params, limit + 1, ...(offset > 0 ? [offset] : []))
      .all<ArticleSummaryRow>(),
    db
      .prepare(
        `SELECT category, COUNT(*) AS total
         FROM articles
         WHERE published = 1
         GROUP BY category`
      )
      .all<ArticleCountRow>(),
    getAdminCategorySettings(env),
    getCategoryIconSettings(env)
  ]);
  const rows = result.results ?? [];
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map(articleSummaryFromRow);
  const categoryCounts = Object.fromEntries(
    (countResult.results ?? []).map((row) => [row.category, Number(row.total ?? 0)])
  );
  return {
    category,
    page,
    items,
    hasMore,
    categoryCounts,
    settings,
    icons,
    showLatestCard
  };
}

function renderListDocument(
  locale: Locale,
  siteSettings: SiteSettings,
  proxySettings: ProxySettings,
  renderContent: (t: Messages) => ReactNode
) {
  const t = translations[locale];
  const rendered = renderToString(
    createElement(
      ToastContext.Provider,
      { value: noop },
      createElement(
        SiteSettingsContext.Provider,
        { value: siteSettings },
        createElement(
          ProxySettingsContext.Provider,
          { value: proxySettings },
          renderContent(t)
        )
      )
    )
  );
  const preloadMatch = rendered.match(/^(?:<link\b[^>]*\brel="preload"[^>]*\/>)+/);
  const preloads = preloadMatch?.[0] ?? "";
  return { html: rendered.slice(preloads.length), preloads };
}

export function renderToolsListPage({
  bootstrap,
  locale,
  proxySettings,
  siteSettings
}: {
  bootstrap: ToolsListBootstrap;
  locale: Locale;
  proxySettings: ProxySettings;
  siteSettings: SiteSettings;
}) {
  return renderListDocument(locale, siteSettings, proxySettings, (t) => {
    const totalToolCount = isFeaturedCategoryValue(bootstrap.category)
      ? bootstrap.featuredTotal
      : isAllCategoryValue(bootstrap.category)
        ? Object.values(bootstrap.categoryCounts).reduce(
            (sum, count) => sum + Number(count ?? 0),
            0
          )
        : Number(bootstrap.categoryCounts[bootstrap.category] ?? 0);
    return createElement(CategoryPage, {
      activeCategory: bootstrap.category,
      categories: toolCategories(
        bootstrap.categoryCounts,
        bootstrap.featuredTotal,
        bootstrap.settings,
        t
      ),
      categoryIcons: bootstrap.icons.tools,
      categoryNotice: null,
      currentPage: bootstrap.page,
      featuredTools: bootstrap.featuredTools,
      hasFeaturedTools: bootstrap.featuredTotal > 0,
      hasMore: bootstrap.hasMore,
      isLoading: false,
      isRefreshing: false,
      locale,
      onLocaleChange: noop,
      onPageChange: noop,
      onRetry: noop,
      onThemeChange: noop,
      onToggleFeaturedCard: noop,
      proxySettings,
      searchArticles: [],
      searchTools: bootstrap.items,
      setActiveCategory: noop,
      showFeaturedCard: bootstrap.showFeaturedCard,
      showSkeletons: false,
      t,
      themeMode: "system",
      toolLoadError: "",
      totalToolCount,
      tools: bootstrap.items
    });
  });
}

export function renderArticlesListPage({
  bootstrap,
  locale,
  proxySettings,
  siteSettings
}: {
  bootstrap: ArticlesListBootstrap;
  locale: Locale;
  proxySettings: ProxySettings;
  siteSettings: SiteSettings;
}) {
  return renderListDocument(locale, siteSettings, proxySettings, (t) => {
    const totalArticleCount = isAllCategoryValue(bootstrap.category)
      ? Object.values(bootstrap.categoryCounts).reduce(
          (sum, count) => sum + Number(count ?? 0),
          0
        )
      : Number(bootstrap.categoryCounts[bootstrap.category] ?? 0);
    return createElement(ArticlesPage, {
      activeCategory: bootstrap.category,
      articles: bootstrap.items,
      categories: articleCategories(bootstrap.categoryCounts, bootstrap.settings, t),
      categoryIcons: bootstrap.icons.articles,
      categoryNotice: null,
      currentPage: bootstrap.page,
      error: "",
      hasMore: bootstrap.hasMore,
      isLoading: false,
      isRefreshing: false,
      locale,
      onLocaleChange: noop,
      onPageChange: noop,
      onRetry: noop,
      onThemeChange: noop,
      onToggleLatestCard: noop,
      proxySettings,
      searchArticles: bootstrap.items,
      searchTools: [],
      setActiveCategory: noop,
      showLatestCard: bootstrap.showLatestCard,
      showSkeletons: false,
      totalArticleCount,
      t,
      themeMode: "system"
    });
  });
}
