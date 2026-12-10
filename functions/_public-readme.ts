import { isPublicReadme, MAX_README_BYTES, type PublicReadme, type ReadmeProblem } from "../shared/readme-document";

const DAY = 86_400_000;
const FRESH = 7 * DAY, RETAIN = 30 * DAY;
const MINUTE = 60_000;
type State = { doc?: PublicReadme; checked: number; repoId?: number; repo?: string; head?: string; upstreamTag?: string; tag?: string; problem?: ReadmeProblem; retryAt?: number };
type Options = { cache: Cache | null; token?: string; fetchImpl?: typeof fetch; now?: () => number };
type RepoIdentity = { id: number; repo: string };
class Failure extends Error {
  constructor(readonly reason: ReadmeProblem, readonly transient = false, readonly retryAt = 0) { super(reason); }
}

const PUBLIC_REPO_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?\/[\w.-]+$/;

async function bytes(response: Response, limit: number) {
  if (Number(response.headers.get("content-length")) > limit) { await response.body?.cancel(); throw new Failure("tooLarge"); }
  const reader = response.body?.getReader();
  if (!reader) throw new Failure("failed",true);
  const parts: Uint8Array[] = []; let total = 0;
  try {
    for (;;) {
      const part = await reader.read(); if (part.done) break;
      total += part.value.byteLength;
      if (total > limit) { await reader.cancel(); throw new Failure("tooLarge"); }
      parts.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(total); let offset = 0;
  for (const part of parts) { result.set(part,offset); offset += part.length; }
  return result;
}

async function readObject(response: Response, limit: number): Promise<Record<string, unknown>> {
  const data = await bytes(response,limit);
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));
    if (value !== null && typeof value === "object" && !Array.isArray(value)) return value as Record<string,unknown>;
  } catch { /* 不接受无法验证的仓库或文档描述。 */ }
  throw new Failure("failed");
}

function rateRetryAt(r: Response, now: number) {
  const retry = r.headers.get("retry-after");
  const delay = retry && /^\d+$/.test(retry) ? now + Number(retry)*1000 : Date.parse(retry || "");
  const reset = r.headers.get("x-ratelimit-remaining") === "0" ? Number(r.headers.get("x-ratelimit-reset"))*1000 : 0;
  const times = [delay,reset].filter(t => Number.isSafeInteger(t) && t > now && t < 8.64e15);
  return times.length ? Math.max(...times) : now + MINUTE;
}

async function checkStatus(r: Response, now: number) {
  if (r.ok) return;
  const retry = r.headers.get("retry-after");
  let limited = r.status === 429 || (r.status === 403 && (r.headers.get("x-ratelimit-remaining") === "0" || retry !== null));
  if (r.status === 403 && !limited) {
    const detail = await readObject(r,8192).catch(() => null);
    limited = !!detail && typeof detail.message === "string" && /secondary rate limit|api rate limit exceeded/i.test(detail.message);
  }
  if (limited) throw new Failure("limited",true,rateRetryAt(r,now));
  // 私有化、删除、转移、无权限：不可用过期正文兜底，更不能跟随带凭据的重定向。
  if (r.status === 401) throw new Failure("failed");
  if ([301,302,303,307,308,403,404,410,451].includes(r.status)) throw new Failure("missing");
  throw new Failure("failed",r.status >= 500 || r.status === 408);
}

function normalizePublicRepo(value: unknown) {
  if (typeof value !== "string") return "";
  const repo = value.toLowerCase();
  return PUBLIC_REPO_PATTERN.test(repo) && !repo.endsWith("/.") && !repo.endsWith("/..") ? repo : "";
}

function repositoryRedirect(r: Response) {
  const location = r.headers.get("location");
  if (!location) throw new Failure("missing");
  let url: URL;
  try { url = new URL(location,"https://api.github.com"); } catch { throw new Failure("missing"); }
  const match = url.origin === "https://api.github.com" && !url.username && !url.password && !url.search && !url.hash
    ? /^\/repositories\/([1-9]\d*)$/.exec(url.pathname)
    : null;
  const id = match ? Number(match[1]) : 0;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Failure("missing");
  return {id,url:url.href};
}

async function publicRepoIdentity(response: Response, expectedRepo?: string, expectedId?: number): Promise<RepoIdentity> {
  const info = await readObject(response,128*1024);
  const repo = normalizePublicRepo(info.full_name);
  const id = info.id;
  if (info.private !== false || info.visibility !== "public" || !repo || typeof id !== "number" ||
      !Number.isSafeInteger(id) || id <= 0 || (expectedRepo && repo !== expectedRepo) ||
      (expectedId !== undefined && id !== expectedId)) throw new Failure("missing");
  return {id,repo};
}

async function anonymousRepoIdentity(
  repo: string,
  api: string,
  init: RequestInit,
  headers: Headers,
  fetcher: typeof fetch,
  clock: () => number
) {
  const meta = await fetcher(api,{...init,headers});
  if (meta.status === 301) {
    const redirect = repositoryRedirect(meta);
    const moved = await fetcher(redirect.url,{...init,headers});
    await checkStatus(moved,clock());
    return publicRepoIdentity(moved,undefined,redirect.id);
  }
  await checkStatus(meta,clock());
  return publicRepoIdentity(meta,repo);
}

function publicFileUrl(value: unknown, host: string, prefix: string, path: string, head?: string) {
  if (typeof value !== "string") throw new Failure("missing");
  let url: URL, name: string;
  try { url = new URL(value); name = decodeURIComponent(url.pathname); } catch { throw new Failure("missing"); }
  if (name.includes("\\") || name.split("/").some(segment => segment === "." || segment === "..")) throw new Failure("missing");
  if (url.origin !== `https://${host}` || url.username || url.password || !name.toLowerCase().startsWith(prefix) ||
      !name.endsWith("/"+path) || name.length <= prefix.length+path.length+1) throw new Failure("missing");
  if (head && name.slice(prefix.length, -(path.length+1)).toLowerCase() !== head) throw new Failure("missing");
  url.search = ""; url.hash = ""; return url.href;
}

async function digest(data: Uint8Array<ArrayBuffer>, algo = "SHA-256") {
  return Array.from(new Uint8Array(await crypto.subtle.digest(algo,data)), b=>b.toString(16).padStart(2,"0")).join("");
}

const PUBLIC_HEAD_QUERY = `query PublicReadmeHead($owner:String!,$name:String!){repository(owner:$owner,name:$name){databaseId nameWithOwner visibility isPrivate defaultBranchRef{target{oid}}}}`;
const object = (v: unknown): Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};

async function refresh(repo: string, previous: State | undefined, options: Options, clock: () => number, discard: () => Promise<void>): Promise<State> {
  const fetcher = options.fetchImpl ?? fetch;
  const headers = new Headers({ Accept: "application/vnd.github+json", "User-Agent": "HTools public README", "X-GitHub-Api-Version": "2022-11-28" });
  const token = options.token?.trim();
  const init: RequestInit = { signal: AbortSignal.timeout(10_000), redirect: "manual", credentials: "omit", cache: "no-store" };
  const queryRepo = normalizePublicRepo(previous?.repo) || repo;
  const api = "https://api.github.com/repos/" + queryRepo;
  let repoId: unknown, head: string | undefined;
  let canonicalRepo = queryRepo;

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
    const [owner, name] = queryRepo.split("/");
    // 同一次只读查询取得可见性、仓库身份和默认分支提交。随后只能读这个已公开的不可变提交，
    // 不在带令牌的请求中跟随重定向、读取移动中的 HEAD 或接受访客给出的 ref。
    const meta = await fetcher("https://api.github.com/graphql", { ...init, method: "POST",
      headers: { ...Object.fromEntries(headers), "Content-Type": "application/json" },
      body: JSON.stringify({ query: PUBLIC_HEAD_QUERY, variables: { owner, name } }) });
    await checkStatus(meta,clock());
    const data = await readObject(meta,128*1024);
    if (Array.isArray(data.errors) && data.errors.length) {
      if (data.errors.some(e => object(e).type === "RATE_LIMITED" || /rate limit/i.test(String(object(e).message)))) {
        throw new Failure("limited",true,rateRetryAt(meta,clock()));
      }
      throw new Failure("missing");
    }
    const info = object(object(data.data).repository);
    const oid = object(object(info.defaultBranchRef).target).oid;
    const graphRepo = normalizePublicRepo(info.nameWithOwner);
    if (info.isPrivate !== false || info.visibility !== "PUBLIC" || !graphRepo ||
        typeof oid !== "string" || !/^[a-f0-9]{40}$/i.test(oid)) throw new Failure("missing");
    repoId = info.databaseId; head = oid.toLowerCase(); canonicalRepo = graphRepo;
  } else {
    const identity = await anonymousRepoIdentity(queryRepo,api,init,headers,fetcher,clock);
    repoId = identity.id; canonicalRepo = identity.repo;
  }
  if (typeof repoId !== "number" || !Number.isSafeInteger(repoId) || repoId <= 0) throw new Failure("missing");
  if (previous?.doc && previous.repoId !== repoId) { await discard(); previous = undefined; }
  if (head && previous?.doc && previous.head === head && previous.repo === canonicalRepo) {
    return { ...previous, checked:clock(), repo:canonicalRepo, problem:undefined, retryAt:undefined };
  }
  if (!head && !previous?.head && previous?.upstreamTag && previous.repo === canonicalRepo) headers.set("If-None-Match",previous.upstreamTag);
  const canonicalApi = "https://api.github.com/repos/" + canonicalRepo;
  const response = await fetcher(canonicalApi + "/readme" + (head ? "?ref=" + head : ""), {...init,headers});
  if (response.status === 304 && headers.has("If-None-Match") && previous?.doc) {
    return { ...previous, checked:clock(), repo:canonicalRepo, problem:undefined, retryAt:undefined };
  }
  await checkStatus(response,clock());
  const file = await readObject(response,2*MAX_README_BYTES);
  if (file.type !== "file" || typeof file.size !== "number" || !Number.isSafeInteger(file.size) || file.size < 0) throw new Failure("failed");
  if (file.size > MAX_README_BYTES) throw new Failure("tooLarge");
  if (file.encoding !== "base64" || typeof file.content !== "string" || typeof file.path !== "string" ||
      typeof file.sha !== "string" || !/^[a-f0-9]{40}$/i.test(file.sha)) throw new Failure("failed");
  const segments = file.path.split("/");
  if (segments.some(s => !s || s === "." || s === ".." || s.includes("\\"))) throw new Failure("missing");
  const html = publicFileUrl(file.html_url,"github.com",`/${canonicalRepo}/blob/`,file.path,head);
  const raw = publicFileUrl(file.download_url,"raw.githubusercontent.com",`/${canonicalRepo}/`,file.path,head);
  const encoded = file.content.replace(/\s/g, "");
  if (encoded.length > Math.ceil(MAX_README_BYTES/3)*4) throw new Failure("tooLarge");
  let data: Uint8Array<ArrayBuffer>;
  try { data = Uint8Array.from(atob(encoded), c => c.charCodeAt(0)); } catch { throw new Failure("failed"); }
  if (data.length !== file.size) throw new Failure("failed");
  const encoder = new TextEncoder(), prefix = encoder.encode(`blob ${data.length}\0`);
  const gitBlob = new Uint8Array(prefix.length+data.length); gitBlob.set(prefix); gitBlob.set(data,prefix.length);
  if (await digest(gitBlob,"SHA-1") !== file.sha.toLowerCase()) throw new Failure("failed");
  let content: string;
  try { content = new TextDecoder("utf-8",{fatal:true}).decode(data); } catch { throw new Failure("failed"); }
  if (!content.trim()) throw new Failure("missing");
  const up = "../".repeat(segments.length-1) || "./";
  const doc = {content,path:file.path,source:{html,raw,htmlRoot:new URL(up,html).href,rawRoot:new URL(up,raw).href}};
  return {doc,checked:clock(),repoId,repo:canonicalRepo,head,upstreamTag:response.headers.get("etag") || undefined,
    tag:'"'+await digest(encoder.encode(JSON.stringify([html,raw,file.sha])))+'"'};
}

function reply(request: Request, state: State, status: string, now: number) {
  const headers = new Headers({"Cache-Control":state.doc ? "private, no-cache" : "no-store", "Content-Type":"application/json; charset=utf-8", "X-HTools-Readme-Cache":status});
  if (state.retryAt && state.retryAt > now) headers.set("Retry-After",String(Math.ceil((state.retryAt-now)/1000)));
  if (state.doc && state.tag) {
    headers.set("ETag",state.tag);
    if (request.headers.get("If-None-Match")?.split(",").some(v=>v.trim().replace(/^W\//,"") === state.tag || v.trim()==="*")) return new Response(null,{status:304,headers});
    return new Response(JSON.stringify(state.doc),{headers});
  }
  const reason = state.problem ?? "failed";
  return new Response(JSON.stringify({ error:reason }),{ status:{missing:404,limited:429,tooLarge:413,failed:503}[reason], headers });
}

export async function servePublicReadme(request: Request, path: string, options: Options) {
  const repo = normalizePublicRepo(path);
  if (!repo) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  const clock = options.now ?? Date.now;
  let now = clock();
  const key = new Request(new URL("/__public-readme-v1/"+repo,request.url)), cache = options.cache;
  let previous: State | undefined;
  try { const hit = await cache?.match(key); if (hit) {
    const s = await hit.json() as State;
    if (Number.isFinite(s.checked) && now >= s.checked && (!s.doc || (isPublicReadme(s.doc) && !!s.tag && now-s.checked < RETAIN))) previous=s;
  } } catch { /* 缓存不可用时仍可获取公开文档。 */ }
  if (previous?.doc && now-previous.checked < FRESH) return reply(request,previous,"HIT",now);
  if (previous?.retryAt && previous.retryAt > now) return reply(request,previous,previous.doc?"STALE":"COOLDOWN",now);
  // 一个仓库耗尽共享额度时，不让换工具、换标签页的冷请求继续打到 GitHub。新鲜副本不受影响。
  const quotaKey = new Request(new URL("/__public-readme-quota-v1/"+(options.token?.trim()?"site":"anonymous"),request.url));
  try {
    const gate = await cache?.match(quotaKey), until = gate ? Number(await gate.text()) : 0;
    if (Number.isSafeInteger(until) && until > now) {
      const state: State = { ...previous, checked:previous?.checked ?? now, problem:"limited", retryAt:until };
      return reply(request,state,state.doc?"STALE":"COOLDOWN",now);
    }
  } catch { /* 缓存可用性不决定是否允许读取公开仓库。 */ }
  const discard = async () => {
    previous = undefined;
    try { await cache?.delete(key); } catch { /* 不向当前请求返回已经撤销的副本。 */ }
  };
  let state: State;
  try { state=await refresh(repo,previous,options,clock,discard); }
  catch(error) {
    now = clock();
    const f = error instanceof Failure ? error : new Failure("failed",true);
    const retryAt = f.retryAt || now + (f.transient ? MINUTE : 5*MINUTE);
    if (f.reason === "limited") {
      try { await cache?.put(quotaKey,new Response(String(retryAt),{headers:{"Cache-Control":`public, max-age=${Math.max(1,Math.ceil((retryAt-now)/1000))}`}})); } catch { /* 下次仍遵守上游返回的限流信息。 */ }
    }
    if (f.transient && previous?.doc && now-previous.checked < RETAIN) state={...previous,problem:f.reason,retryAt};
    else {
      if (previous?.doc) await discard();
      state={checked:now,problem:f.reason,retryAt};
    }
  }
  now = clock();
  const expires = state.doc ? state.checked+RETAIN : state.retryAt!;
  try { await cache?.put(key,new Response(JSON.stringify(state),{headers:{"Content-Type":"application/json","Cache-Control":`public, max-age=${Math.max(1,Math.ceil((expires-now)/1000))}`}})); } catch { /* 边缘缓存可被驱逐，不能因此中断正常读取。 */ }
  return reply(request,state,state.problem?(state.doc?"STALE":"MISS"):previous?.doc?"REVALIDATED":"MISS",now);
}
