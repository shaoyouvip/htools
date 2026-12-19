export type RecentDestinationKind = "tool" | "article";

export type RecentDestination = {
  href: string;
  label: string;
  description: string;
  kind: RecentDestinationKind;
};

const RECENT_STORAGE_KEY = "htools_recent_destinations_v1";
const RECENT_LIMIT = 12;

function isRecentDestination(value: unknown): value is RecentDestination {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.href === "string" &&
    item.href.startsWith("/") &&
    !item.href.startsWith("//") &&
    typeof item.label === "string" &&
    typeof item.description === "string" &&
    (item.kind === "tool" || item.kind === "article")
  );
}

export function readRecentDestinations(): RecentDestination[] {
  try {
    if (typeof sessionStorage === "undefined") return [];
    const raw = sessionStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecentDestination).slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

export function rememberRecentDestination(item: RecentDestination) {
  const href = item.href.trim();
  const label = item.label.trim();
  if (!href || !label || !href.startsWith("/") || href.startsWith("//")) return;
  try {
    if (typeof sessionStorage === "undefined") return;
    const next: RecentDestination[] = [
      {
        href,
        label,
        description: (item.description ?? "").trim(),
        kind: item.kind
      },
      ...readRecentDestinations().filter((entry) => entry.href !== href)
    ].slice(0, RECENT_LIMIT);
    sessionStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 会话存储不可用时忽略，最近访问仍可解析当前页已加载的列表。
  }
}
