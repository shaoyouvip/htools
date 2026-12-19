import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?url-protocol=shared`);
const compiledProxy = await compileTypescriptModule(
  new URL("../../src/proxy.ts", import.meta.url)
);
const proxy = await import(`${compiledProxy.url.href}?url-protocol=proxy`);
const compiledBackup = await compileTypescriptModule(
  new URL("../../functions/api/admin/backup.ts", import.meta.url),
  {
    importReplacements: { "../../_shared": compiledShared.url.href },
    transformSource: (source) => `${source}\nexport { normalizeBackupPayload };`
  }
);
const backup = await import(`${compiledBackup.url.href}?url-protocol=backup`);

after(async () => {
  await Promise.all([
    compiledShared.cleanup(),
    compiledProxy.cleanup(),
    compiledBackup.cleanup()
  ]);
});

const unsafeUrls = [
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "ftp://example.com/file",
  "https://user:pass@example.com/"
];

test("validateToolPayload only accepts http(s) URLs for url, image, and demoUrl", () => {
  const base = {
    name: "Demo",
    description: "Demo tool",
    url: "https://example.com/",
    category: "Dev"
  };

  const valid = shared.validateToolPayload({
    ...base,
    url: "http://example.com/",
    image: "https://cdn.example.com/cover.png",
    demoUrl: "https://demo.example.com/app"
  });
  assert.equal(valid.url, "http://example.com/");
  assert.equal(valid.image, "https://cdn.example.com/cover.png");
  assert.equal(valid.demoUrl, "https://demo.example.com/app");

  for (const value of unsafeUrls) {
    assert.throws(
      () => shared.validateToolPayload({ ...base, url: value }),
      (error) => error instanceof shared.InvalidRequestError && error.message === "url must be a valid URL.",
      value
    );
    assert.throws(
      () => shared.validateToolPayload({ ...base, image: value }),
      (error) => error instanceof shared.InvalidRequestError && error.message === "image must be a valid URL.",
      value
    );
    assert.throws(
      () => shared.validateToolPayload({ ...base, demoUrl: value }),
      (error) => error instanceof shared.InvalidRequestError && error.message === "demoUrl must be a valid URL.",
      value
    );
  }
});

test("validateArticlePayload rejects unsafe and credentialed coverImage URLs", () => {
  const base = {
    title: "Article",
    summary: "Summary",
    content: "Body",
    category: "News"
  };

  assert.equal(
    shared.validateArticlePayload({ ...base, coverImage: "https://cdn.example.com/cover.png" }).coverImage,
    "https://cdn.example.com/cover.png"
  );

  for (const value of unsafeUrls) {
    assert.throws(
      () => shared.validateArticlePayload({ ...base, coverImage: value }),
      (error) =>
        error instanceof shared.InvalidRequestError &&
        error.message === "coverImage must be a valid URL.",
      value
    );
  }
});

test("feed parsing drops non-http(s) site, item, and cover image URLs", async (context) => {
  const feed = `<?xml version="1.0"?><rss><channel><title>Unsafe</title><link>javascript:alert(1)</link><item><guid>unsafe-1</guid><title>Unsafe item</title><link>javascript:alert(1)</link><description>Body</description><enclosure url="data:image/svg+xml,bad" type="image/png"/></item></channel></rss>`;
  context.mock.method(globalThis, "fetch", async () =>
    new Response(feed, { headers: { "content-type": "application/rss+xml" } })
  );

  const parsed = await shared.fetchFeedPreview("https://example.com/feed.xml");

  assert.equal(parsed.siteUrl, "https://example.com");
  assert.equal(parsed.items[0].url, "https://example.com/feed.xml");
  assert.equal(parsed.items[0].coverImage, "");
});

function backupPayload() {
  const stamp = "2026-01-01T00:00:00.000Z";
  return {
    source: "htools-backup",
    version: "4",
    data: {
      tools: [{
        id: "tool-1",
        name: "Tool",
        description: "",
        url: "https://example.com/tool",
        demo_url: "https://demo.example.com",
        image: "https://cdn.example.com/tool.png",
        category: "Dev",
        tags: "[]",
        github_language: "",
        github_license: "",
        featured: 0,
        created_at: stamp,
        updated_at: stamp
      }],
      articles: [{
        id: "article-1",
        slug: "article-1",
        title: "Article",
        summary: "",
        content: "",
        cover_image: "https://cdn.example.com/cover.png",
        category: "Dev",
        tags: "[]",
        published: 1,
        created_at: stamp,
        updated_at: stamp,
        published_at: stamp,
        content_item_id: "item-1"
      }],
      contentSources: [{
        id: "source-1",
        title: "Source",
        url: "https://example.com/feed.xml",
        site_url: "https://example.com",
        description: "",
        category: "Dev",
        tags: "[]",
        enabled: 1,
        created_at: stamp,
        updated_at: stamp,
        last_synced_at: null
      }],
      contentItems: [{
        id: "item-1",
        source_id: "source-1",
        external_id: "external-1",
        title: "Item",
        summary: "",
        content: "",
        url: "https://example.com/item",
        author: "",
        cover_image: "https://cdn.example.com/item.png",
        category: "Dev",
        tags: "[]",
        published_at: stamp,
        synced_at: stamp,
        created_at: stamp,
        updated_at: stamp,
        article_id: "article-1"
      }],
      telegramMessages: [],
      settings: []
    }
  };
}

test("backup restore rejects unsafe required and optional URLs with BACKUP_DATA_INVALID errors", () => {
  const normalized = backup.normalizeBackupPayload(backupPayload());
  assert.equal(normalized.tools[0].url, "https://example.com/tool");
  assert.equal(normalized.articles[0].cover_image, "https://cdn.example.com/cover.png");
  assert.equal(normalized.contentSources[0].url, "https://example.com/feed.xml");
  assert.equal(normalized.contentItems[0].url, "https://example.com/item");

  const cases = [
    ["tools[0].url", "tool", "tool-1", (data) => { data.tools[0].url = "javascript:alert(1)"; }],
    ["tools[0].demo_url", "tool", "tool-1", (data) => { data.tools[0].demo_url = "javascript:alert(1)"; }],
    ["tools[0].image", "tool", "tool-1", (data) => { data.tools[0].image = "data:image/svg+xml,bad"; }],
    ["articles[0].cover_image", "article", "article-1", (data) => { data.articles[0].cover_image = "javascript:alert(1)"; }],
    ["contentSources[0].url", "content source", "source-1", (data) => { data.contentSources[0].url = "data:text/html,x"; }],
    ["contentSources[0].url", "content source", "source-1", (data) => { data.contentSources[0].url = "https://user:pass@example.com/feed.xml"; }],
    ["contentSources[0].site_url", "content source", "source-1", (data) => { data.contentSources[0].site_url = "javascript:alert(1)"; }],
    ["contentItems[0].url", "content item", "item-1", (data) => { data.contentItems[0].url = "https://user:pass@example.com/item"; }],
    ["contentItems[0].cover_image", "content item", "item-1", (data) => { data.contentItems[0].cover_image = "javascript:alert(1)"; }]
  ];

  for (const [path, resource, recordId, mutate] of cases) {
    const payload = backupPayload();
    mutate(payload.data);
    assert.throws(
      () => backup.normalizeBackupPayload(payload),
      (error) =>
        error?.name === "BackupDataError" &&
        error.resource === resource &&
        error.recordId === recordId &&
        new RegExp(`${path.replace(/[[\].]/g, "\\$&")} must be a valid http\\(s\\) URL`).test(error.message),
      path
    );
  }

  const emptyOptional = backupPayload();
  emptyOptional.data.tools[0].demo_url = "";
  emptyOptional.data.tools[0].image = null;
  emptyOptional.data.articles[0].cover_image = "";
  emptyOptional.data.contentSources[0].site_url = "";
  emptyOptional.data.contentItems[0].cover_image = "";
  const result = backup.normalizeBackupPayload(emptyOptional);
  assert.equal(result.tools[0].demo_url, "");
  assert.equal(result.tools[0].image, "");
  assert.equal(result.articles[0].cover_image, "");
  assert.equal(result.contentSources[0].site_url, "");
  assert.equal(result.contentItems[0].cover_image, "");

  const blankOptional = backupPayload();
  blankOptional.data.tools[0].demo_url = "   ";
  blankOptional.data.tools[0].image = "\t\n";
  blankOptional.data.articles[0].cover_image = "  ";
  blankOptional.data.contentSources[0].site_url = "\n ";
  blankOptional.data.contentItems[0].cover_image = " \t ";
  const blankResult = backup.normalizeBackupPayload(blankOptional);
  assert.equal(blankResult.tools[0].demo_url, "");
  assert.equal(blankResult.tools[0].image, "");
  assert.equal(blankResult.articles[0].cover_image, "");
  assert.equal(blankResult.contentSources[0].site_url, "");
  assert.equal(blankResult.contentItems[0].cover_image, "");

  const rssHub = backupPayload();
  rssHub.data.contentSources[0].url = "rsshub://github/issue/1";
  assert.equal(
    backup.normalizeBackupPayload(rssHub).contentSources[0].url,
    "rsshub://github/issue/1"
  );
});

test("toSafeExternalHref only allows http(s) links without embedded credentials", () => {
  assert.equal(proxy.toSafeExternalHref("https://example.com/path"), "https://example.com/path");
  assert.equal(proxy.toSafeExternalHref("  http://example.com/  "), "http://example.com/");

  for (const value of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "vbscript:msgbox(1)",
    "mailto:someone@example.com",
    "//example.com/path",
    "/relative/path",
    "not a url",
    "https://user:pass@example.com/",
    ""
  ]) {
    assert.equal(proxy.toSafeExternalHref(value), "", value);
  }
});

test("toSafeHref keeps relative and contact links while blocking dangerous schemes", () => {
  assert.equal(proxy.toSafeHref("https://example.com/path"), "https://example.com/path");
  assert.equal(proxy.toSafeHref("  http://example.com/  "), "http://example.com/");
  assert.equal(proxy.toSafeHref("/relative/path"), "/relative/path");
  assert.equal(proxy.toSafeHref("#section"), "#section");
  assert.equal(proxy.toSafeHref("?page=2"), "?page=2");
  assert.equal(proxy.toSafeHref("./docs"), "./docs");
  assert.equal(proxy.toSafeHref("../docs"), "../docs");
  assert.equal(proxy.toSafeHref("mailto:someone@example.com"), "mailto:someone@example.com");
  assert.equal(proxy.toSafeHref("tel:+8613800000000"), "tel:+8613800000000");
  assert.equal(proxy.toSafeHref("//example.com/path"), "https://example.com/path");

  for (const value of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,x",
    "vbscript:msgbox(1)",
    "https://user:pass@example.com/",
    "java\tscript:alert(1)",
    "mailto:someone@example.com\ncc:other@example.com",
    "",
    "   "
  ]) {
    assert.equal(proxy.toSafeHref(value), "", JSON.stringify(value));
  }
});

test("admin external links and window.open use the shared safe href helper", async () => {
  const [toolCard, adminSource] = await Promise.all([
    readFile(new URL("../../src/components/admin-cards/AdminToolCard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/AdminApp.tsx", import.meta.url), "utf8")
  ]);

  assert.match(toolCard, /const toolHref = toSafeExternalHref\(proxifyUrl\(tool\.url, proxySettings\)\);/);
  assert.match(toolCard, /\{toolHref \? \([\s\S]*?<a[\s\S]*?href=\{toolHref\}/);
  assert.match(toolCard, /<span className="admin-tool-link-text">\{tool\.url\}<\/span>/);

  assert.match(adminSource, /const originalHref = toSafeExternalHref\(proxifyUrl\(item\.url, proxySettings\)\);/);
  assert.match(adminSource, /disabled: !originalHref/);
  assert.match(adminSource, /if \(!originalHref\) return;\s*window\.open\(originalHref, "_blank", "noopener,noreferrer"\);/);
  assert.match(adminSource, /const relatedToolHref = toSafeExternalHref\([\s\S]*?proxifyUrl\(relatedToolUrl, proxySettings\)[\s\S]*?\);/);
  assert.match(adminSource, /const resultHref = toSafeExternalHref\([\s\S]*?proxifyUrl\(result\.url, proxySettings\)[\s\S]*?\);/);
  assert.match(adminSource, /\{showToolUrl && relatedToolHref \?/);
  assert.match(adminSource, /\{result\.url && resultHref \?/);
});

test("public footer, markdown product links, and update links use the shared safe href helper", async () => {
  const [appSource, markdownSource, updateSource] = await Promise.all([
    readFile(new URL("../../src/App.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/components/MarkdownContent.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/components/AdminAppUpdateButton.tsx", import.meta.url), "utf8")
  ]);

  assert.equal(
    (appSource.match(/toSafeExternalHref\(proxifyUrl\(link\.href, proxySettings\)\)/g) ?? []).length,
    2
  );
  assert.match(appSource, /const sponsorHref = footerSettings\.sponsorUrl[\s\S]*?toSafeHref\(proxifyUrl\(footerSettings\.sponsorUrl, proxySettings\)\)/);
  assert.match(appSource, /const authorHref = toSafeHref\([\s\S]*?proxifyUrl\(footerSettings\.authorUrl, proxySettings\)[\s\S]*?\);/);
  assert.match(appSource, /const href = isExternal\s*\?\s*toSafeExternalHref\(proxifyUrl\(link\.href, proxySettings\)\)\s*:\s*toSafeHref\(link\.href\);/);
  assert.match(markdownSource, /href: toSafeHref\(proxifyUrl\(link\.href, proxySettings\)\)/);
  assert.match(markdownSource, /toSafeHref\(proxifyUrl\(originalLink\.href, proxySettings\)\)/);
  assert.match(updateSource, /const latestReleaseUrl = toSafeExternalHref\(proxifyUrl\(/);
  assert.match(updateSource, /href=\{toSafeExternalHref\(proxifyUrl\(release\.url, proxySettings\)\)\}/);
});
