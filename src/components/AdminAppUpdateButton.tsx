import { BadgeCheck, ChevronRight } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { beijingDay, beijingMinute } from "../../shared/beijing-time";
import {
  getLatestStableRelease,
  hasNewerStableRelease,
  isPublicToolReleases,
  type PublicToolReleases
} from "../../shared/github-releases";
import { requestJsonWithTimeout } from "../api-client";
import type { Locale, Messages } from "../i18n";
import { proxifyUrl } from "../proxy";
import { SiteBrandMark } from "../shared-ui";
import { useToast } from "../toast-context";
import type { ProxySettings } from "../types";
import { Dialog } from "./AdminDialog";
import { ArticleBodySkeleton } from "./ArticleDetailContent";

const MarkdownContent = lazy(() => import("./MarkdownContent"));

const APP_UPDATE_CACHE_KEY = "htools_admin_app_update_v1";
const APP_UPDATE_CACHE_TTL_MS = 60 * 60 * 1000;
const APP_RELEASES_URL = "https://github.com/shaoyouvip/htools/releases";

const aboutCopy = {
  zh: {
    buttonLabel: "关于",
    title: "关于 HTools",
    aboutSection: "关于软件",
    historySection: "历史版本",
    checkUpdate: "检查更新",
    latestVersion: "最新版本",
    upToDateToast: "当前已是最新版本。",
    updateAvailableToast: (version: string) => `发现新版本 ${version}。`,
    checkFailed: "暂时无法读取 GitHub 发布记录，请稍后重试。",
    noReleases: "暂无公开版本发布记录。",
    latestBadge: "最新",
    prereleaseBadge: "预发布",
    emptyBody: "该版本未填写更新说明。",
    openRelease: "在 GitHub 查看此版本"
  },
  en: {
    buttonLabel: "About",
    title: "About HTools",
    aboutSection: "About",
    historySection: "Version History",
    checkUpdate: "Check Updates",
    latestVersion: "Latest version",
    upToDateToast: "You are already on the latest version.",
    updateAvailableToast: (version: string) => `New version ${version} is available.`,
    checkFailed: "Could not load GitHub releases right now. Please try again later.",
    noReleases: "No public releases yet.",
    latestBadge: "Latest",
    prereleaseBadge: "Pre-release",
    emptyBody: "No release notes provided.",
    openRelease: "View release on GitHub"
  }
} as const;

function readCachedAppUpdate(now = Date.now()): PublicToolReleases | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(APP_UPDATE_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const entry = parsed as { cachedAt?: unknown; data?: unknown };
    if (
      typeof entry.cachedAt !== "number" ||
      now - entry.cachedAt >= APP_UPDATE_CACHE_TTL_MS ||
      !isPublicToolReleases(entry.data)
    ) {
      sessionStorage.removeItem(APP_UPDATE_CACHE_KEY);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function writeCachedAppUpdate(data: PublicToolReleases, now = Date.now()) {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(APP_UPDATE_CACHE_KEY, JSON.stringify({ cachedAt: now, data }));
  } catch {
    // 浏览器存储受限时跳过缓存写入。
  }
}

export function AdminAppUpdateButton({
  iconSize = 17,
  locale,
  onOpen
}: {
  iconSize?: number;
  locale: Locale;
  onOpen: () => void;
}) {
  const text = aboutCopy[locale];

  return (
    <button
      aria-label={text.buttonLabel}
      className="icon-button"
      onClick={onOpen}
      title={text.buttonLabel}
      type="button"
    >
      <BadgeCheck aria-hidden="true" size={iconSize} />
    </button>
  );
}

export function AdminAppAboutDialog({
  locale,
  onClose,
  proxySettings,
  t,
  token
}: {
  locale: Locale;
  onClose: () => void;
  proxySettings: ProxySettings;
  t: Messages;
  token: string;
}) {
  const text = aboutCopy[locale];
  const notify = useToast();
  const currentVersion = `v${__APP_VERSION__.replace(/^v/i, "")}`;
  const [data, setData] = useState<PublicToolReleases | null>(() => readCachedAppUpdate());
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expandedTags, setExpandedTags] = useState<Record<string, boolean>>({});

  const fetchUpdate = useCallback(
    async (forceRefresh: boolean, signal?: AbortSignal) => {
      if (!token) return;
      if (!forceRefresh) {
        const cached = readCachedAppUpdate();
        if (cached) {
          setData(cached);
          setFailed(false);
          return;
        }
      }
      setLoading(true);
      setFailed(false);
      try {
        const endpoint = forceRefresh ? "/api/admin/app-update?refresh=1" : "/api/admin/app-update";
        const payload = await requestJsonWithTimeout<unknown>(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          signal
        });
        if (signal?.aborted) return;
        if (!isPublicToolReleases(payload)) throw new Error("Invalid release payload");
        writeCachedAppUpdate(payload);
        setData(payload);
        if (forceRefresh) {
          const latest = getLatestStableRelease(payload.releases);
          const hasNewer = hasNewerStableRelease(currentVersion, payload.releases);
          notify?.({
            tone: hasNewer ? "info" : "success",
            message:
              hasNewer && latest
                ? text.updateAvailableToast(latest.tagName)
                : text.upToDateToast
          });
        }
      } catch {
        if (!signal?.aborted) {
          setFailed(true);
          if (forceRefresh) {
            notify?.({ tone: "error", message: text.checkFailed });
          }
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [currentVersion, notify, text, token]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchUpdate(false, controller.signal);
    return () => controller.abort();
  }, [fetchUpdate]);

  const latestRelease = data ? getLatestStableRelease(data.releases) : null;
  const latestReleaseUrl = proxifyUrl(latestRelease?.url || APP_RELEASES_URL, proxySettings);
  const latestTime = latestRelease
    ? beijingMinute(Date.parse(latestRelease.publishedAt))
    : "";

  return (
    <Dialog
      closeLabel={t.actions.close}
      onClose={onClose}
      panelClassName="tool-editor-dialog admin-about-dialog"
      title={text.title}
    >
      <div className="admin-about-body">
        <section className="admin-about-section">
          <h3 className="admin-about-section-title">{text.aboutSection}</h3>
          <div className="admin-about-cards">
            <div className="admin-about-row">
              <div className="admin-about-app">
                <SiteBrandMark className="admin-about-brand-mark" />
                <strong>HTools</strong>
                <span className="admin-about-version-pill">{currentVersion}</span>
              </div>
              <button
                className="ghost-button"
                disabled={loading}
                onClick={() => void fetchUpdate(true)}
                type="button"
              >
                {text.checkUpdate}
              </button>
            </div>

            <a
              className="admin-about-row admin-about-latest-link"
              href={latestReleaseUrl}
              rel="noreferrer"
              target="_blank"
            >
              <div className="admin-about-latest-meta">
                <span className="admin-about-latest-label">{text.latestVersion}</span>
                <span className="admin-about-version-pill">
                  {latestRelease?.tagName ?? "—"}
                </span>
                {latestTime ? <time>{latestTime}</time> : null}
              </div>
              <ChevronRight aria-hidden="true" className="admin-about-arrow" size={16} />
            </a>
          </div>
        </section>

        <section className="admin-about-section">
          <h3 className="admin-about-section-title">{text.historySection}</h3>

          {loading && !data ? (
            <ArticleBodySkeleton />
          ) : failed && !data ? (
            <p className="admin-about-empty" role="status">
              {text.checkFailed}
            </p>
          ) : !data?.releases.length ? (
            <p className="admin-about-empty" role="status">
              {text.noReleases}
            </p>
          ) : (
            <div className="admin-about-history-list">
              {data.releases.map((release, index) => {
                const isExpanded = Boolean(expandedTags[release.tagName]);
                return (
                  <details
                    className="admin-about-history-item"
                    key={release.tagName}
                    onToggle={(event) => {
                      const nextOpen = event.currentTarget.open;
                      setExpandedTags((prev) =>
                        prev[release.tagName] === nextOpen
                          ? prev
                          : { ...prev, [release.tagName]: nextOpen }
                      );
                    }}
                  >
                    <summary className="admin-about-history-summary">
                      <ChevronRight
                        aria-hidden="true"
                        className="admin-about-history-chevron"
                        size={15}
                      />
                      <strong className="admin-about-history-tag">{release.tagName}</strong>
                      {index === 0 && !release.prerelease ? (
                        <span className="admin-about-badge is-latest">
                          {text.latestBadge}
                        </span>
                      ) : null}
                      {release.prerelease ? (
                        <span className="admin-about-badge">{text.prereleaseBadge}</span>
                      ) : null}
                      <time dateTime={release.publishedAt}>
                        {beijingDay(Date.parse(release.publishedAt))}
                      </time>
                    </summary>
                    {isExpanded ? (
                      <div className="admin-about-history-content">
                        {release.body?.trim() ? (
                          <Suspense fallback={<ArticleBodySkeleton />}>
                            <MarkdownContent
                              content={release.body}
                              locale={locale}
                              proxySettings={proxySettings}
                            />
                          </Suspense>
                        ) : (
                          <p className="admin-about-empty">{text.emptyBody}</p>
                        )}
                        <a
                          className="admin-about-release-link"
                          href={proxifyUrl(release.url, proxySettings)}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {text.openRelease}
                        </a>
                      </div>
                    ) : null}
                  </details>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
