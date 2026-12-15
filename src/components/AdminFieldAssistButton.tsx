import type { ReactNode, Ref } from "react";

export default function AdminFieldAssistButton({
  busy = false,
  className = "",
  dialog,
  disabled = false,
  icon,
  label,
  mobileLabel,
  onClick,
  onUnavailable,
  ref,
  title,
  unavailable = false,
  unavailableTitle
}: {
  busy?: boolean;
  className?: string;
  dialog?: { id: string; open: boolean };
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  mobileLabel: string;
  onClick: () => void;
  onUnavailable?: () => void;
  ref?: Ref<HTMLButtonElement>;
  title?: string;
  unavailable?: boolean;
  unavailableTitle?: string;
}) {
  const buttonTitle = unavailable && unavailableTitle
    ? unavailableTitle
    : title || label;

  return (
    <button
      aria-busy={busy || undefined}
      aria-controls={dialog?.open ? dialog.id : undefined}
      aria-disabled={unavailable || undefined}
      aria-expanded={dialog?.open}
      aria-haspopup={dialog ? "dialog" : undefined}
      aria-label={buttonTitle}
      className={`ghost-button tool-editor-action-button field-assist-button field-assist-control has-mobile-label ${className}`.trim()}
      disabled={disabled || busy}
      ref={ref}
      title={buttonTitle}
      type="button"
      onClick={() => {
        if (unavailable) {
          onUnavailable?.();
          return;
        }
        onClick();
      }}
    >
      <span aria-hidden="true" className="field-assist-button-icon">{icon}</span>
      <span className="field-assist-button-label">{label}</span>
      <span aria-hidden="true" className="field-assist-button-mobile-label">
        {mobileLabel}
      </span>
    </button>
  );
}
