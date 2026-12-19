import { CRITICAL_FLOW_PASSWORD } from "../../scripts/browser-regression.mjs";

export const categories = [
  "Web Framework",
  "Developer Tools",
  "Image Hosting",
  "Short Link",
  "Blog",
  "Analytics",
  "Monitoring",
  "Other Tools",
  "Email",
  "AI 工具与自动化工作流"
];

export function svgDataUrl(w, h, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${color}"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 4}" fill="#ffffff" fill-opacity="0.35"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildSeed() {
  const now = new Date("2026-12-17T08:00:00.000Z").toISOString();
  const tools = [];
  const longNames = [
    "Cloudflare Workers 全栈开发与边缘计算部署平台",
    "SuperLongToolNameWithoutAnySpacesToStressTheCardTitleLayoutBehaviour",
    "AI",
    "图床管理工具"
  ];
  const longDesc =
    "这是一个用来测试卡片简介在超长文案下换行、截断与对齐表现的示例描述，包含中文、English words、数字 123456 与标点符号，确保布局在极端长度下仍然稳定。";
  for (let i = 0; i < 36; i += 1) {
    const category = categories[i % categories.length];
    const name =
      i < longNames.length
        ? longNames[i]
        : i % 7 === 0
          ? `开源项目 ${i}`
          : `Tool ${i}`;
    const description =
      i % 5 === 0
        ? longDesc
        : `用于完成日常任务的示例工具 ${i}，支持快速检索与分类管理。`;
    const tags = JSON.stringify(
      i % 4 === 0
        ? ["Cloudflare", "Workers", "边缘计算", "RSS 聚合与推送", "超长标签名称测试"]
        : i % 4 === 1
          ? ["React", "TypeScript", "Vite"]
          : i % 4 === 2
            ? ["Docker"]
            : []
    );
    tools.push({
      id: `review-tool-${String(i + 1).padStart(2, "0")}`,
      name,
      description,
      url: `https://example.com/tool-${i + 1}`,
      demo_url: i % 3 === 0 ? `https://demo.example.com/tool-${i + 1}` : "",
      image: i % 2 === 0 ? svgDataUrl(800, 500, i % 3 === 0 ? "#7c3aed" : "#2563eb") : "",
      category,
      tags,
      github_language: i % 2 === 0 ? "TypeScript" : "",
      github_license: i % 2 === 0 ? "MIT" : "",
      featured: i < 9 ? 1 : 0,
      created_at: new Date(Date.parse(now) - i * 3600_000).toISOString(),
      updated_at: now
    });
  }

  const articleCats = ["Blog", "Developer Tools", "AI 工具与自动化工作流"];
  const articles = [];
  const longTitle =
    "一篇标题非常长的文章：如何在多端设备与不同屏幕尺寸下保持布局稳定、文字完整和交互顺畅";
  for (let i = 0; i < 14; i += 1) {
    const category = articleCats[i % articleCats.length];
    const title =
      i === 0 ? longTitle : i === 1 ? "HTools 发布说明" : `示例文章标题 ${i}：从零开始搭建工具站`;
    const summary =
      i % 3 === 0
        ? "这是一段很长的摘要文字，用于验证文章卡片在摘要内容较多时的高度、换行与对齐情况，避免出现文字被裁切或卡片高度异常。"
        : `文章摘要 ${i}，介绍工具站的使用方式与配置说明。`;
    const cover =
      i % 3 === 0 ? svgDataUrl(1600, 900, "#9333ea") : i % 3 === 1 ? svgDataUrl(900, 900, "#0891b2") : "";
    articles.push({
      id: `review-article-${String(i + 1).padStart(2, "0")}`,
      slug: `review-article-${String(i + 1).padStart(2, "0")}`,
      title,
      summary,
      content:
        `# ${title}\n\n` +
        `这是一篇用于布局检查的文章正文，包含段落、列表、代码块、表格和图片。\n\n` +
        `## 二级标题\n\n` +
        `正文内容包含中文与 English words，以及较长的链接 https://example.com/very/long/path/that/should/wrap/or/scroll/properly 。\n\n` +
        `- 列表项一\n- 列表项二\n- 一个非常长的列表项，用来验证列表内容在窄屏下能否正确换行而不溢出容器边界\n\n` +
        `\`\`\`ts\nconst veryLongVariableName = "0123456789abcdefghijklmnopqrstuvwxyz0123456789abcdefghijklmnopqrstuvwxyz";\n\`\`\`\n\n` +
        `| 列一 | 列二 | 列三 | 列四 |\n| --- | --- | --- | --- |\n| 数据 | 数据 | 数据 | 数据 |\n\n` +
        `> 引用段落\n\n` +
        `![示例图片](${svgDataUrl(800, 400, "#7c3aed")})`,
      cover_image: cover,
      category,
      tags: JSON.stringify(i % 2 === 0 ? ["指南", "Cloudflare"] : []),
      published: 1,
      created_at: new Date(Date.parse(now) - i * 3600_000).toISOString(),
      updated_at: now,
      published_at: new Date(Date.parse(now) - i * 3600_000).toISOString()
    });
  }

  const contentSources = [
    {
      id: "review-source-1",
      title: "一个名字比较长的示例订阅源名称",
      url: "https://example.com/feed.xml",
      site_url: "https://example.com",
      description: "示例订阅源",
      category: "Blog",
      tags: "[]",
      enabled: 1,
      created_at: now,
      updated_at: now,
      last_synced_at: now
    }
  ];
  const contentItems = [];
  for (let i = 0; i < 14; i += 1) {
    contentItems.push({
      id: `review-content-${String(i + 1).padStart(2, "0")}`,
      source_id: "review-source-1",
      external_id: `review-ext-${i + 1}`,
      title:
        i === 0
          ? "一条非常非常长的订阅内容标题，用来检查三栏工作区中标题换行与日期、菜单按钮的布局关系"
          : `订阅内容条目 ${i + 1}`,
      summary: "订阅内容摘要，用于检查中栏条目卡片的文本换行与高度。",
      content: `订阅内容正文 ${i + 1}，包含一些文字。`,
      url: `https://example.com/content-${i + 1}`,
      author: "HTools",
      cover_image: i % 3 === 0 ? svgDataUrl(640, 360, "#4f46e5") : "",
      category: i % 2 === 0 ? "Blog" : "Developer Tools",
      tags: "[]",
      published_at: new Date(Date.parse(now) - i * 3600_000).toISOString(),
      synced_at: now,
      created_at: now,
      updated_at: now,
      article_id: null
    });
  }

  return {
    source: "htools-backup",
    version: "5",
    data: {
      toolAnalytics: [],
      toolAudience: [],
      tools,
      articles,
      contentSources,
      contentItems,
      telegramMessages: [],
      settings: [
        {
          key: "admin_category_settings",
          value: JSON.stringify({
            tools: categories,
            articles: articleCats,
            push: [],
            content: ["Blog", "Developer Tools"]
          }),
          updated_at: now
        },
        {
          key: "ai_settings",
          value: JSON.stringify({ enabled: false, model: "@cf/qwen/qwen3-30b-a3b-fp8" }),
          updated_at: now
        }
      ]
    }
  };
}

export async function seed(origin) {
  const loginResponse = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: CRITICAL_FLOW_PASSWORD })
  });
  const login = await loginResponse.json();
  if (!loginResponse.ok || !login.token) throw new Error("login failed: " + JSON.stringify(login));
  const restore = await fetch(`${origin}/api/admin/backup`, {
    method: "POST",
    headers: { Authorization: `Bearer ${login.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(buildSeed())
  });
  if (!restore.ok) throw new Error("restore failed: " + (await restore.text()));
  return login.token;
}

export { CRITICAL_FLOW_PASSWORD };
