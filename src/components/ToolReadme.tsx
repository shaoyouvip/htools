import { lazy, Suspense, useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { loadPublicReadme, ReadmeError, type PublicReadme } from "../github-readme";
import { beijingMinute } from "../../shared/beijing-time";
import { toolDetailText } from "../i18n/tool-detail";
import type { Locale } from "../i18n";
import type { ProxySettings } from "../types";
import { useLoadingSkeleton } from "../useLoadingSkeleton";
import MarkdownBodySkeleton from "./MarkdownBodySkeleton";

const MarkdownContent = lazy(() => import("./MarkdownContent"));

export default function ToolReadme({ toolId, locale, proxy }: { toolId: string; locale: Locale; proxy?: ProxySettings }) {
  const text = toolDetailText[locale];
  const [attempt,setAttempt] = useState(0), [doc,setDoc] = useState<(PublicReadme & { stale: boolean }) | null>(null);
  const [error,setError] = useState<ReadmeError | null>(null);
  const showSkeleton = useLoadingSkeleton(!doc && !error, 150, 0);
  useEffect(() => {
    const ctrl = new AbortController(); let current = true;
    const timer = window.setTimeout(() => ctrl.abort(), 15_000);
    setDoc(null); setError(null);
    void loadPublicReadme(toolId,ctrl.signal).then(value => { if (current) setDoc(value); })
      .catch(reason => { if (current) setError(reason instanceof ReadmeError ? reason : new ReadmeError("failed")); })
      .finally(() => window.clearTimeout(timer));
    return () => { current = false; window.clearTimeout(timer); ctrl.abort(); };
  }, [toolId,attempt]);
  const retryAt = error?.reason === "limited" ? error.retryAt : undefined;
  const loading = (
    <div className="tool-readme-skeleton" aria-busy="true">
      <MarkdownBodySkeleton />
      <span className="visually-hidden" role="status">{text.readmeLoading}</span>
    </div>
  );
  useEffect(() => {
    if (!retryAt) return;
    let timer: number | undefined;
    function check() {
      const remaining = (retryAt ?? 0) - Date.now();
      if (remaining > 0) timer = window.setTimeout(check, Math.min(remaining,2_147_483_647));
      else setError(current => current && current.retryAt === retryAt ? new ReadmeError(current.reason) : current);
    }
    check();
    return () => window.clearTimeout(timer);
  }, [retryAt]);
  return <>
    <h2><BookOpen size={19}/>{text.readme}</h2>
    {doc?.stale && <p className="tool-readme-state" role="status">{text.readmeStale}</p>}
    {doc ? <Suspense fallback={loading}>
      <MarkdownContent content={doc.content} locale={locale} proxySettings={proxy} readmeSource={doc.source}/>
    </Suspense> : error ? <div className="tool-readme-state" role="status"><p>{retryAt ? text.readmeRetryAt(beijingMinute(retryAt) + ":" + String(new Date(retryAt).getUTCSeconds()).padStart(2,"0")) : text.readmeErrors[error.reason]}</p>
      {(error.reason === "failed" || error.reason === "limited") && <button disabled={!!retryAt && retryAt > Date.now()} type="button" className="ghost-button" onClick={() => setAttempt(n=>n+1)}>{text.retry}</button>}
    </div> : showSkeleton ? loading : <span className="visually-hidden" role="status">{text.readmeLoading}</span>}
  </>;
}
