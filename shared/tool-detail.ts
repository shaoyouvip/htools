import type { Tool } from "../src/types";

export const toolPath = (id: string) => `/tools/${encodeURIComponent(id)}`;
export const TOOL_LIST_SECTION_ID = "tools-list";
export function toolCategoryPath(category: string) {
  const value = category.trim();
  const normalized = value.toLowerCase();
  if (!value || normalized === "all" || value === "全部") return "/tools";
  if (value === "__admin_featured__" || normalized === "featured" || value === "精选") {
    return "/tools/category/featured";
  }
  return `/tools/category/${encodeURIComponent(value)}`;
}

export function toolCategoryListPath(category: string) {
  return `${toolCategoryPath(category)}#${TOOL_LIST_SECTION_ID}`;
}

export type ToolClick = "official_click" | "github_click" | "demo_click";
export type ToolEvent = "detail_view" | ToolClick;

export type RelatedToolSummary = {
  id: string;
  name: string;
  description: string;
};

export type ToolOverviewLabels = {
  name: string;
  summary: string;
  category: string;
  tags: string;
  stars: string;
  forks: string;
  language: string;
  license: string;
  lastCommit: string;
  created: string;
  updated: string;
};

export type ToolOverviewValues = {
  categoryLabel: string;
  categoryHref: string;
  stars: string;
  forks: string;
  language: string;
  license: string;
  lastCommit: string;
  created: string;
  updated: string;
};

export type ToolOverviewFactKey = "name" | "description" | "category" | "tags" | "stars" | "forks" | "language" | "license" | "lastCommit" | "created" | "updated";

export type ToolOverviewFact = {
  key: ToolOverviewFactKey;
  label: string;
  value: string;
  href?: string;
  wide?: boolean;
};

export function toolLinks(tool: Pick<Tool, "url" | "demoUrl">) {
  const links: { event: ToolClick; url: string }[] = [];
  for (const [value, demo] of [[tool.url, false], [tool.demoUrl, true]] as const) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) continue;
      if (links.some(link => link.url.replace(/\/$/, "") === url.href.replace(/\/$/, ""))) continue;
      links.push({ url: url.href, event: demo ? "demo_click" : /^(www\.)?github\.com$/i.test(url.hostname) ? "github_click" : "official_click" });
    } catch { /* 不展示旧数据中的无效外链。 */ }
  }
  return links;
}

export function toolOverviewFacts(
  tool: Pick<Tool, "name" | "description" | "tags">,
  labels: ToolOverviewLabels,
  values: ToolOverviewValues,
  pendingKeys: readonly ToolOverviewFactKey[] = []
): ToolOverviewFact[] {
  const facts: ToolOverviewFact[] = [];
  const pending = new Set(pendingKeys);
  const add = (fact: ToolOverviewFact, value: string) => {
    if (value.trim() || pending.has(fact.key)) facts.push({ ...fact, value });
  };
  const tags = tool.tags.join(" · ");

  add({ key: "name", label: labels.name, value: "", wide: true }, tool.name);
  add({ key: "description", label: labels.summary, value: "", wide: true }, tool.description);
  add({ key: "category", label: labels.category, value: "", href: values.categoryHref }, values.categoryLabel);
  add({ key: "tags", label: labels.tags, value: "" }, tags);
  add({ key: "stars", label: labels.stars, value: "" }, values.stars);
  add({ key: "forks", label: labels.forks, value: "" }, values.forks);
  add({ key: "language", label: labels.language, value: "" }, values.language);
  add({ key: "license", label: labels.license, value: "" }, values.license);
  add({ key: "lastCommit", label: labels.lastCommit, value: "" }, values.lastCommit);
  add({ key: "created", label: labels.created, value: "" }, values.created);
  add({ key: "updated", label: labels.updated, value: "" }, values.updated);

  return facts;
}
