import { useCallback, useEffect, useRef } from "react";
import type { ToolEvent } from "../shared/tool-detail";

export function useToolAnalytics(id?: string) {
  const visit = useRef("");
  const viewed = useRef(false);
  const record = useCallback((event: ToolEvent) => {
    if (!id || document.visibilityState !== "visible" || navigator.doNotTrack === "1" ||
        (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl ||
        (document as Document & { prerendering?: boolean }).prerendering || !globalThis.crypto?.randomUUID) return;
    if (event === "detail_view" && viewed.current) return;
    if (event === "detail_view") viewed.current = true;
    visit.current ||= crypto.randomUUID();
    void fetch(`/api/tool-events/${encodeURIComponent(id)}?event=${event}`, { method: "POST", credentials: "omit", keepalive: true,
      headers: { "X-Tool-Visit": visit.current }, referrerPolicy: "origin" }).catch(() => {});
  }, [id]);
  useEffect(() => {
    const visible = () => record("detail_view");
    visible();
    document.addEventListener("visibilitychange", visible);
    document.addEventListener("prerenderingchange", visible);
    return () => { document.removeEventListener("visibilitychange", visible); document.removeEventListener("prerenderingchange", visible); };
  }, [record]);
  return record;
}
