import { createElement, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { ArrowUpRight, CircleAlert } from "lucide-react";
import { HomeFooter, HomeHeader, ProxySettingsContext } from "../src/App";
import { SiteSettingsContext } from "../src/shared-ui";
import { ToastContext } from "../src/toast-context";
import ToolDetailContent, {
  type ToolDetailInitialData
} from "../src/components/ToolDetailContent";
import ArticleDetailContent from "../src/components/ArticleDetailContent";
import * as MarkdownModule from "../src/components/MarkdownContent";
import { getArticleText } from "../src/article-helpers";
import { translations, type Locale } from "../src/i18n";
import type { Article, ProxySettings, SiteSettings } from "../src/types";

const noop = () => undefined;

export function resolveDetailLocale(request: Request, url: URL): Locale {
  const queryLocale = url.searchParams.get("lang")?.toLowerCase();
  if (queryLocale === "en" || queryLocale === "zh") return queryLocale;
  const cookie = request.headers.get("Cookie") || "";
  const match = /(?:^|;\s*)htools_locale=(zh|en)(?:;|$)/i.exec(cookie);
  return match?.[1]?.toLowerCase() === "en" ? "en" : "zh";
}

function renderDetailDocument(
  locale: Locale,
  siteSettings: SiteSettings,
  proxySettings: ProxySettings,
  renderContent: (t: (typeof translations)[Locale]) => ReactNode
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

export function renderToolDetailPage({
  backHref,
  detail,
  locale,
  proxySettings,
  siteSettings
}: {
  backHref: string;
  detail: ToolDetailInitialData;
  locale: Locale;
  proxySettings: ProxySettings;
  siteSettings: SiteSettings;
}) {
  return renderDetailDocument(locale, siteSettings, proxySettings, (t) =>
    createElement(
      "div",
      { className: "home-shell" },
      createElement(HomeHeader, {
        activePage: "category",
        locale,
        onLocaleChange: noop,
        onThemeChange: noop,
        searchArticles: [],
        searchTools: [],
        t,
        themeMode: "system"
      }),
      createElement(ToolDetailContent, {
        backHref,
        initialDetail: detail,
        locale,
        t
      }),
      createElement(HomeFooter, { t })
    )
  );
}

export function renderArticleDetailPage({
  article,
  backHref,
  locale,
  notFound,
  proxySettings,
  siteSettings
}: {
  article: Article | null;
  backHref: string;
  locale: Locale;
  notFound: boolean;
  proxySettings: ProxySettings;
  siteSettings: SiteSettings;
}) {
  return renderDetailDocument(locale, siteSettings, proxySettings, (t) => {
    const articleText = getArticleText(locale);
    const content = article
      ? createElement(ArticleDetailContent, {
          article,
          backLink: { href: backHref, label: articleText.backToArticles },
          locale,
          markdownModule: MarkdownModule,
          proxySettings
        })
      : notFound
        ? createElement(
            "section",
            { className: "empty-state article-empty-state" },
            createElement(
              "div",
              { className: "empty-state-title" },
              createElement(CircleAlert, { size: 24 }),
              createElement("h2", null, articleText.notFoundTitle)
            ),
            createElement("p", null, articleText.notFoundDescription),
            createElement(
              "a",
              { className: "primary-button empty-state-action", href: backHref },
              articleText.backToArticles,
              createElement(ArrowUpRight, { size: 15 })
            )
          )
        : null;

    return createElement(
      "div",
      { className: "home-shell" },
      createElement(HomeHeader, {
        activePage: "articles",
        locale,
        onLocaleChange: noop,
        onThemeChange: noop,
        searchArticles: [],
        searchTools: [],
        t,
        themeMode: "system"
      }),
      createElement(
        "main",
        { className: "content-page article-detail-page" },
        content
      ),
      createElement(HomeFooter, { t })
    );
  });
}
