import { getDatabase, type Env } from "../../../_shared";
import { servePublicReadme } from "../../../_public-readme";
import { getPublicToolRepo } from "../../../../src/tool-helpers";

export const onRequestGet: PagesFunction<Env> = async ({request,env,params}) => {
  const unavailable = (status: number) => Response.json({error:status===404?"missing":"failed"},{status,headers:{"Cache-Control":"no-store"}});
  const id = String(params.id ?? "");
  if (!id || id.length>256 || new URL(request.url).search) return unavailable(400);
  try {
    // 每次（含浏览器条件请求）先核对当前收录；删除或更换项目不能命中旧工具的缓存。
    const db = await getDatabase(env);
    const row = await db.prepare("SELECT url FROM tools WHERE id = ?").bind(id).first<{url:string}>();
    const repo = getPublicToolRepo(row?.url);
    if (!repo) return unavailable(404);
    let cache: Cache | null = null;
    try { cache=await caches.open("htools-public-readme-v1"); } catch { /* 没有边缘缓存时安全降级。 */ }
    return await servePublicReadme(request,repo.path,{cache,token:env.GITHUB_TOKEN});
  } catch { return unavailable(503); }
};
