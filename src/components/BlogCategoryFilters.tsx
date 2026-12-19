import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import type { CategoryIcon as CategoryIconValue } from "../category-icon-settings";
import { CategoryIcon } from "./CategoryIcon";

export default function BlogCategoryFilters({
  activeCategory,
  ariaLabel,
  categories,
  categoryIcons,
  featuredCategory,
  getLabel,
  onSelect,
  scrollLabels
}: {
  activeCategory: string;
  ariaLabel: string;
  categories: string[];
  categoryIcons?: Record<string, CategoryIconValue>;
  featuredCategory?: string;
  getLabel: (category: string) => string;
  onSelect: (category: string) => void;
  scrollLabels: { previous: string; next: string };
}) {
  const filtersRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("right");

  const sync = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const hasOverflow = maxScroll > 1;
    setOverflowing(hasOverflow);
    if (!hasOverflow) {
      setDirection("right");
      return;
    }
    if (track.scrollLeft >= maxScroll - 2) setDirection("left");
    else if (track.scrollLeft <= 2) setDirection("right");
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    sync();
    track.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(track);
    window.addEventListener("resize", sync);
    return () => {
      track.removeEventListener("scroll", sync);
      observer.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [sync, categories]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const frame = window.requestAnimationFrame(() => {
      const active = track.querySelector<HTMLElement>(".blog-filter.is-active");
      if (active) {
        const trackRect = track.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();
        if (activeRect.left < trackRect.left) {
          track.scrollLeft -= trackRect.left - activeRect.left + 8;
        } else if (activeRect.right > trackRect.right) {
          track.scrollLeft += activeRect.right - trackRect.right + 8;
        }
      }
      sync();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeCategory, categories, sync]);

  function handleArrowClick() {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(180, Math.round(track.clientWidth * 0.7));
    track.scrollBy({
      left: direction === "right" ? step : -step,
      behavior: "smooth"
    });
  }

  useEffect(() => {
    const container = filtersRef.current;
    const track = trackRef.current;
    if (!container || !track) return;
    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      const target = event.target instanceof Element ? event.target : null;
      // 只拦截分类胶囊与箭头按钮本身，容器和轨道空白处交给页面滚动
      if (!target?.closest(".blog-filter, .blog-filter-arrow")) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 0.5) return;
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? track.clientWidth : 1;
      const deltaX = event.deltaX * unit;
      const deltaY = event.deltaY * unit;
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
      if (Math.abs(delta) < 0.5) return;
      // 鼠标在分类按钮上时滚轮只交给分类条，滚到两端也不带动整页滚动
      event.preventDefault();
      track.scrollLeft = Math.min(maxScroll, Math.max(0, track.scrollLeft + delta));
    };
    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <div aria-label={ariaLabel} className="blog-filters" ref={filtersRef} role="group">
      <div className="blog-filters-track" ref={trackRef}>
        {categories.map((category) => (
          <button
            aria-pressed={category === activeCategory}
            className={`blog-filter${category === activeCategory ? " is-active" : ""}`}
            key={category}
            onClick={() => onSelect(category)}
            type="button"
          >
            {category === featuredCategory ? (
              <Star aria-hidden="true" fill="currentColor" size={13} />
            ) : categoryIcons ? (
              <CategoryIcon category={category} icon={categoryIcons[category]} size={14} />
            ) : null}
            {getLabel(category)}
          </button>
        ))}
      </div>
      {overflowing ? (
        <button
          aria-label={direction === "right" ? scrollLabels.next : scrollLabels.previous}
          className="blog-filter-arrow"
          onClick={handleArrowClick}
          type="button"
        >
          {direction === "right" ? (
            <ChevronRight aria-hidden="true" size={16} />
          ) : (
            <ChevronLeft aria-hidden="true" size={16} />
          )}
        </button>
      ) : null}
    </div>
  );
}
