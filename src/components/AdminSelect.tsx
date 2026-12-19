import { Check, ChevronDown } from "lucide-react";
import {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import { createPortal } from "react-dom";
import {
  isEventInsideElement,
  useOutsideInteractionDismiss
} from "../useOutsideInteractionDismiss";

export type AdminSelectOption<T extends string = string> = {
  value: T;
  label: string;
};

export function AdminSelect<T extends string = string>({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className = "",
  disabled = false,
  focusSelectedOnOpen = false,
  id,
  onChange,
  options,
  value
}: {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  disabled?: boolean;
  focusSelectedOnOpen?: boolean;
  id?: string;
  onChange: (value: T) => void;
  options: readonly AdminSelectOption<T>[];
  value: T;
}) {
  const [open, setOpen] = useState(false);
  const [popover, setPopover] = useState<{
    inTimeRow: boolean;
    style: CSSProperties;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const focusTargetRef = useRef<"selected" | "first" | "last" | null>(null);
  const listboxId = useId();
  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];
  const positioned = popover !== null;

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPopover(null);
    focusTargetRef.current = null;
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const isInside = useCallback(
    (event: Event) =>
      isEventInsideElement(event, rootRef.current) ||
      isEventInsideElement(event, popoverRef.current),
    []
  );

  useOutsideInteractionDismiss({
    active: open,
    isInside,
    onDismiss: () => closeMenu(false)
  });

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
      setPopover(null);
      focusTargetRef.current = null;
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.type !== "keydown" || event.key !== "Escape" || event.isComposing) return;
      if (event.target !== document.body && !isInside(event)) return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    }
    document.addEventListener("keydown", handleEscape, true);
    return () => document.removeEventListener("keydown", handleEscape, true);
  }, [open, closeMenu, isInside]);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    if (!trigger) return;
    const update = () => {
      const rect = trigger.getBoundingClientRect();
      const margin = 8;
      const gap = 6;
      const inTimeRow = Boolean(trigger.closest(".admin-datetime-time-row"));
      const compactTime = Boolean(trigger.closest(".admin-datetime-popover.is-compact"));
      // 时间面板在矮屏下原本用 42svh 限制分钟列表，弹层挂到 body 后由这里按视口高度换算
      const limit = inTimeRow
        ? compactTime
          ? Math.min(188, window.innerHeight * 0.42)
          : 188
        : 260;
      const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
      const spaceAbove = rect.top - gap - margin;
      // 按选项行高估算弹层内容高度，下方放不下完整列表而上方空间更大时向上展开
      const contentHeight = Math.min(
        limit,
        options.length * 36 + Math.max(0, options.length - 1) * 4 + 14
      );
      const placeAbove = spaceBelow < contentHeight && spaceAbove > spaceBelow;
      const maxHeight = Math.min(limit, Math.max(placeAbove ? spaceAbove : spaceBelow, 80));
      const width = Math.min(Math.max(rect.width, 0), window.innerWidth - margin * 2);
      const left = Math.min(
        Math.max(rect.left, margin),
        Math.max(margin, window.innerWidth - width - margin)
      );
      const style: CSSProperties = placeAbove
        ? {
            position: "fixed",
            left,
            width,
            bottom: Math.max(margin, window.innerHeight - rect.top + gap),
            maxHeight
          }
        : {
            position: "fixed",
            left,
            width,
            top: Math.min(Math.max(rect.bottom + gap, margin), window.innerHeight - margin),
            maxHeight
          };
      setPopover((previous) => {
        if (
          previous &&
          previous.inTimeRow === inTimeRow &&
          previous.style.left === style.left &&
          previous.style.top === style.top &&
          previous.style.bottom === style.bottom &&
          previous.style.width === style.width &&
          previous.style.maxHeight === style.maxHeight
        ) {
          return previous;
        }
        return { inTimeRow, style };
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, options.length]);

  useLayoutEffect(() => {
    const list = popoverRef.current;
    if (!open || !list) return;
    const target = focusTargetRef.current;
    focusTargetRef.current = null;
    if (!target && !focusSelectedOnOpen) return;
    const items = Array.from(
      list.querySelectorAll<HTMLButtonElement>('[role="option"]')
    );
    if (items.length === 0) return;

    const targetItem =
      target === "first"
        ? items[0]
        : target === "last"
          ? items[items.length - 1]
          : items.find((item) => item.getAttribute("aria-selected") === "true") ??
            items[0];
    if (target) {
      targetItem.focus();
    } else {
      targetItem.scrollIntoView({ block: "center" });
    }
  }, [open, focusSelectedOnOpen, positioned]);

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusTargetRef.current = event.key === "ArrowDown" ? "first" : "last";
      setOpen(true);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    }
  }

  function handleListboxKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]')
    );
    if (items.length === 0) return;
    const currentIndex = document.activeElement === event.currentTarget
      ? items.findIndex((item) => item.getAttribute("aria-selected") === "true")
      : items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }

    if (event.key === "Tab") {
      // 先把焦点放回触发器再关闭，弹层卸载后焦点不会掉到 body，Tab 从触发器继续原生导航
      triggerRef.current?.focus();
      closeMenu(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0;
      items[nextIndex]?.focus();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex =
        currentIndex >= 0
          ? (currentIndex - 1 + items.length) % items.length
          : items.length - 1;
      items[prevIndex]?.focus();
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  }

  return (
    <div
      className={`admin-select ${open ? "is-open" : ""} ${className}`.trim()}
      ref={rootRef}
    >
      <button
        aria-controls={open ? listboxId : undefined}
        aria-describedby={ariaDescribedBy}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className="admin-select-trigger"
        data-value={value}
        disabled={disabled}
        id={id}
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          if (disabled) return;
          if (!open && event.detail === 0) {
            focusTargetRef.current = "selected";
          }
          setOpen((current) => !current);
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="admin-select-value" title={selectedOption?.label}>
          {selectedOption?.label ?? ""}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="admin-select-arrow"
          size={15}
        />
      </button>

      {open && popover
        ? createPortal(
            <div
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              className={`admin-select-popover ${popover.inTimeRow ? "is-datetime-time" : ""}`.trim()}
              id={listboxId}
              ref={popoverRef}
              role="listbox"
              style={popover.style}
              tabIndex={-1}
              onKeyDown={handleListboxKeyDown}
            >
              {options.map((option) => {
                const selected = option.value === value;
                return (
                  <button
                    aria-selected={selected}
                    className={`admin-select-option ${selected ? "is-selected" : ""}`.trim()}
                    data-value={option.value}
                    key={option.value}
                    role="option"
                    type="button"
                    onClick={(event) => {
                      const keyboard = event.detail === 0;
                      closeMenu(keyboard);
                      if (option.value !== value) {
                        onChange(option.value);
                      }
                    }}
                  >
                    <span>{option.label}</span>
                    {selected ? <Check aria-hidden="true" size={15} /> : null}
                  </button>
                );
              })}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
