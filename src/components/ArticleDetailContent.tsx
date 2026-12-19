import { ArrowLeft } from "lucide-react";
import { Suspense, lazy, useState } from "react";
import { getArticleDisplayTitle, getArticleText, stripLeadingArticleDuplicates } from "../article-helpers";
import { formatAdminDate } from "../admin-helpers";
import { proxifyUrl } from "../proxy";
import { CompactTagRow } from "../shared-ui";
import type { Locale } from "../i18n";
import type { Article, ProxySettings } from "../types";
import MarkdownBodySkeleton from "./MarkdownBodySkeleton";

export { default as ArticleBodySkeleton } from "./MarkdownBodySkeleton";

type MarkdownContentModule = typeof import("./MarkdownContent");
let markdownContentModule: MarkdownContentModule | null = null;
let markdownContentPromise: Promise<MarkdownContentModule> | null = null;

function loadMarkdownContent() {
  if (!markdownContentPromise) {
    markdownContentPromise = import("./MarkdownContent").then((module) => {
      markdownContentModule = module;
      return module;
    });
  }
  return markdownContentPromise;
}

export function preloadArticleMarkdownContent() {
  return loadMarkdownContent();
}

const LazyMarkdownContent = lazy(() => loadMarkdownContent());
const LazyArticleSummary = lazy(() =>
  loadMarkdownContent().then((module) => ({
    default: module.ArticleSummary
  }))
);

type ArticleBackLink = {
  href: string;
  label: string;
};

export default function ArticleDetailContent({
  article,
  backLink,
  locale,
  markdownModule,
  proxySettings
}: {
  article: Article;
  backLink?: ArticleBackLink;
  locale: Locale;
  markdownModule?: MarkdownContentModule;
  proxySettings: ProxySettings;
}) {
  const articleText = getArticleText(locale);
  const displayTitle = getArticleDisplayTitle(article);
  const displayDate = formatAdminDate(article.published_at ?? article.updated_at);
  const bodyContent = stripLeadingArticleDuplicates(
    article.content,
    displayTitle || article.title,
    article.coverImage
  );
  const activeMarkdownModule = markdownModule ?? markdownContentModule;
  const MarkdownBody = activeMarkdownModule?.default ?? LazyMarkdownContent;
  const SummaryBody = activeMarkdownModule?.ArticleSummary ?? LazyArticleSummary;
  const meta = article.category || displayDate ? (
    <div className="article-detail-meta">
      {article.category ? <span>{article.category}</span> : null}
      {displayDate ? (
        <span>{articleText.publishedOn(displayDate)}</span>
      ) : null}
    </div>
  ) : null;

  return (
    <article className="article-detail-card">
      {backLink || meta ? (
        <div className="article-detail-toolbar">
          {backLink ? (
            <a className="ghost-button article-back-link" href={backLink.href}>
              <ArrowLeft size={15} />
              {backLink.label}
            </a>
          ) : null}
          {meta}
        </div>
      ) : null}

      <header className="article-detail-head">
        <h1>{displayTitle}</h1>
        <Suspense fallback={null}>
          <SummaryBody content={bodyContent} summary={article.summary} />
        </Suspense>
        <CompactTagRow fallbackCategory={article.category} tags={article.tags} />
      </header>

      <ArticleDetailCover proxySettings={proxySettings} src={article.coverImage} />

      <Suspense fallback={<MarkdownBodySkeleton />}>
        <MarkdownBody
          content={bodyContent}
          locale={locale}
          proxySettings={proxySettings}
        />
      </Suspense>
    </article>
  );
}
export function ArticleDetailContentSkeleton({
  backLink
}: {
  backLink?: ArticleBackLink;
}) {
  return (
    <section className="article-detail-card article-detail-loading">
      {backLink ? (
        <div className="article-detail-toolbar">
          <a className="ghost-button article-back-link" href={backLink.href}>
            <ArrowLeft size={15} />{backLink.label}
          </a>
        </div>
      ) : null}
      <MarkdownBodySkeleton />
    </section>
  );
}

function ArticleDetailCover({
  proxySettings,
  src
}: {
  proxySettings: ProxySettings;
  src: string;
}) {
  const proxiedSrc = proxifyUrl(src, proxySettings, { resourceType: "image" });
  const [failed, setFailed] = useState(false);

  if (!proxiedSrc || failed) {
    return null;
  }

  return (
    <figure className="article-detail-cover-frame" aria-hidden="true">
      <img
        alt=""
        className="article-detail-cover"
        decoding="async"
        fetchPriority="high"
        loading="eager"
        src={proxiedSrc}
        onError={() => setFailed(true)}
      />
    </figure>
  );
}
