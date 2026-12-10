export default function MarkdownBodySkeleton() {
  return (
    <div className="article-body-skeleton" aria-hidden="true">
      <span className="skeleton-shimmer skeleton-line is-medium" />
      <span className="skeleton-shimmer skeleton-line" />
      <span className="skeleton-shimmer skeleton-line is-long" />
      <span className="skeleton-shimmer skeleton-line is-short" />
    </div>
  );
}
