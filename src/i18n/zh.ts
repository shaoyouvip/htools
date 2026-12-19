import type { Messages } from "./type";
import { ADMIN_RESOURCE_FIELD_EXAMPLES } from "../admin-field-examples";

export const zh: Messages = {
  brand: "HTools",
  categoryIcons: {
    title: (category) => `${category} · 分类图标`,
    edit: (category) => `设置“${category}”的图标`,
    description: "为这个分类选择图标，保存后应用到对应的分类列表。",
    modeLabel: "图标来源",
    defaultMode: "默认",
    lucideMode: "选择图标",
    imageMode: "自定义图片",
    defaultHint: "沿用分类的默认图标，自建分类默认显示标签图标。",
    searchPlaceholder: "搜索图标，支持中文或英文",
    noResults: "没有找到匹配的图标",
    imageUrlLabel: "图片地址或 SVG 代码",
    imageUrlPlaceholder: "粘贴 https:// 开头的图片地址，或 Iconfont 的 <svg>…</svg> 代码",
    imageHint: "支持公开 HTTP(S) 图片地址和静态 SVG 代码。保留 SVG 中指定的颜色，留空或图片加载失败时显示默认图标。",
    invalidImageUrl: "请输入有效的 HTTP(S) 图片地址或静态 SVG 代码，或留空使用默认图标。",
    imageLoadFailed: "图片暂时无法加载，当前显示默认图标。",
    imageLoading: "图片加载中，暂时显示默认图标。",
    preview: "当前效果",
    restoreDefault: "恢复默认",
    save: "保存",
    saving: "保存中…",
    saved: "分类图标已保存",
    saveFailed: "分类图标保存失败，请重试。",
    loadFailed: "分类图标加载失败，请刷新重试。",
    iconNames: {
      tags: "标签",
      folder: "文件夹",
      code: "代码",
      terminal: "终端",
      server: "服务器",
      database: "数据库",
      globe: "全球网络",
      cloud: "云服务",
      link: "链接",
      "book-open": "书籍",
      "file-text": "文档",
      newspaper: "新闻",
      rss: "订阅",
      mail: "邮件",
      "message-circle": "聊天",
      send: "发送",
      shield: "防护",
      lock: "锁定",
      key: "密钥",
      search: "搜索",
      settings: "设置",
      wrench: "工具",
      cpu: "处理器",
      bot: "机器人",
      image: "图片",
      camera: "相机",
      video: "视频",
      music: "音乐",
      palette: "调色板",
      "layout-grid": "应用网格",
      "chart-no-axes-combined": "统计图表",
      "graduation-cap": "学习",
      house: "首页",
      star: "星标",
      heart: "喜爱",
      bookmark: "书签",
      flag: "旗帜",
      pin: "图钉",
      tag: "单个标签",
      lightbulb: "灵感",
      plus: "添加",
      minus: "减少",
      check: "完成",
      x: "关闭",
      "refresh-cw": "刷新",
      download: "下载",
      upload: "上传",
      "external-link": "外部链接",
      braces: "花括号",
      brackets: "方括号",
      "code-xml": "网页代码",
      "git-branch": "代码分支",
      "git-commit-horizontal": "代码提交",
      "git-pull-request": "合并请求",
      bug: "问题调试",
      workflow: "工作流程",
      network: "网络节点",
      wifi: "无线网络",
      router: "路由器",
      cable: "数据线",
      "hard-drive": "硬盘",
      monitor: "显示器",
      smartphone: "手机",
      tablet: "平板",
      laptop: "笔记本电脑",
      keyboard: "键盘",
      mouse: "鼠标",
      printer: "打印机",
      scan: "扫描",
      "qr-code": "二维码",
      "clipboard-list": "清单",
      "list-checks": "待办事项",
      "notebook-pen": "笔记",
      "notebook-tabs": "笔记分类",
      files: "多个文件",
      "file-code": "代码文件",
      "file-json": "JSON 文件",
      "file-archive": "压缩文件",
      "file-spreadsheet": "表格文件",
      "file-search": "文件搜索",
      "folder-open": "打开文件夹",
      github: "GitHub",
      gitlab: "GitLab",
      library: "资料库",
      "square-pen": "编辑",
      languages: "语言翻译",
      "user-round": "用户",
      users: "团队",
      "audio-lines": "音频波形",
      headphones: "耳机",
      mic: "麦克风",
      film: "电影",
      clapperboard: "视频剪辑",
      radio: "广播",
      podcast: "播客",
      youtube: "YouTube",
      calendar: "日历",
      "calendar-days": "日程",
      clock: "时钟",
      timer: "计时器",
      "alarm-clock": "闹钟",
      bell: "通知",
      "bell-ring": "提醒",
      contact: "通讯录",
      "chart-bar": "柱状图",
      "chart-pie": "饼图",
      "chart-line": "折线图",
      table: "数据表格",
      "circle-dollar-sign": "费用",
      "credit-card": "银行卡",
      wallet: "钱包",
      "shopping-cart": "购物车",
      briefcase: "工作",
      "building-2": "公司",
      store: "商店",
      map: "地图",
      "map-pin": "地点",
      compass: "指南针",
      plane: "旅行",
      rocket: "启动",
      sparkles: "闪光",
      zap: "闪电",
      "brain-circuit": "人工智能",
      "flask-conical": "实验",
      "gamepad-2": "游戏",
      puzzle: "拼图",
      component: "组件",
      package: "软件包"
    }
  },
  nav: {
    category: "工具",
    articles: "文章",
    about: "关于我们",
    featured: "精选",
    tools: "工具",
    admin: "后台"
  },
  hero: {
    eyebrow: "工具导航",
    title: "工具",
    description: "发现精选工具和资源，加速你的独立开发与产品构建。"
  },
  home: {
    browseCategories: (count) => `探索 ${count} 个精选工具分类`,
    titleTop: "用更好的工具",
    titleBottom: "更快构建",
    description: "发现好工具，让你与高效、有趣的利器不期而遇",
    exploreAll: "探索所有",
    latestTools: "最新工具",
    latestArticles: "最新文章",
    moreTools: "更多工具",
    moreArticles: "更多文章",
    heroStatsTools: "收录工具",
    heroStatsCategories: "工具分类",
    heroStatsUpdated: "持续更新",
    heroStatsLanguages: "界面语言",
    previewLabel: "工具目录预览",
    previewSearchPlaceholder: "搜索工具、分类或文章",
    previewSearchSuggestTitle: "按分类浏览",
    previewSearchHintSelect: "选择",
    previewSearchHintOpen: "打开",
    previewSearchHintClose: "关闭",
    previewSidebarTitle: "分类",
    previewAllTools: "全部工具",
    categoriesMarqueeLabel: "工具分类",
    marqueeTitle: "按分类浏览，找到趁手的工具",
    marqueeCardMeta: "查看分类",
    audienceTitle: "为发现好工具的人而建",
    audienceDescription:
      "无论你在找工具、找灵感，还是想让自己的项目被更多人看到，这里都有入口。",
    audienceCards: [
      {
        title: "独立开发者",
        description:
          "从收录里快速找到能直接上手的基础设施、效率工具和开源项目，少走弯路。"
      },
      {
        title: "内容创作者",
        description: "阅读实践文章与资源整理，把工具用在真实的工作流里。"
      },
      {
        title: "开源作者",
        description: "提交你的项目，让正在寻找同类工具的人更容易发现它。"
      }
    ],
    featuresTitle: "一个站点，覆盖发现、阅读与分享",
    featuresDescription: "把分散在各处的工具信息整理成可以持续浏览的目录。",
    features: [
      {
        tag: "目录",
        title: "精选工具库",
        description:
          "人工整理的开源与实用互联网项目，按分类持续更新，每个工具都附有清晰的定位说明和直达链接。"
      },
      {
        tag: "浏览",
        title: "清晰分类与图标",
        description:
          "用分类快速缩小范围，每个分类都配有可辨识的图标和工具数量，一眼就能找到需要的方向。"
      },
      {
        tag: "阅读",
        title: "文章与资源整理",
        description:
          "从上手教程到选型笔记，用文章把工具背后的使用方式和实践经验讲清楚，并支持按分类与标签持续阅读。"
      },
      {
        tag: "搜索",
        title: "快捷搜索",
        description:
          "随时按下 Ctrl K 唤起搜索，工具、分类和文章都能即时匹配，键盘上下选择后回车即可打开详情。"
      },
      {
        tag: "提交",
        title: "开放提交推荐",
        description:
          "发现了好项目？填写 GitHub 仓库地址即可自动读取公开信息，确认后通过 Issue 公开提交，审核进度全程透明。"
      },
      {
        tag: "体验",
        title: "深色模式与多语言",
        description:
          "跟随系统或手动切换浅色与深色主题，界面支持简体中文与英文，切换后会记住你的选择。"
      }
    ],
    featureAllCategories: "全部分类",
    featureCategoryTools: (count) => `${count} 个工具`,
    featureSubmitRepo: "仓库地址",
    featureSubmitName: "名称",
    featureSubmitCategory: "分类",
    featureSubmitDescription: "简介",
    featureSubmitHint: "提交前会在 GitHub 由你确认",
    latestToolsDescription: "最近收录的工具，持续更新。",
    latestArticlesDescription: "教程、公告与资源整理，帮助你把工具用起来。",
    faqTitle: "常见问题",
    faqItems: (siteName) => [
      {
        question: `${siteName} 是什么？`,
        answer: `${siteName} 是一个开源的在线工具导航与内容平台，用来收集、整理和展示好用的互联网项目，也支持发布文章、聚合 RSS 订阅并把内容推送到 Telegram。\n\n它基于 React、TypeScript 和 Cloudflare Pages Functions 构建，数据存放在 Cloudflare D1，不需要自己维护传统服务器。前台负责浏览、搜索和提交工具，后台负责管理工具、文章、订阅源、站点设置与数据备份。`
      },
      {
        question: `${siteName} 是开源的吗？可以自己部署吗？`,
        answer: `是的。${siteName} 基于 MIT 协议开源，源码托管在 GitHub（shaoyouvip/htools），你可以自由查看、修改并部署自己的版本。\n\n部署只需要一个 Cloudflare 账号：Fork 或导入仓库后连接 Cloudflare Pages，创建 D1 数据库并绑定为 DB，再配置管理员密码等环境变量即可。首次访问接口时会自动初始化或升级数据表，不需要手动执行迁移。`
      },
      {
        question: `使用 ${siteName} 需要付费吗？`,
        answer: `不需要。项目本身开源免费，浏览目录、阅读文章和提交工具推荐都不收费，登录只用于管理后台。\n\n自己部署时，所有数据都保存在你自己的 Cloudflare 账号下，可能产生的费用仅来自 Cloudflare Pages、D1 等服务的用量，具体以 Cloudflare 的套餐规则为准。`
      },
      {
        question: "怎样推荐或提交一个工具？",
        answer:
          "打开“提交工具”页面，填写项目地址、名称、简介和分类即可。如果填写的是 GitHub 仓库地址，系统会自动读取仓库的公开信息，省去手动录入。\n\n提交前会先检查项目是否已经收录；确认未收录后，会带着整理好的内容跳转到 GitHub 创建公开 Issue，由维护者审核后决定是否收录，整个过程公开透明。"
      },
      {
        question: "后台可以管理哪些内容？",
        answer:
          "后台提供完整的工具与内容管理：工具分类与分类图标、工具详情、Markdown 文章、RSS 订阅源以及站点设置都在同一个工作区维护。\n\n订阅源里的内容可以一键转为站内文章；也可以从其他站点导入公开的 /api/htools.json 工具源。数据库默认为空，首次使用可以在后台导入默认工具源或手动添加。"
      },
      {
        question: "可以把内容推送到 Telegram 吗？",
        answer:
          "可以。配置好 Telegram Bot Token 后，在后台填写接收目标并测试连接即可开启。工具、文章、订阅内容和自定义消息都能推送到 Telegram，并集中在后台浏览和更新。\n\n为了避免打扰，推送全部由管理员手动触发，不会自动群发。"
      },
      {
        question: "GitHub 集成能做什么？",
        answer:
          "添加 GitHub 仓库地址时，系统会自动补全仓库的公开元数据；工具详情页可以展示仓库信息、版本发布记录，以及缓存到站内的 README，访问时不必依赖 GitHub 页面加载。\n\n配置 GITHUB_TOKEN 可以提高服务端读取额度；不配置时会自动回退为匿名读取，功能仍可使用，只是受 GitHub 公开额度限制。"
      },
      {
        question: "AI 功能是必须开启的吗？",
        answer:
          "不是。AI 是可选能力：在 Cloudflare Pages 中绑定 Workers AI 后，可以在后台“服务设置”里选择模型，用来生成工具简介、文章摘要和标签，或把常见文档转换为 Markdown。\n\n没有绑定或没有开启时，其他功能不受影响，所有内容仍然可以手动编辑。"
      },
      {
        question: "有访问统计吗？需要接入第三方分析工具吗？",
        answer:
          "内置匿名工具分析，不需要额外接入第三方统计服务。系统按北京时间自然日统计工具的访问量和外链点击量，后台可以查看趋势与排行。\n\n统计只记录匿名事件，不用于识别个人身份。"
      },
      {
        question: "支持哪些主题和语言？",
        answer:
          "支持浅色、深色和跟随系统三种主题，界面提供简体中文与英文，切换后会记住你的选择。\n\n站点还内置了 sitemap、RSS 与 JSON Feed 等订阅输出，并针对搜索引擎和 AI 代理做了元数据适配。"
      },
      {
        question: "数据可以备份或迁移吗？",
        answer:
          "可以。后台提供完整的数据备份与恢复，工具、文章、订阅源和站点设置都可以一起导出保存，换环境时再导入恢复。\n\n公开工具源 /api/htools.json 也可以被其他站点直接导入，方便在多个实例之间同步目录数据。"
      },
      {
        question: "可以在后台修改站点名称和样式吗？",
        answer:
          "可以。站点名称、图标、首页文案、分类图标和页脚等都可以在后台设置中调整，前台展示会跟随设置变化，不需要改代码。\n\n例如修改站点名称后，导航、页脚品牌名以及首页常见问题里的名称都会同步更新。"
      }
    ],
    ctaTitle: "准备好发现下一款好工具了吗？",
    ctaDescription: "现在浏览全部工具，或者把你正在做的项目推荐给更多人。",
    footerDescription: "致力于收录各种开源、好用的互联网项目",
    footerProduct: "产品",
    footerSupport: "支持",
    footerOther: "其他",
    footerMore: "更多",
    email: "电子邮件",
    blog: "博客",
    countdown: "主页",
    about: "关于我们",
    privacy: "隐私政策",
    terms: "服务条款",
    copyright: "© 2026 HTools 版权所有，保留所有权利。"
  },
  articlesPage: {
    title: "文章",
    description: "阅读教程、公告与资源整理，发现更多实用内容。",
    allPosts: "全部文章",
    latestPost: "最新文章",
    showLatestCard: "文章卡片"
  },
  toolsPage: {
    allTools: "全部工具",
    featuredTool: "精选工具",
    showFeaturedCard: "精选卡片"
  },
  pagination: {
    label: "分页",
    previous: "上一页",
    next: "下一页",
    page: (page) => `第 ${page} 页`,
    more: "更多页码"
  },
  categoryScroll: {
    previous: "向左滚动分类",
    next: "向右滚动分类"
  },
  publicMeta: {
    aboutDescription: "了解本站的创建背景、收录方向和维护方式。",
    privacyDescription: "了解本站如何收集、使用和保护与访问及功能使用相关的信息。",
    termsDescription: "了解使用本站工具目录、文章内容和提交功能时适用的规则。"
  },
  actions: {
    menu: (name) => `${name}操作菜单`,
    retry: "重试",
    submitTool: "提交工具",
    toggleTheme: "切换主题",
    toggleLanguage: "切换语言",
    featured: "精选",
    login: "登录",
    visit: "访问",
    demo: "演示",
    viewDetails: "查看详情",
    close: "关闭",
    confirm: "确认",
    home: "首页",
    backHome: "返回首页",
    add: "添加",
    addTool: "添加工具",
    sort: "排序",
    submit: "提交",
    saveSettings: "保存设置",
    copy: "复制",
    logout: "退出登录",
    clearFilters: "清空筛选"
  },
  search: {
    trigger: "搜索",
    quick: "快速搜索...",
    placeholder: "搜索产品、页面和功能...",
    recent: "最近访问",
    noRecent: "暂无最近访问",
    suggestions: "搜索提示",
    actionsTitle: "页面和功能",
    resultsTitle: "工具结果",
    articleResultsTitle: "文章结果",
    noResultsTitle: "没有找到结果",
    noResultsDescription: "换个关键词，或者直接打开常用入口。",
    browseTools: "浏览全部工具和分类",
    readArticles: "阅读文章与资源整理",
    submitTool: "推荐一个新的开源项目",
    about: "了解本站和项目背景",
    admin: "进入后台管理",
    hintNavigate: "导航",
    hintSelect: "选择",
    hintClose: "关闭"
  },
  theme: {
    light: "浅色",
    dark: "深色",
    system: "跟随系统"
  },
  empty: {
    categoriesUnavailable: "分类暂时无法加载，你仍可继续浏览。",
    libraryTitle: "工具库为空",
    libraryDescription:
      "当前还没有工具。可以前往 检测/导入，导入默认订阅源。",
    libraryAction: "去检测/导入",
    connectionTitle: "数据连接异常",
    connectionDescription:
      "请检查您的项目是否已正确绑定数据库。",
    title: "没有找到工具",
    description: "换个分类，或者试试更短的搜索词。"
  },
  submit: {
    title: "提交工具",
    heading: "向 HTools 提交工具",
    description: "填写项目信息后前往 GitHub 提交建议，审核通过后会进入导航目录。"
  },
  submitPage: {
    title: "提交工具",
    heading: "提交工具",
    description:
      "请提供项目名称、地址、简介和分类，之后前往 GitHub 确认创建 Issue。",
    guideIntroTitle: "一起维护一份实用的工具目录",
    guideIntroDescription: (siteName) =>
      `${siteName} 通过 GitHub Issue 接收工具推荐。填写 GitHub 仓库地址后可自动读取公开信息，最终由你前往 GitHub 确认提交；讨论和审核保持公开透明。`,
    guideTitle: "提交说明",
    guideDescription:
      "提交前请确认项目地址可以公开访问。GitHub 项目会自动读取仓库信息，其他项目可以直接手动填写。",
    guideContentTitle: "提交内容",
    guideContentDescription:
      "请核对项目名称、链接、简短说明、标签和最接近的分类；自动读取的内容仍可按实际情况修改。",
    guideReviewTitle: "审核流程",
    guideReviewDescription: () =>
      "系统会先检查项目是否已收录；未收录时生成 Issue 内容并前往 GitHub，由你确认后公开提交。",
    guideAfterTitle: "补充建议",
    guideAfterDescription:
      "自动读取不会覆盖你手动修改的内容。请优先使用长期有效的官方链接，分类不准确时可在审核中调整。",
    namePlaceholder: "请输入工具名称",
    descriptionPlaceholder: "用 1-2 句话说明工具的主要功能和用途",
    urlPlaceholder: "例如 https://github.com/shaoyouvip/htools 或 shaoyouvip/htools",
    categoryLabel: "类型",
    settingsUnavailable: "GitHub 提交暂未开启或配置不可用。",
    alreadyListed: "此项目已收录，无需重复提交",
    checkFailed: "暂时无法检查项目是否已收录，请稍后重试。",
    issueUrlFailed: "无法生成 GitHub 提交地址，请检查后台仓库设置。",
    githubMetadataAction: "读取仓库",
    githubMetadataSuccess: "已读取 GitHub 仓库信息。",
    githubMetadataNotFound: "未找到公开的 GitHub 仓库。",
    githubMetadataRateLimited: "GitHub 公开接口请求次数已达上限，请稍后重试。",
    githubMetadataTimeout: "GitHub 信息读取超时，请检查网络后重试。",
    githubMetadataFailed: "GitHub 仓库信息读取失败，请检查项目地址。",
    submitHint: "提交后将前往 GitHub，由你确认并创建公开 Issue。",
    validationNameRequired: "请输入工具名称。",
    validationNameTooLong: "名称不能超过 100 个字符。",
    validationUrlRequired: "请输入项目地址。",
    validationUrlInvalid: "请输入有效的 HTTP 或 HTTPS 地址。",
    validationDescriptionRequired: "请输入工具简介。",
    validationDescriptionTooLong: "简介不能超过 1000 个字符。",
    validationCategoryRequired: "请选择一个分类。",
    projectInfoTitle: "项目信息",
    projectInfoDescription: "填写项目的公开信息；GitHub 仓库可自动读取名称、简介和标签。",
    categoryDescription: "选择最符合项目用途的一个分类。"
  },
  tool: {
    featured: "精选",
    previewAlt: (name) => `${name} 网站预览`
  },
  markdownCode: {
    copyFailed: "复制失败，请手动选择代码复制。"
  },
  markdownEditor: {
    modeLabel: "编辑方式",
    modes: {
      edit: "编辑内容",
      preview: "浏览内容"
    },
    toolbarLabel: "Markdown 格式",
    preview: "内容预览",
    previewEmpty: "暂无可预览的内容。",
    actions: {
      heading: "标题",
      bold: "粗体",
      italic: "斜体",
      quote: "引用",
      list: "列表",
      code: "代码",
      table: "表格",
      link: "链接"
    }
  },
  admin: {
    dashboard: "控制台",
    directoryService: "控制台",
    platform: "平台",
    toolLibrary: "工具库",
    settings: "设置",
    rootUser: "管理员",
    collapseSidebar: "收起侧边栏",
    expandSidebar: "展开侧边栏",
    searchPlaceholder: "搜索工具",
    manageTools: "管理工具",
    sortLatest: "由新到旧",
    sortOldest: "由旧到新",
    sortLatestShort: "最新",
    sortOldestShort: "最早",
    emptyTitle: "没有匹配的工具",
    emptyDescription: "换个搜索词，或者先刷新工具列表。",
    password: "密码",
    passwordRequired: "请输入密码",
    turnstileRequired: "请先完成人机验证。",
    turnstileServerFailed: "人机验证服务暂时不可用，请稍后重试。",
    editTool: "编辑工具",
    deleteTool: "删除工具",
    editAction: "编辑",
    deleteAction: "删除",
  },
  linkCheck: {
    timeout: "超时时间",
    timeoutHelp: "单个链接最多等待 9 秒；系统设置开启代理后，网络异常时会尝试代理兜底。",
    batchSize: "批次大小",
    batchSizeHelp: "每批最多检测 10 个链接。",
    start: "开始检测",
    stop: "停止检测",
    reload: "刷新链接",
    clear: "清空结果",
    exportCsv: "导出结果",
    total: "目标链接",
    checked: "已检测",
    normal: "正常",
    abnormal: "异常",
    networkError: "网络异常",
    progressTitle: "检测进度",
    progressText: (checked, total) => `已检测 ${checked} / ${total} 个链接`,
    progressStopped: "检测已停止，保留当前结果。",
    resultsTitle: "检测结果",
    resultsDescription: "默认只展示异常链接，可按状态码筛选或查看全部结果。",
    tabsAbnormal: (count) => `异常 (${count})`,
    tabsStatus: (status, count) => `${status} (${count})`,
    tabsAll: (count) => `全部 (${count})`,
    tableTool: "工具",
    tableType: "类型",
    tableUrl: "目标地址",
    tableStatusCode: "状态码",
    tableResult: "结果",
    tableDuration: "耗时",
    tableError: "错误",
    tableAction: "操作",
    linkTypeOfficial: "项目地址",
    linkTypeDemo: "演示站点",
    resultNormal: "正常",
    resultAbnormal: "异常",
    resultNetworkError: "网络异常",
    durationMs: (duration) => `${duration} ms`,
    emptyNotStarted: "还没有开始检测。",
    emptyNoBrokenLinks: "这次没有发现异常链接。",
    emptyNoMatchingResults: "没有匹配当前筛选的结果。",
    messages: {
      empty: "没有可检测的链接。",
      completed: "链接检测已完成。",
      stopped: "链接检测已停止。",
      reloaded: "链接列表已重新加载。"
    }
  },
  form: {
    addDescription: "填写工具的公开信息、分类和展示内容，保存后将添加到工具库。",
    editDescription: "修改工具的公开信息、分类和展示内容，保存后将更新工具库。",
    name: "名称",
    namePlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.name,
    url: "项目地址",
    urlPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.url,
    demoUrl: "演示站点",
    demoUrlPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.demoUrl,
    image: "预览图",
    imagePlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.image,
    imageUpload: "图片上传",
    imageUploadUnavailable: "图片上传功能暂未开放。",
    imageUploadSuccess: "图片已上传并填入当前地址，保存后生效。",
    category: "工具分类",
    description: "简介",
    descriptionPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.description,
    tags: "标签",
    tagsPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.zh.tags,
    githubMetadata: "读取仓库",
    githubMetadataUnavailable: "请先填写有效的 GitHub 仓库地址。",
    featuredTool: "精选工具",
    regularTool: "普通工具",
    createdAt: "收录时间",
    createdAtHelp: "留空保存时使用当前时间。",
    createdAtAction: "选择时间",
    saveTool: "保存工具"
  },
  githubSettings: {
    statusEnabled: "已开启",
    statusDisabled: "已关闭",
    owner: "仓库 Owner",
    repo: "仓库名称",
    labels: "Issue 标签",
    labelsPlaceholder: "tool-submission, pending-review",
    saved: "GitHub 提交设置已保存。",
  },
  status: {
    loginFailed: "登录失败。",
    sessionExpired: "登录状态已过期，请重新登录。",
    toolUpdated: "工具已更新。",
    toolCreated: "工具已创建。",
    saveFailed: "保存失败。",
    deleteConfirmTitle: "确定要删除吗？",
    deleteConfirmDescription: "此操作无法撤销。这将从服务器中永久删除这个工具。",
    deleteCancel: "取消",
    toolDeleted: "工具已删除。",
    deleteFailed: "删除失败。",
    featuredEnabled: "已设为精选工具。",
    featuredDisabled: "已取消精选工具。",
    featuredConfirmTitle: (nextFeatured) =>
      nextFeatured ? "将工具设为精选吗？" : "取消工具精选吗？",
    featuredConfirmDescription: (nextFeatured) =>
      nextFeatured
        ? "确认后，这个工具会显示在精选分类中。"
        : "确认后，这个工具会从精选分类中移除。",
    featuredDraftEnabled: "已标记为精选，保存工具后生效。",
    featuredDraftDisabled: "已取消精选标记，保存工具后生效。",
    publishedConfirmTitle: (nextPublished) =>
      nextPublished ? "发布这篇文章吗？" : "将文章改为草稿吗？",
    publishedConfirmDescription: (nextPublished) =>
      nextPublished
        ? "发布后，访客可以在文章页看到这篇文章。"
        : "改为草稿后，这篇文章将不再公开显示。",
    githubMetadataApplied: "已读取 GitHub 仓库信息。",
  },
  errors: {
    requestFailed: "\u8bf7\u6c42\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
    networkError: "\u7f51\u7edc\u8fde\u63a5\u5931\u8d25\uff0c\u8bf7\u68c0\u67e5\u7f51\u7edc\u540e\u91cd\u8bd5\u3002",
    timeout: "\u8bf7\u6c42\u8d85\u65f6\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
    unauthorized: "\u767b\u5f55\u72b6\u6001\u5df2\u5931\u6548\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u3002",
    forbidden: "\u5f53\u524d\u8d26\u53f7\u6ca1\u6709\u6743\u9650\u6267\u884c\u6b64\u64cd\u4f5c\u3002",
    notFound: "\u8bf7\u6c42\u7684\u5185\u5bb9\u4e0d\u5b58\u5728\u6216\u5df2\u88ab\u5220\u9664\u3002",
    conflict: "\u5f53\u524d\u5185\u5bb9\u5df2\u53d1\u751f\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
    rateLimited: "\u8bf7\u6c42\u8fc7\u4e8e\u9891\u7e41\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
    serverError: "\u670d\u52a1\u5668\u6682\u65f6\u65e0\u6cd5\u5904\u7406\u8bf7\u6c42\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
    invalidRequest: "\u63d0\u4ea4\u7684\u5185\u5bb9\u4e0d\u7b26\u5408\u8981\u6c42\uff0c\u8bf7\u68c0\u67e5\u540e\u91cd\u8bd5\u3002",
    databaseUpgradeRequired: "此功能需要管理员升级数据库；其他页面仍可继续使用。"
  },
  categories: {
    All: "全部",
    Backend: "后端",
    Database: "数据库",
    "Web Framework": "Web 框架",
    "UI Framework": "UI 框架",
    "API Tools": "API 工具",
    Productivity: "效率工具",
    "Short Link": "短链接",
    Analytics: "网站分析",
    Blog: "博客",
    "Image Hosting": "图床",
    "Browser Extension": "浏览器插件",
    Prototype: "原型设计",
    Authentication: "身份认证",
    Payment: "支付服务",
    "Ideas Creativity": "创意灵感",
    Ads: "广告联盟",
    I18N: "国际化",
    "Customer Support": "客户服务",
    "Docs Tools": "文档工具",
    "Font Resources": "字体资源",
    "Screen Recording": "录屏工具",
    "Info Channel": "信息渠道",
    "Project Management": "项目管理",
    "Deploy Service": "部署服务",
    "Protocol Generator": "协议生成",
    "Icon Resources": "图标资源",
    "Media Resources": "媒体资源",
    "Media Tools": "媒体工具",
    "SSL Certificate": "网站证书",
    "Logo Design": "标志设计",
    "Domain Service": "域名服务",
    "Product Launch": "产品发布",
    Tunnel: "隧道",
    Acceleration: "加速",
    "Speed Test": "测速",
    Monitoring: "监控",
    "Other Tools": "其他工具",
    Email: "邮箱",
    "File Sharing": "文件分享",
    "Developer Tools": "开发者工具",
    "AI Tools": "AI 工具",
    "SEO Opt": "SEO 优化"
  }
};
