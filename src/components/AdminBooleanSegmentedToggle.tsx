import type { ReactNode } from "react";

export type AdminBooleanSegmentedFocusMode = "option" | "outer";

export function AdminBooleanSegmentedToggle({
  className = "",
  disabled = false,
  disabledIcon,
  disabledLabel,
  enabledIcon,
  enabledLabel,
  focusMode = "option",
  mobileDisabledLabel,
  mobileEnabledLabel,
  singleOption = false,
  onChange,
  value
}: {
  className?: string;
  disabled?: boolean;
  disabledIcon?: ReactNode;
  disabledLabel: string;
  enabledIcon?: ReactNode;
  enabledLabel: string;
  focusMode?: AdminBooleanSegmentedFocusMode;
  mobileDisabledLabel?: string;
  mobileEnabledLabel?: string;
  singleOption?: boolean;
  onChange: (value: boolean) => void;
  value: boolean;
}) {
  const focusClassName =
    focusMode === "outer" ? "field-assist-control" : "field-option-focus";

  return (
    <div
      className={`admin-segmented-toggle ${singleOption ? "is-single" : ""} ${focusClassName} ${className}`.trim()}
      role="group"
    >
      {(singleOption ? ([true] as const) : ([true, false] as const)).map((enabled) => {
        const selected = value === enabled;
        const optionIcon = enabled ? enabledIcon : disabledIcon;
        const mobileOptionLabel = enabled ? mobileEnabledLabel : mobileDisabledLabel;
        return (
          <button aria-pressed={selected}
            className={`admin-segmented-toggle-option ${
              optionIcon ? "has-icon" : ""
            } ${mobileOptionLabel ? "has-mobile-label" : ""} ${selected ? "is-active" : ""}`.trim()}
            disabled={disabled}
            key={String(enabled)}
            type="button"
            onClick={() => onChange(singleOption ? !value : enabled)}
          >
            {optionIcon ? <span className="field-assist-button-icon">{optionIcon}</span> : null}
            <span className="field-assist-button-label">
              {enabled ? enabledLabel : disabledLabel}
            </span>
            {mobileOptionLabel ? (
              <span className="field-assist-button-mobile-label">{mobileOptionLabel}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
