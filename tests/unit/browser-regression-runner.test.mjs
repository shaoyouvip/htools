import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";
import {
  REGRESSION_VIEWPORTS,
  createEdgeEnvironment,
  isSafeChildPath,
  parseCliArgs,
  terminateProcessTree
} from "../../scripts/browser-regression.mjs";
import { readFile } from "node:fs/promises";

test("启动 Edge 时去掉 Windows 兼容层变量，其余环境变量原样保留", () => {
  const env = {
    __COMPAT_LAYER: "DetectorsAppHealth",
    __compat_layer: "RunAsInvoker",
    PATH: "C:\\Windows",
    LOCALAPPDATA: "C:\\Users\\test\\AppData\\Local",
    EDGE_PATH: "C:\\Edge\\msedge.exe"
  };
  assert.deepEqual(createEdgeEnvironment(env), {
    PATH: "C:\\Windows",
    LOCALAPPDATA: "C:\\Users\\test\\AppData\\Local",
    EDGE_PATH: "C:\\Edge\\msedge.exe"
  });
  assert.equal(env.__COMPAT_LAYER, "DetectorsAppHealth", "不能改动调用方传入的环境对象");
});

test("所有 Edge 启动都经过兼容层清理", async () => {
  const source = await readFile(
    new URL("../../scripts/browser-regression.mjs", import.meta.url),
    "utf8"
  );
  const launch = source.slice(source.indexOf("export async function launchEdge"));
  assert.match(launch.slice(0, launch.indexOf("\n}\n")), /env: createEdgeEnvironment\(\)/);
  assert.equal((source.match(/spawn\(executable,/g) ?? []).length, 1);
});

test("Edge 启动失败与关闭都按进程树结束浏览器进程", async () => {
  const source = await readFile(
    new URL("../../scripts/browser-regression.mjs", import.meta.url),
    "utf8"
  );
  const launch = source.slice(source.indexOf("export async function launchEdge"));
  const launchBody = launch.slice(0, launch.indexOf("\n}\n"));
  assert.match(launchBody, /await terminateProcessTree\(child\)/);
  assert.match(source, /export async function terminateProcessTree\(child\)/);
  assert.match(source, /\["\/PID", String\(child\.pid\), "\/T", "\/F"\]/);
  assert.doesNotMatch(launchBody, /\bchild\.kill\(\)/);
});

test("terminateProcessTree 能结束仍在运行的子进程且忽略已退出进程", async () => {
  await terminateProcessTree({ exitCode: 0 });

  const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], {
    stdio: "ignore",
    windowsHide: true
  });
  await new Promise((resolveSpawn, rejectSpawn) => {
    child.once("spawn", resolveSpawn);
    child.once("error", rejectSpawn);
  });
  const exited = new Promise((resolveExit) => child.once("exit", resolveExit));
  let timer;
  try {
    await terminateProcessTree(child);
    await Promise.race([
      exited,
      new Promise((_, rejectExit) => {
        timer = setTimeout(() => rejectExit(new Error("子进程未被结束")), 5000);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
  assert.ok(child.exitCode !== null || child.signalCode !== null);
});

test("browser regression keeps the four project viewport contracts", () => {
  assert.deepEqual(
    REGRESSION_VIEWPORTS.map(({ width, height }) => `${width}x${height}`),
    ["2560x1440", "1920x1080", "1366x768", "419x790"]
  );
});

test("browser regression defaults to the full local preview scope", () => {
  const options = parseCliArgs([]);
  assert.equal(options.command, "run");
  assert.equal(options.scope, "full");
  assert.equal(options.origin, "http://127.0.0.1:8788");
  assert.equal(Object.hasOwn(options, "maxTmpMb"), false);
  assert.ok(options.routes.some((route) => route.path === "/admin/settings/services"));
});

test("browser regression accepts explicit smoke routes without weakening path safety", () => {
  const options = parseCliArgs([
    "run",
    "--scope=smoke",
    "--routes=/,/admin/tools",
    "--no-screenshots"
  ]);
  assert.deepEqual(
    options.routes.map((route) => [route.path, route.admin]),
    [["/", false], ["/admin/tools", true]]
  );
  assert.equal(options.screenshots, false);
  assert.equal(isSafeChildPath("C:/repo/tmp", "C:/repo/tmp/run/profile"), true);
  assert.equal(isSafeChildPath("C:/repo/tmp", "C:/repo/README.md"), false);
  assert.equal(isSafeChildPath("C:/repo/tmp", "C:/repo/tmp"), false);
});

test("browser regression exposes isolated critical interaction flows", async () => {
  const options = parseCliArgs(["flows", "--no-screenshots"]);
  assert.equal(options.command, "flows");
  assert.equal(options.screenshots, false);

  const source = await readFile(
    new URL("../../scripts/browser-regression.mjs", import.meta.url),
    "utf8"
  );
  assert.match(source, /startIsolatedPagesDev\(persistPath\)/);
  assert.match(source, /"AI=browser-regression-ai"/);
  assert.doesNotMatch(source, /"--ai"/);
  assert.match(source, /seedCriticalFlowData\(server\.origin\)/);
  assert.match(source, /inspectMobileEnglishFieldAssistants/);
  assert.match(source, /inspectAdminIdentityCard/);
  assert.match(source, /inspectMobileAdminCard/);
  assert.match(source, /后台管理员卡片点击边界与侧栏状态/);
  assert.match(source, /前台手机管理员卡片点击边界/);
  assert.match(source, /checkDateTimeInput/);
  assert.match(source, /"六周月份输入"/);
  assert.match(source, /Tab 进入小时选择/);
  assert.match(source, /"Tab 离开日期面板"/);
  assert.match(source, /checkCompactDateTimeInput/);
  assert.match(source, /矮屏日期面板全高模式/);
  assert.match(source, /矮屏分钟 58 的中心点仍无法点击/);
  assert.match(source, /"矮屏时间选择面板"/);
  assert.match(source, /preserveArticlePublishedSeconds/);
  assert.match(source, /"文章未改发布时间保留秒"/);
  assert.match(source, /inspectAboutHistoryBadges/);
  assert.match(source, /"关于历史版本不重复标记最新"/);
  assert.match(source, /clearToolCreatedAt/);
  assert.match(source, /"清空工具收录时间"/);
  assert.match(source, /inspectFieldAssistFocusContract/);
  assert.match(source, /"字段辅助控件焦点统一"/);
  assert.match(source, /订阅内容保存推送草稿/);
  assert.match(source, /推送结果不确定确认重试/);
  assert.match(source, /await safeRemove\(runtimeRoot, runPath\)/);
});

test("browser regression rejects unsafe or ambiguous command options", () => {
  assert.throws(() => parseCliArgs(["--scope=other"]), /不支持的回归范围/);
  assert.throws(() => parseCliArgs(["--max-tmp-mb=20"]), /不支持的参数/);
  assert.throws(() => parseCliArgs(["--unknown"]), /不支持的参数/);
});

test("browser regression distinguishes the login shell from password settings", async () => {
  const source = await readFile(
    new URL("../../scripts/browser-regression.mjs", import.meta.url),
    "utf8"
  );
  assert.match(source, /\.auth-shell \.auth-form, \.auth-shell \.auth-card/);
  assert.doesNotMatch(source, /querySelectorAll\('input\[type="password"\]'\)/);
});

test("浏览器回归遍历公共通知队列并匹配同一条可见通知", async () => {
  const source = await readFile(new URL("../../scripts/browser-regression.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\.admin-status|querySelector\(["']\.global-toast["']\)/);
  const start = source.indexOf("const findToast =");
  const end = source.indexOf("const waitFor =", start);
  assert.ok(start >= 0 && end > start);
  const previousSuccess = { textContent: "保存成功", visible: true };
  const hiddenError = { textContent: "请求超时", visible: false };
  const currentError = { textContent: "请求超时，请稍后重试。", visible: true };
  const document = {
    querySelectorAll(selector) {
      assert.equal(selector, ".global-toast");
      return [previousSuccess, hiddenError, currentError];
    }
  };
  const findToast = new Function("document", "visible", "text", `${source.slice(start, end)}; return findToast;`)(
    document,
    (element) => element.visible,
    (element) => element.textContent
  );
  assert.equal(findToast("请求超时"), currentError);
  assert.equal(findToast("请求超时", "重试"), currentError);
  assert.equal(findToast("保存成功", "请求超时"), undefined);
  assert.equal(findToast("不存在的提示"), undefined);
});
