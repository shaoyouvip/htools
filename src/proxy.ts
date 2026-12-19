import type { ProxyMode, ProxyScope, ProxySettings } from "./types";
import {
  normalizeProxyBaseUrl,
  normalizeProxyMode,
  normalizeProxyScope,
  proxifyHttpUrl
} from "../shared/proxy-url";

export { normalizeProxyBaseUrl, normalizeProxyMode, normalizeProxyScope };

export const DEFAULT_PROXY_MODE: ProxyMode = "prefix";
export const DEFAULT_PROXY_SCOPE: ProxyScope = "all";

export function toSafeExternalHref(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  try {
    const url = new URL(trimmed);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password
    ) {
      return "";
    }

    return url.toString();
  } catch {
    return "";
  }
}

export function toSafeHref(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  if (trimmed.startsWith("//")) {
    return toSafeExternalHref(`https:${trimmed}`);
  }

  if (/^(?:mailto|tel):/i.test(trimmed)) {
    return /[\u0000-\u001f\u007f]/.test(trimmed) ? "" : trimmed;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return toSafeExternalHref(trimmed);
  }

  return /[\u0000-\u001f\u007f]/.test(trimmed) ? "" : trimmed;
}

export function proxifyUrl(
  value: string,
  settings: ProxySettings,
  options: { resourceType?: "link" | "image" } = {}
) {
  const trimmed = value.trim();

  if (!trimmed || !settings.enabled || !settings.baseUrl) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return trimmed;
    }

    if (
      typeof window !== "undefined" &&
      url.origin === window.location.origin
    ) {
      return trimmed;
    }

    return proxifyHttpUrl(url.toString(), settings, options);
  } catch {
    return trimmed;
  }
}
