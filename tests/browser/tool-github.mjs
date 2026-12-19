import assert from "node:assert/strict";
import { evaluate, navigate } from "../../scripts/browser-regression.mjs";

const repo = "test-org/sample", github = `https://github.com/${repo}`;
const raw = `https://raw.githubusercontent.com/${repo}/release/v1/`, html = `${github}/blob/release/v1/`;
const avatar = "https://avatars.githubusercontent.com/test-org?s=96";
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a9sAAAAASUVORK5CYII=";
const markdown = "# 项目说明\n\n[指南](./guide.md)\n\n![预览](/media/demo.png)\n\n| A | B |\n|---|---|\n| 1 | 2 |";

export function publicGitHubFixture() {
  const state = { repoUrl:"", readmeUrl:"", releasesUrl:"", stale:false, browserGitHubReadmes:0, browserGitHubRepos:0, repoStatus:200, repoDelayMs:0, readmeStatus:200, readmeDelayMs:0, releasesStatus:200, avatarStatus:200, reads:0, docs:0, releaseReads:0, sensitive:false };
  function intercept(client,e) {
    const url=new URL(e.request.url), api=url.hostname==='api.github.com';
    const repoEndpoint=e.request.url===state.repoUrl;
    const readme=e.request.url===state.readmeUrl;
    const releases=e.request.url===state.releasesUrl;
    if(api && url.pathname.endsWith('/readme'))state.browserGitHubReadmes++;
    if(api && url.pathname==="/repos/"+repo)state.browserGitHubRepos++;
    if (!repoEndpoint && !readme && !releases && e.request.url!==avatar && e.request.url!==raw+"media/demo.png") return false;
    state.sensitive ||= Object.keys(e.request.headers).some(k=>['authorization','cookie'].includes(k.toLowerCase()));
    let status=200, type="application/json", body="";
    if(e.request.method==="OPTIONS") status=204;
    else if(readme){
      state.docs++;status=state.readmeStatus;body=Buffer.from(JSON.stringify(status===200?{content:markdown,path:"docs/README.md",source:{html:html+"docs/README.md",raw:raw+"docs/README.md",htmlRoot:html,rawRoot:raw}}:{error:status===404?"missing":"limited"})).toString('base64');
    }else if(releases){
      state.releaseReads++;status=state.releasesStatus;body=Buffer.from(JSON.stringify(status===200?{repository:repo,releases:[
        {tagName:"v2.4.0",name:"Release 2.4.0",publishedAt:"2026-10-04T12:00:00Z",url:github+"/releases/tag/v2.4.0",prerelease:false},
        {tagName:"v2.4.0-beta.1",name:"Release beta",publishedAt:"2026-09-20T12:00:00Z",url:github+"/releases/tag/v2.4.0-beta.1",prerelease:true},
        {tagName:"v2.3.0",name:"Release 2.3.0",publishedAt:"2026-09-15T16:30:00Z",url:github+"/releases/tag/v2.3.0",prerelease:false}
      ]}:{error:"failed"})).toString('base64');
    }else if(repoEndpoint){
      state.reads++;status=state.repoStatus;body=Buffer.from(JSON.stringify(status===200?{owner:"test-org",repo:"sample",fullName:repo,name:"sample",description:"Sample repo",url:github,demoUrl:"",image:"",stars:0,forks:14,language:"Kotlin",license:"MIT",topics:[],pushedAt:"2025-12-31T16:00:00Z"}:{error:"rate_limited"})).toString('base64');
    }else{type="image/png";status=e.request.url===avatar?state.avatarStatus:200;body=status===200?png:"";
    }
    const headers={"Content-Type":type,"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"accept,x-github-api-version","Cache-Control":"no-store"};
    if(readme && status===429)headers["Retry-After"]="2";
    if(readme && status===200)headers["X-HTools-Readme-Cache"]=state.stale?"STALE":"HIT";
    const fulfill=()=>client.send("Fetch.fulfillRequest",{requestId:e.requestId,responseCode:status,responseHeaders:Object.entries(headers).map(([name,value])=>({name,value})),body}).catch(()=>{});
    if(readme && state.readmeDelayMs>0)setTimeout(fulfill,state.readmeDelayMs);
    else if(repoEndpoint && e.request.method!=="OPTIONS" && state.repoDelayMs>0)setTimeout(fulfill,state.repoDelayMs);
    else void fulfill();
    return true;
  }
  return {state,intercept};
}

export async function checkPublicGitHub({client,origin,post,auth,state,tap,visible,until,screenshot}) {
  const category="C++ & 工具/设计";
  const seed=await post("/api/admin/tools",{name:"Repo fixture",description:"与普通工具分开测试",category,url:github,demoUrl:"",image:origin+"/htools-logo.png",tags:[],githubLanguage:"Saved language",githubLicense:"Saved license"},auth);
  assert.equal(seed.status,201);const {tool}=await seed.json(),detail=origin+"/tools/"+tool.id;
  state.repoUrl=origin+"/api/tools/"+encodeURIComponent(tool.id)+"/repo";
  state.readmeUrl=origin+"/api/tools/"+encodeURIComponent(tool.id)+"/readme";
  state.releasesUrl=origin+"/api/tools/"+encodeURIComponent(tool.id)+"/releases";
  const fieldValues=()=>evaluate(client,"[...document.querySelectorAll('.tool-detail-strip b')].map(b=>b.textContent)");
  const overviewFacts=()=>evaluate(client,`Object.fromEntries([...document.querySelectorAll('.tool-overview-fact')].map(element => [element.dataset.fact, {
    label: element.querySelector('dt')?.textContent.trim(),
    value: element.querySelector('dd')?.textContent.trim(),
    href: element.querySelector('dd a')?.href || ''
  }]))`);
  async function checkReadmeHeading() {
    const header = await evaluate(client, `(() => {
      const panel = document.querySelector('#panel-readme'), title = panel.querySelector('h2');
      const range = document.createRange(); range.selectNodeContents(panel);
      range.setEndBefore(panel.querySelector('.markdown-content, [role="status"]'));
      const heading = range.cloneContents();
      return { title: title.textContent.trim(), tab: document.querySelector('#tab-readme').textContent.trim(),
        text: heading.textContent.trim(), actions: heading.querySelectorAll('a,button').length,
        overflow: title.scrollWidth - title.clientWidth };
    })()`);
    assert.ok(header.title); assert.equal(header.title,header.tab);
    assert.equal(header.text,header.title,'README 标题区不应重复显示仓库路径');
    assert.equal(header.actions,0); assert.ok(header.overflow <= 1);
  }
  for(const touch of [false,true]){
    const width=touch?419:1366;await client.send('Emulation.setDeviceMetricsOverride',{width,height:touch?790:768,mobile:touch,deviceScaleFactor:1});await client.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:1});
    await evaluate(client,"sessionStorage.clear()");
    state.repoStatus=touch?503:200;state.repoDelayMs=touch?400:0;state.avatarStatus=touch?404:200;state.readmeStatus=touch?429:200;state.readmeDelayMs=300;
    const initial=state.docs;
    await navigate(client,detail+(touch?'?lang=en':'?lang=zh'));await visible('#tab-readme');
    if(touch){
      await until(()=>evaluate(client,"document.querySelector('.tool-overview-fact.is-stars dd')?.textContent.trim()==='—' && document.querySelectorAll('.tool-overview-facts .skeleton-shimmer').length===0"),'项目概述加载中使用破折号占位且无灰条骨架');
      await visible('.tool-repo-notice button');const fallback=await fieldValues();assert.equal(fallback[0],'—');assert.equal(fallback[1],'—');assert.equal(fallback[4],'—');
      const fallbackFacts=await overviewFacts();assert.equal(fallbackFacts.stars,undefined,'仓库信息失败时项目概述应省略无值行');assert.equal(fallbackFacts.lastCommit,undefined,'仓库信息失败时项目概述应省略最近提交行');
      await until(()=>evaluate(client,"!document.querySelector('.tool-detail-mark img') && !!document.querySelector('.tool-detail-mark').textContent.trim()"),'头像回退');
      state.repoStatus=200;state.repoDelayMs=0;await tap('.tool-repo-notice button',touch);
    }else await until(()=>evaluate(client,"document.querySelector('.tool-detail-mark img')?.naturalWidth>0"),'公开仓库头像');
    await until(()=>evaluate(client,"document.querySelectorAll('.tool-release-row').length===3"),'GitHub 版本发布');
    const releasePanel=await evaluate(client,`(() => {
      const side=document.querySelector('.tool-detail-side'), panel=side.querySelector('.tool-releases-panel');
      return {
        title:panel.querySelector('h2')?.textContent.trim(),
        last:side.lastElementChild===panel,
        versions:[...panel.querySelectorAll('.tool-release-heading strong')].map(node=>node.textContent.trim()),
        dates:[...panel.querySelectorAll('.tool-release-row time')].map(node=>node.textContent.trim()),
        badges:[...panel.querySelectorAll('.tool-release-badge')].map(node=>node.textContent.trim()),
        links:[...panel.querySelectorAll('.tool-release-row')].map(node=>node.getAttribute('href')),
        all:panel.querySelector('.tool-release-all')?.getAttribute('href'),
        overflow:panel.scrollWidth-panel.clientWidth
      };
    })()`);
    assert.equal(releasePanel.title,touch?'Releases':'版本发布');
    assert.equal(releasePanel.last,true);
    assert.deepEqual(releasePanel.versions,['v2.4.0','v2.4.0-beta.1','v2.3.0']);
    assert.deepEqual(releasePanel.dates,['2026-10-04','2026-09-20','2026-09-16']);
    assert.deepEqual(releasePanel.badges,touch?['Latest','Pre-release']:['最新','预发布']);
    assert.deepEqual(releasePanel.links,['v2.4.0','v2.4.0-beta.1','v2.3.0'].map(tag=>github+'/releases/tag/'+tag));
    assert.equal(releasePanel.all,github+'/releases');
    assert.ok(releasePanel.overflow<=1);
    await until(async()=>(await fieldValues())[4]==='2026-01-01','最近提交时间按北京时间显示');
    assert.deepEqual(await fieldValues(),['0','14','Kotlin','MIT','2026-01-01']);assert.equal(state.docs,initial);
    const facts=await overviewFacts();
    assert.deepEqual(Object.keys(facts),['name','description','category','stars','forks','language','license','lastCommit','created','updated']);
    assert.equal(facts.name.value,'Repo fixture');assert.equal(facts.description.value,'与普通工具分开测试');
    assert.equal(facts.tags,undefined);
    assert.equal(facts.stars.value,'0');assert.equal(facts.forks.value,'14');assert.equal(facts.language.value,'Kotlin');assert.equal(facts.license.value,'MIT');assert.equal(facts.lastCommit.value,'2026-01-01');
    assert.notEqual(facts.created.value,'—');assert.notEqual(facts.updated.value,'—');
    const resourceRows=await evaluate(client,"[...document.querySelectorAll('.tool-resource-row')].map(row=>({label:row.querySelector('strong')?.textContent.trim(),href:row.href}))");
    assert.equal(resourceRows.length,1);assert.equal(resourceRows[0].href,github);
    const categoryLinks=await evaluate(client,"[...document.querySelectorAll('.tool-detail-trail a,.tool-detail-badges a,.tool-detail-taxonomy a')].map(a=>a.href)");
    assert.equal(categoryLinks.length,3);assert.ok(categoryLinks.every(link=>decodeURIComponent(new URL(link).pathname)==='/tools/category/'+category));
    await tap('#tab-readme',touch);await visible('#panel-readme .tool-readme-skeleton .article-body-skeleton');
    if(touch){
      await visible('.tool-readme-state button:disabled');
      assert.match(await evaluate(client,"document.querySelector('.tool-readme-state').textContent"), /Beijing time/);
      const hits=state.docs; await visible('.tool-readme-state button:not(:disabled)');assert.equal(state.docs,hits,'倒计时结束不应自动发请求');
      state.readmeStatus=200;state.readmeDelayMs=0;state.stale=true; await tap('.tool-readme-state button',touch);
      await until(()=>evaluate(client,"document.querySelector('.tool-readme-state')?.textContent.includes('last available public copy')"),'过期公开副本提示');
    }
    await visible('#panel-readme .markdown-content table');const reads=state.docs;
    assert.equal(await evaluate(client,"document.querySelectorAll('#panel-readme .tool-readme-skeleton').length"),0,'README 内容到达后应收起骨架');
    await checkReadmeHeading();
    if (!touch) for (const [w,h] of [[1920,1080],[2560,1440],[width,768]]) {
      await client.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:false,deviceScaleFactor:1});
      await checkReadmeHeading();
    }
    assert.equal(await evaluate(client,"document.querySelector('#panel-readme .markdown-content a').href"),html+'docs/guide.md');
    await until(()=>evaluate(client,`document.querySelector('#panel-readme .markdown-content img')?.src===${JSON.stringify(raw+'media/demo.png')} && document.querySelector('#panel-readme .markdown-content img').naturalWidth>0`),'README 相对图片');
    await tap('#tab-overview',touch);await evaluate(client,"document.querySelector('#tab-overview').focus()");
    for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
    await until(()=>evaluate(client,"document.activeElement.id==='tab-readme' && !document.querySelector('#panel-readme').hidden"),'README 键盘切换');
    assert.equal(state.docs,reads);assert.ok(await evaluate(client,"document.documentElement.scrollWidth <= innerWidth+1"));await screenshot('github-readme-'+width);
    await tap(touch?'.tool-detail-badges a':'.tool-detail-trail a',touch);await visible('.blog-grid .blog-card-title');
    const filtered=()=>evaluate(client,`decodeURIComponent(location.pathname)===${JSON.stringify('/tools/category/' + category)} && document.querySelector('.blog-filter[aria-pressed="true"]')?.textContent.trim()===${JSON.stringify(category)} && document.querySelectorAll('.blog-grid .blog-card-title').length===1 && document.querySelector('.blog-grid .blog-card-title')?.textContent.trim()==='Repo fixture'`);
    await until(filtered,'点击分类后只显示对应工具');await navigate(client,categoryLinks[0]);await until(filtered,'刷新保留分类');
    await evaluate(client,`(() => { const btn = [...document.querySelectorAll('.blog-filter')].find((el) => /^(全部|All)$/.test(el.textContent.trim())); if (!btn) return false; btn.click(); return true; })()`);await until(()=>evaluate(client,"location.pathname==='/tools' && !location.search && document.querySelectorAll('.blog-grid .blog-card-title').length===2"),'清除分类');
    await evaluate(client,'history.back()');await until(filtered,'后退恢复分类');
    console.log(`[通过] ${width}：所有者头像、五项仓库信息、README 按需加载、相对资源、键盘切换和分类往返`);
  }
  state.readmeStatus=404;state.readmeDelayMs=0;
  await navigate(client,detail+'?lang=en'); await visible('#tab-readme');
  await until(async()=>(await fieldValues())[4]==='2026-01-01','等待仓库概览就绪');
  const previousDocs=state.docs;await tap('#tab-readme',true);
  try {
    await until(()=>evaluate(client,"/没有|No README/.test(document.querySelector('.tool-readme-state')?.textContent)"),'无 README 提示');
  } catch(error) {
    const diagnostic=await evaluate(client,"({tab:document.querySelector('#tab-readme')?.getAttribute('aria-selected'),state:document.querySelector('.tool-readme-state')?.textContent,content:document.querySelector('#panel-readme .markdown-content')?.innerText.slice(0,100),active:document.activeElement?.id})");
    throw new Error(error.message+'；'+JSON.stringify({diagnostic,previousDocs,docs:state.docs}));
  }
  await checkReadmeHeading();assert.equal(state.sensitive,false);assert.equal(state.browserGitHubReadmes,0,"浏览器不能直连 GitHub README API");assert.equal(state.browserGitHubRepos,0,"工具详情不能由浏览器直连 GitHub 仓库 API");
  return { scenario:'github-details', widths:[1366,419], reads:state.reads, readmes:state.docs, passed:true };
}
