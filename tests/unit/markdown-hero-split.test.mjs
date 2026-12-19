import assert from "node:assert/strict";
import { test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const stub = (body) => `data:text/javascript,${encodeURIComponent(body)}`;
const i18nStub = stub(`
  const make = (p) => ({
    nav: { tools: p + "工具", articles: p + "文章" },
    actions: { submitTool: p + "提交" },
    admin: {
      turnstileRequired: p + "需要验证",
      turnstileServerFailed: p + "验证服务不可用"
    },
    errors: {
      requestFailed: p + "请求失败",
      networkError: p + "网络连接失败",
      unauthorized: p + "未授权",
      forbidden: p + "禁止访问",
      notFound: p + "未找到",
      conflict: p + "冲突",
      rateLimited: p + "请求过多",
      invalidRequest: p + "请求无效",
      serverError: p + "服务器错误",
      databaseUpgradeRequired: p + "数据库需要升级"
    },
    home: {
      footerDescription: p + "页脚描述",
      footerProduct: p + "产品",
      footerSupport: p + "支持",
      footerOther: p + "其他",
      footerMore: p + "更多",
      email: p + "邮件",
      countdown: p + "主页",
      blog: p + "博客",
      about: p + "关于",
      privacy: p + "隐私",
      terms: p + "条款",
      titleTop: p + "上",
      titleBottom: p + "下",
      description: p + "描述"
    }
  });
  export const translations = { zh: make("ZH"), en: make("EN") };
`);
const compiledSiteHelpers = await compileTypescriptModule(
  new URL("../../src/site-helpers.ts", import.meta.url),
  {
    importReplacements: {
      "./article-helpers": stub(
        `export function isChineseLocaleText(t) { return t.nav.tools.startsWith("ZH"); }`
      ),
      "./i18n": i18nStub,
      "./legal-content": stub(
        `export function getDefaultLegalMarkdown(kind, locale, siteName) {` +
          ` return "# " + kind + "/" + locale + "/" + siteName; }`
      ),
      "./site-logo-fallback": stub(
        `export const SITE_LOGO_FALLBACK_DATA_URL = "data:image/png;base64,builtin-logo-fixture";`
      )
    }
  }
);
const { splitMarkdownHero } = await import(`${compiledSiteHelpers.url.href}?markdown-hero-split=1`);

test("splits a leading h1 as the hero title and keeps the rest as body", () => {
  const result = splitMarkdownHero("# 关于我\n\n大家好，我是周润发。\n\n## 小节\n\n正文");
  assert.equal(result.title, "关于我");
  assert.equal(result.body, "大家好，我是周润发。\n\n## 小节\n\n正文");
});

test("strips simple markdown formatting from the hero title", () => {
  const result = splitMarkdownHero("# **隐私政策** [v2](https://example.com)\n\n说明");
  assert.equal(result.title, "隐私政策 v2");
  assert.equal(result.body, "说明");
});

test("handles CRLF line endings and leading blank lines", () => {
  const result = splitMarkdownHero("\r\n\r\n# 服务条款\r\n\r\n第一段");
  assert.equal(result.title, "服务条款");
  assert.equal(result.body, "第一段");
});

test("falls back to an empty title when content has no leading h1", () => {
  const result = splitMarkdownHero("## 小节\n\n正文内容");
  assert.equal(result.title, "");
  assert.equal(result.body, "## 小节\n\n正文内容");
});

test("returns empty body when the markdown only contains a heading", () => {
  const result = splitMarkdownHero("# 只有标题");
  assert.equal(result.title, "只有标题");
  assert.equal(result.body, "");
});
