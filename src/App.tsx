import {
  ArrowRight,
  ArrowUpRight,
  AtSign,
  BadgeCheck,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Coffee,
  FileText,
  House,
  Link2,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  PackagePlus,
  PanelLeft,
  Rss,
  Search,
  Send,
  Shield,
  Sparkles,
  Star,
  UserRound,
  Wrench,
  X
} from "lucide-react";
import { Facebook, Github, Instagram, Linkedin, Twitter, Youtube } from "./components/BrandIcons";
import {
  CSSProperties,
  DragEvent as ReactDragEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  Suspense,
  createContext,
  lazy,
  useCallback,
  useEffect,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { createPortal, flushSync } from "react-dom";
import {
  cleanArticleDisplayText,
  distributeArticleWallColumns,
  getArticleDisplayTitle,
  getArticleText
} from "./article-helpers";
import {
  createToolPreviewSource,
  createToolSiteIconPath,
  getCategoryLabel,
  getPublicToolRepo,
  getToolInitials,
  normalizeHttpUrlInput,
  parseArticleTagsInput
} from "./tool-helpers";
import { useLoadingSkeleton } from "./useLoadingSkeleton";
import { useOverlayFocusManagement } from "./useOverlayFocusManagement";
import { useVisualViewportKeyboard } from "./useVisualViewportKeyboard";
import { useUtilityMenuKeyboard } from "./useUtilityMenuKeyboard";
import { usePointerFocusRelease } from "./usePointerFocusRelease";
import {
  CompactTagRow,
  PublicGlowAction,
  SiteBrandIdentity,
  SiteSettingsContext,
  SkeletonVisibility,
  useSiteSettings
} from "./shared-ui";
import UtilityMenuControls, {
  type UtilityMenuController
} from "./components/UtilityMenuControls";
import ArticleDetailContent, {
  ArticleBodySkeleton,
  ArticleDetailContentSkeleton
} from "./components/ArticleDetailContent";
import { BlogPagination } from "./components/PublicDirectoryControls";
import BlogCategoryFilters from "./components/BlogCategoryFilters";
import { restoreReloadScroll, saveScrollPosition } from "./scroll-restore";
import { AudienceGlyph, ArticleShowcase, CategoryMarquee, CategoryShowcase, ComfortShowcase, DirectoryShowcase, SearchShowcase, SubmitShowcase, getTilePalette } from "./components/HomeShowcase";
import { CategoryIcon } from "./components/CategoryIcon";
import { PageHeroDecor } from "./components/PageHeroDecor";
import { PublicLoadError } from "./components/PublicLoadError";
import { createEmptyCategoryIconSettings, normalizeCategoryIconSettings, type CategoryIconSettings } from "./category-icon-settings";
import {
  DEFAULT_SITE_SETTINGS,
  createArticleStructuredData,
  createWebsiteStructuredData,
  formatPublicDocumentTitle,
  getAboutContentSettings,
  getEditableSiteSettings,
  getLocalizedErrorMessage,
  getLocalizedFooterSettings,
  getLocalizedHomeHeroContent,
  getLegalContentSettings,
  getSiteDisplayName,
  getSiteDocumentTitle,
  splitMarkdownHero,
  syncDocumentMetadata,
  syncDocumentRobots,
  syncSiteFavicon
} from "./site-helpers";
import {
  loadArticle,
  loadArticles,
  loadPublicCategoryData,
  loadProxySettings,
  loadSiteConfiguration,
  loadTools,
  searchPublicArticles,
  searchPublicTools
} from "./public-api";
import {
  getLocaleOption,
  resolveLocale,
  translations,
  type Locale,
  type Messages
} from "./i18n";
import {
  readLocalStorage,
  safeDecodeURIComponent,
  writeLocalStorage
} from "./safe-browser";
import { getLegalPageContent, type LegalPageKind } from "./legal-content";
import {
  DEFAULT_PROXY_MODE,
  DEFAULT_PROXY_SCOPE,
  normalizeProxyBaseUrl,
  normalizeProxyMode,
  normalizeProxyScope,
  proxifyUrl,
  toSafeExternalHref,
  toSafeHref
} from "./proxy";
import type {
  AdminCategorySettings,
  Article,
  ArticleSummary,
  ProxySettings,
  SiteSettings,
  Tool,
  UmamiSettings
} from "./types";
import {
  ADMIN_FEATURED_CATEGORY,
  formatAdminDate,
  getAdminPath,
  initialAdminCategorySettings,
  isAllCategoryValue,
  isFeaturedCategoryValue,
  normalizeAdminCategoryValue,
  sortCategoriesBySettings,
  type ThemeMode,
  type ToastInput
} from "./admin-helpers";
import { TOOL_LIST_SECTION_ID, toolPath } from "../shared/tool-detail";
import {
  readRecentDestinations,
  rememberRecentDestination,
  type RecentDestination
} from "./search-recent";
import ToolDetailContent from "./components/ToolDetailContent";
import SubmitPageContent from "./SubmitPage";
import { ToastContext } from "./toast-context";

const MarkdownContent = lazy(() => import("./components/MarkdownContent"));
const AdminApp = lazy(() => import("./AdminApp"));

const UMAMI_SCRIPT_SELECTOR = 'script[data-htools-umami="true"]';
const NO_INDEX_ROBOTS = "noindex, nofollow, noarchive";
const INDEX_ROBOTS = "index,follow";
const DISABLED_UMAMI_SETTINGS: UmamiSettings = {
  enabled: false,
  scriptUrl: "",
  websiteId: ""
};

type ToastTone = "success" | "error" | "info";

type GlobalToast = {
  id: number;
  message: string;
  tone: ToastTone;
};

function preventCardDrag(event: ReactDragEvent<HTMLElement>) {
  event.preventDefault();
}

type FooterLink = {
  label: string;
  href: string;
};

const SITE_SETTINGS_CACHE_KEY = "htools_site_settings_cache";
const PROXY_SETTINGS_CACHE_KEY = "htools_proxy_settings_cache";

export type ToolsListBootstrap = {
  category: string;
  page: number;
  items: Tool[];
  hasMore: boolean;
  categoryCounts: Record<string, number>;
  featuredTotal: number;
  featuredTools: Tool[];
  settings: AdminCategorySettings;
  icons: CategoryIconSettings;
  showFeaturedCard: boolean;
};

export type ArticlesListBootstrap = {
  category: string;
  page: number;
  items: ArticleSummary[];
  hasMore: boolean;
  categoryCounts: Record<string, number>;
  settings: AdminCategorySettings;
  icons: CategoryIconSettings;
  showLatestCard: boolean;
};

type PageBootstrap = {
  locale?: Locale;
  siteSettings?: SiteSettings;
  proxySettings?: ProxySettings;
  toolsList?: ToolsListBootstrap;
  articlesList?: ArticlesListBootstrap;
};

function readPageBootstrap(): PageBootstrap | null {
  if (typeof document === "undefined") return null;
  try {
    const raw = document.getElementById("page-bootstrap-data")?.textContent;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PageBootstrap | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return {
      locale: parsed.locale === "zh" || parsed.locale === "en" ? parsed.locale : undefined,
      siteSettings:
        parsed.siteSettings && typeof parsed.siteSettings === "object"
          ? parsed.siteSettings
          : undefined,
      proxySettings:
        parsed.proxySettings && typeof parsed.proxySettings === "object"
          ? parsed.proxySettings
          : undefined,
      toolsList:
        parsed.toolsList &&
        typeof parsed.toolsList === "object" &&
        Array.isArray(parsed.toolsList.items) &&
        parsed.toolsList.categoryCounts &&
        typeof parsed.toolsList.categoryCounts === "object"
          ? parsed.toolsList
          : undefined,
      articlesList:
        parsed.articlesList &&
        typeof parsed.articlesList === "object" &&
        Array.isArray(parsed.articlesList.items) &&
        parsed.articlesList.categoryCounts &&
        typeof parsed.articlesList.categoryCounts === "object"
          ? parsed.articlesList
          : undefined
    };
  } catch {
    return null;
  }
}

function readCachedSiteSettings() {
  try {
    const value = readLocalStorage(SITE_SETTINGS_CACHE_KEY);

    if (!value) {
      return null;
    }

    return getEditableSiteSettings(JSON.parse(value) as SiteSettings);
  } catch {
    return null;
  }
}

function writeCachedSiteSettings(settings: SiteSettings) {
  // Cache is only used to prevent first-paint layout jumps.
  writeLocalStorage(
    SITE_SETTINGS_CACHE_KEY,
    JSON.stringify(getEditableSiteSettings(settings))
  );
}

function normalizeProxySettingsValue(settings: Partial<ProxySettings>): ProxySettings {
  return {
    enabled: Boolean(settings.enabled),
    baseUrl: normalizeProxyBaseUrl(typeof settings.baseUrl === "string" ? settings.baseUrl : ""),
    mode: normalizeProxyMode(settings.mode),
    scope: normalizeProxyScope(settings.scope)
  };
}

function readCachedProxySettings(): ProxySettings | null {
  try {
    const raw = readLocalStorage(PROXY_SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProxySettings> | null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return normalizeProxySettingsValue(parsed);
  } catch {
    return null;
  }
}

function writeCachedProxySettings(settings: ProxySettings) {
  // Cache keeps list pages on the same proxied image URLs as the server config,
  // otherwise images reload once /api/proxy-settings resolves.
  writeLocalStorage(
    PROXY_SETTINGS_CACHE_KEY,
    JSON.stringify(normalizeProxySettingsValue(settings))
  );
}

const HOME_LIST_CACHE_KEY = "htools_home_list_cache";

type HomeListCache = {
  tools?: {
    items: Tool[];
    hasMore: boolean;
    categoryCounts: Record<string, number> | null;
    featuredTotal: number | null;
    featuredTools?: Tool[];
  };
  articles?: {
    items: ArticleSummary[];
    hasMore: boolean;
  };
  categories?: {
    settings: AdminCategorySettings;
    icons: CategoryIconSettings;
    counts: Record<string, number>;
    featuredTotal: number;
  };
};

function readHomeListCache(): HomeListCache | null {
  try {
    const raw = window.sessionStorage.getItem(HOME_LIST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HomeListCache;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeHomeListCache(patch: Partial<HomeListCache>) {
  try {
    const current = readHomeListCache() ?? {};
    window.sessionStorage.setItem(
      HOME_LIST_CACHE_KEY,
      JSON.stringify({ ...current, ...patch })
    );
  } catch {
    // sessionStorage 不可用时忽略
  }
}

function isInitialHomePath() {
  return (window.location.pathname.replace(/\/+$/, "") || "/") === "/";
}

const ARTICLES_LIST_CACHE_KEY = "htools_articles_list_cache";

type ArticlesListCache = {
  category: string;
  page: number;
  latestCard: boolean;
  items: ArticleSummary[];
  hasMore: boolean;
  categoryCounts: Record<string, number> | null;
  settings: AdminCategorySettings | null;
  icons: CategoryIconSettings | null;
};

function readArticlesListCacheForLocation(): ArticlesListCache | null {
  if (!isArticlesListPath(window.location.pathname)) return null;
  try {
    const raw = window.sessionStorage.getItem(ARTICLES_LIST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ArticlesListCache>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) return null;
    if (
      parsed.category !== articleCategoryFromLocation() ||
      parsed.page !== articlePageFromLocation()
    ) {
      return null;
    }
    const expectedLatestCard =
      isAllCategoryValue(parsed.category) &&
      readLocalStorage(ARTICLES_LATEST_CARD_STORAGE_KEY) !== "0";
    if (Boolean(parsed.latestCard) !== expectedLatestCard) return null;
    return {
      category: parsed.category,
      page: parsed.page,
      latestCard: Boolean(parsed.latestCard),
      items: parsed.items,
      hasMore: Boolean(parsed.hasMore),
      categoryCounts: parsed.categoryCounts ?? null,
      settings: parsed.settings ?? null,
      icons: parsed.icons ?? null
    };
  } catch {
    return null;
  }
}

function patchArticlesListCache(patch: Partial<ArticlesListCache>) {
  try {
    const raw = window.sessionStorage.getItem(ARTICLES_LIST_CACHE_KEY);
    let current: Partial<ArticlesListCache> = {};
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        current = parsed as Partial<ArticlesListCache>;
      }
    }
    window.sessionStorage.setItem(
      ARTICLES_LIST_CACHE_KEY,
      JSON.stringify({ ...current, ...patch })
    );
  } catch {
    // sessionStorage 不可用时忽略
  }
}

function writeArticlesListCache(cache: Omit<ArticlesListCache, "settings" | "icons">) {
  patchArticlesListCache(cache);
}

const TOOLS_LIST_CACHE_KEY = "htools_tools_list_cache";

type ToolsListCache = {
  category: string;
  page: number;
  items: Tool[];
  hasMore: boolean;
  categoryCounts: Record<string, number> | null;
  featuredTotal: number | null;
  featuredTools: Tool[];
  settings: AdminCategorySettings | null;
  icons: CategoryIconSettings | null;
};

function readToolsListCacheForLocation(): ToolsListCache | null {
  if (!isToolsListPath(window.location.pathname)) return null;
  try {
    const raw = window.sessionStorage.getItem(TOOLS_LIST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ToolsListCache>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) return null;
    if (
      parsed.category !== toolCategoryFromLocation() ||
      parsed.page !== toolPageFromLocation()
    ) {
      return null;
    }
    return {
      category: parsed.category,
      page: parsed.page,
      items: parsed.items,
      hasMore: Boolean(parsed.hasMore),
      categoryCounts: parsed.categoryCounts ?? null,
      featuredTotal: parsed.featuredTotal ?? null,
      featuredTools: Array.isArray(parsed.featuredTools) ? parsed.featuredTools : [],
      settings: parsed.settings ?? null,
      icons: parsed.icons ?? null
    };
  } catch {
    return null;
  }
}

function patchToolsListCache(patch: Partial<ToolsListCache>) {
  try {
    const raw = window.sessionStorage.getItem(TOOLS_LIST_CACHE_KEY);
    let current: Partial<ToolsListCache> = {};
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        current = parsed as Partial<ToolsListCache>;
      }
    }
    window.sessionStorage.setItem(
      TOOLS_LIST_CACHE_KEY,
      JSON.stringify({ ...current, ...patch })
    );
  } catch {
    // sessionStorage 不可用时忽略
  }
}

const submissionCategories = [
  "Web Framework",
  "Browser Extension",
  "Database",
  "UI Framework",
  "Prototype",
  "Authentication",
  "Payment",
  "Ideas Creativity",
  "SEO Opt",
  "Ads",
  "I18N",
  "AI Tools",
  "Image Hosting",
  "Email",
  "Analytics",
  "Tunnel",
  "Acceleration",
  "Speed Test",
  "Monitoring",
  "Developer Tools",
  "Customer Support",
  "Docs Tools",
  "Deploy Service",
  "Domain Service",
  "Project Management",
  "Product Launch",
  "Other Tools"
];

export const CATEGORY_PAGE_SIZE = 12;
export const ARTICLES_PAGE_SIZE = 9;
export const ARTICLES_FEATURED_EXTRA = 1;
const TOOLS_FEATURED_CARD_STORAGE_KEY = "htools_tools_featured_card";
const ARTICLES_LATEST_CARD_STORAGE_KEY = "htools_articles_latest_card";
const PUBLIC_LIST_REQUEST_TIMEOUT_MS = 15_000;
const NAV_BURST_PARTICLE_COUNT = 12;
const NAV_BURST_NAVIGATION_DELAY_MS = 220;
const MOBILE_NAV_EXIT_MS = 240;
const DEFAULT_PROXY_SETTINGS: ProxySettings = {
  enabled: false,
  baseUrl: "",
  mode: DEFAULT_PROXY_MODE,
  scope: DEFAULT_PROXY_SCOPE
};
const ProxySettingsContext = createContext<ProxySettings>(DEFAULT_PROXY_SETTINGS);
export { ProxySettingsContext };

function useProxySettings() {
  return useContext(ProxySettingsContext);
}

type PublicPage = "home" | "category" | "articles" | "submit" | "about";

function resolveThemeMode(mode: ThemeMode) {
  if (mode !== "system") {
    return mode;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveStoredThemeMode(value?: string | null): ThemeMode {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : "system";
}

function createArticleHref(slug: string) {
  return `/articles/${encodeURIComponent(slug)}`;
}

const ARTICLES_LIST_BASE_PATH = "/articles";

export function parseArticlesListPath(pathname: string): { category: string; page: number } | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === ARTICLES_LIST_BASE_PATH) return { category: "All", page: 1 };

  const pageMatch = /^\/articles\/page\/(\d+)$/.exec(normalized);
  if (pageMatch) {
    const parsedPage = Number(pageMatch[1]);
    return {
      category: "All",
      page:
        Number.isSafeInteger(parsedPage) && parsedPage > 1
          ? Math.min(parsedPage, 100000)
          : 1
    };
  }

  const categoryMatch = /^\/articles\/category\/([^/]+)(?:\/page\/(\d+))?$/.exec(normalized);
  if (categoryMatch) {
    let rawCategory = "";
    try {
      rawCategory = decodeURIComponent(categoryMatch[1]);
    } catch {
      rawCategory = "";
    }
    const parsedPage = categoryMatch[2] ? Number(categoryMatch[2]) : 1;
    return {
      category: normalizeAdminCategoryValue(rawCategory.trim().slice(0, 48)) || "All",
      page:
        Number.isSafeInteger(parsedPage) && parsedPage > 1
          ? Math.min(parsedPage, 100000)
          : 1
    };
  }

  return null;
}

function isArticlesListPath(pathname: string) {
  return parseArticlesListPath(pathname) !== null;
}

function articleListHref(category: string, page: number) {
  let href = ARTICLES_LIST_BASE_PATH;
  if (!isAllCategoryValue(category)) href += `/category/${encodeURIComponent(category)}`;
  if (page > 1) href += `/page/${page}`;
  return href;
}

function articleListReturnHref() {
  if (!document.referrer) return ARTICLES_LIST_BASE_PATH;
  try {
    const referrer = new URL(document.referrer);
    if (referrer.origin !== window.location.origin) return ARTICLES_LIST_BASE_PATH;
    const parsed = parseArticlesListPath(referrer.pathname);
    return parsed ? articleListHref(parsed.category, parsed.page) : ARTICLES_LIST_BASE_PATH;
  } catch {
    return ARTICLES_LIST_BASE_PATH;
  }
}

function articlePageFromLocation() {
  return parseArticlesListPath(window.location.pathname)?.page ?? 1;
}

function articleCategoryFromLocation() {
  return parseArticlesListPath(window.location.pathname)?.category ?? "All";
}

function writeArticleListLocation(category: string, page: number, replace = false) {
  const href = articleListHref(category, page);
  if (href !== `${window.location.pathname}${window.location.search}`) {
    window.history[replace ? "replaceState" : "pushState"](window.history.state, "", href);
  }
}

function scrollPageToTop() {
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function scrollToolListIntoView(behavior: ScrollBehavior = "smooth") {
  window.requestAnimationFrame(() => {
    document.getElementById(TOOL_LIST_SECTION_ID)?.scrollIntoView({
      block: "start",
      behavior
    });
  });
}

function spawnNavClickBurst(clientX: number, clientY: number) {
  const burst = document.createElement("span");
  burst.className = "nav-particle-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${clientX}px`;
  burst.style.top = `${clientY}px`;

  for (let index = 0; index < NAV_BURST_PARTICLE_COUNT; index += 1) {
    const particle = document.createElement("span");
    const angle =
      (Math.PI * 2 * index) / NAV_BURST_PARTICLE_COUNT +
      (index % 2 === 0 ? 0.12 : -0.08);
    const distance = 24 + (index % 4) * 5;

    particle.className = "nav-particle";
    particle.style.setProperty("--tx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--ty", `${Math.sin(angle) * distance}px`);
    particle.style.setProperty("--delay", `${(index % 3) * 8}ms`);
    burst.appendChild(particle);
  }

  document.body.appendChild(burst);
  window.setTimeout(() => burst.remove(), 360);
}

function LoadingSkeleton({ children }: { children: ReactNode }) {
  const showSkeleton = useLoadingSkeleton(true);

  return <SkeletonVisibility visible={showSkeleton}>{children}</SkeletonVisibility>;
}

const TOOLS_LIST_BASE_PATH = "/tools";

export function parseToolsListPath(pathname: string): { category: string; page: number } | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (normalized === TOOLS_LIST_BASE_PATH) return { category: "All", page: 1 };

  const pageMatch = /^\/tools\/page\/(\d+)$/.exec(normalized);
  if (pageMatch) {
    const parsedPage = Number(pageMatch[1]);
    return {
      category: "All",
      page:
        Number.isSafeInteger(parsedPage) && parsedPage > 1
          ? Math.min(parsedPage, 100000)
          : 1
    };
  }

  const categoryMatch = /^\/tools\/category\/([^/]+)(?:\/page\/(\d+))?$/.exec(normalized);
  if (categoryMatch) {
    let rawCategory = "";
    try {
      rawCategory = decodeURIComponent(categoryMatch[1]);
    } catch {
      rawCategory = "";
    }
    const parsedPage = categoryMatch[2] ? Number(categoryMatch[2]) : 1;
    return {
      category: normalizeAdminCategoryValue(rawCategory.trim().slice(0, 48)) || "All",
      page:
        Number.isSafeInteger(parsedPage) && parsedPage > 1
          ? Math.min(parsedPage, 100000)
          : 1
    };
  }

  return null;
}

function isToolsListPath(pathname: string) {
  return parseToolsListPath(pathname) !== null;
}

function toolListHref(category: string, page: number) {
  let href = TOOLS_LIST_BASE_PATH;
  if (!isAllCategoryValue(category)) {
    const slug = isFeaturedCategoryValue(category)
      ? "featured"
      : encodeURIComponent(category);
    href += `/category/${slug}`;
  }
  if (page > 1) href += `/page/${page}`;
  return href;
}

function toolListReturnHref() {
  if (!document.referrer) return TOOLS_LIST_BASE_PATH;
  try {
    const referrer = new URL(document.referrer);
    if (referrer.origin !== window.location.origin) return TOOLS_LIST_BASE_PATH;
    const parsed = parseToolsListPath(referrer.pathname);
    return parsed ? toolListHref(parsed.category, parsed.page) : TOOLS_LIST_BASE_PATH;
  } catch {
    return TOOLS_LIST_BASE_PATH;
  }
}

function initialToolDetailBackHref() {
  try {
    const raw = document.getElementById("tool-detail-data")?.textContent;
    if (raw) {
      const data = JSON.parse(raw) as { backHref?: unknown };
      if (typeof data.backHref === "string" && data.backHref.startsWith("/")) {
        return data.backHref;
      }
    }
  } catch {
    /* 损坏的页面数据回退到来源页判断。 */
  }
  return toolListReturnHref();
}

function toolPageFromLocation() {
  return parseToolsListPath(window.location.pathname)?.page ?? 1;
}

function toolCategoryFromLocation() {
  return parseToolsListPath(window.location.pathname)?.category ?? "All";
}

function writeToolListLocation(category: string, page: number, replace = false) {
  const href = toolListHref(category, page);
  if (href !== `${window.location.pathname}${window.location.search}`) {
    window.history[replace ? "replaceState" : "pushState"](window.history.state, "", href);
  }
}

export function App() {
  const pageBootstrap = readPageBootstrap();
  const cachedSiteSettings = pageBootstrap?.siteSettings ?? readCachedSiteSettings();
  const cachedHomeList = isInitialHomePath() ? readHomeListCache() : null;
  const cachedHomeTools = cachedHomeList?.tools ?? null;
  const cachedHomeArticles = cachedHomeList?.articles ?? null;
  const cachedHomeCategories = cachedHomeList?.categories ?? null;
  const cachedArticlesList =
    pageBootstrap?.articlesList ?? readArticlesListCacheForLocation();
  const cachedToolsList =
    pageBootstrap?.toolsList ?? readToolsListCacheForLocation();
  const keepCachedHomeToolsRef = useRef(Boolean(cachedHomeTools));
  const keepCachedHomeArticlesRef = useRef(Boolean(cachedHomeArticles));
  const keepCachedArticlesListRef = useRef(Boolean(cachedArticlesList));
  const keepCachedToolsListRef = useRef(Boolean(cachedToolsList));
  const [tools, setTools] = useState<Tool[]>(
    () => cachedToolsList?.items ?? cachedHomeTools?.items ?? []
  );
  const [articles, setArticles] = useState<ArticleSummary[]>(
    () => cachedArticlesList?.items ?? cachedHomeArticles?.items ?? []
  );
  const [isLoading, setIsLoading] = useState(!cachedToolsList && !cachedHomeTools);
  const [isToolsLoadingMore, setIsToolsLoadingMore] = useState(false);
  const [toolHasMore, setToolHasMore] = useState(
    () => cachedToolsList?.hasMore ?? cachedHomeTools?.hasMore ?? false
  );
  const [toolPage, setToolPage] = useState(toolPageFromLocation);
  const [featuredTools, setFeaturedTools] = useState<Tool[]>(
    () => cachedToolsList?.featuredTools ?? cachedHomeTools?.featuredTools ?? []
  );
  const featuredToolsRef = useRef(featuredTools);
  const featuredToolsLoadedRef = useRef(
    Boolean(
      pageBootstrap?.toolsList &&
        (pageBootstrap.toolsList.featuredTools.length > 0 ||
          pageBootstrap.toolsList.featuredTotal === 0)
    )
  );
  const [toolCategoryCounts, setToolCategoryCounts] = useState<Record<string, number> | null>(
    () => cachedToolsList?.categoryCounts ?? cachedHomeCategories?.counts ?? null
  );
  const [categoryRequestStatus, setCategoryRequestStatus] = useState<"loading" | "ready" | "error">(
    () => (cachedToolsList?.categoryCounts || cachedHomeCategories ? "ready" : "loading")
  );
  const [categoryRetryCount, setCategoryRetryCount] = useState(0);
  const [featuredToolTotal, setFeaturedToolTotal] = useState(
    () => cachedToolsList?.featuredTotal ?? cachedHomeCategories?.featuredTotal ?? 0
  );
  const [isArticlesLoading, setIsArticlesLoading] = useState(
    () => !cachedArticlesList && !cachedHomeArticles
  );
  const [isArticlesLoadingMore, setIsArticlesLoadingMore] = useState(false);
  const [articleHasMore, setArticleHasMore] = useState(
    () => cachedArticlesList?.hasMore ?? cachedHomeArticles?.hasMore ?? false
  );
  const [articlePage, setArticlePage] = useState(articlePageFromLocation);
  const [articleCategoryCounts, setArticleCategoryCounts] = useState<
    Record<string, number>
  >(() => cachedArticlesList?.categoryCounts ?? {});
  const [toolLoadError, setToolLoadError] = useState("");
  const [articleLoadError, setArticleLoadError] = useState("");
  const [toolRetryCount, setToolRetryCount] = useState(0);
  const [articleRetryCount, setArticleRetryCount] = useState(0);
  const [activeCategory, setActiveCategory] = useState(toolCategoryFromLocation);
  const [activeArticleCategory, setActiveArticleCategory] = useState(articleCategoryFromLocation);
  const cachedProxySettings = pageBootstrap?.proxySettings ?? readCachedProxySettings();
  const [proxySettings, setProxySettings] = useState<ProxySettings>(
    () => cachedProxySettings ?? DEFAULT_PROXY_SETTINGS
  );
  const [proxySettingsRequestSettled, setProxySettingsRequestSettled] =
    useState(false);
  const [proxySettingsRequestError, setProxySettingsRequestError] =
    useState<unknown>(null);
  const [publicCategorySettings, setPublicCategorySettings] =
    useState<AdminCategorySettings>(
      () =>
        cachedToolsList?.settings ??
        cachedArticlesList?.settings ??
        cachedHomeCategories?.settings ??
        initialAdminCategorySettings
    );
  const [publicCategoryIcons, setPublicCategoryIcons] =
    useState<CategoryIconSettings>(() => {
      const cachedIcons =
        cachedToolsList?.icons ??
        cachedArticlesList?.icons ??
        cachedHomeCategories?.icons;
      return cachedIcons
        ? normalizeCategoryIconSettings(cachedIcons)
        : createEmptyCategoryIconSettings();
    });
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    cachedSiteSettings ?? DEFAULT_SITE_SETTINGS
  );  const [siteSettingsRequestSettled, setSiteSettingsRequestSettled] =
    useState(false);
  const [siteSettingsRequestError, setSiteSettingsRequestError] =
    useState<unknown>(null);
  const [siteSettingsRetryCount, setSiteSettingsRetryCount] = useState(0);
  const siteSettingsLoadingRef = useRef(true);
  const [umamiSettings, setUmamiSettings] = useState<UmamiSettings>(
    DISABLED_UMAMI_SETTINGS
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    resolveStoredThemeMode(readLocalStorage("htools_theme"))
  );
  const [locale, setLocale] = useState<Locale>(() => {
    const storedLocale = readLocalStorage("htools_locale");
    if (storedLocale) return resolveLocale(storedLocale);
    return resolveLocale(navigator.language);
  });
  const [showToolsFeaturedCard, setShowToolsFeaturedCard] = useState(
    () => readLocalStorage(TOOLS_FEATURED_CARD_STORAGE_KEY) !== "0"
  );
  const [showArticlesLatestCard, setShowArticlesLatestCard] = useState(
    () => readLocalStorage(ARTICLES_LATEST_CARD_STORAGE_KEY) !== "0"
  );
  const toastIdRef = useRef(0);
  const activeToastKeysRef = useRef(new Set<string>());
  const publicToolsRequestIdRef = useRef(0);
  const publicToolsAbortRef = useRef<AbortController | null>(null);
  const publicToolsLoadingMoreRef = useRef(false);
  const publicArticlesRequestIdRef = useRef(0);
  const publicArticlesAbortRef = useRef<AbortController | null>(null);
  const publicArticlesLoadingMoreRef = useRef(false);
  const [toasts, setToasts] = useState<GlobalToast[]>([]);

  useEffect(() => {
    const writeToggleCookie = (name: string, value: boolean) => {
      try {
        document.cookie = `${name}=${value ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
      } catch {
        // Cookie 不可用时忽略，列表页会退回客户端渲染。
      }
    };
    writeToggleCookie("htools_tools_featured_card", showToolsFeaturedCard);
    writeToggleCookie("htools_articles_latest_card", showArticlesLatestCard);
  }, [showToolsFeaturedCard, showArticlesLatestCard]);

  useLayoutEffect(() => {
    restoreReloadScroll(!isLoading && !isArticlesLoading);
  }, [isLoading, isArticlesLoading, tools.length, articles.length]);

  useEffect(() => {
    let frame = 0;
    const scheduleSave = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        saveScrollPosition();
      });
    };
    window.addEventListener("scroll", scheduleSave, { passive: true });
    window.addEventListener("pagehide", saveScrollPosition);
    return () => {
      window.removeEventListener("scroll", scheduleSave);
      window.removeEventListener("pagehide", saveScrollPosition);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  const pathname = window.location.pathname;
  const normalizedPathname = pathname.replace(/\/+$/, "") || "/";
  const routeSearchParams = new URLSearchParams(window.location.search);
  const isAdminRoute =
    normalizedPathname === "/admin" || normalizedPathname.startsWith("/admin/");
  const toolsListPath = isToolsListPath(normalizedPathname);
  const isToolDetailRoute = normalizedPathname.startsWith("/tools/") && !toolsListPath;
  const isCategoryRoute = normalizedPathname === "/tools" || toolsListPath;
  const isSubmitRoute = normalizedPathname === "/submit";
  const isArticlesRoute =
    normalizedPathname === "/articles" || normalizedPathname.startsWith("/articles/");
  const articlesListPath = isArticlesListPath(normalizedPathname);
  const articleSlug =
    isArticlesRoute && !articlesListPath
      ? safeDecodeURIComponent(pathname.split("/").filter(Boolean).slice(1).join("/"))
      : "";
  const isArticleDetailRoute = Boolean(articleSlug);
  const isAboutRoute = normalizedPathname === "/about";
  const isPrivacyRoute = normalizedPathname === "/privacy";
  const isTermsRoute = normalizedPathname === "/terms";
  const isHomeRoute =
    !isAdminRoute &&
    !isToolDetailRoute &&
    !isCategoryRoute &&
    !isSubmitRoute &&
    !isArticlesRoute &&
    !isAboutRoute &&
    !isPrivacyRoute &&
    !isTermsRoute;
  const isUnknownPublicRoute = isHomeRoute && normalizedPathname !== "/";
  const isPreviewRoute =
    isArticleDetailRoute &&
    (routeSearchParams.has("preview") || routeSearchParams.has("contentItem"));
  const shouldLoadPublicTools = isHomeRoute || isCategoryRoute;
  const shouldLoadPublicArticles =
    isHomeRoute || (isArticlesRoute && !isArticleDetailRoute);
  const shouldLoadPublicCategories =
    shouldLoadPublicTools || shouldLoadPublicArticles;
  const shouldLoadFullSiteSettings =
    isAboutRoute || isPrivacyRoute || isTermsRoute || isAdminRoute;
  const t = translations[locale];
  const localeOption = getLocaleOption(locale);

  useEffect(() => {
    if (!isArticlesRoute || isArticleDetailRoute) return;
    const href = articleListHref(activeArticleCategory, articlePage);
    if (href !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", href);
    }
  }, [isArticlesRoute, isArticleDetailRoute, activeArticleCategory, articlePage]);

  useEffect(() => {
    if (!isCategoryRoute) return;
    const href = toolListHref(activeCategory, toolPage);
    if (href !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(window.history.state, "", href);
    }
  }, [isCategoryRoute, activeCategory, toolPage]);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((toast: ToastInput) => {
    const toastKey = `${toast.tone}\u0000${toast.message}`;
    if (activeToastKeysRef.current.has(toastKey)) return;

    activeToastKeysRef.current.add(toastKey);
    const id = ++toastIdRef.current;
    const nextToast = { ...toast, id };

    setToasts((current) => [...current, nextToast].slice(-3));
    window.setTimeout(() => {
      activeToastKeysRef.current.delete(toastKey);
      dismissToast(id);
    }, 4200);
  }, [dismissToast]);

  useEffect(() => {
    if (!shouldLoadPublicTools) {
      setIsLoading(false);
      return;
    }

    const requestId = publicToolsRequestIdRef.current + 1;
    publicToolsRequestIdRef.current = requestId;
    publicToolsAbortRef.current?.abort();
    const controller = new AbortController();
    publicToolsAbortRef.current = controller;
    const timeout = window.setTimeout(
      () => controller.abort(),
      PUBLIC_LIST_REQUEST_TIMEOUT_MS
    );
    const featured = isCategoryRoute && isFeaturedCategoryValue(activeCategory);
    const category =
      isCategoryRoute && !featured && !isAllCategoryValue(activeCategory)
        ? normalizeAdminCategoryValue(activeCategory)
        : "";
    const targetPage = isHomeRoute ? 1 : toolPage;
    const keepCachedHomeTools = isHomeRoute && keepCachedHomeToolsRef.current;
    const keepCachedToolsList = isCategoryRoute && keepCachedToolsListRef.current;
    const keepToolsVisible = keepCachedHomeTools || keepCachedToolsList;

    publicToolsLoadingMoreRef.current = false;
    setIsToolsLoadingMore(false);
    if (!keepToolsVisible) {
      setToolHasMore(false);
      setIsLoading(true);
    }

    void loadTools({
      category: category || undefined,
      featured,
      includeCounts: false,
      limit: isHomeRoute ? 6 : CATEGORY_PAGE_SIZE,
      page: targetPage,
      signal: controller.signal
    }).then((page) => {
      if (publicToolsRequestIdRef.current !== requestId) return;
      if (targetPage > 1 && page.tools.length === 0) {
        writeToolListLocation(activeCategory, 1, true);
        setToolPage(1);
        setToolRetryCount((count) => count + 1);
        return;
      }
      setTools(page.tools);
      setToolHasMore(page.hasMore);
      setToolLoadError("");
      if (page.categoryCounts) setToolCategoryCounts(page.categoryCounts);
      if (page.featuredTotal !== null) setFeaturedToolTotal(page.featuredTotal);
      const toolsEmpty =
        isHomeRoute ||
        (isCategoryRoute && isAllCategoryValue(activeCategory) && targetPage === 1)
          ? page.tools.length === 0
          : false;
      if (toolsEmpty) {
        featuredToolsRef.current = [];
        setFeaturedTools([]);
      }
      if (isHomeRoute) {
        writeHomeListCache({
          tools: {
            items: page.tools,
            hasMore: page.hasMore,
            categoryCounts: page.categoryCounts ?? null,
            featuredTotal: page.featuredTotal ?? null,
            featuredTools: featuredToolsRef.current
          }
        });
      }
      if (isCategoryRoute) {
        patchToolsListCache({
          category: activeCategory,
          page: targetPage,
          items: page.tools,
          hasMore: page.hasMore,
          featuredTools: featuredToolsRef.current,
          ...(page.categoryCounts ? { categoryCounts: page.categoryCounts } : {}),
          ...(page.featuredTotal !== null ? { featuredTotal: page.featuredTotal } : {})
        });
      }
    }).catch((error) => {
      if (publicToolsRequestIdRef.current !== requestId) return;
      setTools([]);
      featuredToolsRef.current = [];
      featuredToolsLoadedRef.current = false;
      setFeaturedTools([]);
      setToolLoadError(getLocalizedErrorMessage(error, t));
    }).finally(() => {
      window.clearTimeout(timeout);
      keepCachedHomeToolsRef.current = false;
      keepCachedToolsListRef.current = false;
      if (publicToolsRequestIdRef.current === requestId) {
        publicToolsAbortRef.current = null;
        setIsLoading(false);
      }
    });
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [activeCategory, isCategoryRoute, isHomeRoute, shouldLoadPublicTools, toolRetryCount]);

  useEffect(() => {
    if (!shouldLoadPublicTools) return;
    const featured = isCategoryRoute && isFeaturedCategoryValue(activeCategory);
    const wantsFeaturedTools =
      isHomeRoute ||
      (isCategoryRoute && !featured && toolPage === 1 && showToolsFeaturedCard);
    if (!wantsFeaturedTools || featuredToolsLoadedRef.current) return;

    const controller = new AbortController();
    let active = true;
    void loadTools({
      featured: true,
      includeCounts: false,
      limit: 50,
      page: 1,
      signal: controller.signal
    })
      .then((page) => {
        if (!active) return;
        featuredToolsLoadedRef.current = true;
        featuredToolsRef.current = page.tools;
        setFeaturedTools(page.tools);
        if (isCategoryRoute) {
          patchToolsListCache({ featuredTools: page.tools });
        }
        if (isHomeRoute) {
          const homeTools = readHomeListCache()?.tools;
          if (homeTools) {
            writeHomeListCache({ tools: { ...homeTools, featuredTools: page.tools } });
          }
        }
      })
      .catch(() => {
        // 失败时不标记已加载，主列表重试或下次切换时再请求。
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    activeCategory,
    isCategoryRoute,
    isHomeRoute,
    shouldLoadPublicTools,
    showToolsFeaturedCard,
    toolPage,
    toolRetryCount
  ]);

  useEffect(() => {
    if (!shouldLoadPublicArticles) {
      setIsArticlesLoading(false);
      return;
    }

    const requestId = publicArticlesRequestIdRef.current + 1;
    publicArticlesRequestIdRef.current = requestId;
    publicArticlesAbortRef.current?.abort();
    const controller = new AbortController();
    publicArticlesAbortRef.current = controller;
    const timeout = window.setTimeout(
      () => controller.abort(),
      PUBLIC_LIST_REQUEST_TIMEOUT_MS
    );
    const category =
      isArticlesRoute && !isArticleDetailRoute &&
      !isAllCategoryValue(activeArticleCategory)
        ? normalizeAdminCategoryValue(activeArticleCategory)
        : "";
    const targetPage = isHomeRoute ? 1 : articlePage;
    const showFeaturedLatest =
      isAllCategoryValue(activeArticleCategory) && showArticlesLatestCard;
    const limit = isHomeRoute
      ? 6
      : ARTICLES_PAGE_SIZE +
        (targetPage === 1 && showFeaturedLatest ? ARTICLES_FEATURED_EXTRA : 0);
    const offset = isHomeRoute
      ? 0
      : showFeaturedLatest
        ? targetPage === 1
          ? 0
          : ARTICLES_PAGE_SIZE + ARTICLES_FEATURED_EXTRA + (targetPage - 2) * ARTICLES_PAGE_SIZE
        : (targetPage - 1) * ARTICLES_PAGE_SIZE;
    const keepCachedHomeArticles = isHomeRoute && keepCachedHomeArticlesRef.current;
    const keepCachedArticlesList =
      isArticlesRoute && !isArticleDetailRoute && keepCachedArticlesListRef.current;
    const keepArticlesVisible = keepCachedHomeArticles || keepCachedArticlesList;

    publicArticlesLoadingMoreRef.current = false;
    setIsArticlesLoadingMore(false);
    if (!keepArticlesVisible) {
      setArticleHasMore(false);
      setIsArticlesLoading(true);
    }

    void loadArticles({
      category: category || undefined,
      includeCounts: !isHomeRoute,
      limit,
      offset,
      signal: controller.signal
    })
      .then((page) => {
        if (publicArticlesRequestIdRef.current !== requestId) return;
        if (targetPage > 1 && page.articles.length === 0) {
          writeArticleListLocation(activeArticleCategory, 1, true);
          setArticlePage(1);
          setArticleRetryCount((count) => count + 1);
          return;
        }
        setArticles(page.articles);
        setArticleHasMore(page.hasMore);
        setArticleLoadError("");
        if (page.categoryCounts) setArticleCategoryCounts(page.categoryCounts);
        if (isHomeRoute) {
          writeHomeListCache({
            articles: { items: page.articles, hasMore: page.hasMore }
          });
        }
        if (isArticlesRoute && !isArticleDetailRoute) {
          writeArticlesListCache({
            category: activeArticleCategory,
            page: targetPage,
            latestCard: showFeaturedLatest,
            items: page.articles,
            hasMore: page.hasMore,
            categoryCounts: page.categoryCounts ?? articleCategoryCounts
          });
        }
      })
      .catch((error) => {
        if (publicArticlesRequestIdRef.current !== requestId) return;
        setArticles([]);
        setArticleLoadError(getLocalizedErrorMessage(error, t));
      })
      .finally(() => {
        window.clearTimeout(timeout);
        keepCachedHomeArticlesRef.current = false;
        keepCachedArticlesListRef.current = false;
        if (publicArticlesRequestIdRef.current === requestId) {
          publicArticlesAbortRef.current = null;
          setIsArticlesLoading(false);
        }
      });
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [
    activeArticleCategory,
    isArticleDetailRoute,
    isArticlesRoute,
    isHomeRoute,
    shouldLoadPublicArticles,
    articleRetryCount,
    showArticlesLatestCard
  ]);

  useEffect(() => {
    if (!shouldLoadPublicCategories) return;

    let active = true;
    const controller = new AbortController();
    setCategoryRequestStatus("loading");

    async function refreshCategorySettings() {
      try {
        const data = await loadPublicCategoryData({ signal: controller.signal });

        if (active) {
          const icons = normalizeCategoryIconSettings(data.icons);
          const counts = Object.fromEntries(
            data.categories.map((row) => [row.category, Number(row.total ?? 0)])
          );
          const featuredTotal = data.categories.reduce(
            (sum, row) => sum + Number(row.featured_total ?? 0),
            0
          );
          setPublicCategorySettings(data.settings);
          setPublicCategoryIcons(icons);
          setToolCategoryCounts(counts);
          setFeaturedToolTotal(featuredTotal);
          setCategoryRequestStatus("ready");
          if (featuredTotal === 0) {
            featuredToolsRef.current = [];
            featuredToolsLoadedRef.current = true;
            setFeaturedTools([]);
          }
          if (isHomeRoute) {
            const cachedHomeTools = readHomeListCache()?.tools;
            if (featuredTotal === 0 && cachedHomeTools) {
              writeHomeListCache({ tools: { ...cachedHomeTools, featuredTools: [] } });
            }
            writeHomeListCache({
              categories: {
                settings: data.settings,
                icons,
                counts,
                featuredTotal
              }
            });
          }
          if (isCategoryRoute) {
            patchToolsListCache({
              categoryCounts: counts,
              featuredTotal,
              settings: data.settings,
              icons,
              ...(featuredTotal === 0 ? { featuredTools: [] } : {})
            });
          }
          if (isArticlesRoute && !isArticleDetailRoute) {
            patchArticlesListCache({ settings: data.settings, icons });
          }
        }
      } catch {
        if (active) {
          setCategoryRequestStatus("error");
        }
      }
    }

    void refreshCategorySettings();

    return () => {
      active = false;
      controller.abort();
    };
  }, [shouldLoadPublicCategories, categoryRetryCount]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    siteSettingsLoadingRef.current = true;
    setSiteSettingsRequestSettled(false);

    async function refreshSiteSettings() {
      try {
        const { settings, umami } = await loadSiteConfiguration({
          includeFullContent: shouldLoadFullSiteSettings,
          signal: controller.signal
        });

        if (active) {
          setUmamiSettings(umami);
          if (shouldLoadFullSiteSettings) {
            setSiteSettings(settings);
            writeCachedSiteSettings(settings);
          } else {
            setSiteSettings((current) => {
              const nextSettings = {
                ...settings,
                aboutContent: current.aboutContent,
                privacyContent: current.privacyContent,
                termsContent: current.termsContent
              };
              writeCachedSiteSettings(nextSettings);
              return nextSettings;
            });
          }
          siteSettingsLoadingRef.current = false;
          setSiteSettingsRequestError(null);
          setSiteSettingsRequestSettled(true);
        }
      } catch (error) {
        if (active) {
          setUmamiSettings(DISABLED_UMAMI_SETTINGS);
          if (!cachedSiteSettings) {
            setSiteSettings(DEFAULT_SITE_SETTINGS);
          }
          siteSettingsLoadingRef.current = false;
          setSiteSettingsRequestError(error);
          setSiteSettingsRequestSettled(true);
        }
      }
    }

    void refreshSiteSettings();

    return () => {
      active = false;
      controller.abort();
    };
  }, [shouldLoadFullSiteSettings, siteSettingsRetryCount]);

  function retrySiteSettings() {
    if (siteSettingsLoadingRef.current) return;
    siteSettingsLoadingRef.current = true;
    setSiteSettingsRequestSettled(false);
    setSiteSettingsRetryCount((count) => count + 1);
  }

  useEffect(() => {
    if (
      isAdminRoute ||
      !umamiSettings.enabled ||
      !umamiSettings.scriptUrl ||
      !umamiSettings.websiteId
    ) {
      return;
    }

    document.querySelectorAll(UMAMI_SCRIPT_SELECTOR).forEach((script) => {
      script.remove();
    });

    const script = document.createElement("script");
    script.defer = true;
    script.src = umamiSettings.scriptUrl;
    script.dataset.websiteId = umamiSettings.websiteId;
    script.dataset.htoolsUmami = "true";
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [isAdminRoute, umamiSettings]);

  useEffect(() => {
    let active = true;
    setProxySettingsRequestSettled(false);
    setProxySettingsRequestError(null);

    async function refreshProxySettings() {
      try {
        const settings = await loadProxySettings();

        if (active) {
          const normalized = normalizeProxySettingsValue(settings);
          writeCachedProxySettings(normalized);
          setProxySettings(normalized);
          setProxySettingsRequestError(null);
          setProxySettingsRequestSettled(true);
        }
      } catch (error) {
        if (active) {
          if (!cachedProxySettings) {
            setProxySettings(DEFAULT_PROXY_SETTINGS);
          }
          setProxySettingsRequestError(error);
          setProxySettingsRequestSettled(true);
        }
      }
    }

    void refreshProxySettings();

    return () => {
      active = false;
    };
  }, []);

  function retryPublicTools() {
    if (publicToolsAbortRef.current || publicToolsLoadingMoreRef.current) return;
    publicToolsLoadingMoreRef.current = true;
    setIsLoading(true);
    setToolRetryCount((count) => count + 1);
  }

  function retryPublicArticles() {
    if (publicArticlesAbortRef.current || publicArticlesLoadingMoreRef.current) return;
    publicArticlesLoadingMoreRef.current = true;
    setIsArticlesLoading(true);
    setArticleRetryCount((count) => count + 1);
  }

  function handlePublicArticleCategoryChange(category: string) {
    const normalized = normalizeAdminCategoryValue(category);
    if (normalized === activeArticleCategory) return;

    publicArticlesRequestIdRef.current += 1;
    publicArticlesLoadingMoreRef.current = false;
    setIsArticlesLoadingMore(false);
    setArticleHasMore(false);
    setArticlePage(1);
    writeArticleListLocation(normalized, 1);
    setArticleLoadError("");
    setActiveArticleCategory(normalized);
  }

  const applyPublicToolCategory = useCallback((normalized: string) => {
    if (normalized === activeCategory) return;

    publicToolsRequestIdRef.current += 1;
    publicToolsLoadingMoreRef.current = false;
    setIsToolsLoadingMore(false);
    setToolHasMore(false);
    setToolPage(1);
    setToolLoadError("");
    setActiveCategory(normalized);
  }, [activeCategory]);

  function handlePublicToolCategoryChange(category: string) {
    const normalized = normalizeAdminCategoryValue(category);
    if (normalized === activeCategory) return;
    writeToolListLocation(normalized, 1);
    applyPublicToolCategory(normalized);
  }

  useEffect(() => {
    if (!isCategoryRoute) return;
    const onPop = () => {
      const nextCategory = toolCategoryFromLocation();
      const nextPage = toolPageFromLocation();
      if (nextCategory !== activeCategory) {
        publicToolsRequestIdRef.current += 1;
        publicToolsLoadingMoreRef.current = false;
        setIsToolsLoadingMore(false);
        setToolHasMore(false);
        setToolPage(nextPage);
        setToolLoadError("");
        setActiveCategory(nextCategory);
        return;
      }
      if (nextPage !== toolPage) {
        void changePublicToolPage(nextPage, { syncLocation: false });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isCategoryRoute, activeCategory, toolPage]);

  useEffect(() => {
    if (!isArticlesRoute || isArticleDetailRoute) return;
    const onPop = () => {
      const nextCategory = articleCategoryFromLocation();
      const nextPage = articlePageFromLocation();
      if (nextCategory !== activeArticleCategory) {
        publicArticlesRequestIdRef.current += 1;
        publicArticlesLoadingMoreRef.current = false;
        setIsArticlesLoadingMore(false);
        setArticleHasMore(false);
        setArticlePage(nextPage);
        setArticleLoadError("");
        setActiveArticleCategory(nextCategory);
        return;
      }
      if (nextPage !== articlePage) {
        void changePublicArticlePage(nextPage, { syncLocation: false });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isArticlesRoute, isArticleDetailRoute, articlePage, activeArticleCategory]);

  async function changePublicToolPage(
    targetPage: number,
    options: { syncLocation?: boolean } = {}
  ) {
    const { syncLocation = true } = options;
    if (targetPage < 1 || targetPage === toolPage || publicToolsLoadingMoreRef.current) {
      return;
    }

    const requestId = publicToolsRequestIdRef.current + 1;
    publicToolsRequestIdRef.current = requestId;
    publicToolsAbortRef.current?.abort();
    const controller = new AbortController();
    publicToolsAbortRef.current = controller;
    const timeout = window.setTimeout(
      () => controller.abort(),
      PUBLIC_LIST_REQUEST_TIMEOUT_MS
    );
    publicToolsLoadingMoreRef.current = true;
    setIsToolsLoadingMore(true);
    setIsLoading(false);
    setToolLoadError("");
    const featured = isFeaturedCategoryValue(activeCategory);
    const category =
      featured || isAllCategoryValue(activeCategory)
        ? ""
        : normalizeAdminCategoryValue(activeCategory);

    try {
      const page = await loadTools({
        category: category || undefined,
        featured,
        includeCounts: false,
        limit: CATEGORY_PAGE_SIZE,
        page: targetPage,
        signal: controller.signal
      });
      if (publicToolsRequestIdRef.current !== requestId) return;
      if (targetPage > 1 && page.tools.length === 0) {
        writeToolListLocation(activeCategory, 1, true);
        setToolPage(1);
        setToolRetryCount((count) => count + 1);
        return;
      }
      setTools(page.tools);
      setToolPage(targetPage);
      if (syncLocation) writeToolListLocation(activeCategory, targetPage);
      setToolHasMore(page.hasMore);
      if (isCategoryRoute) {
        patchToolsListCache({
          category: activeCategory,
          page: targetPage,
          items: page.tools,
          hasMore: page.hasMore,
          featuredTools: featuredToolsRef.current
        });
      }
      scrollToolListIntoView();
    } catch (error) {
      if (publicToolsRequestIdRef.current === requestId) {
        const message = getLocalizedErrorMessage(error, t);
        setToolLoadError(message);
        notify({ tone: "error", message });
      }
    } finally {
      window.clearTimeout(timeout);
      if (publicToolsRequestIdRef.current === requestId) {
        publicToolsAbortRef.current = null;
        publicToolsLoadingMoreRef.current = false;
        setIsToolsLoadingMore(false);
      }
    }
  }

  async function changePublicArticlePage(
    targetPage: number,
    options: { syncLocation?: boolean } = {}
  ) {
    const { syncLocation = true } = options;
    if (targetPage < 1 || targetPage === articlePage || publicArticlesLoadingMoreRef.current) {
      return;
    }

    const requestId = publicArticlesRequestIdRef.current + 1;
    publicArticlesRequestIdRef.current = requestId;
    publicArticlesAbortRef.current?.abort();
    const controller = new AbortController();
    publicArticlesAbortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), PUBLIC_LIST_REQUEST_TIMEOUT_MS);
    publicArticlesLoadingMoreRef.current = true;
    setIsArticlesLoadingMore(true);
    setIsArticlesLoading(false);
    setArticleLoadError("");
    const category = isAllCategoryValue(activeArticleCategory)
      ? ""
      : normalizeAdminCategoryValue(activeArticleCategory);
    const showFeaturedLatest =
      isAllCategoryValue(activeArticleCategory) && showArticlesLatestCard;
    const limit =
      ARTICLES_PAGE_SIZE + (targetPage === 1 && showFeaturedLatest ? ARTICLES_FEATURED_EXTRA : 0);
    const offset = showFeaturedLatest
      ? targetPage === 1
        ? 0
        : ARTICLES_PAGE_SIZE + ARTICLES_FEATURED_EXTRA + (targetPage - 2) * ARTICLES_PAGE_SIZE
      : (targetPage - 1) * ARTICLES_PAGE_SIZE;

    try {
      const page = await loadArticles({
        category: category || undefined,
        includeCounts: false,
        limit,
        offset,
        signal: controller.signal
      });
      if (publicArticlesRequestIdRef.current !== requestId) return;

      if (targetPage > 1 && page.articles.length === 0) {
        writeArticleListLocation(activeArticleCategory, 1, true);
        setArticlePage(1);
        setArticleRetryCount((count) => count + 1);
        return;
      }
      setArticles(page.articles);
      setArticlePage(targetPage);
      if (syncLocation) writeArticleListLocation(activeArticleCategory, targetPage);
      setArticleHasMore(page.hasMore);
      if (isArticlesRoute && !isArticleDetailRoute) {
        writeArticlesListCache({
          category: activeArticleCategory,
          page: targetPage,
          latestCard: showFeaturedLatest,
          items: page.articles,
          hasMore: page.hasMore,
          categoryCounts: articleCategoryCounts
        });
      }
      scrollPageToTop();
    } catch (error) {
      if (publicArticlesRequestIdRef.current === requestId) {
        const message = getLocalizedErrorMessage(error, t);
        setArticleLoadError(message);
        notify({ tone: "error", message });
      }
    } finally {
      window.clearTimeout(timeout);
      if (publicArticlesRequestIdRef.current === requestId) {
        publicArticlesAbortRef.current = null;
        publicArticlesLoadingMoreRef.current = false;
        setIsArticlesLoadingMore(false);
      }
    }
  }

  const themePointerRef = useRef<{ x: number; y: number; at: number } | null>(null);

  useEffect(() => {
    const rememberPointer = (event: PointerEvent) => {
      themePointerRef.current = { x: event.clientX, y: event.clientY, at: Date.now() };
    };
    window.addEventListener("pointerdown", rememberPointer, { capture: true, passive: true });
    return () => window.removeEventListener("pointerdown", rememberPointer, { capture: true });
  }, []);

  const runCircleWipe = useCallback((update: () => void) => {
    const root = document.documentElement;
    const transitionDocument = document as Document & {
      startViewTransition?: (update: () => void | Promise<void>) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || typeof transitionDocument.startViewTransition !== "function") {
      update();
      return;
    }

    const pointer = themePointerRef.current;
    const recentPointer =
      pointer && Date.now() - pointer.at < 800 ? { x: pointer.x, y: pointer.y } : null;
    const active = document.activeElement;
    let origin = recentPointer;
    if (!origin && active instanceof HTMLElement) {
      const rect = active.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        origin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? window.innerHeight / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    root.classList.add("is-wiping");
    const transition = transitionDocument.startViewTransition(update);
    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`
            ]
          },
          {
            duration: 900,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            pseudoElement: "::view-transition-new(root)"
          }
        );
      })
      .catch(() => undefined);
    transition.finished.finally(() => root.classList.remove("is-wiping"));
  }, []);

  const handleThemeChange = useCallback((nextThemeMode: ThemeMode) => {
    const root = document.documentElement;
    const currentResolved = root.dataset.theme === "dark" ? "dark" : "light";
    const nextResolved = resolveThemeMode(nextThemeMode);
    if (nextResolved === currentResolved) {
      setThemeMode(nextThemeMode);
      return;
    }
    runCircleWipe(() => {
      root.dataset.theme = nextResolved;
      root.style.colorScheme = nextResolved;
      root.style.backgroundColor = nextResolved === "dark" ? "#09090b" : "#fff";
      flushSync(() => setThemeMode(nextThemeMode));
    });
  }, [runCircleWipe]);

  const handleLocaleChange = useCallback((nextLocale: Locale) => {
    if (nextLocale === locale) return;
    runCircleWipe(() => {
      document.documentElement.lang = getLocaleOption(nextLocale).htmlLang;
      flushSync(() => setLocale(nextLocale));
    });
  }, [locale, runCircleWipe]);
  const handleToolsFeaturedCardChange = useCallback((visible: boolean) => {
    writeLocalStorage(TOOLS_FEATURED_CARD_STORAGE_KEY, visible ? "1" : "0");
    setShowToolsFeaturedCard(visible);
  }, []);

  const handleArticlesLatestCardChange = useCallback((visible: boolean) => {
    writeLocalStorage(ARTICLES_LATEST_CARD_STORAGE_KEY, visible ? "1" : "0");
    setShowArticlesLatestCard(visible);
  }, []);

  useEffect(() => {
    const applyTheme = () => {
      const resolvedTheme = resolveThemeMode(themeMode);
      document.documentElement.dataset.theme = resolvedTheme;
      document.documentElement.style.colorScheme = resolvedTheme;
      document.documentElement.style.backgroundColor =
        resolvedTheme === "dark" ? "#09090b" : "#fff";
    };
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    applyTheme();
    writeLocalStorage("htools_theme", themeMode);

    if (themeMode === "system") {
      mediaQuery.addEventListener("change", applyTheme);
      return () => mediaQuery.removeEventListener("change", applyTheme);
    }
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.lang = localeOption.htmlLang;
    writeLocalStorage("htools_locale", locale);
    try {
      document.cookie = `htools_locale=${locale}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Cookie 不可用时仅保留本地存储。
    }
  }, [locale, localeOption.htmlLang]);

  useEffect(() => {
    if (isToolDetailRoute || (isArticleDetailRoute && !isPreviewRoute)) {
      return;
    }

    syncDocumentRobots(
      isAdminRoute || isUnknownPublicRoute || isPreviewRoute
        ? NO_INDEX_ROBOTS
        : INDEX_ROBOTS
    );
  }, [isAdminRoute, isToolDetailRoute, isArticleDetailRoute, isPreviewRoute, isUnknownPublicRoute]);

  useEffect(() => {
    if (isAdminRoute || isArticleDetailRoute || isToolDetailRoute) {
      return;
    }

    let pageTitle = "";
    let description = getLocalizedHomeHeroContent(
      siteSettings,
      locale,
      t
    ).description;

    if (isCategoryRoute) {
      const categoryTitle = isAllCategoryValue(activeCategory)
        ? ""
        : getCategoryLabel(activeCategory, t);
      pageTitle = categoryTitle
        ? `${categoryTitle} · ${t.hero.title}`
        : t.hero.title;
      description = t.hero.description;
    } else if (isArticlesRoute) {
      const categoryTitle = isAllCategoryValue(activeArticleCategory)
        ? ""
        : getCategoryLabel(activeArticleCategory, t);
      pageTitle = categoryTitle
        ? `${categoryTitle} · ${t.articlesPage.title}`
        : t.articlesPage.title;
      description = t.articlesPage.description;
    } else if (isSubmitRoute) {
      pageTitle = t.submitPage.title;
      description = t.submitPage.description;
    } else if (isAboutRoute) {
      pageTitle = t.home.about;
      description = t.publicMeta.aboutDescription;
    } else if (isPrivacyRoute) {
      pageTitle = t.home.privacy;
      description = t.publicMeta.privacyDescription;
    } else if (isTermsRoute) {
      pageTitle = t.home.terms;
      description = t.publicMeta.termsDescription;
    }

    syncDocumentMetadata({
      title: pageTitle
        ? formatPublicDocumentTitle(pageTitle, siteSettings)
        : getSiteDocumentTitle(siteSettings),
      description,
      robots: isUnknownPublicRoute ? NO_INDEX_ROBOTS : INDEX_ROBOTS,
      structuredData:
        isHomeRoute && pathname === "/"
          ? createWebsiteStructuredData({ settings: siteSettings, locale, description })
          : null
    });
  }, [
    activeArticleCategory,
    activeCategory,
    isAboutRoute,
    isAdminRoute,
    isArticleDetailRoute,
    isArticlesRoute,
    isToolDetailRoute,
    isCategoryRoute,
    isHomeRoute,
    isPrivacyRoute,
    isSubmitRoute,
    isTermsRoute,
    isUnknownPublicRoute,
    locale,
    siteSettings,
    t
  ]);

  useEffect(() => {
    return syncSiteFavicon(siteSettings.iconUrl);
  }, [siteSettings.iconUrl]);

  const hasFeaturedTools = featuredToolTotal > 0;
  const categories = useMemo(() => {
    const names = sortCategoriesBySettings(
      Object.keys(toolCategoryCounts ?? {}).filter(
        (category) => Number(toolCategoryCounts?.[category] ?? 0) > 0
      ),
      publicCategorySettings.tools,
      t
    );
    return hasFeaturedTools ? [ADMIN_FEATURED_CATEGORY, "All", ...names] : ["All", ...names];
  }, [hasFeaturedTools, publicCategorySettings.tools, t, toolCategoryCounts]);

  useEffect(() => {
    if (!isCategoryRoute || toolCategoryCounts === null) return;
    const normalized = normalizeAdminCategoryValue(activeCategory);
    if (activeCategory !== normalized) {
      setActiveCategory(normalized);
      return;
    }
    if (!categories.includes(normalized)) {
      writeToolListLocation("All", 1, true);
      setToolPage(1);
      applyPublicToolCategory("All");
    }
  }, [isCategoryRoute, activeCategory, categories, toolCategoryCounts, applyPublicToolCategory]);

  const totalPublicToolCount = toolCategoryCounts === null ? null : Object.values(toolCategoryCounts).reduce(
    (sum, count) => sum + Number(count ?? 0),
    0
  );
  const activeToolTotal = toolCategoryCounts === null ? null : isFeaturedCategoryValue(activeCategory)
    ? featuredToolTotal
    : isAllCategoryValue(activeCategory)
      ? totalPublicToolCount
      : Object.hasOwn(toolCategoryCounts, activeCategory) ? Number(toolCategoryCounts[activeCategory]) : 0;
  const articleCategories = useMemo(() => {
    const names = sortCategoriesBySettings(
      Object.keys(articleCategoryCounts).filter(
        (category) => Number(articleCategoryCounts[category] ?? 0) > 0
      ),
      publicCategorySettings.articles,
      t
    );

    return ["All", ...names];
  }, [articleCategoryCounts, publicCategorySettings.articles, t]);

  useEffect(() => {
    const normalizedArticleCategory =
      normalizeAdminCategoryValue(activeArticleCategory);

    if (activeArticleCategory !== normalizedArticleCategory) {
      setActiveArticleCategory(normalizedArticleCategory);
      return;
    }

    if (
      Object.keys(articleCategoryCounts).length > 0 &&
      !articleCategories.includes(normalizedArticleCategory)
    ) {
      writeArticleListLocation("All", 1, true);
      setArticlePage(1);
      setActiveArticleCategory("All");
    }
  }, [activeArticleCategory, articleCategories, articleCategoryCounts]);

  const totalPublicArticleCount = Object.values(articleCategoryCounts).reduce(
    (sum, count) => sum + Number(count ?? 0),
    0
  );
  const activeArticleTotal = isAllCategoryValue(activeArticleCategory)
    ? totalPublicArticleCount
    : Number(articleCategoryCounts[normalizeAdminCategoryValue(activeArticleCategory)] ?? 0);
  const isInitialToolsLoading = isLoading && tools.length === 0;
  const showInitialToolSkeletons = useLoadingSkeleton(isInitialToolsLoading);
  const showPublicArticleSkeletons = useLoadingSkeleton(
    isArticlesLoading && articles.length === 0
  );
  const siteSettingsErrorMessage = siteSettingsRequestError
    ? getLocalizedErrorMessage(siteSettingsRequestError, t)
    : "";
  function updateSiteSettings(settings: SiteSettings) {
    setSiteSettings(settings);
    setSiteSettingsRequestError(null);
    setSiteSettingsRequestSettled(true);
    writeCachedSiteSettings(settings);
  }

  function updateProxySettings(settings: ProxySettings) {
    const normalized = normalizeProxySettingsValue(settings);
    writeCachedProxySettings(normalized);
    setProxySettings(normalized);
    setProxySettingsRequestError(null);
    setProxySettingsRequestSettled(true);
  }

  const categoryNotice = categoryRequestStatus === "error" ||
    (categoryRetryCount > 0 && categoryRequestStatus === "loading") ? (
    <div className="public-category-notice" role="status">
      <span>{t.empty.categoriesUnavailable}</span>
      <button
        className="ghost-button"
        disabled={categoryRequestStatus === "loading"}
        onClick={() => setCategoryRetryCount((count) => count + 1)}
        type="button"
      >
        {t.actions.retry}
      </button>
    </div>
  ) : null;

  const page = isAdminRoute ? (
    <Suspense
      fallback={<div className="admin-shell auth-shell" aria-busy="true" />}
    >
      <AdminApp
        locale={locale}
        onBackHome={() => (window.location.href = "/")}
        onLocaleChange={handleLocaleChange}
        onNotify={notify}
        onProxySettingsChange={updateProxySettings}
        onSiteSettingsChange={updateSiteSettings}
        onUmamiSettingsChange={setUmamiSettings}
        onThemeChange={handleThemeChange}
        proxySettings={proxySettings}
        proxySettingsLoadError={proxySettingsRequestError}
        proxySettingsReady={proxySettingsRequestSettled}
        siteSettings={siteSettings}
        siteSettingsLoadError={siteSettingsRequestError}
        siteSettingsReady={siteSettingsRequestSettled}
        t={t}
        themeMode={themeMode}
      />
    </Suspense>
  ) : isSubmitRoute ? (
    <div className="home-shell">
      <HomeHeader
        activePage="submit"
        locale={locale}
        onLocaleChange={handleLocaleChange}
        onThemeChange={handleThemeChange}
        searchArticles={articles}
        searchTools={tools}
        t={t}
        themeMode={themeMode}
      />
      <SubmitPageContent
        categories={submissionCategories.map((value) => ({
          value,
          label: getCategoryLabel(value, t)
        }))}
        locale={locale}
        normalizeUrl={normalizeHttpUrlInput}
        notify={notify}
        parseTags={parseArticleTagsInput}
        t={t}
      />
      <HomeFooter t={t} />
    </div>
  ) : isArticleDetailRoute ? (
    <ArticleDetailPage
      articleSlug={articleSlug}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onThemeChange={handleThemeChange}
      searchArticles={articles}
      searchTools={tools}
      t={t}
      themeMode={themeMode}
    />
  ) : isArticlesRoute ? (
    <ArticlesPage
      activeCategory={activeArticleCategory}
      categoryIcons={publicCategoryIcons.articles}
      articles={articles}
      categories={articleCategories}
      categoryNotice={categoryNotice}
      currentPage={articlePage}
      error={articleLoadError}
      hasMore={articleHasMore}
      isLoading={isArticlesLoading && articles.length === 0}
      isRefreshing={(isArticlesLoading && articles.length > 0) || isArticlesLoadingMore}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onThemeChange={handleThemeChange}
      onPageChange={changePublicArticlePage}
      onRetry={retryPublicArticles}
      onToggleLatestCard={handleArticlesLatestCardChange}
      proxySettings={proxySettings}
      setActiveCategory={handlePublicArticleCategoryChange}
      searchArticles={articles}
      searchTools={tools}
      showLatestCard={showArticlesLatestCard}
      showSkeletons={showPublicArticleSkeletons}
      totalArticleCount={activeArticleTotal}
      t={t}
      themeMode={themeMode}
    />
  ) : isAboutRoute ? (
    <AboutPage
      error={siteSettingsErrorMessage}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onRetry={retrySiteSettings}
      onThemeChange={handleThemeChange}
      searchArticles={articles}
      searchTools={tools}
      siteSettingsLoaded={siteSettingsRequestSettled}
      t={t}
      themeMode={themeMode}
    />
  ) : isPrivacyRoute || isTermsRoute ? (
    <LegalPage
      error={siteSettingsErrorMessage}
      kind={isPrivacyRoute ? "privacy" : "terms"}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onRetry={retrySiteSettings}
      onThemeChange={handleThemeChange}
      searchArticles={articles}
      searchTools={tools}
      siteSettingsLoaded={siteSettingsRequestSettled}
      t={t}
      themeMode={themeMode}
    />
  ) : isToolDetailRoute ? (
    <div className="home-shell">
      <HomeHeader activePage="category" locale={locale} onLocaleChange={handleLocaleChange} onThemeChange={handleThemeChange} searchArticles={articles} searchTools={tools} t={t} themeMode={themeMode} />
      <ToolDetailContent backHref={initialToolDetailBackHref()} locale={locale} t={t} />
      <HomeFooter t={t} />
    </div>
  ) : isCategoryRoute ? (
    <CategoryPage
      activeCategory={activeCategory}
      categoryIcons={publicCategoryIcons.tools}
      categories={categories}
      categoryNotice={categoryNotice}
      featuredTools={featuredTools}
      hasFeaturedTools={hasFeaturedTools}
      hasMore={toolHasMore}
      currentPage={toolPage}
      isLoading={isInitialToolsLoading}
      isRefreshing={(isLoading && tools.length > 0) || isToolsLoadingMore}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onThemeChange={handleThemeChange}
      onToggleFeaturedCard={handleToolsFeaturedCardChange}
      proxySettings={proxySettings}
      searchArticles={articles}
      searchTools={tools}
      onPageChange={changePublicToolPage}
      onRetry={retryPublicTools}
      setActiveCategory={handlePublicToolCategoryChange}
      showFeaturedCard={showToolsFeaturedCard}
      showSkeletons={showInitialToolSkeletons}
      t={t}
      themeMode={themeMode}
      toolLoadError={toolLoadError}
      totalToolCount={activeToolTotal}
      tools={tools}
    />
  ) : (
    <HomePage
      articles={articles}
      articleCategoryIcons={publicCategoryIcons.articles}
      articleError={articleLoadError}
      categories={categories}
      categoryIcons={publicCategoryIcons.tools}
      categoryNotice={categoryNotice}
      featuredTools={featuredTools}
      isArticlesLoading={isArticlesLoading}
      isLoading={isInitialToolsLoading}
      onRetryArticles={retryPublicArticles}
      onRetryTools={retryPublicTools}
      locale={locale}
      onLocaleChange={handleLocaleChange}
      onThemeChange={handleThemeChange}
      proxySettings={proxySettings}
      searchArticles={articles}
      searchTools={tools}
      showArticleSkeletons={showPublicArticleSkeletons}
      showToolSkeletons={showInitialToolSkeletons}
      t={t}
      themeMode={themeMode}
      toolCategoryCounts={toolCategoryCounts}
      toolLoadError={toolLoadError}
      toolCategoryCount={toolCategoryCounts === null ? null : Object.keys(toolCategoryCounts).length}
      totalToolCount={totalPublicToolCount}
      tools={tools}
    />
  );

  return (
    <ToastContext.Provider value={notify}>
      <SiteSettingsContext.Provider value={siteSettings}>
        <ProxySettingsContext.Provider value={proxySettings}>
          {page}
          <GlobalToasts toasts={toasts} />
        </ProxySettingsContext.Provider>
      </SiteSettingsContext.Provider>
    </ToastContext.Provider>
  );
}

function GlobalToasts({
  toasts
}: {
  toasts: GlobalToast[];
}) {
  if (!toasts.length) {
    return null;
  }

  return createPortal(
    <div className="global-toast-region" id="global-operation-status" role="status" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div className={`global-toast is-${toast.tone}`} key={toast.id}>
          {toast.message}
        </div>
      ))}
    </div>,
    document.body
  );
}

const HOME_FEATURE_ROWS = [
  {
    columns: "is-split",
    items: [
      { featureIndex: 0, visual: "directory", order: "copy-top" },
      { featureIndex: 3, visual: "search", order: "visual-top" }
    ]
  },
  {
    columns: "is-full",
    items: [{ featureIndex: 2, visual: "articles", order: "row" }]
  },
  {
    columns: "is-reversed",
    items: [
      { featureIndex: 1, visual: "categories", order: "copy-top" },
      { featureIndex: 4, visual: "submit", order: "visual-top" }
    ]
  },
  {
    columns: "is-full",
    items: [{ featureIndex: 5, visual: "comfort", order: "row" }]
  }
] as const;

function getHomeArticleWallColumnCount() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return 3;
  }
  if (window.matchMedia("(max-width: 640px)").matches) {
    return 1;
  }
  if (window.matchMedia("(max-width: 920px)").matches) {
    return 2;
  }
  return 3;
}

function useHomeArticleWallColumnCount() {
  const [columnCount, setColumnCount] = useState(getHomeArticleWallColumnCount);

  useEffect(() => {
    const mediaQueries = [
      window.matchMedia("(max-width: 920px)"),
      window.matchMedia("(max-width: 640px)")
    ];
    const update = () => setColumnCount(getHomeArticleWallColumnCount());
    mediaQueries.forEach((query) => query.addEventListener("change", update));
    return () => {
      mediaQueries.forEach((query) => query.removeEventListener("change", update));
    };
  }, []);

  return columnCount;
}

function HomePreviewCard({
  categoryIcons,
  proxySettings,
  t,
  tool
}: {
  categoryIcons: CategoryIconSettings["tools"];
  proxySettings: ProxySettings;
  t: Messages;
  tool: Tool;
}) {
  const palette = getTilePalette(tool.name);
  const repository = getPublicToolRepo(tool.url);
  const avatarSource = repository?.avatar
    ? proxifyUrl(repository.avatar, proxySettings, { resourceType: "image" })
    : proxifyUrl(createToolSiteIconPath(tool.url), proxySettings, { resourceType: "image" });
  const [avatarFailed, setAvatarFailed] = useState(false);
  const showAvatar = Boolean(avatarSource) && !avatarFailed;

  return (
    <a className="home-preview-card" href={toolPath(tool.id)}>
      <div className="home-preview-card-head">
        <span
          className={`home-preview-card-avatar${showAvatar ? " has-image" : ""}`}
          style={
            showAvatar
              ? undefined
              : { backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }
          }
        >
          {showAvatar ? (
            <img
              alt=""
              decoding="sync"
              loading="lazy"
              onError={() => setAvatarFailed(true)}
              referrerPolicy="no-referrer"
              src={avatarSource}
            />
          ) : (
            getToolInitials(tool.name)
          )}
        </span>
        <strong>{tool.name}</strong>
      </div>
      <p>{tool.description}</p>
      <span className="home-preview-card-tag">{getCategoryLabel(tool.category, t)}</span>
    </a>
  );
}

function HomePage({
  articleCategoryIcons,
  articleError,
  articles,
  categories,
  categoryIcons,
  categoryNotice,
  isLoading,
  isArticlesLoading,
  locale,
  onLocaleChange,
  onRetryArticles,
  onRetryTools,
  onThemeChange,
  proxySettings,
  searchArticles,
  searchTools,
  showArticleSkeletons,
  showToolSkeletons,
  t,
  themeMode,
  toolCategoryCounts,
  toolLoadError,
  toolCategoryCount,
  totalToolCount,
  featuredTools,
  tools
}: {
  articleCategoryIcons: CategoryIconSettings["articles"];
  featuredTools: Tool[];
  articleError: string;
  articles: ArticleSummary[];
  categories: string[];
  categoryIcons: CategoryIconSettings["tools"];
  categoryNotice: ReactNode;
  isLoading: boolean;
  isArticlesLoading: boolean;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onRetryArticles: () => void;
  onRetryTools: () => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  proxySettings: ProxySettings;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  showArticleSkeletons: boolean;
  showToolSkeletons: boolean;
  t: Messages;
  themeMode: ThemeMode;
  toolCategoryCounts: Record<string, number> | null;
  toolLoadError: string;
  toolCategoryCount: number | null;
  totalToolCount: number | null;
  tools: Tool[];
}) {
  const latestTools = tools.slice(0, 6);
  const latestArticles = articles.slice(0, 6);
  const [previewSearchOpenRequest, setPreviewSearchOpenRequest] = useState(0);
  const articleWallColumnCount = useHomeArticleWallColumnCount();
  const articleWallColumns = distributeArticleWallColumns(latestArticles, articleWallColumnCount);
  const articleWallStateClass =
    isArticlesLoading || (articleError && latestArticles.length === 0)
      ? ""
      : latestArticles.length === 0
        ? " is-empty"
        : latestArticles.length === 1
          ? " is-single"
          : latestArticles.length === 2
            ? " is-sparse"
            : "";
  const articleText = getArticleText(locale);
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings);
  const homeHero = getLocalizedHomeHeroContent(siteSettings, locale, t);
  const marqueeCategories = categories.filter(
    (category) => !isAllCategoryValue(category) && !isFeaturedCategoryValue(category)
  );
  const previewCategories = marqueeCategories.slice(0, 4);
  const previewTools = latestTools.slice(0, 6);
  const stats = [
    {
      value: totalToolCount === null ? "—" : String(totalToolCount),
      label: t.home.heroStatsTools
    },
    {
      value: toolCategoryCount === null ? "—" : String(toolCategoryCount),
      label: t.home.heroStatsCategories
    },
    {
      value: "中 / EN",
      label: t.home.heroStatsLanguages
    }
  ];

  return (
    <div className="home-shell home-page-shell">
      <HomeHeader
        activePage="home"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        searchOpenRequest={previewSearchOpenRequest}
        showSearch={false}
        t={t}
        themeMode={themeMode}
      />

      <main className="home-main">
        <section className="home-hero">
          <div className="home-hero-glow" aria-hidden="true" />
          <div className="hero-content">
            <a className="hero-pill" href="/tools">
              <Sparkles size={16} />
              {toolCategoryCount === null ? t.home.exploreAll : t.home.browseCategories(toolCategoryCount)}
              <ArrowUpRight size={18} />
            </a>
            <div className="home-hero-copy">
              <h1>
                <span className="hero-title-line">{homeHero.titleTop}</span>
                <span className="hero-title-accent">{homeHero.titleBottom}</span>
              </h1>
              <p>{homeHero.description}</p>
            </div>
            <div className="hero-actions">
              <PublicGlowAction href="/tools">
                {t.home.exploreAll}
              </PublicGlowAction>
              <a className="ghost-button hero-ghost" href="/submit">
                {t.actions.submitTool}
              </a>
            </div>
            <div className="hero-stats">
              {stats.map((stat) => (
                <div className="hero-stat" key={stat.label}>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>

            <div className="home-preview">
              <div className="home-preview-window">
                <div className="home-preview-bar">
                  <span className="home-preview-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="home-preview-url">{siteName} / tools</span>
                  <button
                    className="home-preview-search"
                    onClick={() => setPreviewSearchOpenRequest((value) => value + 1)}
                    type="button"
                  >
                    <Search size={13} />
                    {t.home.previewSearchPlaceholder}
                    <kbd>Ctrl K</kbd>
                  </button>
                </div>
                <div className="home-preview-body">
                  <aside className="home-preview-side">
                    <span className="home-preview-side-title">{t.home.previewSidebarTitle}</span>
                    <span className="home-preview-side-item is-active">
                      <Boxes size={14} />
                      <span>{getCategoryLabel("All", t)}</span>
                    </span>
                    {previewCategories.map((category) => (
                      <span className="home-preview-side-item" key={category}>
                        <CategoryIcon category={category} icon={categoryIcons[category]} size={14} />
                        <span>{getCategoryLabel(category, t)}</span>
                      </span>
                    ))}
                  </aside>
                  <div className="home-preview-main">
                    <div className="home-preview-main-head">
                      <span className="home-preview-main-title">{t.home.latestTools}</span>
                      <a className="home-preview-main-link" href="/tools#tools-list">
                        {t.home.previewAllTools} →
                      </a>
                    </div>
                    <div className="home-preview-grid">
                      {previewTools.length > 0
                        ? previewTools.map((tool) => (
                            <HomePreviewCard
                              categoryIcons={categoryIcons}
                              key={tool.id}
                              proxySettings={proxySettings}
                              t={t}
                              tool={tool}
                            />
                          ))
                        : Array.from({ length: 6 }).map((_, index) => (
                            <div className="home-preview-card is-placeholder" key={index}>
                              <span className="home-preview-line is-short" />
                              <span className="home-preview-line" />
                              <span className="home-preview-line is-medium" />
                            </div>
                          ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <CategoryMarquee
          categories={marqueeCategories}
          categoryIcons={categoryIcons}
          counts={toolCategoryCounts}
          t={t}
        />

        <section className="home-section home-audience">
          <div className="home-audience-head">
            <h2 className="home-audience-title">{t.home.audienceTitle}</h2>
            <p className="home-audience-desc">{t.home.audienceDescription}</p>
          </div>
          <div className="home-audience-grid">
            {t.home.audienceCards.map((card, index) => (
              <article className="home-audience-card" key={card.title}>
                <AudienceGlyph index={index} />
                <h3>{card.title}</h3>
                <p>{card.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-section home-features">
          <div className="home-block-head is-center home-features-head">
            <div className="home-features-title">
              <h2>{t.home.featuresTitle}</h2>
              <svg
                aria-hidden="true"
                className="home-features-scribble"
                fill="none"
                viewBox="0 0 316 22"
              >
                <path
                  d="M5 12C56 4 108 3 160 7s104 8 151 2"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="4"
                />
                <path
                  d="M46 18c42-5 86-5 130-2s84 4 124-2"
                  opacity="0.5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
            <p>{t.home.featuresDescription}</p>
          </div>
          <div className="home-feature-bento">
            {HOME_FEATURE_ROWS.map((row) => (
              <div
                className={`home-bento-row ${row.columns}`}
                key={`${row.columns}-${row.items[0].visual}`}
              >
                {row.items.map((slot) => {
                  const feature = t.home.features[slot.featureIndex];
                  if (!feature) return null;
                  return (
                    <article
                      className={`home-bento-card is-${slot.visual} is-${slot.order}`}
                      key={feature.title}
                    >
                      <div className="home-bento-copy">
                        <span className="home-bento-badge">{feature.tag}</span>
                        <div className="home-bento-copy-body">
                          <h3>{feature.title}</h3>
                          <p>{feature.description}</p>
                        </div>
                      </div>
                      <div className={`home-bento-visual is-${slot.visual}`}>
                        {slot.visual === "directory" ? (
                          <DirectoryShowcase locale={locale} t={t} />
                        ) : slot.visual === "search" ? (
                          <SearchShowcase locale={locale} t={t} />
                        ) : slot.visual === "articles" ? (
                          <ArticleShowcase locale={locale} t={t} />
                        ) : slot.visual === "categories" ? (
                          <CategoryShowcase locale={locale} t={t} />
                        ) : slot.visual === "submit" ? (
                          <SubmitShowcase locale={locale} t={t} />
                        ) : (
                          <ComfortShowcase
                            locale={locale}
                            onLocaleChange={onLocaleChange}
                            onThemeChange={onThemeChange}
                            t={t}
                            themeMode={themeMode}
                          />
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        <section className="home-section" id="latest-tools">
          {categoryNotice}
          <div className="home-block-head is-center">
            <h2>{t.home.latestTools}</h2>
            <p>{t.home.latestToolsDescription}</p>
          </div>
          <div className="home-tools-showcase tools-page">
            {featuredTools.length > 0 && totalToolCount !== 0 ? (
              <ToolFeaturedCarousel
                categoryIcons={categoryIcons}
                key={featuredTools.map((tool) => tool.id).join("|")}
                proxySettings={proxySettings}
                t={t}
                tools={featuredTools}
              />
            ) : null}
            <div
              className={`home-tool-grid${
                isLoading && !(toolLoadError && latestTools.length === 0) && !showToolSkeletons
                  ? " is-skeleton-pending"
                  : ""
              }`}
            >
              {toolLoadError && latestTools.length === 0 ? (
                <PublicLoadError busy={isLoading} message={toolLoadError} onRetry={onRetryTools} t={t} />
              ) : isLoading ? (
                Array.from({ length: 6 }).map((_, index) => <ArticleBlogSkeleton key={index} />)
              ) : latestTools.length > 0 ? (
                latestTools.map((tool) => (
                  <ToolGridCard
                    categoryIcons={categoryIcons}
                    key={tool.id}
                    proxySettings={proxySettings}
                    t={t}
                    tool={tool}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <div className="empty-state-title">
                    <PanelLeft size={24} />
                    <h2>
                      {totalToolCount === 0
                        ? t.empty.libraryTitle
                        : t.empty.title}
                    </h2>
                  </div>
                  <p>
                    {totalToolCount === 0
                      ? t.empty.libraryDescription
                      : t.empty.description}
                  </p>
                  {totalToolCount === 0 ? (
                    <a
                      className="primary-button empty-state-action"
                      href={getAdminPath("import-export")}
                    >
                      {t.empty.libraryAction}
                      <ArrowUpRight size={15} />
                    </a>
                  ) : null}
                </div>
              )}
            </div>
          </div>
          <div className="section-action">
            <PublicGlowAction href="/tools">
              {t.home.moreTools}
            </PublicGlowAction>
          </div>
        </section>

        <section className="home-section" id="latest-articles">
          <div className="home-block-head is-center">
            <h2>{t.home.latestArticles}</h2>
            <p>{t.home.latestArticlesDescription}</p>
          </div>
          <div
            className={`home-article-wall${articleWallStateClass}${
              isArticlesLoading &&
              !(articleError && latestArticles.length === 0) &&
              !showArticleSkeletons
                ? " is-skeleton-pending"
                : ""
            }`}
          >
            {articleError && latestArticles.length === 0 ? (
              <PublicLoadError busy={isArticlesLoading} message={articleError} onRetry={onRetryArticles} t={t} />
            ) : isArticlesLoading ? (
              Array.from({ length: 6 }).map((_, index) => (
                <ArticleItemSkeleton key={index} variant="wall" />
              ))
            ) : latestArticles.length > 0 ? (
              articleWallColumns
                .filter((column) => column.length > 0)
                .map((column, index) => (
                  <div className="home-article-column" key={index}>
                    {column.map((article) => (
                      <ArticleListItem
                        article={article}
                        articleText={articleText}
                        categoryIcons={articleCategoryIcons}
                        key={article.id}
                        t={t}
                        variant="wall"
                      />
                    ))}
                  </div>
                ))
            ) : (
              <div className="empty-state article-empty-state">
                <div className="empty-state-title">
                  <FileText size={24} />
                  <h2>{articleText.publicEmptyTitle}</h2>
                </div>
                <p>
                  {articleText.publicEmptyDescription}
                </p>
              </div>
            )}
          </div>
          <div className="section-action">
            <PublicGlowAction href="/articles">
              {t.home.moreArticles}
            </PublicGlowAction>
          </div>
        </section>

        <section className="home-section home-faq">
          <div className="home-faq-layout">
            <div className="home-block-head home-faq-intro">
              <h2>{t.home.faqTitle}</h2>
              <svg className="home-faq-scribble" viewBox="0 0 220 26" fill="none" aria-hidden="true">
                <path d="M4 16C28 6 52 6 76 13s48 10 72 2 44-12 64-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <path d="M18 22c22-7 44-7 66-1s44 8 66 1 40-9 58-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
              </svg>
            </div>
            <div className="home-faq-list">
              {t.home.faqItems(siteName).map((item) => (
                <details className="home-faq-item" key={item.question}>
                  <summary>
                    <h3>{item.question}</h3>
                    <ChevronDown size={24} strokeWidth={1.75} />
                  </summary>
                  <div className="home-faq-answer">
                    {item.answer.split("\n\n").map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="home-cta">
          <div className="home-cta-inner">
            <span className="home-cta-wordmark" aria-hidden="true">tools</span>
            <h2>{t.home.ctaTitle}</h2>
            <p>{t.home.ctaDescription}</p>
            <div className="hero-actions home-cta-actions">
              <PublicGlowAction href="/tools">
                {t.home.exploreAll}
              </PublicGlowAction>
              <a className="ghost-button hero-ghost" href="/submit">
                {t.actions.submitTool}
              </a>
            </div>
          </div>
        </section>
      </main>

      <HomeFooter t={t} />
    </div>
  );
}

function ToolCover({
  categoryIcons,
  proxySettings,
  tool
}: {
  categoryIcons: CategoryIconSettings["tools"];
  proxySettings: ProxySettings;
  tool: Tool;
}) {
  const palette = getTilePalette(tool.name || tool.category);
  const source = proxifyUrl(createToolPreviewSource(tool), proxySettings, {
    resourceType: "image"
  });
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(source) && !failed;

  return (
    <span
      className="blog-cover"
      style={
        showImage
          ? undefined
          : { backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }
      }
    >
      {showImage ? (
        <img
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setFailed(true)}
          src={source}
        />
      ) : (
        <span className="blog-cover-fallback">
          <span className="blog-cover-badge">
            <CategoryIcon
              category={tool.category}
              icon={categoryIcons[tool.category]}
              size={48}
            />
          </span>
        </span>
      )}
    </span>
  );
}

function readToolCardTagsVisibleCount(toolId: string, fallback: number) {
  if (typeof document === "undefined") return fallback;
  const track = Array.from(document.querySelectorAll<HTMLElement>(".tools-card-tags")).find(
    (element) => element.dataset.toolTags === toolId
  );
  if (!track) return fallback;
  let count = 0;
  for (const child of Array.from(track.children) as HTMLElement[]) {
    if (child.style.visibility !== "hidden") count += 1;
  }
  return count > 0 ? count : fallback;
}

function ToolCardTags({ tags, toolId }: { tags: string[]; toolId: string }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [visibleCount, setVisibleCount] = useState(() =>
    readToolCardTagsVisibleCount(toolId, tags.length)
  );

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const trackRect = track.getBoundingClientRect();
      if (trackRect.width <= 0) return;
      let count = 0;
      for (const child of Array.from(track.children) as HTMLElement[]) {
        if (child.getBoundingClientRect().right <= trackRect.right + 0.5) count += 1;
        else break;
      }
      setVisibleCount(Math.max(1, count));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [tags]);

  return (
    <div className="tools-card-tags" data-tool-tags={toolId} ref={trackRef}>
      {tags.map((tag, index) => (
        <span
          className="tools-card-tag"
          key={tag}
          style={index >= visibleCount ? { visibility: "hidden" } : undefined}
        >
          {tag}
        </span>
      ))}
    </div>
  );
}

function ToolMeta({
  categoryIcons,
  language = false,
  proxySettings,
  t,
  tool
}: {
  categoryIcons: CategoryIconSettings["tools"];
  language?: boolean;
  proxySettings: ProxySettings;
  t: Messages;
  tool: Tool;
}) {
  const palette = getTilePalette(tool.category);
  const repository = getPublicToolRepo(tool.url);
  const owner = repository ? repository.path.split("/")[0] : "";
  const categoryLabel = getCategoryLabel(tool.category, t);
  const authorName = owner || categoryLabel;
  const subLabel = [
    owner ? categoryLabel : "",
    language && tool.githubLanguage ? tool.githubLanguage : ""
  ]
    .filter(Boolean)
    .join(" · ");
  const avatarSource = repository?.avatar
    ? proxifyUrl(repository.avatar, proxySettings, { resourceType: "image" })
    : proxifyUrl(createToolSiteIconPath(tool.url), proxySettings, { resourceType: "image" });
  const [avatarFailed, setAvatarFailed] = useState(false);
  const showAvatar = Boolean(avatarSource) && !avatarFailed;

  return (
    <div className="blog-meta">
      <span
        className={`blog-meta-avatar${showAvatar ? " has-image" : ""}`}
        style={
          showAvatar
            ? undefined
            : { backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }
        }
      >
        {showAvatar ? (
          <img
            alt=""
            loading="lazy"
            decoding="sync"
            className="tool-meta-avatar-image"
            onError={() => setAvatarFailed(true)}
            referrerPolicy="no-referrer"
            src={avatarSource}
          />
        ) : (
          <CategoryIcon category={tool.category} icon={categoryIcons[tool.category]} size={17} />
        )}
      </span>
      <span className="tool-meta-copy">
        <span className="tool-meta-author">{authorName}</span>
        {subLabel ? <span className="tool-meta-sub">{subLabel}</span> : null}
      </span>
    </div>
  );
}

function ToolGridCard({
  categoryIcons,
  proxySettings,
  t,
  tool
}: {
  categoryIcons: CategoryIconSettings["tools"];
  proxySettings: ProxySettings;
  t: Messages;
  tool: Tool;
}) {
  return (
    <article className="blog-card">
      <a
        aria-hidden="true"
        className="blog-card-cover"
        href={toolPath(tool.id)}
        tabIndex={-1}
      >
        <ToolCover
          categoryIcons={categoryIcons}
          proxySettings={proxySettings}
          tool={tool}
        />
      </a>
      <div className="blog-card-body">
        <div className="blog-card-title-wrap">
          <a className="blog-card-title" href={toolPath(tool.id)}>
            {tool.name}
          </a>
          {tool.featured ? (
            <span className="tool-meta-featured">
              <Star fill="currentColor" size={14} />
              {t.tool.featured}
            </span>
          ) : null}
        </div>
        <ToolMeta
          categoryIcons={categoryIcons}
          proxySettings={proxySettings}
          t={t}
          tool={tool}
        />
        <p className="blog-card-summary">{tool.description}</p>
        {tool.tags.length > 0 ? <ToolCardTags tags={tool.tags} toolId={tool.id} /> : null}
      </div>
    </article>
  );
}

const FEATURED_WHEEL_THRESHOLD = 30;
const FEATURED_WHEEL_COOLDOWN = 500;
const FEATURED_WHEEL_GESTURE_GAP = 150;
const FEATURED_WHEEL_ACCUM_GAP = 450;
const FEATURED_SWIPE_THRESHOLD = 40;
const FEATURED_CLICK_SUPPRESS_MS = 350;
const FEATURED_INTERVAL = 5000;
const FEATURED_TRANSITION_MS = 550;

function ToolFeaturedCarousel({
  categoryIcons,
  proxySettings,
  t,
  tools
}: {
  categoryIcons: CategoryIconSettings["tools"];
  proxySettings: ProxySettings;
  t: Messages;
  tools: Tool[];
}) {
  const count = tools.length;
  const [index, setIndex] = useState(0);
  const [trackPos, setTrackPos] = useState(1);
  const [animating, setAnimating] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const paused = hovered || focused || dragging;
  const featuredCardRef = useRef<HTMLElement | null>(null);
  const trackPosRef = useRef(trackPos);
  trackPosRef.current = trackPos;
  const wheelAccumRef = useRef(0);
  const lastWheelAtRef = useRef(0);
  const lastAccumAtRef = useRef(0);
  const cooldownUntilRef = useRef(0);
  const flipGestureRef = useRef(false);
  const releaseScrollRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    axis: "x" | "y" | null;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const clickSuppressTimerRef = useRef(0);
  const wasPausedRef = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const slides = count > 0 ? [tools[count - 1], ...tools, tools[0]] : [];

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => () => window.clearTimeout(clickSuppressTimerRef.current), []);

  function goTo(nextIndex: number) {
    if (count <= 1) return;
    const normalized = ((nextIndex % count) + count) % count;
    const currentPos = trackPosRef.current;
    pendingRef.current = null;
    setCycle((value) => value + 1);
    if (reduceMotion) {
      setAnimating(false);
      setTrackPos(normalized + 1);
      setIndex(normalized);
      return;
    }
    const basePos = currentPos === count + 1 ? 1 : currentPos === 0 ? count : currentPos;
    const baseIndex = basePos - 1;
    let targetPos = normalized + 1;
    if (baseIndex === count - 1 && normalized === 0) {
      targetPos = count + 1;
    } else if (baseIndex === 0 && normalized === count - 1) {
      targetPos = 0;
    }
    setIndex(normalized);
    if (basePos !== currentPos) {
      // 回卷转场停在 clone 位时先无动画落到真实位，下一帧再滑向目标，避免整条轨道扫过
      setAnimating(false);
      setTrackPos(basePos);
      if (targetPos !== basePos) pendingRef.current = targetPos;
      return;
    }
    setAnimating(true);
    setTrackPos(targetPos);
  }

  useEffect(() => {
    const pending = pendingRef.current;
    if (pending === null) return;
    const frame = window.requestAnimationFrame(() => {
      if (pendingRef.current !== pending) return;
      pendingRef.current = null;
      setAnimating(true);
      setTrackPos(pending);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [trackPos]);

  useEffect(() => {
    if (trackPos !== count + 1 && trackPos !== 0) return;
    const settledPos = trackPos === count + 1 ? 1 : count;
    if (reduceMotion) {
      setAnimating(false);
      setTrackPos(settledPos);
      return;
    }
    const timer = window.setTimeout(() => {
      setAnimating(false);
      setTrackPos(settledPos);
    }, FEATURED_TRANSITION_MS + 120);
    return () => window.clearTimeout(timer);
  }, [trackPos, count, reduceMotion]);

  function handleTransitionEnd() {
    if (trackPos === count + 1) {
      setAnimating(false);
      setTrackPos(1);
    } else if (trackPos === 0) {
      setAnimating(false);
      setTrackPos(count);
    }
  }

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setTimeout(() => goTo(index + 1), FEATURED_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [count, paused, index, cycle, reduceMotion]);

  useEffect(() => {
    if (wasPausedRef.current && !paused) {
      setCycle((value) => value + 1);
    }
    wasPausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (count > 0 && index >= count) {
      pendingRef.current = null;
      setIndex(0);
      setAnimating(false);
      setTrackPos(1);
      setDragOffset(0);
    }
  }, [index, count]);

  useEffect(() => {
    const node = featuredCardRef.current;
    if (!node || count <= 1) return;
    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const dominant =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!dominant) return;
      const now = Date.now();
      const continuous = now - lastWheelAtRef.current < FEATURED_WHEEL_GESTURE_GAP;
      lastWheelAtRef.current = now;
      if (!continuous) {
        flipGestureRef.current = false;
        releaseScrollRef.current = false;
      }
      if (now - lastAccumAtRef.current >= FEATURED_WHEEL_ACCUM_GAP) {
        wheelAccumRef.current = 0;
      }
      if (releaseScrollRef.current) return;
      if (now < cooldownUntilRef.current) {
        event.preventDefault();
        wheelAccumRef.current = 0;
        return;
      }
      if (continuous && flipGestureRef.current) {
        if (Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
          flipGestureRef.current = false;
          releaseScrollRef.current = true;
          return;
        }
        // 横向连续滑动（触控板惯性）一次手势只翻一张，冷却结束后继续拦截剩余事件
        event.preventDefault();
        return;
      }
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
      wheelAccumRef.current += dominant * scale;
      lastAccumAtRef.current = now;
      if (Math.abs(wheelAccumRef.current) < FEATURED_WHEEL_THRESHOLD) return;
      const direction = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      cooldownUntilRef.current = now + FEATURED_WHEEL_COOLDOWN;
      flipGestureRef.current = true;
      goTo(index + direction);
    };
    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", handleWheel);
    };
  }, [count, index, reduceMotion]);

  function resetWheelGesture() {
    wheelAccumRef.current = 0;
    lastAccumAtRef.current = 0;
    lastWheelAtRef.current = 0;
    cooldownUntilRef.current = 0;
    flipGestureRef.current = false;
    releaseScrollRef.current = false;
  }

  function suppressClick() {
    suppressClickRef.current = true;
    window.clearTimeout(clickSuppressTimerRef.current);
    clickSuppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
    }, FEATURED_CLICK_SUPPRESS_MS);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (count <= 1 || event.pointerType === "mouse" || event.button !== 0) return;
    window.clearTimeout(clickSuppressTimerRef.current);
    suppressClickRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: null
    };
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (drag.axis === "x") {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // 指针已结束等无法捕获的情况忽略，仍按原逻辑继续拖拽
        }
      }
    }
    if (drag.axis !== "x") return;
    setAnimating(false);
    setDragOffset(dx);
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (drag.axis !== "x") return;
    const dx = event.clientX - drag.startX;
    if (!cancelled && Math.abs(dx) >= 12) {
      suppressClick();
    }
    setDragOffset(0);
    setAnimating(true);
    if (!cancelled && Math.abs(dx) >= FEATURED_SWIPE_THRESHOLD) {
      goTo(index + (dx < 0 ? 1 : -1));
    }
  }

  function handleClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    window.clearTimeout(clickSuppressTimerRef.current);
    event.preventDefault();
    event.stopPropagation();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (count <= 1) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(index + 1);
    }
  }

  if (count === 0) return null;

  return (
    <div
      className={`tools-featured-carousel${paused ? " is-paused" : ""}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
      onFocus={() => setFocused(true)}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        resetWheelGesture();
        setHovered(false);
      }}
      style={{ "--tools-featured-interval": `${FEATURED_INTERVAL}ms` } as CSSProperties}
    >
      <article
        className="blog-latest tools-featured"
        onMouseLeave={resetWheelGesture}
        ref={featuredCardRef}
      >
        <div
          className="tools-featured-viewport"
          onClickCapture={handleClickCapture}
          onLostPointerCapture={(event) => finishDrag(event, true)}
          onPointerCancel={(event) => finishDrag(event, true)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
        >
          <div
            className="tools-featured-track"
            onTransitionEnd={(event) => {
              if (
                event.target === event.currentTarget &&
                event.propertyName === "transform"
              ) {
                handleTransitionEnd();
              }
            }}
            style={{
              transform: `translateX(calc(-${trackPos * 100}% + ${dragOffset}px))`,
              transition:
                animating && dragOffset === 0 && !reduceMotion
                  ? `transform ${FEATURED_TRANSITION_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1)`
                  : "none"
            }}
          >
            {slides.map((featured, slideIndex) => (
              <div
                aria-hidden={slideIndex !== trackPos || undefined}
                className="tools-featured-slide"
                inert={slideIndex !== trackPos}
                key={`${featured.id}-${slideIndex}`}
              >
                <a
                  aria-hidden="true"
                  className="blog-latest-cover"
                  href={toolPath(featured.id)}
                  tabIndex={-1}
                >
                  <ToolCover
                    categoryIcons={categoryIcons}
                    proxySettings={proxySettings}
                    tool={featured}
                  />
                </a>
                <div className="blog-latest-copy">
                  <span className="blog-latest-label">{t.toolsPage.featuredTool}</span>
                  <div className="blog-latest-text">
                    <a className="blog-latest-title" href={toolPath(featured.id)}>
                      {featured.name}
                    </a>
                    <p className="blog-latest-summary">{featured.description}</p>
                  </div>
                  <ToolMeta
                    categoryIcons={categoryIcons}
                    language
                    proxySettings={proxySettings}
                    t={t}
                    tool={featured}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </article>
      {count > 1 ? (
        <div className="tools-featured-controls">
          <button
            aria-label={t.pagination.previous}
            className="tools-featured-arrow is-prev"
            onClick={() => goTo(index - 1)}
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={16} />
          </button>
          <div className="tools-featured-dots">
            {tools.map((tool, dotIndex) => (
              <button
                aria-current={dotIndex === index ? "true" : undefined}
                aria-label={t.pagination.page(dotIndex + 1)}
                className={`tools-featured-dot${dotIndex === index ? " is-active" : ""}`}
                key={tool.id}
                onClick={() => goTo(dotIndex)}
                type="button"
              >
                {dotIndex === index ? (
                  <span
                    aria-hidden="true"
                    className="tools-featured-dot-progress"
                    key={cycle}
                  />
                ) : null}
              </button>
            ))}
          </div>
          <button
            aria-label={t.pagination.next}
            className="tools-featured-arrow is-next"
            onClick={() => goTo(index + 1)}
            type="button"
          >
            <ChevronRight aria-hidden="true" size={16} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CardVisibilitySwitch({
  checked,
  label,
  onChange,
  placeholder = false
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  placeholder?: boolean;
}) {
  return (
    <button
      aria-checked={checked}
      aria-hidden={placeholder || undefined}
      className={`blog-card-switch${checked ? " is-on" : ""}${placeholder ? " is-placeholder" : ""}`}
      onClick={() => onChange(!checked)}
      role="switch"
      tabIndex={placeholder ? -1 : undefined}
      type="button"
    >
      <span className="blog-card-switch-label">{label}</span>
      <span aria-hidden="true" className="blog-card-switch-track">
        <span className="blog-card-switch-thumb" />
      </span>
    </button>
  );
}

export function CategoryPage({
  activeCategory,
  categories,
  categoryIcons,
  categoryNotice,
  currentPage,
  featuredTools,
  hasFeaturedTools,
  hasMore,
  isLoading,
  isRefreshing,
  locale,
  onPageChange,
  onRetry,
  onLocaleChange,
  onThemeChange,
  onToggleFeaturedCard,
  proxySettings,
  searchArticles,
  searchTools,
  setActiveCategory,
  showFeaturedCard,
  showSkeletons,
  t,
  themeMode,
  toolLoadError,
  totalToolCount,
  tools
}: {
  activeCategory: string;
  categories: string[];
  categoryIcons: CategoryIconSettings["tools"];
  categoryNotice: ReactNode;
  currentPage: number;
  featuredTools: Tool[];
  hasFeaturedTools: boolean;
  hasMore: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  locale: Locale;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  onToggleFeaturedCard: (visible: boolean) => void;
  proxySettings: ProxySettings;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  setActiveCategory: (category: string) => void;
  showFeaturedCard: boolean;
  showSkeletons: boolean;
  t: Messages;
  themeMode: ThemeMode;
  toolLoadError: string;
  totalToolCount: number | null;
  tools: Tool[];
}) {
  const isAllCategory = isAllCategoryValue(activeCategory);
  const isFeaturedCategory = isFeaturedCategoryValue(activeCategory);
  const allToolsLabel = isAllCategory
    ? t.toolsPage.allTools
    : getCategoryLabel(activeCategory, t);
  const showFeaturedCarousel =
    showFeaturedCard &&
    currentPage === 1 &&
    !isFeaturedCategory &&
    !isLoading &&
    hasFeaturedTools &&
    featuredTools.length > 0;
  const showFeaturedCardToggle = hasFeaturedTools;
  const featuredCardToggleVisible = hasFeaturedTools && !isFeaturedCategory;

  const gridTools = tools;
  const totalPages =
    totalToolCount === null
      ? null
      : Math.max(1, Math.ceil(totalToolCount / CATEGORY_PAGE_SIZE));
  const landOnListRef = useRef(
    typeof window !== "undefined" &&
      window.location.hash === `#${TOOL_LIST_SECTION_ID}` &&
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
        ?.type !== "reload"
  );

  useEffect(() => {
    if (!landOnListRef.current || isLoading) return;
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(TOOL_LIST_SECTION_ID);
      if (!target) return;
      target.scrollIntoView({ block: "start" });
      if (window.location.hash === `#${TOOL_LIST_SECTION_ID}`) {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`
        );
      }
      const featuredSettled =
        !showFeaturedCard ||
        !hasFeaturedTools ||
        featuredTools.length > 0 ||
        currentPage > 1 ||
        isFeaturedCategoryValue(activeCategory);
      if (featuredSettled) landOnListRef.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    activeCategory,
    currentPage,
    featuredTools.length,
    hasFeaturedTools,
    isLoading,
    showFeaturedCard
  ]);

  function handleCategorySelect(category: string) {
    landOnListRef.current = false;
    if (category === activeCategory && currentPage > 1) {
      onPageChange(1);
      return;
    }
    setActiveCategory(category);
    scrollToolListIntoView();
  }

  return (
    <div className="home-shell">
      <HomeHeader
        activePage="category"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        t={t}
        themeMode={themeMode}
      />

      <main className="category-page tools-page">
        <section className="category-page-hero blog-hero">
          <PageHeroDecor variant="tools" />
          <h1>{t.nav.category}</h1>
          <p>{t.hero.description}</p>
        </section>

        <div className="blog-body">
          {categoryNotice}
          {showFeaturedCarousel ? (
            <ToolFeaturedCarousel
              categoryIcons={categoryIcons}
              key={featuredTools.map((tool) => tool.id).join("|")}
              proxySettings={proxySettings}
              t={t}
              tools={featuredTools}
            />
          ) : null}

          <section className="blog-all" id={TOOL_LIST_SECTION_ID} aria-label={allToolsLabel}>
            <div className="blog-all-head">
              {showFeaturedCardToggle ? (
                <div className="blog-all-toolbar">
                  <CardVisibilitySwitch
                    checked={showFeaturedCard}
                    label={t.toolsPage.showFeaturedCard}
                    onChange={onToggleFeaturedCard}
                    placeholder={!featuredCardToggleVisible}
                  />
                </div>
              ) : null}
              <h2 title={allToolsLabel}>{allToolsLabel}</h2>
              {categories.length > 0 ? (
                <BlogCategoryFilters
                  activeCategory={activeCategory}
                  ariaLabel={t.nav.category}
                  categories={categories}
                  categoryIcons={categoryIcons}
                  featuredCategory={ADMIN_FEATURED_CATEGORY}
                  getLabel={(category) => getCategoryLabel(category, t)}
                  onSelect={handleCategorySelect}
                  scrollLabels={t.categoryScroll}
                />
              ) : null}
            </div>

            {toolLoadError && tools.length === 0 ? (
              <PublicLoadError busy={isLoading} message={toolLoadError} onRetry={onRetry} t={t} />
            ) : isLoading ? (
              <div
                aria-hidden="true"
                className={`blog-grid${showSkeletons ? "" : " is-pending"}`}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <ArticleBlogSkeleton key={index} />
                ))}
              </div>
            ) : gridTools.length > 0 ? (
              <div
                aria-busy={isRefreshing || undefined}
                className={`blog-grid${isRefreshing ? " is-refreshing" : ""}`}
              >
                {gridTools.map((tool) => (
                  <ToolGridCard
                    categoryIcons={categoryIcons}
                    key={tool.id}
                    proxySettings={proxySettings}
                    t={t}
                    tool={tool}
                  />
                ))}
              </div>
            ) : showFeaturedCarousel ? null : (
              <div className="empty-state">
                <div className="empty-state-title">
                  <PanelLeft size={24} />
                  <h2>
                    {totalToolCount === 0 ? t.empty.libraryTitle : t.empty.title}
                  </h2>
                </div>
                <p>
                  {totalToolCount === 0
                    ? t.empty.libraryDescription
                    : t.empty.description}
                </p>
                {totalToolCount === 0 ? (
                  <a
                    className="primary-button empty-state-action"
                    href={getAdminPath("import-export")}
                  >
                    {t.empty.libraryAction}
                    <ArrowUpRight size={15} />
                  </a>
                ) : null}
              </div>
            )}

            {currentPage > 1 || (gridTools.length > 0 && (totalPages ?? 1) > 1) ? (
              <BlogPagination
                currentPage={currentPage}
                hasNextPage={hasMore && currentPage < (totalPages ?? currentPage)}
                isLoading={isRefreshing}
                onPageChange={onPageChange}
                t={t}
                totalPages={totalPages ?? 1}
              />
            ) : null}
          </section>
        </div>
      </main>

      <HomeFooter t={t} />
    </div>
  );
}

function BlogCover({
  article,
  categoryIcons,
  iconSize = 48,
  proxySettings
}: {
  article: ArticleSummary;
  categoryIcons: CategoryIconSettings["articles"];
  iconSize?: number;
  proxySettings: ProxySettings;
}) {
  const palette = getTilePalette(article.title || article.category);
  const [failed, setFailed] = useState(false);
  const source = article.coverImage
    ? proxifyUrl(article.coverImage, proxySettings, { resourceType: "image" })
    : "";
  const showImage = Boolean(source) && !failed;

  return (
    <span
      className="blog-cover"
      style={
        showImage
          ? undefined
          : { backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }
      }
    >
      {showImage ? (
        <img
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setFailed(true)}
          src={source}
        />
      ) : (
        <span className="blog-cover-fallback">
          <span className="blog-cover-badge">
            <CategoryIcon
              category={article.category}
              icon={categoryIcons[article.category]}
              size={iconSize}
            />
          </span>
        </span>
      )}
    </span>
  );
}

function BlogMeta({
  article,
  articleText,
  categoryIcons,
  t
}: {
  article: ArticleSummary;
  articleText: ReturnType<typeof getArticleText>;
  categoryIcons: CategoryIconSettings["articles"];
  t: Messages;
}) {
  const palette = getTilePalette(article.category);
  const displayDate = formatAdminDate(article.published_at ?? article.updated_at);

  return (
    <div className="blog-meta">
      <span
        className="blog-meta-avatar"
        style={{ backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }}
      >
        <CategoryIcon category={article.category} icon={categoryIcons[article.category]} size={17} />
      </span>
      <span className="blog-meta-name">{getCategoryLabel(article.category, t)}</span>
      {displayDate ? (
        <>
          <i aria-hidden="true" className="blog-meta-divider" />
          <span className="blog-meta-date">{articleText.publishedOn(displayDate)}</span>
        </>
      ) : null}
    </div>
  );
}

function ArticleBlogSkeleton() {
  return (
    <div aria-hidden="true" className="blog-card blog-card-skeleton">
      <div className="blog-card-cover">
        <span className="skeleton-shimmer blog-skeleton-cover" />
      </div>
      <div className="blog-card-body">
        <div className="blog-card-title-wrap">
          <span className="skeleton-shimmer skeleton-line is-long" />
          <span className="skeleton-shimmer skeleton-line is-medium" />
        </div>
        <div className="blog-meta">
          <span className="skeleton-shimmer blog-skeleton-avatar" />
          <span className="skeleton-shimmer skeleton-line is-short" />
        </div>
        <p className="blog-card-summary">
          <span className="skeleton-shimmer skeleton-line is-long" />
          <span className="skeleton-shimmer skeleton-line is-long" />
          <span className="skeleton-shimmer skeleton-line is-medium" />
        </p>
      </div>
    </div>
  );
}

export function ArticlesPage({
  activeCategory,
  articles,
  categories,
  categoryIcons,
  categoryNotice,
  currentPage,
  error,
  hasMore,
  isLoading,
  isRefreshing,
  locale,
  onLocaleChange,
  onPageChange,
  onRetry,
  onThemeChange,
  onToggleLatestCard,
  proxySettings,
  searchArticles,
  searchTools,
  setActiveCategory,
  showLatestCard,
  showSkeletons,
  totalArticleCount,
  t,
  themeMode
}: {
  activeCategory: string;
  articles: ArticleSummary[];
  categories: string[];
  categoryIcons: CategoryIconSettings["articles"];
  categoryNotice: ReactNode;
  currentPage: number;
  error: string;
  hasMore: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  onToggleLatestCard: (visible: boolean) => void;
  proxySettings: ProxySettings;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  setActiveCategory: (category: string) => void;
  showLatestCard: boolean;
  showSkeletons: boolean;
  totalArticleCount: number;
  t: Messages;
  themeMode: ThemeMode;
}) {
  const articleText = getArticleText(locale);
  const isAllCategory = isAllCategoryValue(activeCategory);
  const allPostsLabel = isAllCategory
    ? t.articlesPage.allPosts
    : getCategoryLabel(activeCategory, t);
  const totalPages = Math.max(
    1,
    Math.ceil(
      (isAllCategory
        ? Math.max(totalArticleCount - (showLatestCard ? ARTICLES_FEATURED_EXTRA : 0), 0)
        : totalArticleCount) / ARTICLES_PAGE_SIZE
    )
  );
  const latestArticle =
    showLatestCard && currentPage === 1 && isAllCategory && !isLoading && articles.length > 0
      ? articles[0]
      : null;
  const showLatestCardToggle = totalArticleCount > 0;
  const latestCardToggleVisible = isAllCategory && totalArticleCount > 0;
  const gridArticles = latestArticle ? articles.slice(1) : articles;

  function handleCategorySelect(category: string) {
    if (category === activeCategory && currentPage > 1) {
      onPageChange(1);
      return;
    }
    setActiveCategory(category);
    scrollPageToTop();
  }

  return (
    <div className="home-shell">
      <HomeHeader
        activePage="articles"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        t={t}
        themeMode={themeMode}
      />

      <main className="category-page articles-page">
        <section className="blog-hero">
          <PageHeroDecor variant="articles" />
          <h1>{t.articlesPage.title}</h1>
          <p>{t.articlesPage.description}</p>
        </section>

        <div className="blog-body">
          {categoryNotice}
          {latestArticle ? (
            <article className="blog-latest">
              <a
                aria-hidden="true"
                className="blog-latest-cover"
                href={createArticleHref(latestArticle.slug)}
                tabIndex={-1}
              >
                <BlogCover
                  article={latestArticle}
                  categoryIcons={categoryIcons}
                  iconSize={76}
                  proxySettings={proxySettings}
                />
              </a>
              <div className="blog-latest-copy">
                <span className="blog-latest-label">{t.articlesPage.latestPost}</span>
                <div className="blog-latest-text">
                  <a className="blog-latest-title" href={createArticleHref(latestArticle.slug)}>
                    {getArticleDisplayTitle(latestArticle)}
                  </a>
                  <p className="blog-latest-summary">
                    {cleanArticleDisplayText(latestArticle.summary)}
                  </p>
                </div>
                <BlogMeta
                  article={latestArticle}
                  articleText={articleText}
                  categoryIcons={categoryIcons}
                  t={t}
                />
              </div>
            </article>
          ) : null}

          <section className="blog-all" aria-label={allPostsLabel}>
            <div className="blog-all-head">
              {showLatestCardToggle ? (
                <div className="blog-all-toolbar">
                  <CardVisibilitySwitch
                    checked={showLatestCard}
                    label={t.articlesPage.showLatestCard}
                    onChange={onToggleLatestCard}
                    placeholder={!latestCardToggleVisible}
                  />
                </div>
              ) : null}
              <h2 title={allPostsLabel}>{allPostsLabel}</h2>
              {categories.length > 0 ? (
                <BlogCategoryFilters
                  activeCategory={activeCategory}
                  ariaLabel={t.nav.articles}
                  categories={categories}
                  categoryIcons={categoryIcons}
                  getLabel={(category) => getCategoryLabel(category, t)}
                  onSelect={handleCategorySelect}
                  scrollLabels={t.categoryScroll}
                />
              ) : null}
            </div>

            {error && articles.length === 0 ? (
              <PublicLoadError busy={isLoading} message={error} onRetry={onRetry} t={t} />
            ) : isLoading ? (
              <div aria-hidden="true" className={`blog-grid${showSkeletons ? "" : " is-pending"}`}>
                {Array.from({ length: 6 }).map((_, index) => (
                  <ArticleBlogSkeleton key={index} />
                ))}
              </div>
            ) : gridArticles.length > 0 ? (
              <div
                aria-busy={isRefreshing || undefined}
                className={`blog-grid${isRefreshing ? " is-refreshing" : ""}`}
              >
                {gridArticles.map((article) => (
                  <article className="blog-card" key={article.id}>
                    <a
                      aria-hidden="true"
                      className="blog-card-cover"
                      href={createArticleHref(article.slug)}
                      tabIndex={-1}
                    >
                      <BlogCover
                        article={article}
                        categoryIcons={categoryIcons}
                        proxySettings={proxySettings}
                      />
                    </a>
                    <div className="blog-card-body">
                      <div className="blog-card-title-wrap">
                        <a className="blog-card-title" href={createArticleHref(article.slug)}>
                          {getArticleDisplayTitle(article)}
                        </a>
                      </div>
                      <BlogMeta
                        article={article}
                        articleText={articleText}
                        categoryIcons={categoryIcons}
                        t={t}
                      />
                      <p className="blog-card-summary">
                        {cleanArticleDisplayText(article.summary)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            ) : latestArticle ? null : (
              <div className="empty-state article-empty-state">
                <div className="empty-state-title">
                  <FileText size={24} />
                  <h2>
                    {totalArticleCount === 0
                        ? articleText.publicEmptyTitle
                        : articleText.noMatchTitle}
                  </h2>
                </div>
                <p>
                  {totalArticleCount === 0
                      ? articleText.publicEmptyDescription
                      : articleText.noMatchDescription}
                </p>
              </div>
            )}

            {currentPage > 1 || (articles.length > 0 && totalPages > 1) ? (
              <BlogPagination
                currentPage={currentPage}
                hasNextPage={hasMore && currentPage < totalPages}
                isLoading={isRefreshing}
                onPageChange={onPageChange}
                t={t}
                totalPages={totalPages}
              />
            ) : null}
          </section>
        </div>
      </main>

      <HomeFooter t={t} />
    </div>
  );
}

function readInitialArticleDetail(
  slug: string,
  disabled: boolean
): { article: Article | null; status: number; backHref?: string } | null {
  if (disabled || typeof document === "undefined") return null;
  try {
    const raw = document.getElementById("article-detail-data")?.textContent;
    if (!raw) return null;
    const data = JSON.parse(raw) as { article?: unknown; status?: unknown; slug?: unknown; backHref?: unknown };
    if (!data || typeof data !== "object" || data.slug !== slug) return null;
    const backHref =
      typeof data.backHref === "string" && data.backHref.startsWith("/")
        ? data.backHref
        : undefined;
    if (data.status === 404) return { article: null, status: 404, backHref };
    if (
      data.status === 200 &&
      data.article &&
      typeof data.article === "object" &&
      !Array.isArray(data.article) &&
      typeof (data.article as Article).id === "string" &&
      typeof (data.article as Article).slug === "string" &&
      typeof (data.article as Article).content === "string"
    ) {
      return { article: data.article as Article, status: 200, backHref };
    }
  } catch {
    /* 损坏的页面数据回退到接口加载。 */
  }
  return null;
}

function ArticleDetailPage({
  articleSlug,
  locale,
  onLocaleChange,
  onThemeChange,
  searchArticles,
  searchTools,
  t,
  themeMode
}: {
  articleSlug: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  t: Messages;
  themeMode: ThemeMode;
}) {
  const articleSearchParams = new URLSearchParams(window.location.search);
  const isPreview = articleSearchParams.get("preview") === "1";
  const previewContentItemId = articleSearchParams.get("contentItem") ?? "";
  const isPreviewDocument =
    articleSearchParams.has("preview") || articleSearchParams.has("contentItem");
  const [initialDetail] = useState(() =>
    readInitialArticleDetail(articleSlug, isPreviewDocument)
  );
  const [backHref] = useState(() => initialDetail?.backHref ?? articleListReturnHref());
  const [article, setArticle] = useState<Article | null>(
    () => initialDetail?.article ?? null
  );
  const [isLoading, setIsLoading] = useState(() => initialDetail === null);
  const [error, setError] = useState<unknown>(() => {
    if (initialDetail?.status === 404) {
      return Object.assign(new Error("Article not found."), { status: 404 });
    }
    return null;
  });
  const [retryCount, setRetryCount] = useState(0);
  const requestPendingRef = useRef(false);
  const consumedInitialRef = useRef(initialDetail !== null);
  const articleText = getArticleText(locale);
  const notFound = error instanceof Error && "status" in error && error.status === 404;
  const loadErrorMessage = error ? getLocalizedErrorMessage(error, t) : "";
  const siteSettings = useSiteSettings();
  const proxySettings = useProxySettings();
  const showSkeleton = useLoadingSkeleton(isLoading);
  const articleDisplayTitle = article ? getArticleDisplayTitle(article) : "";
  const articleDisplaySummary = article
    ? cleanArticleDisplayText(article.summary)
    : "";
  useEffect(() => {
    if (!article || isPreviewDocument) return;
    rememberRecentDestination({
      href: createArticleHref(article.slug),
      label: articleDisplayTitle,
      description: articleDisplaySummary,
      kind: "article"
    });
  }, [article, articleDisplaySummary, articleDisplayTitle, isPreviewDocument]);
  useEffect(() => {
    if (consumedInitialRef.current && retryCount === 0 && !isPreviewDocument) {
      consumedInitialRef.current = false;
      return;
    }
    let active = true;
    const controller = new AbortController();

    async function refreshArticle() {
      requestPendingRef.current = true;
      setIsLoading(true);

      try {
        const previewToken = isPreview || previewContentItemId
          ? readLocalStorage("htools_token") ?? ""
          : "";
        let nextArticle: Article;

        if (previewContentItemId) {
          if (!previewToken) {
            throw new Error("Unauthorized.");
          }

          const { loadContentItemArticlePreview } = await import("./admin-api");
          nextArticle = await loadContentItemArticlePreview(
            previewContentItemId,
            previewToken,
            { signal: controller.signal }
          );
        } else if (isPreview && previewToken) {
          const { loadArticlePreview } = await import("./admin-api");
          nextArticle = await loadArticlePreview(articleSlug, previewToken, { signal: controller.signal });
        } else {
          nextArticle = await loadArticle(articleSlug, { signal: controller.signal });
        }

        if (active) {
          setArticle(nextArticle);
          setError(null);
        }
      } catch (loadError) {
        if (active) {
          setArticle(null);
          setError(loadError);
        }
      } finally {
        if (active) {
          requestPendingRef.current = false;
          setIsLoading(false);
        }
      }
    }

    void refreshArticle();

    return () => {
      active = false;
      controller.abort();
    };
  }, [articleSlug, isPreview, previewContentItemId, retryCount]);

  function retryArticle() {
    if (requestPendingRef.current) return;
    requestPendingRef.current = true;
    setIsLoading(true);
    setRetryCount((count) => count + 1);
  }

  useEffect(() => {
    if (isLoading) {
      syncDocumentMetadata({
        title: formatPublicDocumentTitle(t.articlesPage.title, siteSettings),
        description: t.articlesPage.description,
        robots: NO_INDEX_ROBOTS
      });
      return;
    }

    if (article) {
      syncDocumentMetadata({
        title: formatPublicDocumentTitle(articleDisplayTitle, siteSettings),
        description: articleDisplaySummary || t.articlesPage.description,
        robots: isPreviewDocument ? NO_INDEX_ROBOTS : INDEX_ROBOTS,
        type: "article",
        image: article.coverImage,
        imageAlt: articleDisplayTitle,
        structuredData:
          isPreviewDocument
            ? null
            : createArticleStructuredData({
                settings: siteSettings,
                locale,
                title: articleDisplayTitle,
                description: articleDisplaySummary || t.articlesPage.description,
                image: article.coverImage,
                publishedAt:
                  article.published_at ??
                  article.publishedAt ??
                  article.created_at ??
                  article.updated_at,
                modifiedAt:
                  article.updated_at ??
                  article.published_at ??
                  article.publishedAt ??
                  article.created_at
              })
      });
      return;
    }

    syncDocumentMetadata({
      title: formatPublicDocumentTitle(notFound ? articleText.notFoundTitle : t.empty.connectionTitle, siteSettings),
      description: notFound ? articleText.notFoundDescription : loadErrorMessage,
      robots: NO_INDEX_ROBOTS
    });
  }, [
    article,
    articleDisplaySummary,
    articleDisplayTitle,
    articleText.notFoundDescription,
    articleText.notFoundTitle,
    isLoading,
    loadErrorMessage,
    notFound,
    isPreview,
    isPreviewDocument,
    locale,
    previewContentItemId,
    siteSettings,
    t.articlesPage.description,
    t.articlesPage.title,
    t.empty.connectionTitle
  ]);

  return (
    <div className="home-shell">
      <HomeHeader
        activePage="articles"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        t={t}
        themeMode={themeMode}
      />

      <main className="content-page article-detail-page">
        {Boolean(error) && !notFound ? (
          <PublicLoadError busy={isLoading} message={loadErrorMessage} onRetry={retryArticle} t={t}>
            <a className="ghost-button empty-state-action" href={backHref}>
              {articleText.backToArticles}
              <ArrowUpRight size={15} />
            </a>
          </PublicLoadError>
        ) : isLoading ? (
          <SkeletonVisibility visible={showSkeleton}>
            <ArticleDetailContentSkeleton
              backLink={{ href: backHref, label: articleText.backToArticles }}
            />
          </SkeletonVisibility>
        ) : article ? (
          <ArticleDetailContent
            article={article}
            backLink={{ href: backHref, label: articleText.backToArticles }}
            locale={locale}
            proxySettings={proxySettings}
          />
        ) : (
          <section className="empty-state article-empty-state">
            <div className="empty-state-title">
              <CircleAlert size={24} />
              <h2>{articleText.notFoundTitle}</h2>
            </div>
            <p>{articleText.notFoundDescription}</p>
            <a className="primary-button empty-state-action" href={backHref}>
              {articleText.backToArticles}
              <ArrowUpRight size={15} />
            </a>
          </section>
        )}
      </main>

      <HomeFooter t={t} />
    </div>
  );
}

function ArticleListItem({
  article,
  articleText,
  categoryIcons,
  t,
  variant = "list"
}: {
  article: ArticleSummary;
  articleText: ReturnType<typeof getArticleText>;
  categoryIcons: CategoryIconSettings["articles"];
  t: Messages;
  variant?: "list" | "wall";
}) {
  const isWall = variant === "wall";
  const iconPalette = isWall ? getTilePalette(article.category) : null;
  const displayDate = formatAdminDate(article.published_at ?? article.updated_at);
  const displayTitle = getArticleDisplayTitle(article);
  const displaySummary = cleanArticleDisplayText(article.summary);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressResetTimerRef = useRef<number | null>(null);
  const ignoreNextClickRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current);
      }
    };
  }, []);

  function clearLongPressTimer() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function scheduleLongPressReset() {
    if (!ignoreNextClickRef.current) {
      return;
    }

    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current);
    }

    longPressResetTimerRef.current = window.setTimeout(() => {
      ignoreNextClickRef.current = false;
      longPressResetTimerRef.current = null;
    }, 700);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "mouse") {
      return;
    }

    clearLongPressTimer();
    ignoreNextClickRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      ignoreNextClickRef.current = true;
    }, 520);
  }

  function handlePointerEnd() {
    clearLongPressTimer();
    scheduleLongPressReset();
  }

  function handleArticleClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    if (!ignoreNextClickRef.current) {
      return;
    }

    event.preventDefault();
    ignoreNextClickRef.current = false;
  }

  function handleArticleContextMenu(event: ReactMouseEvent<HTMLAnchorElement>) {
    if (!ignoreNextClickRef.current) {
      return;
    }

    event.preventDefault();
    clearLongPressTimer();
    scheduleLongPressReset();
  }

  return (
    <a
      className="article-item"
      href={createArticleHref(article.slug)}
      draggable={false}
      onClick={handleArticleClick}
      onContextMenu={handleArticleContextMenu}
      onDragStart={preventCardDrag}
      onPointerCancel={handlePointerEnd}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerEnd}
      onPointerUp={handlePointerEnd}
    >
      {isWall ? (
        <>
          <h3>{displayTitle}</h3>
          <p>{displaySummary}</p>
          <div className="article-card-foot">
            <span className="article-card-source">
              <span
                className="article-card-icon"
                style={
                  iconPalette
                    ? { backgroundImage: `linear-gradient(135deg, ${iconPalette[0]}, ${iconPalette[1]})` }
                    : undefined
                }
              >
                <CategoryIcon
                  category={article.category}
                  icon={categoryIcons[article.category]}
                  size={18}
                />
              </span>
              <span className="article-card-source-copy">
                <strong>{getCategoryLabel(article.category, t)}</strong>
                {displayDate ? <em>{articleText.publishedOn(displayDate)}</em> : null}
              </span>
            </span>
            <ArrowUpRight aria-hidden="true" className="article-card-arrow" size={16} />
          </div>
        </>
      ) : (
        <div>
          <span className="article-date">
            <Clock3 size={16} />
            {displayDate ? articleText.publishedOn(displayDate) : article.category}
          </span>
          <h3>{displayTitle}</h3>
          <p>{displaySummary}</p>
          <CompactTagRow fallbackCategory={article.category} tags={article.tags} />
        </div>
      )}
    </a>
  );
}

function ArticleItemSkeleton({ variant = "list" }: { variant?: "list" | "wall" }) {
  if (variant === "wall") {
    return (
      <div className="article-item article-item-skeleton" aria-hidden="true">
        <h3><span className="skeleton-shimmer skeleton-line is-medium" /></h3>
        <p>
          <span className="skeleton-shimmer skeleton-line is-long" />
          <span className="skeleton-shimmer skeleton-line is-long" />
          <span className="skeleton-shimmer skeleton-line is-short" />
        </p>
        <div className="article-card-foot">
          <span className="article-card-source">
            <span className="article-card-source-copy">
              <strong><span className="skeleton-shimmer skeleton-line is-short" /></strong>
              <em><span className="skeleton-shimmer skeleton-line is-medium" /></em>
            </span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="article-item article-item-skeleton" aria-hidden="true">
      <div>
        <span className="article-date">
          <span className="skeleton-shimmer skeleton-line is-short" />
        </span>
        <h3><span className="skeleton-shimmer skeleton-line is-medium" /></h3>
        <p><span className="skeleton-shimmer skeleton-line is-long" /></p>
        <div className="tag-row-shell">
          <div className="tag-row">
            <span className="skeleton-shimmer skeleton-line is-short" />
          </div>
        </div>
      </div>
    </div>
  );
}

function AboutPage({
  error,
  locale,
  onLocaleChange,
  onRetry,
  onThemeChange,
  searchArticles,
  searchTools,
  siteSettingsLoaded,
  t,
  themeMode
}: {
  error: string;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onRetry: () => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  siteSettingsLoaded: boolean;
  t: Messages;
  themeMode: ThemeMode;
}) {
  const siteSettings = useSiteSettings();
  const proxySettings = useProxySettings();
  const showSettingsSkeleton = useLoadingSkeleton(!siteSettingsLoaded);
  const aboutContent = getAboutContentSettings(siteSettings)[locale];
  const aboutBody = splitMarkdownHero(aboutContent).body;

  return (
    <div className="home-shell">
      <HomeHeader
        activePage="about"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        t={t}
        themeMode={themeMode}
      />

      <main className="category-page public-page about-page">
        <section className="category-page-hero">
          <PageHeroDecor variant="about" />
          <div className="public-hero-copy">
            <h1>{t.home.about}</h1>
            <p>{t.publicMeta.aboutDescription}</p>
          </div>
        </section>

        <section className="public-page-body public-page-body-prose">
          <article className={`about-content ${!siteSettingsLoaded && !error ? "is-loading" : ""}`}>
            {error ? (
              <PublicLoadError busy={!siteSettingsLoaded} message={error} onRetry={onRetry} t={t} />
            ) : siteSettingsLoaded ? (
              <Suspense
                fallback={
                  <LoadingSkeleton>
                    <AboutContentSkeleton />
                  </LoadingSkeleton>
                }
              >
                <MarkdownContent
                  content={aboutBody}
                  locale={locale}
                  proxySettings={proxySettings}
                />
              </Suspense>
            ) : (
              <SkeletonVisibility visible={showSettingsSkeleton}>
                <AboutContentSkeleton />
              </SkeletonVisibility>
            )}
          </article>
        </section>
      </main>

      <HomeFooter t={t} />
    </div>
  );
}

function AboutContentSkeleton() {
  return <ArticleBodySkeleton />;
}

function LegalPage({
  error,
  kind,
  locale,
  onLocaleChange,
  onRetry,
  onThemeChange,
  searchArticles,
  searchTools,
  siteSettingsLoaded,
  t,
  themeMode
}: {
  error: string;
  kind: LegalPageKind;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onRetry: () => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  searchArticles: ArticleSummary[];
  searchTools: Tool[];
  siteSettingsLoaded: boolean;
  t: Messages;
  themeMode: ThemeMode;
}) {
  const siteSettings = useSiteSettings();
  const proxySettings = useProxySettings();
  const showSettingsSkeleton = useLoadingSkeleton(!siteSettingsLoaded);
  const content = getLegalContentSettings(siteSettings, kind)[locale];
  const legalBody = splitMarkdownHero(content).body;
  const legalTitle = getLegalPageContent(kind, locale, getSiteDisplayName(siteSettings)).title;
  const legalDescription =
    kind === "privacy" ? t.publicMeta.privacyDescription : t.publicMeta.termsDescription;

  return (
    <div className="home-shell">
      <HomeHeader
        activePage="about"
        locale={locale}
        onLocaleChange={onLocaleChange}
        onThemeChange={onThemeChange}
        searchArticles={searchArticles}
        searchTools={searchTools}
        t={t}
        themeMode={themeMode}
      />

      <main className="category-page public-page legal-page">
        <section className="category-page-hero">
          <PageHeroDecor variant={kind === "privacy" ? "privacy" : "terms"} />
          <div className="public-hero-copy">
            <h1>{legalTitle}</h1>
            <p>{legalDescription}</p>
          </div>
        </section>

        <section className="public-page-body public-page-body-prose">
          <article className="about-content">
            {error ? (
              <PublicLoadError busy={!siteSettingsLoaded} message={error} onRetry={onRetry} t={t} />
            ) : siteSettingsLoaded ? (
              <Suspense
                fallback={
                  <LoadingSkeleton>
                    <AboutContentSkeleton />
                  </LoadingSkeleton>
                }
              >
                <MarkdownContent
                  content={legalBody}
                  locale={locale}
                  proxySettings={proxySettings}
                />
              </Suspense>
            ) : (
              <SkeletonVisibility visible={showSettingsSkeleton}>
                <AboutContentSkeleton />
              </SkeletonVisibility>
            )}
          </article>
        </section>
      </main>

      <HomeFooter t={t} />
    </div>
  );
}


type SearchDestination = { href: string; Icon: typeof Wrench; label: string; description: string };
type SearchGroup = { id: string; title: string; items: SearchDestination[]; empty?: string };

function toolSearchDestination(tool: Tool): SearchDestination {
  return { href: toolPath(tool.id), Icon: Wrench, label: tool.name, description: tool.description };
}

function articleSearchDestination(article: ArticleSummary): SearchDestination {
  return { href: createArticleHref(article.slug), Icon: FileText, label: getArticleDisplayTitle(article), description: cleanArticleDisplayText(article.summary) };
}

function recentDestinationToSearchDestination(item: RecentDestination): SearchDestination {
  return {
    href: item.href,
    Icon: item.kind === "article" ? FileText : Wrench,
    label: item.label,
    description: item.description
  };
}

function getRecentSearchDestinations(candidates: SearchDestination[]) {
  // 仅使用浏览器已有的本站历史和本次会话内记住的详情页标题，不额外保存访问记录或查询参数。
  const nav = window.navigation;
  const urls: string[] = [];
  if (nav?.currentEntry && typeof nav.entries === "function") {
    try {
      for (const entry of nav.entries().slice(0, nav.currentEntry.index + 1).reverse()) {
        if (entry.url) urls.push(entry.url);
      }
    } catch {
      urls.push(window.location.href);
    }
  } else {
    urls.push(window.location.href);
  }
  if (document.referrer) urls.push(document.referrer);
  const known = new Map(candidates.map((item) => [item.href, item]));
  const recent: SearchDestination[] = [];
  const seen = new Set<string>();
  for (const href of urls) {
    if (!href) continue;
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      continue;
    }
    if (url.origin !== window.location.origin) continue;
    const item = known.get(url.pathname.replace(/\/+$/, "") || "/");
    if (!item || seen.has(item.href)) continue;
    seen.add(item.href);
    recent.push(item);
    if (recent.length === 5) break;
  }
  return recent;
}

export function HomeHeader({
  activePage,
  locale,
  onLocaleChange,
  onThemeChange,
  searchArticles = [],
  searchTools = [],
  searchOpenRequest,
  showSearch = true,
  t,
  themeMode
}: {
  activePage: PublicPage;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  searchArticles?: ArticleSummary[];
  searchTools?: Tool[];
  searchOpenRequest?: number;
  showSearch?: boolean;
  t: Messages;
  themeMode: ThemeMode;
}) {
  usePointerFocusRelease();
  const {
    closeMenu: closePublicUtilityMenu,
    getMenuId: getPublicUtilityMenuId,
    handleMenuKeyDown: handlePublicUtilityMenuKeyDown,
    handleTriggerKeyDown: handlePublicUtilityMenuTriggerKeyDown,
    openMenu,
    setOpenMenu,
    toggleMenu: togglePublicUtilityMenu
  } = useUtilityMenuKeyboard<"locale" | "theme">("public");
  const publicUtilityMenuController: UtilityMenuController = {
    closeMenu: closePublicUtilityMenu,
    getMenuId: getPublicUtilityMenuId,
    handleMenuKeyDown: handlePublicUtilityMenuKeyDown,
    handleTriggerKeyDown: handlePublicUtilityMenuTriggerKeyDown,
    openMenu,
    toggleMenu: togglePublicUtilityMenu
  };
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isMobileNavClosing, setIsMobileNavClosing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSearchKey, setSelectedSearchKey] = useState<string | null>(null);
  const [remoteArticleSearch, setRemoteArticleSearch] = useState<{
    query: string;
    articles: ArticleSummary[];
  } | null>(null);
  const [isRemoteArticleSearchLoading, setIsRemoteArticleSearchLoading] =
    useState(false);
  const [remoteToolSearch, setRemoteToolSearch] = useState<{
    query: string;
    tools: Tool[];
  } | null>(null);
  const [isRemoteToolSearchLoading, setIsRemoteToolSearchLoading] =
    useState(false);
  const [usesCommandKey, setUsesCommandKey] = useState(false);
  useEffect(() => {
    setUsesCommandKey(
      /Mac|iPhone|iPad|iPod|iOS/i.test(navigator.platform || navigator.userAgent)
    );
  }, []);
  const searchShortcutLabel = usesCommandKey ? "⌘ K" : "Ctrl K";
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const searchPanelRef = useRef<HTMLDivElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const mobileNavCloseRef = useRef<HTMLButtonElement>(null);
  const mobileNavCloseTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const articleSearchRequestIdRef = useRef(0);
  const toolSearchRequestIdRef = useRef(0);
  const siteSettings = useSiteSettings();
  const siteName = getSiteDisplayName(siteSettings);
  const isMobileNavVisible = isMobileNavOpen || isMobileNavClosing;
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const localToolSearchResults = useMemo(() => {
    if (!normalizedSearchQuery) {
      return [];
    }

    return searchTools
      .filter((tool) => {
        const haystack = [
          tool.name,
          tool.description,
          tool.category,
          getCategoryLabel(tool.category, t),
          ...tool.tags
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(normalizedSearchQuery);
      })
      .slice(0, 8);
  }, [normalizedSearchQuery, searchTools, t]);
  const searchResults =
    remoteToolSearch?.query === normalizedSearchQuery
      ? remoteToolSearch.tools
      : localToolSearchResults;
  const localArticleSearchResults = useMemo(() => {
    if (!normalizedSearchQuery) {
      return [];
    }

    return searchArticles
      .filter((article) => {
        const displayTitle = getArticleDisplayTitle(article);
        const haystack = [
          displayTitle,
          article.title,
          article.summary,
          article.category,
          getCategoryLabel(article.category, t),
          ...article.tags
        ]
          .join(" ")
          .toLowerCase();

        return haystack.includes(normalizedSearchQuery);
      })
      .slice(0, 6);
  }, [normalizedSearchQuery, searchArticles, t]);
  const articleSearchResults =
    remoteArticleSearch?.query === normalizedSearchQuery
      ? remoteArticleSearch.articles
      : localArticleSearchResults;
  const canOpenGlobalSearch = showSearch || activePage === "home";
  const isSearchOverlayOpen = canOpenGlobalSearch && isSearchOpen;
  const shouldLockBodyScroll = isSearchOverlayOpen || isMobileNavVisible;
  const searchOverlayFocus = useOverlayFocusManagement({
    active: isSearchOverlayOpen,
    containerRef: searchPanelRef,
    initialFocusRef: searchInputRef,
    onEscape: closeSearch,
    returnFocusRef: searchTriggerRef
  });
  useVisualViewportKeyboard({
    active: isSearchOverlayOpen,
    containerRef: searchPanelRef
  });
  const mobileNavFocus = useOverlayFocusManagement({
    active: isMobileNavOpen,
    containerRef: mobileDrawerRef,
    initialFocusRef: mobileNavCloseRef,
    onEscape: closeMobileNav,
    returnFocusRef: mobileMenuTriggerRef
  });

  function openMobileNav() {
    if (mobileNavCloseTimerRef.current !== null) {
      window.clearTimeout(mobileNavCloseTimerRef.current);
      mobileNavCloseTimerRef.current = null;
    }

    setOpenMenu(null);
    setSearchQuery("");
    setIsSearchOpen(false);
    setIsMobileNavClosing(false);
    setIsMobileNavOpen(true);
  }

  function updateMobileNavClosed(immediate: boolean) {
    if (!isMobileNavOpen && !isMobileNavClosing) {
      return;
    }

    if (mobileNavCloseTimerRef.current !== null) {
      window.clearTimeout(mobileNavCloseTimerRef.current);
    }

    setOpenMenu(null);
    setIsMobileNavOpen(false);

    if (immediate) {
      setIsMobileNavClosing(false);
      mobileNavCloseTimerRef.current = null;
      return;
    }

    setIsMobileNavClosing(true);
    mobileNavCloseTimerRef.current = window.setTimeout(() => {
      setIsMobileNavClosing(false);
      mobileNavCloseTimerRef.current = null;
    }, MOBILE_NAV_EXIT_MS);
  }

  function closeMobileNav() {
    updateMobileNavClosed(false);
  }

  function closeMobileNavImmediately() {
    updateMobileNavClosed(true);
  }

  useEffect(() => {
    if (!normalizedSearchQuery) {
      toolSearchRequestIdRef.current += 1;
      setRemoteToolSearch(null);
      setIsRemoteToolSearchLoading(false);
      return;
    }

    const requestId = toolSearchRequestIdRef.current + 1;
    toolSearchRequestIdRef.current = requestId;
    setIsRemoteToolSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const tools = await searchPublicTools(normalizedSearchQuery);
        if (toolSearchRequestIdRef.current === requestId) {
          setRemoteToolSearch({ query: normalizedSearchQuery, tools });
        }
      } catch {
        // Keep any currently loaded page matches when remote search fails.
      } finally {
        if (toolSearchRequestIdRef.current === requestId) {
          setIsRemoteToolSearchLoading(false);
        }
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [normalizedSearchQuery]);

  useEffect(() => {
    if (!normalizedSearchQuery) {
      articleSearchRequestIdRef.current += 1;
      setRemoteArticleSearch(null);
      setIsRemoteArticleSearchLoading(false);
      return;
    }

    const requestId = articleSearchRequestIdRef.current + 1;
    articleSearchRequestIdRef.current = requestId;
    setIsRemoteArticleSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const articles = await searchPublicArticles(normalizedSearchQuery);

        if (articleSearchRequestIdRef.current === requestId) {
          setRemoteArticleSearch({
            query: normalizedSearchQuery,
            articles
          });
        }
      } catch {
        // Keep the local title/summary results when remote full-text search fails.
      } finally {
        if (articleSearchRequestIdRef.current === requestId) {
          setIsRemoteArticleSearchLoading(false);
        }
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [normalizedSearchQuery]);

  useEffect(() => {
    return () => {
      if (mobileNavCloseTimerRef.current !== null) {
        window.clearTimeout(mobileNavCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    function handleSearchShortcut(event: KeyboardEvent) {
      if (!canOpenGlobalSearch) {
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    }

    document.addEventListener("keydown", handleSearchShortcut);

    return () => {
      document.removeEventListener("keydown", handleSearchShortcut);
    };
  }, [canOpenGlobalSearch, isMobileNavClosing, isMobileNavOpen]);

  useEffect(() => {
    if (!shouldLockBodyScroll) {
      return;
    }

    const scrollY = window.scrollY;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    const previousOverflow = document.body.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;
    const previousPosition = document.body.style.position;
    const previousTop = document.body.style.top;
    const previousWidth = document.body.style.width;
    const previousLeft = document.body.style.left;
    const previousRight = document.body.style.right;
    const previousOverlayScrollOffset =
      document.documentElement.style.getPropertyValue("--overlay-scroll-offset");

    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    document.documentElement.style.setProperty(
      "--overlay-scroll-offset",
      `${scrollY}px`
    );
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.left = "0";
    document.body.style.right = "0";

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.documentElement.style.overscrollBehavior = previousHtmlOverscroll;
      document.body.style.overflow = previousOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
      document.body.style.position = previousPosition;
      document.body.style.top = previousTop;
      document.body.style.width = previousWidth;
      document.body.style.left = previousLeft;
      document.body.style.right = previousRight;
      if (previousOverlayScrollOffset) {
        document.documentElement.style.setProperty(
          "--overlay-scroll-offset",
          previousOverlayScrollOffset
        );
      } else {
        document.documentElement.style.removeProperty("--overlay-scroll-offset");
      }
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, scrollY);
      window.requestAnimationFrame(() => {
        document.documentElement.style.scrollBehavior = previousScrollBehavior;
      });
    };
  }, [shouldLockBodyScroll]);

  useEffect(() => {
    if (!searchOpenRequest) return;
    openSearch();
  }, [searchOpenRequest]);

  function openSearch() {
    setOpenMenu(null);
    closeMobileNavImmediately();
    setSelectedSearchKey(null);
    setSearchQuery("");
    setIsSearchOpen(true);
  }

  function closeSearch() {
    setSearchQuery("");
    setIsSearchOpen(false);
  }

  function moveSearchSelection(delta: number) {
    if (!resultKeys.length) return;
    const currentIndex = activeSearchKey ? resultKeys.indexOf(activeSearchKey) : -1;
    const baseIndex = currentIndex >= 0 ? currentIndex : delta > 0 ? -1 : 0;
    const nextIndex = (baseIndex + delta + resultKeys.length) % resultKeys.length;
    setSelectedSearchKey(resultKeys[nextIndex]);
    // 焦点已在结果列表时让焦点跟随选中项，避免 Enter 触发旧链接；焦点在输入框时保持输入不中断。
    if (document.activeElement?.matches(".global-search-result")) {
      const anchors = searchPanelRef.current?.querySelectorAll<HTMLAnchorElement>(".global-search-result");
      anchors?.[nextIndex]?.focus({ preventScroll: true });
    }
  }

  function handleSearchPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!resultKeys.length) return;
      event.preventDefault();
      moveSearchSelection(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key === "Enter") {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if ((event.target as HTMLElement | null)?.closest("a, button")) return;
      const index = activeSearchKey ? resultKeys.indexOf(activeSearchKey) : -1;
      const target = index >= 0
        ? searchPanelRef.current?.querySelectorAll<HTMLAnchorElement>(".global-search-result")[index]
        : null;
      if (!target) return;
      event.preventDefault();
      target.click();
      return;
    }
    searchOverlayFocus.handleKeyDown(event);
  }

  function pointAtSearchResult(event: ReactPointerEvent<HTMLAnchorElement>, key: string) {
    if (event.pointerType === "touch" || event.buttons !== 0 || selectedSearchKey === key) return;
    // 只有焦点本来就在结果列表内时才随鼠标移动，不能从输入框抢走光标。
    if (document.activeElement?.matches(".global-search-result")) event.currentTarget.focus({ preventScroll: true });
    setSelectedSearchKey(key);
  }

  function closeOnBackdropMouseDown(
    event: ReactMouseEvent<HTMLElement>,
    onClose: () => void
  ) {
    if (event.currentTarget === event.target) {
      onClose();
    }
  }

  function handleNavClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    spawnNavClickBurst(event.clientX, event.clientY);

    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const targetUrl = new URL(event.currentTarget.href);
    const currentUrl = new URL(window.location.href);
    event.preventDefault();

    if (
      targetUrl.pathname === currentUrl.pathname &&
      targetUrl.search === currentUrl.search &&
      targetUrl.hash === currentUrl.hash
    ) {
      return;
    }

    window.setTimeout(() => {
      window.location.href = targetUrl.href;
    }, NAV_BURST_NAVIGATION_DELAY_MS);
  }

  const publicNavLinks: Array<{
    href: string;
    Icon: typeof Boxes;
    label: string;
    page: Exclude<PublicPage, "home">;
  }> = [
    { href: "/tools", Icon: Wrench, label: t.nav.category, page: "category" },
    { href: "/articles", Icon: FileText, label: t.nav.articles, page: "articles" },
    { href: "/submit", Icon: PackagePlus, label: t.actions.submitTool, page: "submit" },
    { href: "/about", Icon: BadgeCheck, label: t.nav.about, page: "about" }
  ];
  const mobileNavLinks: Array<{
    href: string;
    Icon: typeof Boxes;
    label: string;
    page: PublicPage;
  }> = [
    { href: "/", Icon: House, label: t.actions.home, page: "home" },
    ...publicNavLinks
  ];
  const searchCommandText = t.search;
  const commandActions = [
    {
      href: "/tools",
      Icon: Wrench,
      label: t.nav.category,
      description: searchCommandText.browseTools
    },
    {
      href: "/articles",
      Icon: FileText,
      label: t.nav.articles,
      description: searchCommandText.readArticles
    },
    {
      href: "/submit",
      Icon: PackagePlus,
      label: t.actions.submitTool,
      description: searchCommandText.submitTool
    },
    {
      href: "/about",
      Icon: BadgeCheck,
      label: t.nav.about,
      description: searchCommandText.about
    },
    {
      href: "/admin",
      Icon: LogIn,
      label: t.nav.admin,
      description: searchCommandText.admin
    }
  ];
  const visibleCommandActions = (
    normalizedSearchQuery
      ? commandActions.filter((action) =>
          `${action.label} ${action.description}`
            .toLowerCase()
            .includes(normalizedSearchQuery)
        )
      : commandActions
  ).slice(0, 5);
  const commandActionsByHref = new Map(commandActions.map(action => [action.href, action]));
  const recentPageDestinations: SearchDestination[] = [
    { href: "/privacy", Icon: Shield, label: t.home.privacy, description: t.publicMeta.privacyDescription },
    { href: "/terms", Icon: FileText, label: t.home.terms, description: t.publicMeta.termsDescription }
  ];
  const recent = isSearchOverlayOpen && !normalizedSearchQuery ? getRecentSearchDestinations([
    ...publicNavLinks.map(({ href, Icon, label }) =>
      commandActionsByHref.get(href) ?? { href, Icon, label, description: "" }),
    ...recentPageDestinations,
    ...readRecentDestinations().map(recentDestinationToSearchDestination),
    ...searchTools.map(toolSearchDestination), ...searchArticles.map(articleSearchDestination)
  ]) : [];
  const searchGroups: SearchGroup[] = normalizedSearchQuery ? [
    { id: "tools", title: searchCommandText.resultsTitle, items: searchResults.map(toolSearchDestination) },
    { id: "articles", title: searchCommandText.articleResultsTitle, items: articleSearchResults.map(articleSearchDestination) },
    { id: "actions", title: searchCommandText.actionsTitle, items: visibleCommandActions }
  ] : [
    { id: "suggestions", title: searchCommandText.suggestions, items: commandActions }
  ];
  const seenSearchHrefs = new Set(recent.map(item => item.href));
  const deduplicatedSearchGroups = searchGroups.map(group => ({
    ...group,
    items: group.items.filter(item => {
      if (seenSearchHrefs.has(item.href)) return false;
      seenSearchHrefs.add(item.href);
      return true;
    })
  }));
  const hasSearchResults = searchGroups.some(group => group.items.length > 0);
  const groups: SearchGroup[] = [
    ...(recent.length > 0 || !normalizedSearchQuery ? [{
      id: "recent",
      title: searchCommandText.recent,
      items: recent,
      empty: searchCommandText.noRecent
    }] : []),
    ...deduplicatedSearchGroups
  ];
  const resultKeys = groups.flatMap(group => group.items.map(item => group.id + ":" + item.href));
  const activeSearchKey = selectedSearchKey !== null && resultKeys.includes(selectedSearchKey)
    ? selectedSearchKey
    : normalizedSearchQuery
      ? resultKeys.find(key => !key.startsWith("recent:")) ?? null
      : resultKeys[0];
  useEffect(() => {
    if (selectedSearchKey !== null && selectedSearchKey !== activeSearchKey) setSelectedSearchKey(null);
  }, [selectedSearchKey, activeSearchKey]);
  useEffect(() => {
    if (!isSearchOverlayOpen || !activeSearchKey) return;
    const index = resultKeys.indexOf(activeSearchKey);
    if (index < 0) return;
    searchPanelRef.current
      ?.querySelectorAll<HTMLAnchorElement>(".global-search-result")[index]
      ?.scrollIntoView({ block: "nearest" });
  }, [activeSearchKey, isSearchOverlayOpen]);
  const shouldRenderSearchTrigger = canOpenGlobalSearch;
  const shouldRenderTopbarMenus = !isMobileNavVisible;
  const searchTriggerClassName = "search-box topbar-search search-trigger" + (showSearch ? "" : " mobile-only-search");
  const mobileNavOverlay =
    typeof document !== "undefined" && isMobileNavVisible
      ? createPortal(
          <div
            className={`mobile-nav-layer ${
              isMobileNavClosing ? "is-closing" : "is-open"
            }`}
            onMouseDown={(event) => closeOnBackdropMouseDown(event, closeMobileNav)}
          >
            <aside
              ref={mobileDrawerRef}
              className="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              aria-hidden={isMobileNavClosing}
              inert={isMobileNavClosing}
              tabIndex={-1}
              onKeyDown={mobileNavFocus.handleKeyDown}
            >
              <div className="mobile-nav-head">
                <a
                  className="mobile-drawer-brand"
                  href="/"
                  onClick={closeMobileNav}
                >
                  <SiteBrandIdentity showSubtitle />
                </a>
                <button
                  ref={mobileNavCloseRef}
                  className="mobile-nav-close"
                  type="button"
                  aria-label={t.actions.close}
                  onClick={closeMobileNav}
                >
                  <X size={26} />
                </button>
              </div>

              <nav className="mobile-nav-list" aria-label="Mobile primary">
                <span className="mobile-nav-section">{t.nav.tools}</span>
                {mobileNavLinks.map((item) => {
                  const Icon = item.Icon;

                  return (
                    <a
                      className={`mobile-nav-link ${
                        activePage === item.page ? "is-active" : ""
                      }`}
                      href={item.href}
                      key={item.page}
                      onClick={(event) => {
                        closeMobileNav();
                        handleNavClick(event);
                      }}
                    >
                      <Icon size={19} />
                      <span>{item.label}</span>
                    </a>
                  );
                })}
              </nav>

              <div className="mobile-nav-bottom">
                <UtilityMenuControls
                  className="mobile-nav-utility"
                  controller={publicUtilityMenuController}
                  iconSize={18}
                  locale={locale}
                  localeControlClassName="mobile-utility-menu"
                  onLocaleChange={onLocaleChange}
                  onThemeChange={onThemeChange}
                  t={t}
                  themeControlClassName="mobile-utility-menu"
                  themeMode={themeMode}
                />

                <div className="mobile-admin-card">
                  <span className="mobile-admin-card-copy">
                    <strong>{t.actions.login}</strong>
                    <small>{locale === "zh" ? "进入控制台" : "Enter console"}</small>
                  </span>
                  <a
                    className="icon-button"
                    href="/admin"
                    aria-label={t.actions.login}
                    onClick={closeMobileNav}
                  >
                    <LogIn size={18} />
                  </a>
                </div>
              </div>
            </aside>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <header
        className={`home-topbar ${
          isMobileNavVisible ? "is-mobile-nav-visible" : ""
        }`}
      >
        <button
          ref={mobileMenuTriggerRef}
          className="mobile-menu-button"
          type="button"
          aria-label="Open menu"
          aria-expanded={isMobileNavOpen}
          onClick={openMobileNav}
        >
          <Menu size={25} />
        </button>

        <a className="brand" href="/" aria-label={`${siteName} home`}>
          <SiteBrandIdentity />
        </a>

        <nav className="desktop-nav home-nav" aria-label="Primary">
          {publicNavLinks.map((item) => (
            <a
              className={`nav-link ${activePage === item.page ? "is-active" : ""}`}
              href={item.href}
              key={item.page}
              onClick={handleNavClick}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div
          className={`home-topbar-actions ${showSearch ? "" : "no-search"}`}
        >
          {shouldRenderSearchTrigger ? (
            <button
              ref={searchTriggerRef}
              className={searchTriggerClassName}
              type="button"
              aria-label={t.search.trigger}
              aria-haspopup="dialog"
              aria-keyshortcuts={usesCommandKey ? "Meta+K" : "Control+K"}
              aria-expanded={isSearchOpen}
              onClick={openSearch}
            >
              <Search size={19} />
              <span className="search-trigger-label">{t.search.quick}</span>
              <kbd className="search-trigger-shortcut">{searchShortcutLabel}</kbd>
            </button>
          ) : null}
          <UtilityMenuControls
            className="home-topbar-utility-menus"
            controller={publicUtilityMenuController}
            iconSize={18}
            locale={locale}
            localeControlClassName="locale-control"
            onLocaleChange={onLocaleChange}
            onThemeChange={onThemeChange}
            showMenus={shouldRenderTopbarMenus}
            t={t}
            themeControlClassName="theme-control"
            themeMode={themeMode}
          />
          <a className="login-button" href="/admin" aria-label={t.actions.login} title={t.actions.login}>
            <UserRound className="login-icon" size={18} aria-hidden="true" />
          </a>
        </div>
      </header>

      {mobileNavOverlay}

      {isSearchOverlayOpen ? (
        <div
          className="global-search-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={t.search.trigger}
          onMouseDown={(event) => closeOnBackdropMouseDown(event, closeSearch)}
        >
          <div
            ref={searchPanelRef}
            className="global-search-panel"
            tabIndex={-1}
            onKeyDown={handleSearchPanelKeyDown}
          >
            <div className="global-search-input-row">
              <Search size={16} aria-hidden="true" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (value.trim().toLowerCase() !== normalizedSearchQuery) setSelectedSearchKey(null);
                  setSearchQuery(value);
                }}
                placeholder={t.search.placeholder}
                aria-label={t.search.trigger}
                type="text"
              />
              <button
                className="global-search-close"
                type="button"
                aria-label={t.actions.close}
                aria-keyshortcuts="Escape"
                onClick={closeSearch}
              >
                <kbd>Esc</kbd>
              </button>
            </div>

            <div className="global-search-body" aria-busy={!!normalizedSearchQuery && (isRemoteToolSearchLoading || isRemoteArticleSearchLoading)}>
              {groups.map(group => (group.items.length > 0 || group.empty) && (
                <section className="global-search-section" key={group.id}>
                  <h2 className="global-search-section-title">{group.title}</h2>
                  {group.items.length ? group.items.map(item => {
                    const key = group.id + ":" + item.href;
                    return (
                      <a
                        className={key === activeSearchKey ? "global-search-result is-active" : "global-search-result"}
                        href={item.href}
                        key={key}
                        onPointerMove={event => pointAtSearchResult(event, key)}
                        onFocus={() => setSelectedSearchKey(key)}
                        onClick={() => {
                          if (group.id === "tools" || group.id === "articles") {
                            rememberRecentDestination({
                              href: item.href,
                              label: item.label,
                              description: item.description,
                              kind: group.id === "tools" ? "tool" : "article"
                            });
                          }
                          closeSearch();
                        }}
                      >
                        <item.Icon className="global-search-result-icon" size={15} aria-hidden="true" />
                        <span className="global-search-result-copy">
                          <strong>{item.label}</strong>
                          {item.description && <small>{item.description}</small>}
                        </span>
                        <ArrowRight className="global-search-result-arrow" size={15} aria-hidden="true" />
                      </a>
                    );
                  }) : <p className="global-search-no-recent">{group.empty}</p>}
                </section>
              ))}
              {normalizedSearchQuery && !isRemoteToolSearchLoading && !isRemoteArticleSearchLoading && !hasSearchResults ? (
                <div className="global-search-empty">
                  <h2>{searchCommandText.noResultsTitle}</h2>
                  <p>{searchCommandText.noResultsDescription}</p>
                </div>
              ) : null}
            </div>

            <div className="global-search-hints" aria-hidden="true">
              {resultKeys.length > 0 ? (
                <>
                  <span>
                    <kbd>↑</kbd>
                    <kbd>↓</kbd>
                    {searchCommandText.hintNavigate}
                  </span>
                  <span>
                    <kbd>↵</kbd>
                    {searchCommandText.hintSelect}
                  </span>
                </>
              ) : null}
              <span className="is-right">
                <kbd>Esc</kbd>
                {searchCommandText.hintClose}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function HomeFooter({ t }: { t: Messages }) {
  const siteSettings = useSiteSettings();
  const proxySettings = useProxySettings();
  const footerSettings = getLocalizedFooterSettings(siteSettings, t);
  const footerCopyrightSuffix =
    t === translations.en
      ? ". All rights reserved."
      : " \u7248\u6743\u6240\u6709\uff0c\u4fdd\u7559\u6240\u6709\u6743\u5229\u3002";
  const sponsorHref = footerSettings.sponsorUrl
    ? toSafeHref(proxifyUrl(footerSettings.sponsorUrl, proxySettings))
    : "";
  const authorHref = toSafeHref(
    proxifyUrl(footerSettings.authorUrl, proxySettings)
  );

  return (
    <footer className="home-footer">
      <div className="footer-inner">
        <div className="footer-brand-block">
          <a className="brand" href="/">
            <SiteBrandIdentity markClassName="compact-mark" />
          </a>
          <p>{footerSettings.description}</p>
          <div className="footer-socials">
            {footerSettings.socialLinks.map((link) => (
              <FooterIconLink
                key={`${link.label}-${link.href}`}
                link={link}
                proxySettings={proxySettings}
              />
            ))}
            {sponsorHref ? (
              <a
                className="coffee-button"
                href={sponsorHref}
                target="_blank"
                rel="noreferrer"
              >
                <Coffee size={17} />
                {footerSettings.sponsorLabel}
              </a>
            ) : null}
          </div>
        </div>

        {footerSettings.groups.map((group) => (
          <FooterColumn
            key={`${group.title}-${group.links.length}`}
            links={group.links}
            proxySettings={proxySettings}
            title={group.title}
          />
        ))}
      </div>

      <div className="footer-bottom">
        <span>
          &copy; 2026{" "}
          {authorHref ? (
            <a href={authorHref} target="_blank" rel="noreferrer">
              {footerSettings.authorName}
            </a>
          ) : (
            <span>{footerSettings.authorName}</span>
          )}
          {footerCopyrightSuffix}
        </span>
      </div>
    </footer>
  );
}

function FooterIconLink({
  link,
  proxySettings
}: {
  link: FooterLink;
  proxySettings: ProxySettings;
}) {
  const Icon = getFooterLinkIcon(link);
  const isExternal = link.href.startsWith("http");
  const href = isExternal
    ? toSafeExternalHref(proxifyUrl(link.href, proxySettings))
    : toSafeHref(link.href);

  if (!href) {
    return null;
  }

  return (
    <a
      href={href}
      aria-label={link.label}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noreferrer" : undefined}
    >
      <Icon size={18} />
    </a>
  );
}

function getFooterLinkIcon(link: FooterLink) {
  const label = link.label.trim().toLowerCase();
  const href = link.href.trim().toLowerCase();
  const host = getFooterLinkHost(link.href);
  const text = `${label} ${host} ${href}`;

  if (href.startsWith("mailto:") || matchesFooterKeyword(text, ["email", "mail", "邮箱"])) {
    return Mail;
  }

  if (matchesFooterKeyword(text, ["github", "github.com"])) {
    return Github;
  }

  if (label === "x" || host === "x.com" || host.endsWith(".x.com")) {
    return X;
  }

  if (matchesFooterKeyword(text, ["twitter", "twitter.com"])) {
    return Twitter;
  }

  if (matchesFooterKeyword(text, ["telegram", "t.me", "telegram.me"])) {
    return Send;
  }

  if (matchesFooterKeyword(text, ["rss", "atom", "feed", "订阅"])) {
    return Rss;
  }

  if (matchesFooterKeyword(text, ["youtube", "youtu.be"])) {
    return Youtube;
  }

  if (matchesFooterKeyword(text, ["discord", "qq", "wechat", "weixin", "社群", "交流群"])) {
    return MessageCircle;
  }

  if (matchesFooterKeyword(text, ["linkedin"])) {
    return Linkedin;
  }

  if (matchesFooterKeyword(text, ["instagram"])) {
    return Instagram;
  }

  if (matchesFooterKeyword(text, ["facebook"])) {
    return Facebook;
  }

  if (label.startsWith("@") || matchesFooterKeyword(text, ["mastodon", "threads"])) {
    return AtSign;
  }

  return Link2;
}

function getFooterLinkHost(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function matchesFooterKeyword(value: string, keywords: string[]) {
  return keywords.some((keyword) => value.includes(keyword));
}

function FooterColumn({
  links,
  proxySettings,
  title
}: {
  links: FooterLink[];
  proxySettings: ProxySettings;
  title: string;
}) {
  return (
    <div className="footer-column">
      <h3>{title}</h3>
      {links.map((link) => {
        const isExternal = link.href.startsWith("http");
        const href = isExternal
          ? toSafeExternalHref(proxifyUrl(link.href, proxySettings))
          : toSafeHref(link.href);

        if (!href) {
          return null;
        }

        return (
          <a
            href={href}
            key={link.label}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noreferrer" : undefined}
          >
            {link.label}
          </a>
        );
      })}
    </div>
  );
}
