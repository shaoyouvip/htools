import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import { createPortal } from "react-dom";
import { isoToDatetimeLocal, normalizeDatetimeInput } from "../admin-helpers";
import type { Locale } from "../i18n";
import { dateTimeText } from "../i18n/admin-datetime";
import { isEventInsideElement, useOutsideInteractionDismiss } from "../useOutsideInteractionDismiss";
import { getLastInputModality } from "../usePointerFocusRelease";
import AdminFieldAssistButton from "./AdminFieldAssistButton";
import { AdminSelect } from "./AdminSelect";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function timeOptions(count: number) {
  return Array.from({ length: count }, (_, i) => ({ value: pad(i), label: pad(i) }));
}

const hours = timeOptions(24);
const minutes = timeOptions(60);

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])"
].join(",");

function getFocusableElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      element.tabIndex >= 0 &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.getClientRects().length > 0
  );
}

function getPanelFocusableElements(panel: HTMLElement) {
  return getFocusableElements(panel).filter(
    (element) => !element.closest(".admin-select-popover")
  );
}

function localNow() {
  return isoToDatetimeLocal(new Date().toISOString());
}

// 挂到弹窗外层的固定定位浮层：普通视口按空间上下展开；矮屏改用接近全高的浮层，避免时分下拉被裁切。
function positionPicker(field: HTMLElement, panel: HTMLElement) {
  const row = field.getBoundingClientRect();
  const gap = 6;
  const margin = 8;
  const compact = window.innerHeight <= 480;
  const width = Math.min(304, Math.max(0, window.innerWidth - margin * 2));
  panel.style.width = `${width}px`;
  panel.style.maxHeight = "";
  panel.classList.toggle("is-compact", compact);

  const left = Math.min(
    Math.max(margin, row.right - width),
    Math.max(margin, window.innerWidth - width - margin)
  );

  if (compact) {
    const available = Math.max(120, window.innerHeight - margin * 2);
    panel.classList.remove("is-above");
    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${margin}px`;
    panel.style.maxHeight = `${Math.floor(available)}px`;
    return;
  }

  const panelHeight = panel.scrollHeight;
  const spaceBelow = window.innerHeight - row.bottom - gap - margin;
  const spaceAbove = row.top - gap - margin;
  const openAbove = spaceBelow < panelHeight && spaceAbove > spaceBelow;
  const available = Math.max(120, openAbove ? spaceAbove : spaceBelow);
  const effectiveHeight = Math.min(panelHeight, available);
  const top = openAbove
    ? Math.max(margin, row.top - gap - effectiveHeight)
    : Math.min(
        Math.max(margin, row.bottom + gap),
        Math.max(margin, window.innerHeight - effectiveHeight - margin)
      );

  panel.classList.toggle("is-above", openAbove);
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
  panel.style.maxHeight = `${Math.floor(available)}px`;
}

export function AdminDateTimeInput({
  actionLabel,
  helpText,
  id,
  locale,
  onChange,
  value
}: {
  actionLabel: string;
  helpText: string;
  id: string;
  locale: Locale;
  onChange: (value: string) => void;
  value: string;
}) {
  const text = dateTimeText[locale];
  const panelId = `${id}-picker`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [month, setMonth] = useState("");
  const [showError, setShowError] = useState(false);
  const open = Boolean(month);
  const normalized = normalizeDatetimeInput(value);
  const invalid = Boolean(value.trim() && !normalized);
  const today = localNow();
  const current = normalized || today;
  const hour = current.slice(11, 13);
  const minute = current.slice(14);

  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(invalid ? text.invalid : "");
  }, [invalid, text]);

  const close = useCallback(() => setMonth(""), []);
  function finish() {
    close();
    if (getLastInputModality() === "keyboard") triggerRef.current?.focus({ preventScroll: true });
  }
  const isInside = useCallback((event: Event) => {
    if (
      isEventInsideElement(event, fieldRef.current) ||
      isEventInsideElement(event, panelRef.current)
    ) {
      return true;
    }
    const target = event.target instanceof Element ? event.target : null;
    const popover = target?.closest(".admin-select-popover");
    const panel = panelRef.current;
    if (!popover || !panel || !popover.id) return false;
    return Array.from(panel.querySelectorAll("[aria-controls]")).some(
      (trigger) => trigger.getAttribute("aria-controls") === popover.id
    );
  }, []);
  useOutsideInteractionDismiss({ active: open, isInside, onDismiss: close });

  useLayoutEffect(() => {
    const field = fieldRef.current;
    const panel = panelRef.current;
    if (!open || !field || !panel) return;
    const position = () => positionPicker(field, panel);
    position();
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    if (getLastInputModality() === "keyboard") {
      panel.querySelector<HTMLButtonElement>(".admin-datetime-day[tabindex='0']")?.focus({ preventScroll: true });
    }
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // 指针操作后公共按钮会释放焦点，Esc 也要能从页面关掉时间面板。
    function handleEscape(event: KeyboardEvent) {
      if (event.type !== "keydown" || event.key !== "Escape" || event.isComposing || !event.cancelable) return;
      if (event.target !== document.body && !isInside(event)) return;
      if (panelRef.current?.querySelector(".admin-select.is-open")) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      triggerRef.current?.focus({ preventScroll: true });
    }
    document.addEventListener("keydown", handleEscape, true);
    return () => document.removeEventListener("keydown", handleEscape, true);
  }, [open, close, isInside]);

  const first = new Date(`${month || current.slice(0, 7)}-01T00:00:00Z`);
  const gridStart = new Date(first);
  gridStart.setUTCDate(1 - first.getUTCDay());
  const selectedDay = normalized.startsWith(month) ? Number(normalized.slice(8, 10)) : 0;
  const todayDay = today.startsWith(month) ? Number(today.slice(8, 10)) : 0;
  const selectedIsoDate = normalized.slice(0, 10);
  const todayIsoDate = today.slice(0, 10);

  function shiftMonth(delta: number) {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + delta);
    if (next.getUTCFullYear() >= 1 && next.getUTCFullYear() <= 9999) {
      setMonth(next.toISOString().slice(0, 7));
    }
  }

  function changeTime(nextHour: string, nextMinute: string) {
    const date = current.slice(0, 10);
    setMonth(date.slice(0, 7));
    setShowError(false);
    onChange(`${date} ${nextHour}:${nextMinute}`);
  }

  function leavePanel(backwards: boolean) {
    const field = fieldRef.current;
    const trigger = triggerRef.current;
    const dialog = field?.closest<HTMLElement>(".dialog-panel");

    close();
    if (!dialog || !trigger) return;

    const focusableElements = getFocusableElements(dialog);
    const triggerIndex = focusableElements.indexOf(trigger);
    const nextElement = backwards
      ? focusableElements[triggerIndex - 1]
      : focusableElements[triggerIndex + 1];

    (nextElement ?? trigger).focus();
  }

  function handlePanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab" || event.nativeEvent.isComposing) return;

    event.preventDefault();
    event.stopPropagation();

    const panel = panelRef.current;
    if (!panel) return;

    const focusableElements = getPanelFocusableElements(panel);
    const currentSelect =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(".admin-select.is-open")
        : null;
    const currentElement = currentSelect?.querySelector<HTMLButtonElement>(
      ".admin-select-trigger"
    ) ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const calendarGrid = currentElement?.closest(".admin-datetime-grid");
    const currentIndex = calendarGrid
      ? focusableElements.findIndex((element) => calendarGrid.contains(element))
      : currentElement
      ? focusableElements.indexOf(currentElement)
      : -1;
    const nextElement =
      focusableElements[currentIndex + (event.shiftKey ? -1 : 1)];

    if (nextElement) {
      nextElement.focus();
      return;
    }

    leavePanel(event.shiftKey);
  }

  return (
    <div className="admin-datetime-field" ref={fieldRef}>
      <small className="form-field-help" id={helpId}>{helpText}</small>
      <div className="admin-resource-input-row has-input-aside">
        <input
          aria-describedby={invalid && showError ? `${helpId} ${errorId}` : helpId}
          aria-invalid={invalid && showError}
          autoComplete="off"
          id={id}
          placeholder={text.example}
          ref={inputRef}
          type="text"
          value={value}
          onBlur={() => {
            setShowError(invalid);
            if (!invalid && normalized !== value) onChange(normalized);
          }}
          onInvalid={() => setShowError(true)}
          onFocus={close}
          onChange={(event) => onChange(event.target.value)}
        />
        <AdminFieldAssistButton
          dialog={{ id: panelId, open }}
          icon={<CalendarDays size={16} />}
          label={actionLabel}
          mobileLabel={text.time}
          ref={triggerRef}
          onClick={() => setMonth(open ? "" : current.slice(0, 7))}
        />
      </div>
      {open && createPortal(
        <div
          aria-label={actionLabel}
          className="admin-datetime-popover"
          id={panelId}
          ref={panelRef}
          role="dialog"
          onKeyDown={handlePanelKeyDown}
        >
          <div className="admin-datetime-header">
            <button aria-label={text.previousYear} className="icon-button" type="button" onClick={() => shiftMonth(-12)}>
              <ChevronsLeft size={16} />
            </button>
            <button aria-label={text.previousMonth} className="icon-button" type="button" onClick={() => shiftMonth(-1)}>
              <ChevronLeft size={16} />
            </button>
            <strong aria-live="polite" className="admin-datetime-month">
              {first.toLocaleDateString(locale, { year: "numeric", month: "short", timeZone: "UTC" })}
            </strong>
            <button aria-label={text.nextMonth} className="icon-button" type="button" onClick={() => shiftMonth(1)}>
              <ChevronRight size={16} />
            </button>
            <button aria-label={text.nextYear} className="icon-button" type="button" onClick={() => shiftMonth(12)}>
              <ChevronsRight size={16} />
            </button>
          </div>
          <div className="admin-datetime-grid" onKeyDown={(event) => {
            const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
            if (!delta) return;
            event.preventDefault();
            const days = Array.from(event.currentTarget.querySelectorAll("button"));
            days[days.indexOf(event.target as HTMLButtonElement) + delta]?.focus();
          }}>
            {text.weekdays.map((day) => <span aria-hidden="true" key={day}>{day}</span>)}
            {Array.from({ length: 42 }, (_, index) => {
              const cellDate = new Date(gridStart);
              cellDate.setUTCDate(gridStart.getUTCDate() + index);
              const date = cellDate.toISOString().slice(0, 10);
              const cellMonth = date.slice(0, 7);
              const outside = cellMonth !== month;
              const day = cellDate.getUTCDate();
              const selected = selectedIsoDate === date;
              const isToday = todayIsoDate === date;
              return (
                <button
                  aria-current={isToday ? "date" : undefined}
                  aria-label={date}
                  aria-pressed={selected}
                  className={`admin-datetime-day ${selected ? "primary-button" : "icon-button"}${outside ? " is-outside" : ""}`}
                  key={index}
                  tabIndex={!outside && day === (selectedDay || todayDay || 1) ? 0 : -1}
                  type="button"
                  onClick={() => {
                    setShowError(false);
                    if (outside) setMonth(cellMonth);
                    onChange(`${date} ${hour}:${minute}`);
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="admin-datetime-time-row">
            <span>{text.time}</span>
            <AdminSelect focusSelectedOnOpen aria-label={text.hour} options={hours} value={hour} onChange={(next) => changeTime(next, minute)} />
            <span aria-hidden="true">:</span>
            <AdminSelect focusSelectedOnOpen aria-label={text.minute} options={minutes} value={minute} onChange={(next) => changeTime(hour, next)} />
          </div>
          <div className="admin-datetime-footer">
            <button className="ghost-button" type="button" onClick={() => { setShowError(false); onChange(""); finish(); }}>
              {text.clear}
            </button>
            <button className="ghost-button" type="button" onClick={() => { setShowError(false); onChange(localNow()); finish(); }}>
              {text.now}
            </button>
            <button className="primary-button" type="button" onClick={finish}>{text.done}</button>
          </div>
        </div>,
        document.body
      )}
      {invalid && showError && <small className="submit-field-error" id={errorId} role="alert">{text.invalid}</small>}
    </div>
  );
}
