import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const build = await compileTypescriptModule(new URL("../../functions/_public-readme.ts",import.meta.url));
const {servePublicReadme} = await import(build.url.href); after(()=>build.cleanup());
const DAY=86400000, repo="sample/one", token="only-a-test-token", origin="https://test.invalid";
const request=(tag,tool="one")=>new Request(`${origin}/api/tools/${tool}/readme`,{headers:tag?{"If-None-Match":tag}:{}});
function fixture(authenticated=true) {
  const entries=new Map(), calls=[];
  const cache={async match(k){return entries.get(k.url)?.clone();},async put(k,v){entries.set(k.url,v.clone());},async delete(k){return entries.delete(k.url);}};
  const state={time:Date.parse("2026-12-11T00:00:00Z"),content:"# 文档 📖\n\n示例",head:"a".repeat(40),branch:"release/v2",id:42,public:true,notModified:false,metaStatus:200,docStatus:200,tag:'"gh-tag"',headers:{},bad:{},graphError:null,canonicalRepo:repo,queryRepo:repo,redirectLocation:"",redirectStatus:301};
  const canonicalRepo=()=>state.canonicalRepo;
  const fetchImpl=async(input,init)=>{
    const u=new URL(input), h=new Headers(init.headers);calls.push({path:u.pathname+u.search,auth:h.get("Authorization"),conditional:h.get("If-None-Match")});
    assert.equal(u.origin,"https://api.github.com");assert.equal(init.redirect,"manual");assert.equal(h.has('cookie'),false);assert.equal(h.get("Authorization"),authenticated?"Bearer "+token:null);
    if(u.pathname==="/graphql"){
      if(state.metaStatus!==200)return Response.json({message:"upstream"},{status:state.metaStatus,headers:state.headers});
      assert.equal(authenticated,true);const q=JSON.parse(init.body);const [owner,name]=state.queryRepo.split("/");assert.deepEqual(q.variables,{owner,name});assert.ok(!q.query.includes("mutation"));
      return Response.json(state.graphError?{errors:[state.graphError]}:{data:{repository:{databaseId:state.id,isPrivate:!state.public,visibility:state.public?"PUBLIC":"PRIVATE",nameWithOwner:canonicalRepo(),defaultBranchRef:{target:{oid:state.head}}}}},{headers:state.headers});
    }
    if(/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)){
      if(!authenticated && state.redirectLocation)return new Response(null,{status:state.redirectStatus,headers:{location:state.redirectLocation}});
      if(state.metaStatus!==200)return Response.json({message:"upstream"},{status:state.metaStatus,headers:state.headers});
      return Response.json({private:!state.public,visibility:state.public?"public":"private",id:state.id,full_name:canonicalRepo()});
    }
    if(/^\/repositories\/\d+$/.test(u.pathname)){
      if(state.metaStatus!==200)return Response.json({message:"upstream"},{status:state.metaStatus,headers:state.headers});
      return Response.json({private:!state.public,visibility:state.public?"public":"private",id:state.id,full_name:canonicalRepo()});
    }
    assert.equal(u.pathname,`/repos/${canonicalRepo()}/readme`);assert.equal(u.searchParams.get("ref"),authenticated?state.head:null);
    if(state.docStatus!==200)return Response.json({message:"upstream"},{status:state.docStatus,headers:state.headers});
    if(state.notModified)return new Response(null,{status:304});
    const data=Buffer.from(state.content), ref=authenticated?state.head:state.branch, path="docs/README.md";
    const sha=createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
    return Response.json({type:"file",path,encoding:"base64",size:data.length,content:data.toString('base64'),sha,
      html_url:`https://github.com/${canonicalRepo()}/blob/${ref}/${path}`,download_url:`https://raw.githubusercontent.com/${canonicalRepo()}/${ref}/${path}?token=private-url-parameter`,...state.bad},{headers:{etag:state.tag}});
  };
  const read=(r=request(),p=repo,override={})=>servePublicReadme(r,p,{cache,token:authenticated?token:undefined,fetchImpl,now:()=>state.time,...override});
  return {state,read,entries,calls,cache,fetchImpl};
}
const status=r=>r.headers.get('X-HTools-Readme-Cache');

test("认证读取只用已证实公开的固定提交，7 日共享、浏览器 304、未变续期和变更更新",async()=>{
  const {read,state,calls,entries}=fixture(); const first=await read(), tag=first.headers.get('etag');assert.equal(status(first),'MISS');assert.equal(first.status,200);
  const doc=await first.json();assert.equal(doc.content,state.content);assert.equal(doc.source.rawRoot,`https://raw.githubusercontent.com/${repo}/${state.head}/`);
  assert.ok(!JSON.stringify(doc).includes('private-url-parameter'));for(const e of entries.values()){const saved=await e.clone().text();assert.ok(!saved.includes(token)&&!saved.includes('private-url-parameter'));assert.match(e.headers.get('cache-control'),/2592000/);}
  state.time+=7*DAY-1;assert.equal(status(await read(request(undefined,'second-listing'))),'HIT');const conditional=await read(request('W/'+tag));assert.equal(conditional.status,304);assert.equal(await conditional.text(),'');assert.equal(calls.length,2);
  state.time++;assert.equal(status(await read()),'REVALIDATED');assert.equal(calls.length,3,'公开提交未变时不再下载 README');
  state.time+=7*DAY;state.head='b'.repeat(40);state.content='新文档';const newer=await read(request(tag));assert.equal(newer.status,200);assert.notEqual(newer.headers.get('etag'),tag);assert.equal((await newer.json()).content,state.content);assert.equal(calls.length,5);
});

test("上游限流优先保留公开快照并跨仓库退避，30 天后不继续提供旧数据",async()=>{
  const {read,state,calls}=fixture();await read();state.time+=7*DAY;state.graphError={type:'RATE_LIMITED'};state.headers={'x-ratelimit-remaining':'0','x-ratelimit-reset':String(state.time/1000+120)};
  const stale=await read();assert.equal(stale.status,200);assert.equal(status(stale),'STALE');assert.equal((await stale.json()).content,state.content);assert.equal(stale.headers.get('retry-after'),'120');
  state.time+=1000;assert.equal(status(await read()),'STALE');const other=await read(request(undefined,'other'),'new/project');assert.equal(other.status,429);assert.equal(other.headers.get('Retry-After'),'119');assert.equal(calls.length,3);
  state.time+=23*DAY;const expired=await read();assert.equal(expired.status,429);assert.ok(!(await expired.text()).includes(state.content));
});

test("私有化、同名仓库重建、删除或转移都不返回旧正文，跨站重定向不跟随",async()=>{
  for(const revoke of [s=>s.public=false,s=>s.metaStatus=404,s=>s.metaStatus=302,s=>s.metaStatus=403,s=>{s.head='c'.repeat(40);s.docStatus=404;}]){
    const {state,read,calls}=fixture();await read();state.time+=7*DAY;revoke(state);state.headers={location:'https://other.invalid/'};
    const denied=await read();assert.equal(denied.status,404);assert.equal(denied.headers.get('cache-control'),'no-store');assert.ok(!(await denied.text()).includes(state.content));const n=calls.length;
    assert.equal((await read()).status,404);assert.equal(calls.length,n);
  }
  const renamed=fixture();await renamed.read();renamed.state.time+=7*DAY;renamed.state.id++;renamed.state.content="重建的新公开仓库";
  assert.equal((await (await renamed.read()).json()).content,renamed.state.content);assert.equal(renamed.calls.length,4);
  const invalid=fixture();await invalid.read();invalid.state.time+=7*DAY;invalid.state.metaStatus=401;
  assert.equal((await invalid.read()).status,503);assert.equal((await invalid.read()).status,503);
  const f=fixture();f.state.public=false;assert.equal((await f.read()).status,404);assert.equal(f.calls.length,1,'私有仓库不发正文请求');
});

test("无 Token 只走匿名 REST 条件请求；冷缓存错误不会被当成文档",async()=>{
  const f=fixture(false);let r=await f.read();assert.equal(r.status,200);f.state.time+=7*DAY;f.state.notModified=true;r=await f.read();assert.equal(status(r),'REVALIDATED');assert.equal(f.calls.at(-1).conditional,f.state.tag);
  const bad=fixture();bad.state.docStatus=429;bad.state.headers={'retry-after':'21'};const limited=await bad.read();assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'21');assert.equal(status(await bad.read()),'COOLDOWN');
  const offline=fixture();await offline.read();offline.state.time+=7*DAY;assert.equal(status(await offline.read(request(),repo,{fetchImpl:async()=>{throw Error('offline')}})),'STALE');
});

test("仓库改名只接受同源单跳数字重定向并改用规范地址",async()=>{
  const anonymous=fixture(false);anonymous.state.canonicalRepo="sample/renamed";anonymous.state.redirectLocation="https://api.github.com/repositories/42";
  const first=await anonymous.read();assert.equal(first.status,200);const doc=await first.json();
  assert.equal(doc.source.htmlRoot,"https://github.com/sample/renamed/blob/release/v2/");
  assert.equal(doc.source.rawRoot,"https://raw.githubusercontent.com/sample/renamed/release/v2/");
  assert.deepEqual(anonymous.calls.map(call=>call.path),[`/repos/${repo}`,`/repositories/42`,`/repos/sample/renamed/readme`]);
  assert.ok(anonymous.calls.every(call=>call.auth===null));
  anonymous.state.time+=7*DAY;anonymous.state.redirectLocation="";assert.equal((await anonymous.read()).status,200);
  assert.equal(anonymous.calls.at(-2).path,"/repos/sample/renamed");

  const authenticated=fixture();authenticated.state.canonicalRepo="sample/renamed";const auth=await authenticated.read();assert.equal(auth.status,200);
  assert.equal((await auth.json()).source.rawRoot,"https://raw.githubusercontent.com/sample/renamed/"+authenticated.state.head+"/");
  assert.equal(authenticated.calls[1].path,"/repos/sample/renamed/readme?ref="+authenticated.state.head);
  authenticated.state.time+=7*DAY;authenticated.state.queryRepo="sample/renamed";assert.equal((await authenticated.read()).status,200);
  assert.equal(authenticated.calls.at(-1).path,"/graphql");

  for(const [location,status,expectedCalls] of [["https://other.invalid/repositories/42",301,1],["https://api.github.com/repositories/99",301,2],["https://api.github.com/repositories/42",302,1]]){
    const unsafe=fixture(false);unsafe.state.canonicalRepo="sample/renamed";unsafe.state.redirectLocation=location;unsafe.state.redirectStatus=status;
    assert.equal((await unsafe.read()).status,404);assert.equal(unsafe.calls.length,expectedCalls);
  }
});

test("限制文档体积和来源，不接受摘要不符、非公开提交路径或伪造的来源",async()=>{
  for(const [bad,code] of [[{size:512*1024+1},413],[{size:1},503],[{sha:'0'.repeat(40)},503],[{content:'not base64'},503],[{download_url:'https://other.invalid/readme'},404],[{html_url:`https://github.com/${repo}/blob/private/docs/README.md`},404],[{path:'../README.md'},404]]){
    const f=fixture();f.state.bad=bad;const r=await f.read();assert.equal(r.status,code);assert.ok(!(await r.text()).includes(f.state.content));
  }
  const f=fixture();assert.equal((await f.read(request(),'user/..')).status,404);assert.equal(f.calls.length,0);
});

test("入口始终先查本站工具：相同仓库共享，改址、删除后连带旧 ETag 也不能取得快照",async t=>{
  const sqlite=new DatabaseSync(':memory:'), f=fixture();
  const cachesDescriptor=Object.getOwnPropertyDescriptor(globalThis,'caches');
  const files=[];
  try {
    const compile=async(path,replacements)=>{const item=await compileTypescriptModule(new URL(path,import.meta.url),{importReplacements:replacements});files.push(item);return item.url.href;};
    const helpers=await compile('../../src/tool-helpers.ts',{'./admin-helpers':'data:text/javascript;base64,'+Buffer.from('export const ADMIN_FEATURED_CATEGORY="featured";').toString('base64')});
    const {onRequestGet}=await import(await compile('../../functions/api/tools/[id]/readme.ts',{
      '../../../_shared':'data:text/javascript,export const getDatabase=async env=>env.DB;',
      '../../../_public-readme':build.url.href,'../../../../src/tool-helpers':helpers
    }));
    sqlite.exec('CREATE TABLE tools(id TEXT PRIMARY KEY,url TEXT)');
    for(const id of ['a','b'])sqlite.prepare('INSERT INTO tools VALUES (?,?)').run(id,'https://github.com/'+repo);
    const env={GITHUB_TOKEN:token, DB:{prepare:sql=>({bind:(...args)=>({first:async()=>sqlite.prepare(sql).get(...args)})})}};
    Object.defineProperty(globalThis,'caches',{configurable:true,value:{open:async name=>{assert.equal(name,'htools-public-readme-v1');return f.cache;}}});
    t.mock.method(globalThis,'fetch',async(url,init)=>{
      if(String(url).endsWith('/graphql') && JSON.parse(init.body).variables.owner==='other') return Response.json({data:{repository:{isPrivate:true,visibility:'PRIVATE'}}});
      return f.fetchImpl(url,init);
    });
    const get=(id,tag)=>onRequestGet({env,params:{id},request:request(tag,id)});
    const first=await get('a');assert.equal(first.status,200);const etag=first.headers.get('ETag');
    assert.equal((await get('b',etag)).status,304);assert.equal(f.calls.length,2);
    sqlite.prepare('UPDATE tools SET url=? WHERE id=?').run('https://github.com/other/private','a');
    assert.equal((await get('a',etag)).status,404);sqlite.prepare('DELETE FROM tools WHERE id=?').run('b');
    assert.equal((await get('b',etag)).status,404);assert.equal(f.calls.length,2);
  }finally{
    if(cachesDescriptor)Object.defineProperty(globalThis,'caches',cachesDescriptor);else Reflect.deleteProperty(globalThis,'caches');
    sqlite.close();await Promise.all(files.map(x=>x.cleanup()));
  }
});
