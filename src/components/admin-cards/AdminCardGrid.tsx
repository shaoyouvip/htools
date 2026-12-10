import { useCallback, type ReactNode } from "react";

export function AdminCardGrid({
  ariaLabel,
  children,
  itemCount
}: {
  ariaLabel: string;
  children: ReactNode;
  itemCount: number;
}) {
  const observeCards = useCallback(
    (grid: HTMLElement | null) => {
      if (
        !grid ||
        !itemCount ||
        typeof window === "undefined" ||
        typeof IntersectionObserver === "undefined" ||
        window.matchMedia("(max-width: 920px)").matches
      ) {
        return;
      }

      const cards = grid.querySelectorAll<HTMLElement>(":scope > .admin-tool-card");
      if (!cards.length) return;

      // 外框始终由网格定宽。只复用屏外卡片的内容宽度，接近可视区就恢复自然排版。
      const property = "--offscreen-tool-content-width";
      const observer = new IntersectionObserver(
        (entries) => {
          const style = getComputedStyle(cards[0]);
          const inset =
            parseFloat(style.paddingLeft) +
            parseFloat(style.paddingRight) +
            parseFloat(style.borderLeftWidth) +
            parseFloat(style.borderRightWidth);
          for (const { target, isIntersecting, boundingClientRect } of entries) {
            if (!(target instanceof HTMLElement)) continue;
            if (isIntersecting || boundingClientRect.width <= inset) {
              target.style.removeProperty(property);
            } else {
              target.style.setProperty(property, `${boundingClientRect.width - inset}px`);
            }
          }
        },
        { root: grid.parentElement, rootMargin: "100px 0px" }
      );
      cards.forEach((card) => observer.observe(card));
      return () => {
        observer.disconnect();
        cards.forEach((card) => card.style.removeProperty(property));
      };
    },
    [itemCount]
  );

  return (
    <section
      className="admin-tool-grid admin-tool-library-grid"
      aria-label={ariaLabel}
      ref={observeCards}
    >
      {children}
    </section>
  );
}
