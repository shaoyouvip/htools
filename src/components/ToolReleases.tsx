import { useEffect, useState } from "react";
import { ArrowUpRight, GitBranch } from "lucide-react";
import type { PublicToolReleases } from "../../shared/github-releases";
import { beijingDay } from "../../shared/beijing-time";
import { loadToolReleases, readCachedToolReleases } from "../github-releases";
import { toolDetailText } from "../i18n/tool-detail";
import type { Locale } from "../i18n";
import { proxifyUrl } from "../proxy";
import type { ProxySettings } from "../types";

export default function ToolReleases({
  locale,
  onOpenGithub,
  proxy,
  toolId
}: {
  locale: Locale;
  onOpenGithub: () => void;
  proxy?: ProxySettings;
  toolId: string;
}) {
  const text = toolDetailText[locale];
  const [data, setData] = useState<PublicToolReleases | null>(() => readCachedToolReleases(toolId));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cached = readCachedToolReleases(toolId);
    if (cached) {
      setData(cached);
      setFailed(false);
      return;
    }
    const controller = new AbortController();
    let current = true;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    setData(null);
    setFailed(false);
    void loadToolReleases(toolId, controller.signal)
      .then((payload) => { if (current) setData(payload); })
      .catch(() => { if (current) setFailed(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      current = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [toolId]);

  const releases = data?.releases.slice(0, 3) ?? [];
  if (failed || !data || releases.length === 0) return null;
  const releaseUrl = (url: string) => proxy ? proxifyUrl(url, proxy) : url;
  const allReleasesUrl = releaseUrl(`https://github.com/${data.repository}/releases`);

  return <section className="tool-detail-panel tool-releases-panel">
    <h2><GitBranch size={18}/>{text.releases}</h2>
    <ol className="tool-release-list">
      {releases.map((release, index) => <li key={release.tagName}>
        <a
          className="tool-release-row"
          href={releaseUrl(release.url)}
          target="_blank"
          rel="noreferrer"
          onClick={onOpenGithub}
        >
          <span className="tool-release-heading">
            <strong>{release.tagName}</strong>
            {index === 0 && <span className="tool-release-badge is-latest">{text.releaseLatest}</span>}
            {release.prerelease && <span className="tool-release-badge">{text.releasePrerelease}</span>}
          </span>
          {release.name && release.name !== release.tagName && <span className="tool-release-name">{release.name}</span>}
          <time dateTime={release.publishedAt}>{beijingDay(Date.parse(release.publishedAt))}</time>
        </a>
      </li>)}
    </ol>
    <a className="tool-release-all" href={allReleasesUrl} target="_blank" rel="noreferrer" onClick={onOpenGithub}>
      {text.releasesViewAll}<ArrowUpRight size={14}/>
    </a>
  </section>;
}
