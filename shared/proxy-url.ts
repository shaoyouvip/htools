export type ProxyModeValue = "prefix" | "edgeone-proxy" | "edgeone-advanced";
export type ProxyScopeValue = "images" | "all";

export type ProxySettingsValue = {
  enabled: boolean;
  baseUrl: string;
  mode?: unknown;
  scope?: unknown;
};

export function normalizeProxyMode(value: unknown): ProxyModeValue {
  return value === "edgeone-proxy" ||
    value === "edgeone-advanced" ||
    value === "prefix"
    ? value
    : "prefix";
}

export function normalizeProxyScope(value: unknown): ProxyScopeValue {
  return value === "images" || value === "all" ? value : "all";
}

export function normalizeProxyBaseUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return "";
  }

  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "";
    }

    return `${url.origin}${url.pathname.replace(/\/?$/, "/")}`;
  } catch {
    return "";
  }
}

export function proxifyHttpUrl(
  targetUrl: string,
  settings: ProxySettingsValue,
  options: { resourceType?: "link" | "image" } = {}
) {
  if (!targetUrl || !settings.enabled || !settings.baseUrl) {
    return targetUrl;
  }

  const scope = normalizeProxyScope(settings.scope);
  const resourceType = options.resourceType ?? "link";

  if (scope === "images" && resourceType !== "image") {
    return targetUrl;
  }

  const baseUrl = normalizeProxyBaseUrl(settings.baseUrl);

  if (!baseUrl) {
    return targetUrl;
  }

  const mode = normalizeProxyMode(settings.mode);

  if (mode === "edgeone-proxy") {
    return createProxyQueryUrl(baseUrl, "proxy", targetUrl);
  }

  if (mode === "edgeone-advanced") {
    return createProxyQueryUrl(baseUrl, "advanced-proxy", targetUrl);
  }

  return `${baseUrl}${targetUrl}`;
}

function createProxyQueryUrl(baseUrl: string, route: string, targetUrl: string) {
  const url = new URL(baseUrl);
  const basePath = url.pathname.replace(/\/?$/, "/");
  url.pathname = `${basePath}${route}`.replace(/\/{2,}/g, "/");
  url.search = "";
  url.searchParams.set("url", targetUrl);
  url.hash = "";

  return url.toString();
}
