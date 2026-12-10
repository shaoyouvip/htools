import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const build = await compileTypescriptModule(new URL("../../src/github-readme.ts", import.meta.url));
const { loadPublicReadme, readmeResourceUrl } = await import(build.url.href);
after(() => build.cleanup());
const repo = "example-org/example", branch = "release/v2";
const htmlRoot = `https://github.com/${repo}/blob/${branch}/`, rawRoot = `https://raw.githubusercontent.com/${repo}/${branch}/`;
const path = "docs/README.md", content = "# 中文文档 📖\n[链接](../guide.md)\n![示意](./图.png)";
const source = {html:htmlRoot+path,raw:rawRoot+path,htmlRoot,rawRoot};
const payload = {content,path,source};

test("README 只按工具 ID 请求本站，保留原文、分支和相对链接，识别缓存兜底",async()=>{
  const doc = await loadPublicReadme("tool #1",new AbortController().signal,async(url,init)=>{
    assert.equal(url,"/api/tools/tool%20%231/readme");assert.equal(init.credentials,"omit");assert.equal(new Headers(init.headers).has("Authorization"),false);
    return Response.json(payload,{headers:{"X-HTools-Readme-Cache":"STALE"}});
  });
  assert.equal(doc.content,content);assert.equal(doc.path,path);assert.equal(doc.stale,true);
  for(const [value,image,expected] of [["../guide.md",false,htmlRoot+"guide.md"],["./图.png",true,rawRoot+"docs/"+encodeURIComponent("图")+".png"],["/assets/a.png",true,rawRoot+"assets/a.png"],["#install",false,htmlRoot+path+"#install"],["https://example.com/a",false,"https://example.com/a"],["../../outside",true,""],["file:///local",false,""]]) assert.equal(readmeResourceUrl(value,image,doc.source),expected);
});
test("读取状态区分限流、缺失、超限、网络错误与错误的源地址",async(t)=>{
  const now=Date.parse("2026-12-11T16:00:00Z");t.mock.timers.enable({apis:["Date"],now});
  const run=response=>loadPublicReadme("tool",new AbortController().signal,async()=>response);
  await assert.rejects(run(new Response(null,{status:429,headers:{"Retry-After":"90"}})),e=>e.reason==="limited"&&e.retryAt===now+90000);
  for(const [status,reason] of [[404,"missing"],[413,"tooLarge"],[502,"failed"]])await assert.rejects(run(new Response(null,{status})),e=>e.reason===reason);
  await assert.rejects(run(Response.json({...payload,source:{...source,raw:"https://other.invalid/data"}})),e=>e.reason==="failed");
});
