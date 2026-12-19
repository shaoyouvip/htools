import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ChevronLeft,
  Cloud,
  Code,
  Image as ImageIcon,
  Layers,
  Link2,
  Mail,
  Monitor,
  Moon,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Terminal
} from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import type { CategoryIconSettings } from "../category-icon-settings";
import type { ThemeMode } from "../admin-helpers";
import type { Locale, Messages } from "../i18n";
import { getCategoryLabel } from "../tool-helpers";
import { toolCategoryListPath } from "../../shared/tool-detail";
import { Github } from "./BrandIcons";
import { CategoryIcon } from "./CategoryIcon";

const AUDIENCE_GLYPHS = [
  { from: "#F5D0FE", to: "#A855F7" },
  { from: "#D8B4FE", to: "#6366F1" },
  { from: "#60A5FA", to: "#6366F1" }
];

const MARQUEE_CARD_STEP = 282;
const MARQUEE_SPEED_PX_PER_SECOND = 50;
const MARQUEE_MIN_CARDS_PER_ROW = 3;
const MARQUEE_SINGLE_ROW_MAX_CATEGORIES = 5;
const MARQUEE_STATIC_MAX_CATEGORIES = 8;

function fillMarqueeRow(items: string[]) {
  if (items.length === 0) return [];
  const total = Math.max(items.length, MARQUEE_MIN_CARDS_PER_ROW);
  return Array.from({ length: total }, (_, index) => items[index % items.length]);
}

const TOOL_TILE_PALETTES = [
  ["#7c3aed", "#c026d3"],
  ["#2563eb", "#7c3aed"],
  ["#c026d3", "#db2777"],
  ["#4f46e5", "#0ea5e9"],
  ["#9333ea", "#6d28d9"],
  ["#0891b2", "#6366f1"]
] as const;

export function getTilePalette(name: string) {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  return TOOL_TILE_PALETTES[hash % TOOL_TILE_PALETTES.length];
}

type DemoLogoKey =
  | "htools"
  | "github"
  | "book"
  | "image"
  | "link"
  | "chart"
  | "terminal"
  | "mail"
  | "cloud"
  | "shield"
  | "code"
  | "layers"
  | "activity";

const DEMO_LOGO_ICONS = {
  github: Github,
  book: BookOpen,
  image: ImageIcon,
  link: Link2,
  chart: BarChart3,
  terminal: Terminal,
  mail: Mail,
  cloud: Cloud,
  shield: ShieldCheck,
  code: Code,
  layers: Layers,
  activity: Activity
} as const;

const DEMO_LOGO_SIZES = { sm: 12, md: 15, lg: 19, xl: 26 } as const;

function DemoLogo({
  kind,
  size = "md",
  tone = "gradient"
}: {
  kind: DemoLogoKey;
  size?: keyof typeof DEMO_LOGO_SIZES;
  tone?: "gradient" | "soft";
}) {
  if (kind === "htools") {
    return (
      <span aria-hidden="true" className={`home-demo-logo is-${size} is-htools`}>
        <img alt="" src="/htools-logo.png" />
      </span>
    );
  }
  const palette = getTilePalette(kind);
  const Icon = DEMO_LOGO_ICONS[kind];
  return (
    <span
      aria-hidden="true"
      className={`home-demo-logo is-${size} is-${tone}`}
      style={
        tone === "gradient"
          ? { backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }
          : undefined
      }
    >
      <Icon size={DEMO_LOGO_SIZES[size]} />
    </span>
  );
}

type DemoText = Record<Locale, string>;

type DemoTool = {
  id: string;
  name: string;
  author: string;
  category: string;
  kind: DemoLogoKey;
  tags: string[];
  desc: DemoText;
  featured?: boolean;
};

type DemoArticle = {
  id: string;
  title: DemoText;
  summary: DemoText;
  category: string;
  kind: DemoLogoKey;
  date: string;
  author: string;
};

const DEMO_TOOLS: DemoTool[] = [
  {
    id: "htools",
    name: "HTools",
    author: "shaoyouvip",
    category: "Developer Tools",
    kind: "htools",
    tags: ["React", "Pages", "D1"],
    featured: true,
    desc: {
      zh: "开源的工具导航与内容平台，支持工具收录、文章发布、RSS 聚合与 Telegram 推送。",
      en: "An open-source directory and content platform built on Cloudflare Pages."
    }
  },
  {
    id: "htools-admin",
    name: "HTools Admin",
    author: "shaoyouvip",
    category: "Developer Tools",
    kind: "htools",
    tags: ["后台", "D1"],
    desc: {
      zh: "在后台统一管理工具、文章、订阅源与站点设置，支持数据备份与恢复。",
      en: "Manage tools, articles, feeds and site settings in one admin workspace."
    }
  },
  {
    id: "htools-blog",
    name: "HTools Blog",
    author: "shaoyouvip",
    category: "Blog",
    kind: "htools",
    tags: ["文章", "Markdown"],
    desc: {
      zh: "内置文章系统，支持分类、封面图与 Markdown 正文，适合写教程和选型笔记。",
      en: "Built-in blog with categories, cover images and Markdown content."
    }
  },
  {
    id: "htools-rss",
    name: "HTools RSS",
    author: "shaoyouvip",
    category: "Other Tools",
    kind: "htools",
    tags: ["RSS", "Telegram"],
    desc: {
      zh: "聚合多个订阅源，自动生成 RSS 与 JSON Feed，并推送到 Telegram。",
      en: "Aggregate feeds, generate RSS and JSON Feed, and push to Telegram."
    }
  },
  {
    id: "htools-api",
    name: "HTools API",
    author: "shaoyouvip",
    category: "Developer Tools",
    kind: "htools",
    tags: ["API", "JSON"],
    desc: {
      zh: "提供工具与文章的公开 JSON 接口，方便二次开发和接入自己的前端。",
      en: "Public JSON endpoints for tools and articles, ready for integrations."
    }
  },
  {
    id: "htools-deploy",
    name: "HTools Deploy",
    author: "shaoyouvip",
    category: "Developer Tools",
    kind: "htools",
    tags: ["部署", "Cloudflare"],
    desc: {
      zh: "一条命令部署到自己的 Cloudflare 账号，数据保存在自己的 D1 数据库里。",
      en: "Deploy to your own Cloudflare account with data in your own D1 database."
    }
  }
];

const DEMO_CATEGORIES: { category: string; kind: DemoLogoKey; count: number }[] = [
  { category: "Developer Tools", kind: "code", count: 9 },
  { category: "Image Hosting", kind: "image", count: 13 },
  { category: "Short Link", kind: "link", count: 10 },
  { category: "Blog", kind: "book", count: 14 },
  { category: "Analytics", kind: "chart", count: 5 },
  { category: "Monitoring", kind: "activity", count: 9 },
  { category: "Other Tools", kind: "layers", count: 63 },
  { category: "Email", kind: "mail", count: 11 }
];

const DEMO_ARTICLES: DemoArticle[] = [
  {
    id: "what-is-htools",
    title: {
      zh: "HTools 是什么：一个开源的导航工具站",
      en: "What is HTools: an open-source directory site"
    },
    summary: {
      zh: "从工具收录、文章发布到 RSS 聚合与 Telegram 推送，一篇讲清楚 HTools 的能力和适用场景。",
      en: "From tool listings and articles to RSS aggregation and Telegram push, here is what HTools does."
    },
    category: "Developer Tools",
    kind: "htools",
    date: "2026-12-16",
    author: "shaoyouvip"
  },
  {
    id: "deploy-htools",
    title: {
      zh: "把 HTools 部署到自己的 Cloudflare 账号",
      en: "Deploy HTools to your own Cloudflare account"
    },
    summary: {
      zh: "连接 Pages、创建 D1 数据库并配置管理员密码，几分钟拥有一个属于自己的工具导航站。",
      en: "Connect Pages, create a D1 database and set the admin password to run your own directory."
    },
    category: "Developer Tools",
    kind: "htools",
    date: "2026-12-12",
    author: "shaoyouvip"
  },
  {
    id: "htools-admin-guide",
    title: {
      zh: "HTools 后台使用指南：工具、文章与订阅源",
      en: "HTools admin guide: tools, articles and feeds"
    },
    summary: {
      zh: "介绍后台工作区的各个面板：新增工具、发布文章、管理分类与站点设置、备份与恢复数据。",
      en: "A tour of the admin workspace: add tools, publish articles, manage categories and back up data."
    },
    category: "Other Tools",
    kind: "htools",
    date: "2026-12-08",
    author: "shaoyouvip"
  },
  {
    id: "htools-first-post",
    title: {
      zh: "用 HTools 文章系统写第一篇内容",
      en: "Publish your first post with HTools"
    },
    summary: {
      zh: "支持分类、封面图与 Markdown 正文，文章列表和详情页都自带 SEO 与 RSS 输出。",
      en: "Categories, covers and Markdown content, with SEO metadata and RSS output built in."
    },
    category: "Blog",
    kind: "htools",
    date: "2026-12-03",
    author: "shaoyouvip"
  }
];

function demoText(text: DemoText, locale: Locale) {
  return text[locale] ?? text.zh;
}

function useShowcaseScript<T extends { step: string }>(
  script: { at: number; state: T }[],
  total: number,
  resting: T,
  resetKey: string
) {
  const [state, setState] = useState<T>(resting);
  const scriptRef = useRef(script);
  const restingRef = useRef(resting);
  scriptRef.current = script;
  restingRef.current = resting;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState(restingRef.current);
      return;
    }

    let timers: number[] = [];
    let cancelled = false;

    const run = () => {
      const steps = scriptRef.current;
      if (steps.length === 0) return;
      setState(steps[0].state);
      timers = steps.slice(1).map((item) =>
        window.setTimeout(() => {
          if (!cancelled) setState(item.state);
        }, item.at)
      );
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) run();
        }, total)
      );
    };

    run();
    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [resetKey, total]);

  return state;
}

function useMockCursor(
  windowRef: RefObject<HTMLDivElement | null>,
  target: string | null,
  measureKey: string
) {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const win = windowRef.current;
    if (!win || !target) return;

    const measure = () => {
      const el = win.querySelector<HTMLElement>(`[data-cursor="${target}"]`);
      if (!el) return;
      const windowRect = win.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      setPosition({
        x: Math.round(rect.left - windowRect.left + rect.width * 0.6),
        y: Math.round(rect.top - windowRect.top + rect.height * 0.58)
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(win);
    return () => observer.disconnect();
  }, [windowRef, target, measureKey]);

  return position;
}

function MockCursor({
  clickKey,
  position,
  pressed,
  visible
}: {
  clickKey: number;
  position: { x: number; y: number } | null;
  pressed: boolean;
  visible: boolean;
}) {
  const transform = position
    ? `translate(${position.x}px, ${position.y}px) scale(${pressed ? 0.84 : 1})`
    : undefined;

  return (
    <>
      <svg
        aria-hidden="true"
        className={`home-mock-cursor${visible ? " is-visible" : ""}`}
        style={transform ? { transform } : undefined}
        viewBox="0 0 16 16"
      >
        <path d="M2.2 1.6 13.6 7.8l-5 1.2-2.4 4.7z" />
      </svg>
      {clickKey > 0 && position ? (
        <span
          aria-hidden="true"
          className="home-mock-ripple"
          key={clickKey}
          style={{ left: position.x, top: position.y }}
        />
      ) : null}
    </>
  );
}

function MockDetail({
  locale,
  open,
  t,
  tool
}: {
  locale: Locale;
  open: boolean;
  t: Messages;
  tool: DemoTool | undefined;
}) {
  if (!tool) return null;
  const palette = getTilePalette(tool.name);

  return (
    <div aria-hidden="true" className={`home-mock-detail${open ? " is-open" : ""}`}>
      <div className="home-mock-detail-top">
        <span className="home-mock-detail-back">
          <ChevronLeft size={13} />
        </span>
        <div className="home-mock-detail-title">
          <strong>{tool.name}</strong>
          <em>{getCategoryLabel(tool.category, t)}</em>
        </div>
      </div>
      <div
        className="home-mock-detail-banner"
        style={{ backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }}
      >
        <DemoLogo kind={tool.kind} size="xl" />
      </div>
      <p className="home-mock-detail-desc">{demoText(tool.desc, locale)}</p>
      {tool.tags.length > 0 ? (
        <div className="home-mock-detail-tags">
          {tool.tags.slice(0, 3).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      ) : null}
      <div className="home-mock-detail-actions">
        <span className="home-mock-btn is-primary">
          {t.actions.visit}
          <ArrowUpRight size={11} />
        </span>
        <span className="home-mock-btn">{t.actions.viewDetails}</span>
      </div>
    </div>
  );
}

function MockToolCard({
  cursor,
  hovered,
  locale,
  pressed,
  t,
  tool
}: {
  cursor: boolean;
  hovered: boolean;
  locale: Locale;
  pressed: boolean;
  t: Messages;
  tool: DemoTool;
}) {
  const palette = getTilePalette(tool.author);

  return (
    <div
      className={`home-mock-card${hovered ? " is-hover" : ""}${pressed ? " is-pressed" : ""}`}
      data-cursor={cursor ? "card" : undefined}
    >
      <div className="home-mock-card-cover">
        <span className="home-mock-card-cover-name">
          {tool.author}/{tool.name}
        </span>
        <DemoLogo kind={tool.kind} size="sm" />
      </div>
      <div className="home-mock-card-body">
        <div className="home-mock-card-title">
          <strong>{tool.name}</strong>
          {tool.featured ? (
            <span className="home-mock-card-featured">
              <Star fill="currentColor" size={8} />
              {t.tool.featured}
            </span>
          ) : null}
          <span className="home-mock-card-go">
            <ArrowUpRight size={11} />
          </span>
        </div>
        <div className="home-mock-card-author">
          <span
            className="home-mock-card-avatar"
            style={{ backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})` }}
          />
          <b>{tool.author}</b>
          <em>{getCategoryLabel(tool.category, t)}</em>
        </div>
        <p>{demoText(tool.desc, locale)}</p>
        <div className="home-mock-card-tags">
          {tool.tags.slice(0, 3).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function MockToolSkeleton() {
  return (
    <div className="home-mock-card is-placeholder">
      <div className="home-mock-card-cover is-placeholder">
        <span className="home-mock-skeleton is-line is-short" />
        <span className="home-mock-skeleton is-tile is-small" />
      </div>
      <div className="home-mock-card-body">
        <span className="home-mock-skeleton is-line" />
        <span className="home-mock-skeleton is-line is-short" />
        <span className="home-mock-skeleton is-line is-medium" />
      </div>
    </div>
  );
}

type DirectoryStep =
  | "loading"
  | "loaded"
  | "chipHover"
  | "filtered"
  | "cardHover"
  | "opening"
  | "detail"
  | "closing";

const DIRECTORY_SCRIPT: { at: number; state: { step: DirectoryStep } }[] = [
  { at: 0, state: { step: "loading" } },
  { at: 700, state: { step: "loaded" } },
  { at: 2400, state: { step: "chipHover" } },
  { at: 3400, state: { step: "filtered" } },
  { at: 5800, state: { step: "cardHover" } },
  { at: 7100, state: { step: "opening" } },
  { at: 7500, state: { step: "detail" } },
  { at: 12200, state: { step: "closing" } }
];
const DIRECTORY_TOTAL = 13500;
const DIRECTORY_RESTING = { step: "loaded" as DirectoryStep };

const DIRECTORY_CHIPS: { key: string; label?: DemoText; star?: boolean }[] = [
  { key: "__featured__", label: { zh: "精选", en: "Featured" }, star: true },
  { key: "All" },
  { key: "Developer Tools" },
  { key: "Blog" },
  { key: "Image Hosting" },
  { key: "Monitoring" }
];
const DIRECTORY_TARGET_CHIP = 2;

function useClickTicks(step: string, triggers: string[]) {
  const [clickKey, setClickKey] = useState(0);
  const previous = useRef(step);

  useEffect(() => {
    if (previous.current !== step) {
      if (triggers.includes(step)) setClickKey((value) => value + 1);
      previous.current = step;
    }
  }, [step, triggers]);

  return clickKey;
}

export function DirectoryShowcase({ locale, t }: { locale: Locale; t: Messages }) {
  const windowRef = useRef<HTMLDivElement>(null);
  const { step } = useShowcaseScript(
    DIRECTORY_SCRIPT,
    DIRECTORY_TOTAL,
    DIRECTORY_RESTING,
    "demo-directory"
  );

  const baseTools = DEMO_TOOLS.slice(0, 4);
  const filteredTools = DEMO_TOOLS.filter((tool) => tool.category === "Developer Tools");
  const detailTool = filteredTools[0];

  const showFiltered =
    step === "filtered" ||
    step === "cardHover" ||
    step === "opening" ||
    step === "detail" ||
    step === "closing";
  const gridTools = showFiltered ? filteredTools : baseTools;
  const cursorTarget =
    step === "chipHover" || step === "filtered"
      ? "chip"
      : step === "cardHover" || step === "opening"
        ? "card"
        : null;
  const cursorPosition = useMockCursor(windowRef, cursorTarget, step);
  const clickKey = useClickTicks(step, CLICK_TRIGGERS.directory);

  return (
    <div className="home-mock-window" data-step={step} ref={windowRef}>
      <div className="home-mock-bar">
        <span className="home-mock-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="home-mock-url">tools</span>
        <span className="home-mock-bar-extra" aria-hidden="true" />
      </div>
      <div className="home-mock-body">
        <div className="home-mock-head">
          <span className="home-mock-title">{t.toolsPage.allTools}</span>
          <span className="home-mock-pill">{t.home.previewAllTools} →</span>
        </div>
        <div className="home-mock-chips" aria-hidden="true">
          {DIRECTORY_CHIPS.map((chip, index) => (
            <span
              className={`home-mock-chip${
                index === DIRECTORY_TARGET_CHIP && step === "chipHover" ? " is-hover" : ""
              }${index === DIRECTORY_TARGET_CHIP && showFiltered ? " is-active" : ""}`}
              data-cursor={index === DIRECTORY_TARGET_CHIP ? "chip" : undefined}
              key={chip.key}
            >
              {chip.star ? <Star fill="currentColor" size={9} /> : null}
              {chip.label ? demoText(chip.label, locale) : getCategoryLabel(chip.key, t)}
            </span>
          ))}
        </div>
        <div className="home-mock-grid" key={showFiltered ? "filtered" : "base"}>
          {step === "loading"
            ? Array.from({ length: 4 }).map((_, index) => <MockToolSkeleton key={index} />)
            : gridTools.map((tool, index) => (
                <MockToolCard
                  cursor={showFiltered && index === 0}
                  hovered={showFiltered && index === 0 && (step === "cardHover" || step === "opening")}
                  key={tool.id}
                  locale={locale}
                  pressed={showFiltered && index === 0 && step === "opening"}
                  t={t}
                  tool={tool}
                />
              ))}
        </div>
      </div>
      <MockDetail locale={locale} open={step === "detail"} t={t} tool={detailTool} />
      <MockCursor
        clickKey={clickKey}
        position={cursorPosition}
        pressed={step === "opening"}
        visible={Boolean(cursorTarget && cursorPosition)}
      />
    </div>
  );
}

type SearchStep = "idle" | "focus" | "typing" | "results" | "hover" | "opening" | "detail" | "closing";

type SearchState = { step: SearchStep; typed: number };

const SEARCH_RESTING: SearchState = { step: "idle", typed: 0 };
const SEARCH_TYPING_START = 2000;
const SEARCH_CHAR_MS = 300;
const SEARCH_QUERY = "htools";

function buildSearchScript(query: string) {
  const list: { at: number; state: SearchState }[] = [
    { at: 0, state: { step: "idle", typed: 0 } },
    { at: 900, state: { step: "focus", typed: 0 } },
    { at: 1800, state: { step: "typing", typed: 0 } }
  ];

  for (let index = 1; index <= query.length; index += 1) {
    list.push({
      at: SEARCH_TYPING_START + (index - 1) * SEARCH_CHAR_MS,
      state: { step: "typing", typed: index }
    });
  }

  const typedAt = SEARCH_TYPING_START + (query.length - 1) * SEARCH_CHAR_MS;
  list.push({ at: typedAt + 700, state: { step: "results", typed: query.length } });
  list.push({ at: typedAt + 1600, state: { step: "hover", typed: query.length } });
  list.push({ at: typedAt + 2900, state: { step: "opening", typed: query.length } });
  list.push({ at: typedAt + 3300, state: { step: "detail", typed: query.length } });
  list.push({ at: typedAt + 7300, state: { step: "closing", typed: query.length } });

  return { list, total: typedAt + 8000 };
}

const CLICK_TRIGGERS = {
  directory: ["filtered", "opening"],
  search: ["typing", "opening"]
};

function matchesDemoTool(tool: DemoTool, query: string, locale: Locale, t: Messages) {
  if (!query) return false;
  const haystack = `${tool.name} ${demoText(tool.desc, locale)} ${getCategoryLabel(tool.category, t)} ${tool.tags.join(" ")}`;
  return haystack.toLowerCase().includes(query);
}

export function SearchShowcase({ locale, t }: { locale: Locale; t: Messages }) {
  const windowRef = useRef<HTMLDivElement>(null);
  const { list, total } = useMemo(() => buildSearchScript(SEARCH_QUERY), []);
  const { step, typed } = useShowcaseScript(list, total, SEARCH_RESTING, "demo-search");

  const searching =
    step === "typing" ||
    step === "results" ||
    step === "hover" ||
    step === "opening" ||
    step === "detail";
  const typedQuery = SEARCH_QUERY.slice(0, typed).toLowerCase();
  const firstVisible = DEMO_TOOLS.find((tool) => matchesDemoTool(tool, typedQuery, locale, t));
  const cursorTarget =
    step === "focus" || step === "typing" || step === "results"
      ? "searchbar"
      : step === "hover" || step === "opening"
        ? "result"
        : null;
  const cursorPosition = useMockCursor(windowRef, cursorTarget, step);
  const clickKey = useClickTicks(step, CLICK_TRIGGERS.search);
  const detailTool = firstVisible ?? DEMO_TOOLS[0];

  return (
    <div className="home-mock-window home-mock-search-window" data-step={step} ref={windowRef}>
      <div
        className={`home-mock-searchbar${searching || step === "focus" ? " is-focused" : ""}`}
        data-cursor="searchbar"
      >
        <Search size={15} />
        {searching ? (
          <>
            <span className="home-mock-search-text is-query">{SEARCH_QUERY.slice(0, typed)}</span>
            <span className={`home-mock-caret${step === "typing" ? " is-typing" : ""}`} aria-hidden="true" />
          </>
        ) : (
          <span className="home-mock-search-text is-placeholder">
            {t.home.previewSearchPlaceholder}
          </span>
        )}
        <kbd>Ctrl K</kbd>
      </div>
      <div className="home-mock-search-body">
        <div className={`home-mock-search-view is-suggest${searching ? " is-hidden" : ""}`}>
          <p className="home-mock-suggest-title">{t.home.previewSearchSuggestTitle}</p>
          <div className="home-mock-suggest-grid">
            {DEMO_CATEGORIES.slice(0, 9).map((item) => (
              <span className="home-mock-suggest-chip" key={item.category}>
                <DemoLogo kind={item.kind} size="sm" />
                <span className="home-mock-suggest-label">
                  {getCategoryLabel(item.category, t)}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className={`home-mock-search-view is-results${searching ? " is-shown" : ""}`}>
          <div className="home-mock-results">
            {DEMO_TOOLS.map((tool, index) => {
              const visible = searching && typed > 0 && matchesDemoTool(tool, typedQuery, locale, t);
              const hovered =
                visible && tool.id === firstVisible?.id && (step === "hover" || step === "opening");
              return (
                <div
                  className={`home-mock-result${visible ? "" : " is-hidden"}${
                    hovered ? " is-hover" : ""
                  }${hovered && step === "opening" ? " is-pressed" : ""}`}
                  data-cursor={visible && tool.id === firstVisible?.id ? "result" : undefined}
                  key={tool.id}
                  style={{ transitionDelay: visible ? `${Math.min(index, 4) * 35}ms` : "0ms" }}
                >
                  <DemoLogo kind={tool.kind} size="md" />
                  <div className="home-mock-result-copy">
                    <strong>{tool.name}</strong>
                    <p>{demoText(tool.desc, locale)}</p>
                  </div>
                  <span className="home-mock-result-tag">
                    {getCategoryLabel(tool.category, t)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="home-mock-search-foot" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd>
          {t.home.previewSearchHintSelect}
        </span>
        <span>
          <kbd>↵</kbd>
          {t.home.previewSearchHintOpen}
        </span>
        <span className="is-right">
          <kbd>Esc</kbd>
          {t.home.previewSearchHintClose}
        </span>
      </div>
      <MockDetail locale={locale} open={step === "detail"} t={t} tool={detailTool} />
      <MockCursor
        clickKey={clickKey}
        position={cursorPosition}
        pressed={step === "opening"}
        visible={Boolean(cursorTarget && cursorPosition)}
      />
    </div>
  );
}

export function ArticleShowcase({ locale, t }: { locale: Locale; t: Messages }) {
  const [featured, ...rest] = DEMO_ARTICLES;
  const featuredPalette = getTilePalette(featured.kind);

  return (
    <div className="home-mock-window home-bento-window">
      <div className="home-mock-bar">
        <span className="home-mock-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="home-mock-url">articles</span>
        <span className="home-mock-bar-extra" aria-hidden="true" />
      </div>
      <div className="home-mock-body">
        <div className="home-mock-head">
          <span className="home-mock-title">{t.home.latestArticles}</span>
          <span className="home-mock-pill">{t.home.moreArticles} →</span>
        </div>
        <div className="home-bento-articles">
          <div className="home-bento-article-featured">
            <div
              className="home-bento-article-cover"
              style={{
                backgroundImage: `linear-gradient(135deg, ${featuredPalette[0]}, ${featuredPalette[1]})`
              }}
            >
              <DemoLogo kind={featured.kind} size="xl" tone="soft" />
            </div>
            <div className="home-bento-article-featured-copy">
              <strong>{demoText(featured.title, locale)}</strong>
              <p>{demoText(featured.summary, locale)}</p>
              <div className="home-bento-article-featured-meta">
                <span>{getCategoryLabel(featured.category, t)}</span>
                <em>{featured.author}</em>
                <em>{featured.date}</em>
              </div>
            </div>
          </div>
          {rest.slice(0, 3).map((article) => {
            const palette = getTilePalette(article.kind);
            return (
              <div className="home-bento-article" key={article.id}>
                <span
                  className="home-bento-article-icon"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${palette[0]}, ${palette[1]})`
                  }}
                >
                  <DemoLogo kind={article.kind} size="md" tone="soft" />
                </span>
                <div className="home-bento-article-copy">
                  <strong>{demoText(article.title, locale)}</strong>
                  <p>{demoText(article.summary, locale)}</p>
                </div>
                <div className="home-bento-article-meta">
                  <span>{getCategoryLabel(article.category, t)}</span>
                  <em>{article.date}</em>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CategoryShowcase({ locale, t }: { locale: Locale; t: Messages }) {
  return (
    <div className="home-mock-window home-bento-window">
      <div className="home-mock-bar">
        <span className="home-mock-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="home-mock-url">categories</span>
        <span className="home-mock-bar-extra" aria-hidden="true" />
      </div>
      <div className="home-mock-body">
        <div className="home-mock-head">
          <span className="home-mock-title">{t.home.previewSidebarTitle}</span>
          <span className="home-mock-pill">{t.home.featureAllCategories} →</span>
        </div>
        <div className="home-bento-categories">
          {DEMO_CATEGORIES.map((item) => (
            <span className="home-bento-category" key={item.category}>
              <DemoLogo kind={item.kind} size="md" />
              <span className="home-bento-category-copy">
                <strong>{getCategoryLabel(item.category, t)}</strong>
                <em>{t.home.featureCategoryTools(item.count)}</em>
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SubmitShowcase({ locale, t }: { locale: Locale; t: Messages }) {
  const chips = ["Developer Tools", "Blog", "Other Tools"].map((category) => ({ category }));

  return (
    <div className="home-mock-window home-bento-window">
      <div className="home-mock-bar">
        <span className="home-mock-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="home-mock-url">submit</span>
        <span className="home-mock-bar-extra" aria-hidden="true" />
      </div>
      <div className="home-mock-body">
        <div className="home-mock-head">
          <span className="home-mock-title">{t.actions.submitTool}</span>
          <span className="home-mock-pill">GitHub Issue →</span>
        </div>
        <div className="home-bento-form">
          <div className="home-bento-field is-wide">
            <span className="home-bento-field-label">{t.home.featureSubmitRepo}</span>
            <span className="home-bento-field-input">
              <Github size={13} />
              <b>github.com/shaoyouvip/htools</b>
              <i className="home-mock-caret is-typing" aria-hidden="true" />
            </span>
          </div>
          <div className="home-bento-form-row">
            <div className="home-bento-field">
              <span className="home-bento-field-label">{t.home.featureSubmitName}</span>
              <span className="home-bento-field-input is-muted">HTools</span>
            </div>
            <div className="home-bento-field">
              <span className="home-bento-field-label">{t.home.featureSubmitCategory}</span>
              <span className="home-bento-field-chips">
                {chips.map((chip, index) => (
                  <span
                    className={`home-bento-chip${index === 0 ? " is-active" : ""}`}
                    key={chip.category}
                  >
                    {getCategoryLabel(chip.category, t)}
                  </span>
                ))}
              </span>
            </div>
          </div>
          <div className="home-bento-field is-wide is-description">
            <span className="home-bento-field-label">{t.home.featureSubmitDescription}</span>
            <span className="home-bento-field-textarea" aria-hidden="true">
              <i />
              <i className="is-short" />
            </span>
          </div>
          <div className="home-bento-form-foot">
            <span className="home-mock-btn is-primary">
              {t.actions.submitTool}
              <ArrowUpRight size={11} />
            </span>
            <span className="home-bento-form-hint">{t.home.featureSubmitHint}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ComfortShowcase({
  locale,
  onLocaleChange,
  onThemeChange,
  t,
  themeMode
}: {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onThemeChange: (themeMode: ThemeMode) => void;
  t: Messages;
  themeMode: ThemeMode;
}) {
  const [systemDark, setSystemDark] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    if (
      themeMode !== "system" ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [themeMode]);

  const resolvedTheme =
    themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;
  const themeOptions = [
    { Icon: Sun, label: t.theme.light, value: "light" as const },
    { Icon: Moon, label: t.theme.dark, value: "dark" as const },
    { Icon: Monitor, label: t.theme.system, value: "system" as const }
  ];

  return (
    <div className="home-bento-comfort">
      {(["dark", "light"] as const).map((theme) => (
        <button
          aria-label={theme === "dark" ? t.theme.dark : t.theme.light}
          aria-pressed={resolvedTheme === theme}
          className={`home-bento-theme is-${theme}${resolvedTheme === theme ? " is-active" : ""}`}
          key={theme}
          onClick={() => onThemeChange(theme)}
          type="button"
        >
          <span className="home-bento-theme-bar">
            <i />
            <i />
            <i />
          </span>
          <span className="home-bento-theme-kicker" />
          <strong />
          <span className="home-bento-theme-line" />
          <span className="home-bento-theme-cards">
            <i />
            <i />
            <i />
          </span>
        </button>
      ))}
      <div className="home-bento-controls">
        {themeOptions.map(({ Icon, label, value }) => (
          <button
            aria-pressed={themeMode === value}
            className={`home-bento-control${themeMode === value ? " is-active" : ""}`}
            key={value}
            onClick={() => onThemeChange(value)}
            type="button"
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
        <span className="home-bento-control-divider" aria-hidden="true" />
        <button
          aria-pressed={locale === "zh"}
          className={`home-bento-control${locale === "zh" ? " is-active" : ""}`}
          onClick={() => onLocaleChange("zh")}
          type="button"
        >
          中文
        </button>
        <button
          aria-pressed={locale === "en"}
          className={`home-bento-control${locale === "en" ? " is-active" : ""}`}
          onClick={() => onLocaleChange("en")}
          type="button"
        >
          EN
        </button>
      </div>
    </div>
  );
}

function AudienceGlyphShapes({ index }: { index: number }) {
  if (index === 0) {
    return (
      <>
        <circle cx="32" cy="32" r="22" />
        <path d="M23 26v5" />
        <path d="M41 26v5" />
        <path d="M21 36c3 5 6.8 7.4 11 7.4s8-2.4 11-7.4" />
      </>
    );
  }

  if (index === 1) {
    return (
      <>
        <rect height="30" rx="5" width="44" x="10" y="22" />
        <path d="M24 22v-4a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v4" />
        <path d="M10 36h44" />
        <path d="M28 36v4h8v-4" />
      </>
    );
  }

  return (
    <>
      <path d="M10 30 32 11l22 19" />
      <path d="M15 27v23a2 2 0 0 0 2 2h30a2 2 0 0 0 2-2V27" />
      <path d="M27 52V38a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
    </>
  );
}

export function AudienceGlyph({ index }: { index: number }) {
  const glyph = AUDIENCE_GLYPHS[index % AUDIENCE_GLYPHS.length];
  const gradientId = `audience-glyph-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg className="home-audience-glyph" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id={gradientId}
          x1="10"
          x2="54"
          y1="10"
          y2="54"
        >
          <stop offset="0" stopColor={glyph.from} />
          <stop offset="1" stopColor={glyph.to} />
        </linearGradient>
      </defs>
      <g
        stroke={`url(#${gradientId})`}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.6"
      >
        <AudienceGlyphShapes index={index % AUDIENCE_GLYPHS.length} />
      </g>
    </svg>
  );
}

function MarqueeCard({
  category,
  count,
  icon,
  t,
  tabIndex
}: {
  category: string;
  count: number | undefined;
  icon: CategoryIconSettings["tools"][string] | undefined;
  t: Messages;
  tabIndex: number | undefined;
}) {
  return (
    <a className="home-marquee-card" href={toolCategoryListPath(category)} tabIndex={tabIndex}>
      <div className="home-marquee-card-top">
        <p className="home-marquee-card-stat">{count ?? "—"}</p>
        <p className="home-marquee-card-label">{getCategoryLabel(category, t)}</p>
      </div>
      <div className="home-marquee-card-meta">
        <CategoryIcon category={category} icon={icon} size={24} />
        <p>{t.home.marqueeCardMeta}</p>
      </div>
    </a>
  );
}

export function CategoryMarquee({
  categories,
  categoryIcons,
  counts,
  t
}: {
  categories: string[];
  categoryIcons: CategoryIconSettings["tools"];
  counts: Record<string, number> | null;
  t: Messages;
}) {
  if (categories.length === 0) return null;

  if (categories.length <= MARQUEE_STATIC_MAX_CATEGORIES) {
    return (
      <section className="home-marquee is-static" aria-label={t.home.categoriesMarqueeLabel}>
        <p className="home-marquee-title">{t.home.marqueeTitle}</p>
        <div
          className={`home-marquee-static${categories.length > MARQUEE_SINGLE_ROW_MAX_CATEGORIES ? " is-multi" : ""}`}
          style={{ "--marquee-count": categories.length } as CSSProperties}
        >
          {categories.map((category) => (
            <MarqueeCard
              category={category}
              count={counts?.[category]}
              icon={categoryIcons[category]}
              key={category}
              t={t}
              tabIndex={undefined}
            />
          ))}
        </div>
      </section>
    );
  }

  const rows = [
    fillMarqueeRow(categories.filter((_, index) => index % 2 === 0)),
    fillMarqueeRow(categories.filter((_, index) => index % 2 === 1))
  ];

  return (
    <section className="home-marquee" aria-label={t.home.categoriesMarqueeLabel}>
      <p className="home-marquee-title">{t.home.marqueeTitle}</p>
      <div className="home-marquee-rows">
        {rows.map((items, rowIndex) => {
          const copies = items.length >= 5 ? 2 : 3;
          return items.length > 0 ? (
            <div className="home-marquee-row" key={rowIndex}>
              <div
                className={`home-marquee-track${rowIndex === 1 ? " is-reverse" : ""}`}
                style={
                  {
                    "--marquee-duration": `${Math.round(
                      (items.length * MARQUEE_CARD_STEP) / MARQUEE_SPEED_PX_PER_SECOND
                    )}s`,
                    "--marquee-shift": `${-100 / copies}%`
                  } as CSSProperties
                }
              >
                {Array.from({ length: copies }, (_, copy) => (
                  <div
                    aria-hidden={copy > 0 ? "true" : undefined}
                    className="home-marquee-group"
                    key={copy}
                  >
                    {items.map((category, slotIndex) => (
                      <MarqueeCard
                        category={category}
                        count={counts?.[category]}
                        icon={categoryIcons[category]}
                        key={`${copy}-${category}-${slotIndex}`}
                        t={t}
                        tabIndex={copy > 0 ? -1 : undefined}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : null;
        })}
      </div>
    </section>
  );
}
