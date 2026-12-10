export const toolDetailText = {
  zh: {
    readmeStale: "暂时无法更新，正在显示上次成功读取的公开文档。",
    readmeRetryAt: (time: string) => `GitHub 暂时限制了读取请求，可在北京时间 ${time} 后重试。`,
    overview: "概述", readme: "项目 README", readmeLoading: "正在读取 README…",
    readmeErrors: { missing: "这个仓库没有可展示的 README。", limited: "GitHub 暂时限制了读取请求，请稍后重试。", tooLarge: "文档超过 512 KiB，无法在本站预览。", failed: "暂时无法读取 README，请重试。" },
    stars: "Stars", forks: "Forks", lastCommit: "最近提交", repoLoading: "正在读取仓库信息", repoFailed: "仓库信息暂不可用",
    releases: "版本发布", releasesLoading: "正在读取版本发布…",
    releaseLatest: "最新", releasePrerelease: "预发布",
    releasesViewAll: "查看全部版本",
    detail: "工具详情", back: "返回工具库", home: "首页", tools: "工具库", related: "相关工具", name: "名称", summary: "简介", category: "分类", tags: "标签",
    repository: "GitHub 仓库", website: "工具项目", featured: "精选",
    official_click: "访问官网", github_click: "查看 GitHub", demo_click: "打开演示", copy: "复制链接",
    copied: "已复制工具链接。", copyFailed: "未能复制，请复制浏览器地址栏中的链接。",
    resources: "项目概述", destinations: { official_click: "官方网站", github_click: "代码仓库", demo_click: "在线演示" },
    classification: "分类与标签", timeline: "收录时间线", language: "开发语言", license: "许可证",
    created: "首次收录", updated: "最近更新", zone: "北京时间（UTC+8）",
    missing: "未找到这个工具", unavailable: "暂时无法读取工具", retry: "重新加载"
  },
  en: {
    readmeStale: "Could not refresh. Showing the last available public copy.",
    readmeRetryAt: (time: string) => `GitHub is limiting requests. Try again after ${time} Beijing time (UTC+8).`,
    overview: "Overview", readme: "Project README", readmeLoading: "Loading README…",
    readmeErrors: { missing: "No README is available for this repository.", limited: "GitHub is limiting requests. Try again later.", tooLarge: "This document exceeds the 512 KiB preview limit.", failed: "Could not load the README. Try again." },
    stars: "Stars", forks: "Forks", lastCommit: "Last commit", repoLoading: "Loading repository information", repoFailed: "Repository information unavailable",
    releases: "Releases", releasesLoading: "Loading releases…",
    releaseLatest: "Latest", releasePrerelease: "Pre-release",
    releasesViewAll: "View all releases",
    detail: "Tool details", back: "Back to tools", home: "Home", tools: "Tools", related: "Related tools", name: "Name", summary: "Summary", category: "Category", tags: "Tags",
    repository: "GitHub repository", website: "Project", featured: "Featured",
    official_click: "Visit website", github_click: "View on GitHub", demo_click: "Open demo", copy: "Copy link",
    copied: "Tool link copied.", copyFailed: "Could not copy the link. Copy it from your address bar instead.",
    resources: "Project overview", destinations: { official_click: "Official website", github_click: "Source repository", demo_click: "Live demo" },
    classification: "Category & topics", timeline: "Listing timeline", language: "Language", license: "License",
    created: "First listed", updated: "Last updated", zone: "Beijing time (UTC+8)",
    missing: "Tool not found", unavailable: "Tool temporarily unavailable", retry: "Try again"
  }
} as const;
