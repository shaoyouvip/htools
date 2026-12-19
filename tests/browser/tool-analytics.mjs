import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { checkPublicGitHub, publicGitHubFixture } from "./tool-github.mjs";
import { startIsolatedPagesDev, stopIsolatedPagesDev, CRITICAL_FLOW_PASSWORD, launchEdge, openPage, navigate, evaluate, closeBrowser, safeRemove } from "../../scripts/browser-regression.mjs";

const id = `tool-analytics-${new Date().toISOString().replace(/[:.]/g,"-")}`;
const base = resolve("tmp/browser-regression/runtime"), runtime = join(base,id), out = resolve("tmp/browser-regression/artifacts",id);
let server, browser, client, interrupted = false;
const results = [], responses = [];
const stop = () => { interrupted = true; client?.close(); };
process.once("SIGINT",stop); process.once("SIGTERM",stop);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function until(fn, label) { for (let n=0;n<100 && !interrupted;n++){if(await fn())return;await sleep(75);}throw new Error(`等待超时：${label}；事件响应 ${JSON.stringify(responses)}`); }
const visible = selector => until(()=>evaluate(client,`Boolean(document.querySelector(${JSON.stringify(selector)}))`),selector);
const readSearchTrigger = () => evaluate(client, `(() => {
  const trigger=document.querySelector('.topbar-search'), box=trigger.getBoundingClientRect();
  const shown=selector=>{const el=trigger.querySelector(selector);return el.getClientRects().length?el.textContent.trim():'';};
  return [box.width,box.height,shown('.search-trigger-label'),shown('kbd')];
})()`);
const readTopbarLayout = () => evaluate(client, `(() => {
  const read=selector=>{const el=document.querySelector(selector),box=el.getBoundingClientRect(),svg=el.querySelector('svg'),icon=svg?.getBoundingClientRect();return {
    width:box.width,height:box.height,top:box.top,bottom:box.bottom,display:getComputedStyle(el).display,
    backgroundColor:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,borderColor:getComputedStyle(el).borderColor,
    text:el.textContent.trim(),ariaLabel:el.getAttribute('aria-label')??'',
    iconClass:svg?.getAttribute('class')??'',iconWidth:icon?.width??0,iconHeight:icon?.height??0
  };};
  const nav=[...document.querySelectorAll('.home-nav .nav-link')].map(link=>{const box=link.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(link);const text=range.getBoundingClientRect(),underline=getComputedStyle(link,'::after');return {
    text:link.textContent.trim(),width:box.width,height:box.height,textWidth:text.width,underlineWidth:parseFloat(underline.width)
  };});
  return {search:read('.home-topbar .topbar-search'),locale:read('.home-topbar .locale-control .icon-button'),
    theme:read('.home-topbar .theme-control .icon-button'),login:read('.home-topbar .login-button'),nav};
})()`);
async function readUtilityMenuSpacing(control, menu) {
  const button=`${control} .icon-button`;
  await evaluate(client,`document.querySelector(${JSON.stringify(button)}).click()`);
  await visible(menu);
  const spacing=await evaluate(client, `(() => {
    const button=document.querySelector(${JSON.stringify(button)}).getBoundingClientRect();
    const panel=document.querySelector(${JSON.stringify(menu)}).getBoundingClientRect();
    const options=[...document.querySelectorAll(${JSON.stringify(`${menu} .menu-option`)})].map(option=>option.getBoundingClientRect());
    return {buttonToPanelGap:panel.top-button.bottom,optionGap:options.length>1?options[1].top-options[0].bottom:0};
  })()`);
  await evaluate(client,`document.querySelector(${JSON.stringify(button)}).click()`);
  await until(()=>evaluate(client,`!document.querySelector(${JSON.stringify(menu)})`),"关闭悬浮菜单");
  return spacing;
}
async function press(key, code, keyCode, modifiers = 0) {
  for (const type of ['keyDown','keyUp']) await client.send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode,modifiers});
}
async function pointAt(selector) {
  const point=await evaluate(client,`(() => { const el=document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({block:"nearest"});
    const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}; })()`);
  await client.send("Input.dispatchMouseEvent",{type:"mouseMoved",...point});
}
const highlightedRows = () => evaluate(client, `[...document.querySelectorAll('.global-search-result')].filter(row =>
  getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)' && getComputedStyle(row.querySelector('.global-search-result-arrow')).opacity === '1'
).map(row => [row.closest('section').querySelector('h2').textContent, row.getAttribute('href')])`);
async function tap(selector, touch) {
  const pos = await evaluate(client,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  if(touch){await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pos]});await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
  else{for(const type of ["mousePressed","mouseReleased"])await client.send("Input.dispatchMouseEvent",{type,button:"left",clickCount:1,...pos});}
}
const screenshot = async name => {const shot=await client.send("Page.captureScreenshot",{format:"png"});await writeFile(join(out,name+".png"),Buffer.from(shot.data,"base64"));};
try {
  await mkdir(runtime,{recursive:true}); await mkdir(out,{recursive:true}); server=await startIsolatedPagesDev(join(runtime,"d1"));
  const {origin}=server;
  const post=(url,body,headers={})=>fetch(origin+url,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)});
  const {token}=await (await post("/api/auth/login",{password:CRITICAL_FLOW_PASSWORD})).json();assert.ok(token);
  const auth={Authorization:`Bearer ${token}`};
  const seed=await post("/api/admin/tools",{name:"Browser tool",description:"Local navigation check",category:"Developer Tools",url:origin+"/robots.txt",demoUrl:origin+"/sitemap.xml",tags:["Browser"],image:origin+"/htools-logo.png?tool-preview=1",featured:true},auth);
  assert.equal(seed.status,201);const {tool}=await seed.json(); const detail=`/tools/${tool.id}`;
  const stats=async()=>{const r=await fetch(origin+"/api/admin/analytics/tools?days=7",{headers:auth});assert.equal(r.status,200);return r.json();};
  browser=await launchEdge(join(runtime,"edge"));({client}=await openPage(browser));
  await Promise.all([client.send("Page.enable"),client.send("Runtime.enable"),client.send("Network.enable")]);await client.send("Network.setUserAgentOverride",{userAgent:"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36"});
  client.on("Network.responseReceived",e=>{if(e.response.url.includes("/api/tool-events/")) responses.push(e.response.status);});
  let failPreview = false;
  const github = publicGitHubFixture();
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  client.on("Fetch.requestPaused", e => {
    if (github.intercept(client,e)) return;
    const u = new URL(e.request.url), allowed = u.origin === origin && !(failPreview && u.searchParams.has("tool-preview"));
    void client.send(allowed ? "Fetch.continueRequest" : "Fetch.failRequest", allowed ? {requestId:e.requestId} : {requestId:e.requestId,errorReason:"BlockedByClient"}).catch(()=>{});
  });
  await client.send("Fetch.enable",{patterns:[{urlPattern:"http*"}]});
  await client.send("Page.addScriptToEvaluateOnNewDocument",{source:`if(location.origin===${JSON.stringify(origin)}) { localStorage.setItem('htools_token',${JSON.stringify(token)}); localStorage.setItem('htools_theme',new URLSearchParams(location.search).get('theme') || localStorage.getItem('htools_theme') || 'light'); localStorage.setItem('htools_locale',new URLSearchParams(location.search).get('lang') || localStorage.getItem('htools_locale') || 'zh'); }`});
  console.log("[通过] 单个临时 Edge 和隔离 D1 已启动，不访问日常预览");
  await navigate(client,origin+"/admin/analytics/tools");await visible(".tool-analytics .admin-empty-state");
  await navigate(client,origin+"/"); await visible(".home-tool-grid .blog-card-title");
  assert.equal(await evaluate(client,"document.querySelector('.home-tool-grid .blog-card-title').getAttribute('href')"),detail);
  await tap(".search-trigger",false); await visible(".global-search-input-row input");
  assert.ok(await evaluate(client,"!!document.querySelector('.global-search-no-recent') && !document.querySelector('.global-search-result[href=\"/\"]')"),"没有已识别的公开访问时应显示真实空态，且最近访问不包含首页");
  await client.send("Input.insertText",{text:"工具"});
  await visible('.global-search-result[href="/submit"]');
  await pointAt('.global-search-result[href="/submit"]');
  await until(async()=>JSON.stringify(await highlightedRows())===JSON.stringify([["页面和功能","/submit"]]),"鼠标指向非首条结果");
  await pointAt(".global-search-input-row input");
  await until(()=>evaluate(client,"document.querySelector('.global-search-body').getAttribute('aria-busy') === 'false'"),"搜索结果更新完成");
  assert.deepEqual(await highlightedRows(),[["页面和功能","/submit"]],"鼠标移开后高亮不应跳回首条");
  assert.ok(await evaluate(client,"document.activeElement.matches('.global-search-input-row input')"),"悬停不能打断输入");
  await press("Enter","Enter",13); await until(()=>evaluate(client,"location.pathname==='/submit'"),"回车打开最后高亮的结果");
  await navigate(client,origin+"/"); await visible(".home-tool-grid .blog-card-title");
  await tap(".search-trigger",false); await visible(".global-search-input-row input");
  await evaluate(client,"document.querySelector('.global-search-input-row input').focus()");
  await client.send("Input.insertText",{text:"Browser tool"});
  await visible(`.global-search-result[href="${detail}"]`);
  await until(()=>evaluate(client,"document.querySelector('.global-search-body').getAttribute('aria-busy') === 'false'"),"工具搜索结果更新完成");
  await visible(`.global-search-result[href="${detail}"]`);
  const first = await evaluate(client, `(() => {
    const row=document.querySelector('.global-search-result[href="${detail}"]'), title=row.querySelector('strong').getBoundingClientRect(), note=row.querySelector('small').getBoundingClientRect();
    return { href:row.getAttribute('href'), singleLine:title.right<=note.left && title.top<note.bottom && note.top<title.bottom,
      preferred:getComputedStyle(row).backgroundColor!=='rgba(0, 0, 0, 0)', arrow:getComputedStyle(row.querySelector('.global-search-result-arrow')).opacity };
  })()`);
  assert.deepEqual(first,{href:detail,singleLine:true,preferred:true,arrow:"1"});
  await press("Enter","Enter",13);
  await until(()=>evaluate(client,`location.pathname===${JSON.stringify(detail)} && !!document.querySelector('.tool-detail-grid')`),"回车打开与点击一致的站内详情");
  await until(async()=>(await stats()).trend.at(-1).views===1,"搜索结果进入详情后完成浏览计数");
  console.log("[通过] 搜索空态、单行结果及回车进入站内详情");
  await navigate(client,origin+"/articles?lang=zh&theme=light");await visible(".home-topbar");
  for(const [width,height,lang] of [[1366,768,"zh"],[1920,1080,"en"],[2560,1440,"zh"],[419,790,"en"]]){
    const touch=width<921, theme=touch || width===1920 ? "dark" : "light";
    const mac=width===1920||width===2560, shortcut=mac?"⌘ K":"Ctrl K";
    await client.send("Network.setUserAgentOverride",{platform:mac?"MacIntel":"Win32",userAgent:
      "Mozilla/5.0 ("+(mac?"Macintosh; Intel Mac OS X 10_15_7":"Windows NT 10.0; Win64; x64")+") AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36"});
    failPreview = touch;
    await client.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:touch});
    await client.send("Emulation.setTouchEmulationEnabled",{enabled:touch,maxTouchPoints:1});
    const before=(await stats()).trend.at(-1);
    await navigate(client,`${origin}/tools?lang=${lang}&theme=${theme}`);await visible(".blog-grid .blog-card-title");
    const controls=await readTopbarLayout();
    const expectedTrigger=touch?[42,42,"",""]:[230,38,lang==="zh"?"快速搜索...":"Quick search...",shortcut];
    assert.deepEqual(await readSearchTrigger(),expectedTrigger,"工具库应使用公共快速搜索入口");
    if(touch){
      assert.equal(controls.search.height,42);
      assert.equal(controls.login.display,"none");
    }else{
      assert.deepEqual([controls.search.height,controls.locale.height,controls.theme.height,controls.login.height],[38,38,38,38],"搜索、语言、主题和登录按钮高度必须一致");
      assert.ok([controls.locale.top,controls.theme.top,controls.login.top].every(top=>Math.abs(top-controls.search.top)<1),"顶栏按钮必须在同一水平线");
      assert.equal(controls.login.width,38);
      assert.equal(controls.login.text,"");
      assert.ok(controls.login.ariaLabel);
      assert.match(controls.login.iconClass,/user-round/);
      assert.equal(controls.login.backgroundColor,controls.theme.backgroundColor,"登录按钮背景应与主题切换按钮一致");
      assert.equal(controls.login.color,controls.theme.color,"登录按钮图标颜色应与主题切换按钮一致");
      assert.equal(controls.login.borderColor,controls.theme.borderColor,"登录按钮边框应与主题切换按钮一致");
      assert.equal(controls.login.iconWidth,controls.theme.iconWidth,"登录按钮图标宽度应与主题切换按钮一致");
      assert.equal(controls.login.iconHeight,controls.theme.iconHeight,"登录按钮图标高度应与主题切换按钮一致");
      assert.equal(controls.nav.length,4);
      for(const link of controls.nav) assert.ok(Math.abs(link.underlineWidth-link.textWidth)<0.5,`${link.text} 的选中横线应与文字等宽`);
      const languageSpacing=await readUtilityMenuSpacing(".home-topbar .locale-control",".home-topbar .language-menu");
      const themeSpacing=await readUtilityMenuSpacing(".home-topbar .theme-control",".home-topbar .theme-menu");
      assert.equal(languageSpacing.buttonToPanelGap,4,"语言按钮到悬浮窗的间距应为 4px");
      assert.equal(themeSpacing.buttonToPanelGap,4,"主题按钮到悬浮窗的间距应为 4px");
      assert.equal(languageSpacing.optionGap,4,"语言选项之间应与后台导航按钮保持 4px 间距");
      assert.equal(themeSpacing.optionGap,4,"主题选项之间应与后台导航按钮保持 4px 间距");
    }
    assert.equal(await evaluate(client,"document.querySelector('.blog-grid .blog-card-title').getAttribute('href')"),detail);
    await tap(".blog-grid .blog-card-title",touch);
    await visible(".tool-detail-grid");assert.equal(await evaluate(client,"location.pathname"),detail);
    await visible(".home-topbar .topbar-search");
    assert.deepEqual(await readSearchTrigger(),expectedTrigger,"工具详情与工具库的搜索入口应一致");
    assert.equal(await evaluate(client,"getComputedStyle(document.querySelector('.search-trigger-shortcut')).borderTopWidth"),"1px");
    if(touch||width===2560) await tap(".topbar-search",touch);
    else await press("k","KeyK",75,mac?4:2);
    await visible(".global-search-input-row input");
    const palette = await evaluate(client, `(() => {
      const panel=document.querySelector('.global-search-panel'), groups=[...panel.querySelectorAll('.global-search-section')];
      const recent=[...groups[0].querySelectorAll('a')].map(a=>a.getAttribute('href'));
      const recentNotes=Object.fromEntries([...groups[0].querySelectorAll('a')].map(a=>[a.getAttribute('href'),a.querySelector('small')?.textContent??'']));
      return { sections:groups.map(g=>g.querySelector('h2').textContent), recent,
        recentNotes,
        adminIcon:panel.querySelector('.global-search-result[href="/admin"] svg')?.getAttribute('class')??'',
        hrefs:groups.flatMap(g=>[...g.querySelectorAll('a')].map(a=>a.getAttribute('href'))),
        esc:panel.querySelector('.global-search-close').textContent.trim(),
        keys:[...panel.querySelectorAll('kbd')].map(el=>el.textContent.trim()),
        hints:[...panel.querySelectorAll('.global-search-hints kbd')].map(el=>el.textContent.trim()),
        hintsVisible:!!panel.querySelector('.global-search-hints') && getComputedStyle(panel.querySelector('.global-search-hints')).display !== 'none',
        footer:!!panel.querySelector('footer'), overflow:panel.scrollWidth-panel.clientWidth };
    })()`);
    assert.deepEqual(palette.sections,lang==="zh"?["最近访问","搜索提示"]:["Recently visited","Search suggestions"]);
    assert.ok(palette.recent.includes("/tools") && palette.recent.every(href=>!/[?#]/.test(href) && !href.startsWith("/admin")));
    assert.ok(palette.recentNotes["/tools"],"最近访问中的快捷入口应保留简介");
    if(width===1366) assert.ok(palette.recentNotes["/articles"],"最近访问中的文章应保留简介");
    assert.match(palette.adminIcon,/log-in/,"后台入口应与登录按钮使用同一图标");
    assert.equal(new Set(palette.hrefs).size,palette.hrefs.length,"最近访问与搜索提示不得重复展示同一链接");
    assert.equal(palette.esc,"Esc");assert.deepEqual(palette.keys,["Esc","↑","↓","↵","Esc"]);
    assert.deepEqual(palette.hints,["↑","↓","↵","Esc"],"键盘提示条应展示方向键导航、回车选择与 Esc 关闭");
    assert.equal(palette.hintsVisible,!touch,"键盘提示条只在桌面端显示");
    assert.ok(!palette.footer && palette.overflow<=1);
    const firstHighlight=await highlightedRows();
    await press("ArrowDown","ArrowDown",40);
    await until(async()=>JSON.stringify(await highlightedRows())!==JSON.stringify(firstHighlight),"方向键下移高亮项");
    await press("ArrowUp","ArrowUp",38);
    await until(async()=>JSON.stringify(await highlightedRows())===JSON.stringify(firstHighlight),"方向键上移回到首项");
    if(width===1366) await screenshot("search-recent-descriptions-1366");
    if(width===1366){
      await pointAt('.global-search-section:last-child a[href="/about"]');await pointAt(".global-search-input-row input");
      assert.deepEqual(await highlightedRows(),[["搜索提示","/about"]],"鼠标切换后只能高亮实际指向的那一行");
    }
    const query=lang==="zh"?"关于":"About";
    await client.send("Input.insertText",{text:query});
    await until(()=>evaluate(client,`document.querySelector('.global-search-input-row input').value===${JSON.stringify(query)}`),"搜索词写入输入框");
    await visible('.global-search-result[href="/about"]');
    await until(()=>evaluate(client,"document.querySelector('.global-search-body').getAttribute('aria-busy') === 'false'"),"搜索结果更新完成");
    const queriedPalette=await evaluate(client, `(() => {
      const groups=[...document.querySelectorAll('.global-search-section')];
      const hrefs=groups.flatMap(g=>[...g.querySelectorAll('a')].map(a=>a.getAttribute('href')));
      return {sections:groups.map(g=>g.querySelector('h2').textContent),hrefs};
    })()`);
    assert.ok(!queriedPalette.sections.includes(lang==="zh"?"最近访问":"Recently visited"),"输入搜索词后不应显示最近访问");
    assert.equal(new Set(queriedPalette.hrefs).size,queriedPalette.hrefs.length,"搜索状态下同一链接也只能出现一次");
    if(width===1366) await screenshot("search-results-without-recent-1366");
    if(touch) await tap(".global-search-close",true); else await press("Escape","Escape",27);
    await until(()=>evaluate(client,"!document.querySelector('.global-search-overlay')"),"关闭搜索弹窗");
    assert.equal(await evaluate(client,"Boolean(document.querySelector('#tab-readme,.tool-detail-mark img'))"),false,"普通工具不能加载仓库文档或 GitHub 头像");
    await until(async()=>(await stats()).trend.at(-1).views===before.views+1,"当前详情访问入库");
    const info = await evaluate(client, `(() => {
      const sel=s=>document.querySelector(s), rect=s=>sel(s).getBoundingClientRect();
      const frame=rect('.tool-detail-hero .tool-detail-frame'), grid=rect('.tool-detail-grid');
      const resource=rect('.tool-detail-resources'), aside=rect('.tool-detail-side'), root=sel('.tool-detail-wrap');
      return { overflow:root.scrollWidth-root.clientWidth, stacked:aside.y>=resource.bottom-1,
        aligned:Math.abs(frame.left-grid.left)<1 && Math.abs(frame.right-grid.right)<1,
        actionsFit:[...sel('.tool-detail-actions').children].every(e=>e.getBoundingClientRect().right<=frame.right+1),
        title:sel('h1').textContent,theme:document.documentElement.dataset.theme,
        canonical:sel('link[rel="canonical"]').href,structured:JSON.parse(sel('script[type="application/ld+json"]').textContent)['@type'] };
    })()`);
    assert.ok(info.overflow<=1 && info.aligned && info.actionsFit);assert.equal(info.stacked,touch);
    assert.equal(info.title,tool.name);assert.equal(info.theme,theme);assert.equal(info.canonical,origin+detail);assert.equal(info.structured,"SoftwareApplication");
    if (failPreview) {
      await evaluate(client,"document.querySelector('.tool-detail-resources').scrollIntoView({behavior:'instant'})");
      await until(()=>evaluate(client,"!document.querySelector('.tool-detail-media') && document.querySelectorAll('.tool-resource-row').length===2"),"预览图片不可用时仍能使用全部资源");
      await evaluate(client,"scrollTo({top:0,behavior:'instant'})");
    }
    await screenshot(`detail-${width}`);
    // 验证正确的分享地址，不写用户系统剪贴板，也不应计入外链点击。
    await evaluate(client,"Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedToolLink=text}}})");
    await tap(".tool-detail-copy",touch);
    await until(()=>evaluate(client,`window.__copiedToolLink===${JSON.stringify(origin+detail)} && !!document.querySelector('.global-toast.is-success')`),"复制详情永久链接");
    const target=touch ? '.tool-resource-row' : '.tool-detail-actions a';
    assert.equal(await evaluate(client,`document.querySelector(${JSON.stringify(target)}).href`),origin+"/robots.txt");
    await evaluate(client,`document.querySelector(${JSON.stringify(target)}).addEventListener('click',e=>e.preventDefault(),{once:true})`);
    await tap(target,touch);await until(async()=>(await stats()).trend.at(-1).official===before.official+1,"一次点击只计一次，复制不计数");
    await tap(".tool-detail-back",touch);await visible(".blog-grid .blog-card-title");
    await navigate(client,origin+"/admin/analytics/tools");await visible(".analytics-table a");
    for(const days of [30,90,7]){
      await tap(`.analytics-period-toggle button[data-days="${days}"]`,touch);
      await until(()=>evaluate(client,`document.querySelectorAll('details.analytics-card tbody tr').length===${days} && !document.querySelector('.analytics-content[aria-busy="true"]')`),`统计周期 ${days}`);
    }
    await tap(".analytics-refresh",touch);await until(()=>evaluate(client,"!document.querySelector('.analytics-refresh').disabled"),"刷新完成");
    assert.ok(await evaluate(client,"/北京时间|Beijing time/i.test(document.querySelector('.analytics-note').textContent)"));
    const layout=await evaluate(client,"(()=>{const g=document.querySelector('.analytics-metrics'),r=g.getBoundingClientRect();return {columns:getComputedStyle(g).gridTemplateColumns.split(' ').length,right:r.right,width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth}})()");
    assert.equal(layout.columns,touch?2:4);assert.ok(layout.right<=layout.width+1&&layout.overflow<=1);await screenshot(`analytics-${width}`);
    results.push({width,height,lang,detail:info,analytics:layout});console.log(`[通过] ${width}×${height} ${lang}：工具卡、详情、真实计数、三档周期及刷新`);
  }
  if(!process.argv.includes("--skip-github")) results.push(await checkPublicGitHub({client,origin,post,auth,state:github.state,tap,visible,until,screenshot}));
  assert.ok(responses.length>=8 && responses.every(status=>status===204));
} catch(error){console.error(error);process.exitCode=1;} finally {
  try {client?.close();await closeBrowser(browser);} finally {try {await stopIsolatedPagesDev(server?.child);} finally {try {await safeRemove(base,runtime);} catch {}}}
  await writeFile(join(out,"report.json"),JSON.stringify({passed:!process.exitCode,results,responses},null,2));console.log("报告：",out);
}
