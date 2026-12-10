import { isPublicReadme, type PublicReadme, type ReadmeProblem, type ReadmeSource } from "../shared/readme-document";
export type { PublicReadme, ReadmeSource } from "../shared/readme-document";
export class ReadmeError extends Error {
  constructor(readonly reason: ReadmeProblem, readonly retryAt?: number) { super(reason); }
}

export async function loadPublicReadme(toolId: string, signal: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<PublicReadme & { stale: boolean }> {
  const response = await fetchImpl(`/api/tools/${encodeURIComponent(toolId)}/readme`, {
    signal, credentials: "omit", headers: { Accept: "application/json" }
  });
  if (!response.ok) {
    const seconds = Number(response.headers.get("Retry-After"));
    const until = Date.now() + seconds*1000;
    const retryAt = Number.isSafeInteger(seconds) && seconds > 0 && Number.isFinite(new Date(until + 8*3_600_000).getTime()) ? until : undefined;
    throw new ReadmeError(response.status === 404 ? "missing" : response.status === 413 ? "tooLarge" : response.status === 429 ? "limited" : "failed", retryAt);
  }
  const data: unknown = await response.json();
  if (!isPublicReadme(data)) throw new ReadmeError("failed");
  return { ...data, stale: response.headers.get("X-HTools-Readme-Cache") === "STALE" };
}

// 链接打开 GitHub 的文件页，图片读取原文件；分支与 README 子目录来自 API，而非猜测 main/master。
export function readmeResourceUrl(value: string, image: boolean, source: ReadmeSource) {
  const input = value.trim();
  if (!input || input.includes("\\")) return "";
  try {
    const base = image ? source.raw : source.html, root = image ? source.rawRoot : source.htmlRoot;
    const absolute = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(input);
    const url = !absolute && input.startsWith("/") ? new URL(input.slice(1),root) : new URL(input,base);
    if (!absolute && !url.href.startsWith(root)) return "";
    if (!image && url.protocol === "mailto:") return url.href;
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}
