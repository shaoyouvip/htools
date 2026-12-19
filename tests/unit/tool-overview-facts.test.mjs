import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const build = await compileTypescriptModule(new URL("../../shared/tool-detail.ts", import.meta.url));
const { TOOL_LIST_SECTION_ID, toolCategoryListPath, toolOverviewFacts } = await import(build.url.href);
after(() => build.cleanup());

const labels = {
  name: "Name",
  summary: "Summary",
  category: "Category",
  tags: "Tags",
  stars: "Stars",
  forks: "Forks",
  language: "Language",
  license: "License",
  lastCommit: "Last commit",
  created: "Created",
  updated: "Updated"
};

const keys = [
  "name",
  "description",
  "category",
  "tags",
  "stars",
  "forks",
  "language",
  "license",
  "lastCommit",
  "created",
  "updated"
];

test("项目概述资料覆盖名称、简介、分类标签、统计和收录时间", () => {
  const facts = toolOverviewFacts(
    {
      name: "Demo project",
      description: "Project description",
      tags: ["tool", "test"]
    },
    labels,
    {
      categoryLabel: "Developer tools",
      categoryHref: "/tools/category/Developer%20tools",
      stars: "1,234",
      forks: "56",
      language: "TypeScript",
      license: "MIT",
      lastCommit: "2026-12-13",
      created: "2026-01-01 08:00",
      updated: "2026-12-13 09:30"
    }
  );
  const byKey = Object.fromEntries(facts.map((fact) => [fact.key, fact]));

  assert.deepEqual(facts.map((fact) => fact.key), keys);
  assert.equal(byKey.name.value, "Demo project");
  assert.equal(byKey.name.wide, true);
  assert.equal(byKey.description.value, "Project description");
  assert.equal(byKey.category.value, "Developer tools");
  assert.equal(byKey.category.href, "/tools/category/Developer%20tools");
  assert.equal(byKey.tags.value, "tool · test");
  assert.equal(byKey.stars.value, "1,234");
  assert.equal(byKey.forks.value, "56");
  assert.equal(byKey.language.value, "TypeScript");
  assert.equal(byKey.license.value, "MIT");
  assert.equal(byKey.lastCommit.value, "2026-12-13");
  assert.equal(byKey.created.value, "2026-01-01 08:00");
  assert.equal(byKey.updated.value, "2026-12-13 09:30");
});

test("没有值的项目资料字段整行省略，不再显示横线占位", () => {
  const facts = toolOverviewFacts(
    { name: "Website only", description: "", tags: [] },
    labels,
    {
      categoryLabel: "",
      categoryHref: "/tools",
      stars: "",
      forks: "",
      language: "",
      license: "",
      lastCommit: "",
      created: "",
      updated: ""
    }
  );
  const byKey = Object.fromEntries(facts.map((fact) => [fact.key, fact]));

  assert.deepEqual(facts.map((fact) => fact.key), ["name"]);
  assert.equal(byKey.name.value, "Website only");
  assert.equal(byKey.description, undefined);
  assert.equal(byKey.category, undefined);
  assert.equal(byKey.tags, undefined);
  assert.equal(byKey.stars, undefined);
  assert.equal(byKey.lastCommit, undefined);
  assert.equal(byKey.updated, undefined);
});

test("仓库信息加载时仅预留待加载字段，不用假值占位", () => {
  const facts = toolOverviewFacts(
    { name: "Loading project", description: "", tags: [] },
    labels,
    {
      categoryLabel: "",
      categoryHref: "/tools",
      stars: "",
      forks: "",
      language: "",
      license: "",
      lastCommit: "",
      created: "2026-01-01",
      updated: "2026-12-13"
    },
    ["stars", "forks", "language", "license", "lastCommit"]
  );
  const byKey = Object.fromEntries(facts.map((fact) => [fact.key, fact]));

  assert.deepEqual(facts.map((fact) => fact.key), [
    "name", "stars", "forks", "language", "license", "lastCommit", "created", "updated"
  ]);
  for (const key of ["stars", "forks", "language", "license", "lastCommit"]) {
    assert.equal(byKey[key].value, "");
  }
});

test("分类入口链接带工具列表锚点，便于进入分类页后直接落在列表", () => {
  assert.equal(TOOL_LIST_SECTION_ID, "tools-list");
  assert.equal(toolCategoryListPath("Developer tools"), "/tools/category/Developer%20tools#tools-list");
  assert.equal(toolCategoryListPath("__admin_featured__"), "/tools/category/featured#tools-list");
  assert.equal(toolCategoryListPath("全部"), "/tools#tools-list");
});
