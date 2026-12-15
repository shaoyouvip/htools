import { Check, ChevronDown } from "lucide-react";
import {
  KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from "react";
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
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const focusTargetRef = useRef<"selected" | "first" | "last" | null>(null);
  const listboxId = useId();
  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    focusTargetRef.current = null;
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const isInside = useCallback(
    (event: Event) => isEventInsideElement(event, rootRef.current),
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
  }, [open, focusSelectedOnOpen]);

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

      {open ? (
        <div
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className="admin-select-popover"
          id={listboxId}
          ref={popoverRef}
          role="listbox"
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
        </div>
      ) : null}
    </div>
  );
}
