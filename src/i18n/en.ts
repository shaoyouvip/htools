import type { Messages } from "./type";
import { ADMIN_RESOURCE_FIELD_EXAMPLES } from "../admin-field-examples";

export const en: Messages = {
  brand: "HTools",
  categoryIcons: {
    title: (category) => `${category} · Category icon`,
    edit: (category) => `Set the icon for ${category}`,
    description: "Choose an icon for this category and save it to update its category lists.",
    modeLabel: "Icon source",
    defaultMode: "Default",
    lucideMode: "Choose icon",
    imageMode: "Custom image",
    defaultHint: "Use the category’s default icon. Custom categories use the tags icon by default.",
    searchPlaceholder: "Search icons in Chinese or English",
    noResults: "No matching icons found",
    imageUrlLabel: "Image URL or SVG code",
    imageUrlPlaceholder: "Paste an https:// image URL or <svg>…</svg> code from Iconfont",
    imageHint: "Use a public HTTP(S) image URL or static SVG code. SVG colors are preserved. Empty values and images that fail to load use the default icon.",
    invalidImageUrl: "Enter a valid HTTP(S) image URL or static SVG code, or leave it empty to use the default icon.",
    imageLoadFailed: "The image could not be loaded. The default icon is shown.",
    imageLoading: "Loading the image. The default icon is shown for now.",
    preview: "Preview",
    restoreDefault: "Restore default",
    save: "Save",
    saving: "Saving…",
    saved: "Category icon saved",
    saveFailed: "Could not save the category icon. Please try again.",
    loadFailed: "Could not load category icons. Please refresh and try again.",
    iconNames: {
      tags: "Tags",
      folder: "Folder",
      code: "Code",
      terminal: "Terminal",
      server: "Server",
      database: "Database",
      globe: "Web",
      cloud: "Cloud",
      link: "Link",
      "book-open": "Book",
      "file-text": "Document",
      newspaper: "News",
      rss: "RSS",
      mail: "Email",
      "message-circle": "Chat",
      send: "Send",
      shield: "Shield",
      lock: "Lock",
      key: "Key",
      search: "Search",
      settings: "Settings",
      wrench: "Tools",
      cpu: "Processor",
      bot: "Bot",
      image: "Image",
      camera: "Camera",
      video: "Video",
      music: "Music",
      palette: "Palette",
      "layout-grid": "App grid",
      "chart-no-axes-combined": "Chart",
      "graduation-cap": "Learning",
      house: "Home",
      star: "Star",
      heart: "Favorite",
      bookmark: "Bookmark",
      flag: "Flag",
      pin: "Pin",
      tag: "Single tag",
      lightbulb: "Idea",
      plus: "Add",
      minus: "Remove",
      check: "Complete",
      x: "Close",
      "refresh-cw": "Refresh",
      download: "Download",
      upload: "Upload",
      "external-link": "External link",
      braces: "Braces",
      brackets: "Brackets",
      "code-xml": "Web code",
      "git-branch": "Git branch",
      "git-commit-horizontal": "Git commit",
      "git-pull-request": "Pull request",
      bug: "Debug",
      workflow: "Workflow",
      network: "Network",
      wifi: "Wi-Fi",
      router: "Router",
      cable: "Cable",
      "hard-drive": "Hard drive",
      monitor: "Monitor",
      smartphone: "Phone",
      tablet: "Tablet",
      laptop: "Laptop",
      keyboard: "Keyboard",
      mouse: "Mouse",
      printer: "Printer",
      scan: "Scan",
      "qr-code": "QR code",
      "clipboard-list": "Checklist",
      "list-checks": "To-do list",
      "notebook-pen": "Notes",
      "notebook-tabs": "Notebook tabs",
      files: "Files",
      "file-code": "Code file",
      "file-json": "JSON file",
      "file-archive": "Archive file",
      "file-spreadsheet": "Spreadsheet",
      "file-search": "File search",
      "folder-open": "Open folder",
      github: "GitHub",
      gitlab: "GitLab",
      library: "Library",
      "square-pen": "Edit",
      languages: "Translation",
      "user-round": "User",
      users: "Team",
      "audio-lines": "Audio waveform",
      headphones: "Headphones",
      mic: "Microphone",
      film: "Film",
      clapperboard: "Video editing",
      radio: "Radio",
      podcast: "Podcast",
      youtube: "YouTube",
      calendar: "Calendar",
      "calendar-days": "Schedule",
      clock: "Clock",
      timer: "Timer",
      "alarm-clock": "Alarm",
      bell: "Notifications",
      "bell-ring": "Reminder",
      contact: "Contacts",
      "chart-bar": "Bar chart",
      "chart-pie": "Pie chart",
      "chart-line": "Line chart",
      table: "Data table",
      "circle-dollar-sign": "Cost",
      "credit-card": "Credit card",
      wallet: "Wallet",
      "shopping-cart": "Shopping cart",
      briefcase: "Work",
      "building-2": "Company",
      store: "Store",
      map: "Map",
      "map-pin": "Location",
      compass: "Compass",
      plane: "Travel",
      rocket: "Launch",
      sparkles: "Sparkles",
      zap: "Lightning",
      "brain-circuit": "Artificial intelligence",
      "flask-conical": "Experiment",
      "gamepad-2": "Gaming",
      puzzle: "Puzzle",
      component: "Component",
      package: "Package"
    }
  },
  nav: {
    category: "Tools",
    articles: "Articles",
    about: "About Us",
    featured: "Featured",
    tools: "Tools",
    admin: "Admin"
  },
  hero: {
    eyebrow: "Tool directory",
    title: "Tools",
    description:
      "Discover curated tools and resources to accelerate your indie development journey."
  },
  home: {
    browseCategories: (count) => `Explore ${count} Featured Tool Categories`,
    titleTop: "Build Faster with",
    titleBottom: "Better Tools",
    description:
      "Discover useful tools that help indie developers ship, promote, and grow products faster.",
    exploreAll: "Explore All",
    latestTools: "Latest Tools",
    latestArticles: "Latest Articles",
    moreTools: "More Tools",
    moreArticles: "More Articles",
    heroStatsTools: "Curated tools",
    heroStatsCategories: "Tool categories",
    heroStatsUpdated: "Always fresh",
    heroStatsLanguages: "Interface languages",
    previewLabel: "Tool directory preview",
    previewSearchPlaceholder: "Search tools, categories or articles",
    previewSearchSuggestTitle: "Browse by category",
    previewSearchHintSelect: "Select",
    previewSearchHintOpen: "Open",
    previewSearchHintClose: "Close",
    previewSidebarTitle: "Categories",
    previewAllTools: "All tools",
    categoriesMarqueeLabel: "Tool categories",
    marqueeTitle: "Browse by category, find your next tool",
    marqueeCardMeta: "Browse",
    audienceTitle: "Built for people who discover tools",
    audienceDescription:
      "Whether you are hunting for tools, looking for ideas, or want your project to be seen, there is a way in.",
    audienceCards: [
      {
        title: "Indie developers",
        description:
          "Find infrastructure, productivity tools and open-source projects you can adopt today, without the guesswork."
      },
      {
        title: "Content creators",
        description:
          "Read practical articles and resource roundups that put tools to work in real workflows."
      },
      {
        title: "Open-source authors",
        description:
          "Submit your project so people already looking for something like it can find you."
      }
    ],
    featuresTitle: "One site for discovery, reading and sharing",
    featuresDescription:
      "Scattered tool information, organized into a directory you can keep browsing.",
    features: [
      {
        tag: "directory",
        title: "Curated tool library",
        description:
          "Hand-picked open-source and practical internet projects, updated by category with a clear summary and direct link for every tool."
      },
      {
        tag: "browse",
        title: "Clear categories and icons",
        description:
          "Narrow things down by category, each with a recognizable icon and tool count, so you can spot the right direction at a glance."
      },
      {
        tag: "read",
        title: "Articles and roundups",
        description:
          "From getting-started guides to selection notes, articles explain how tools fit into real workflows, with categories and tags for reading by topic."
      },
      {
        tag: "search",
        title: "Quick search",
        description:
          "Press Ctrl K anytime to search tools, categories and articles. Pick a match with the arrow keys and hit Enter to open its details."
      },
      {
        tag: "submit",
        title: "Open submissions",
        description:
          "Found something great? Paste a GitHub repository URL to load public details automatically, then confirm and submit through a public issue."
      },
      {
        tag: "comfort",
        title: "Dark mode and two languages",
        description:
          "Follow the system or switch between light and dark themes manually. The interface speaks Simplified Chinese and English and remembers your choice."
      }
    ],
    featureAllCategories: "All categories",
    featureCategoryTools: (count) => `${count} tools`,
    featureSubmitRepo: "Repository URL",
    featureSubmitName: "Name",
    featureSubmitCategory: "Category",
    featureSubmitDescription: "Description",
    featureSubmitHint: "You confirm on GitHub before submitting",
    latestToolsDescription: "Recently added tools, updated continuously.",
    latestArticlesDescription:
      "Tutorials, announcements and roundups to help you put tools to work.",
    faqTitle: "Frequently asked questions",
    faqItems: (siteName) => [
      {
        question: `What is ${siteName}?`,
        answer: `${siteName} is an open-source tool directory and content platform for collecting, organizing, and showcasing useful internet projects. It also publishes articles, aggregates RSS feeds, and can push content to Telegram.\n\nIt is built with React, TypeScript, and Cloudflare Pages Functions, with data stored in Cloudflare D1, so there is no traditional server to maintain. The public site handles browsing, search, and tool submissions, while the admin workspace manages tools, articles, feeds, site settings, and backups.`
      },
      {
        question: `Is ${siteName} open source? Can I self-host it?`,
        answer: `Yes. ${siteName} is released under the MIT license and hosted on GitHub (shaoyouvip/htools), so you can inspect, modify, and deploy your own copy.\n\nAll you need is a Cloudflare account: fork or import the repository, connect it to Cloudflare Pages, create a D1 database bound as DB, and configure the admin password and other environment variables. Database tables are initialized or upgraded automatically on the first API request, with no manual migration.`
      },
      {
        question: `Does ${siteName} cost anything?`,
        answer: `No. The project is free and open source. Browsing the directory, reading articles, and recommending tools are all free; signing in is only for the admin console.\n\nWhen you self-host, all data stays in your own Cloudflare account. Any cost comes only from your Cloudflare Pages and D1 usage under your Cloudflare plan.`
      },
      {
        question: "How do I recommend a tool?",
        answer:
          "Open the Submit Tool page and fill in the project URL, name, description, and category. If you provide a GitHub repository URL, the public repository details are loaded automatically.\n\nThe site first checks whether the project is already listed. If it is new, your details are carried over to GitHub as a public issue for the maintainers to review, keeping the whole process transparent."
      },
      {
        question: "What can I manage in the admin workspace?",
        answer:
          "The admin workspace covers tools and categories (including category icons), tool details, Markdown articles, RSS feeds, and site settings in one place.\n\nFeed entries can be converted into on-site articles, and you can import a public /api/htools.json tool source from another site. The database starts empty; you can import the default tool source or add entries manually."
      },
      {
        question: "Can I push content to Telegram?",
        answer:
          "Yes. Add a Telegram Bot Token, then set the destination and test the connection in the admin workspace. Tools, articles, feed items, and custom messages can all be pushed to Telegram and reviewed in one place.\n\nTo avoid unwanted noise, every push is triggered manually by an administrator."
      },
      {
        question: "What does the GitHub integration do?",
        answer:
          "When a GitHub repository URL is provided, its public metadata is filled in automatically. Tool detail pages can show repository information, releases, and a cached README stored on your site, so visitors do not wait on GitHub.\n\nSetting GITHUB_TOKEN raises the server-side rate limit; without it, the app falls back to anonymous requests, which still work within GitHub's public limits."
      },
      {
        question: "Is AI required?",
        answer:
          "No. AI is optional. After binding Workers AI to your Cloudflare Pages project, you can pick a model in the admin service settings to generate tool descriptions, article summaries, and tags, or convert common documents to Markdown.\n\nIf it is not bound or enabled, everything else keeps working and all content can still be edited by hand."
      },
      {
        question: "Is there built-in analytics?",
        answer:
          "Yes. Anonymous tool analytics are built in, with no third-party analytics service required. Tool visits and outbound clicks are counted per calendar day in Beijing time, and the admin workspace shows trends and rankings.\n\nOnly anonymous events are recorded, not personal identities."
      },
      {
        question: "Which themes and languages are supported?",
        answer:
          "Light, dark, and system themes are available, along with Simplified Chinese and English. Your choice is remembered after switching.\n\nThe site also ships sitemap, RSS, and JSON Feed outputs, and tunes metadata for search engines and AI agents."
      },
      {
        question: "Can I back up or migrate my data?",
        answer:
          "Yes. The admin workspace provides full backup and restore, so tools, articles, feeds, and site settings can be exported and imported together.\n\nThe public /api/htools.json source can also be imported by other sites, which makes it easy to sync directory data across instances."
      },
      {
        question: "Can I change the site name and appearance in the admin?",
        answer:
          "Yes. The site name, icon, homepage copy, category icons, and footer can all be adjusted in the admin settings, and the public site updates to match without code changes.\n\nFor example, after renaming the site, the navigation, footer brand, and the site name used in the homepage FAQ all follow the new name."
      }
    ],
    ctaTitle: "Ready to find your next favorite tool?",
    ctaDescription:
      "Browse the full directory now, or share a project you are working on.",
    footerDescription:
      "Explore curated tools and resources to accelerate your indie development journey.",
    footerProduct: "Product",
    footerSupport: "Support",
    footerOther: "Other",
    footerMore: "More",
    email: "Email",
    blog: "Blog",
    countdown: "Home",
    about: "About Us",
    privacy: "Privacy Policy",
    terms: "Terms",
    copyright: "© 2026 HTools. All rights reserved."
  },
  articlesPage: {
    title: "Articles",
    description: "Read tutorials, announcements, and resource roundups for practical ideas.",
    allPosts: "All posts",
    latestPost: "Latest post",
    showLatestCard: "Latest post card"
  },
  toolsPage: {
    allTools: "All tools",
    featuredTool: "Featured tool",
    showFeaturedCard: "Featured card"
  },
  pagination: {
    label: "Pagination",
    previous: "Previous page",
    next: "Next page",
    page: (page) => `Page ${page}`,
    more: "More pages"
  },
  categoryScroll: {
    previous: "Scroll categories left",
    next: "Scroll categories right"
  },
  publicMeta: {
    aboutDescription:
      "Learn about this site's background, directory focus, and maintenance approach.",
    privacyDescription:
      "Learn how this site collects, uses, and protects information related to visits and features.",
    termsDescription:
      "Review the rules that apply when using this site's directory, articles, and submission features."
  },
  actions: {
    menu: (name) => `${name} actions`,
    retry: "Retry",
    submitTool: "Submit Tool",
    toggleTheme: "Toggle theme",
    toggleLanguage: "Switch language",
    featured: "Featured",
    login: "Login",
    visit: "Visit",
    demo: "Demo",
    viewDetails: "View details",
    close: "Close",
    confirm: "Confirm",
    home: "Home",
    backHome: "Back Home",
    add: "Add",
    addTool: "Add Tool",
    sort: "Sort",
    submit: "Submit",
    saveSettings: "Save Settings",
    copy: "Copy",
    logout: "Logout",
    clearFilters: "Clear filters"
  },
  search: {
    trigger: "Search",
    quick: "Quick search...",
    placeholder: "Search products, pages, and features...",
    recent: "Recently visited",
    noRecent: "No recently visited pages",
    suggestions: "Search suggestions",
    actionsTitle: "Pages and features",
    resultsTitle: "Tool results",
    articleResultsTitle: "Article results",
    noResultsTitle: "No results",
    noResultsDescription: "Try another keyword or open a common destination.",
    browseTools: "Browse all tools and categories",
    readArticles: "Read articles and resource notes",
    submitTool: "Recommend a new open-source project",
    about: "Learn about this site and project",
    admin: "Open the admin console",
    hintNavigate: "Navigate",
    hintSelect: "Select",
    hintClose: "Close"
  },
  theme: {
    light: "Light",
    dark: "Dark",
    system: "System"
  },
  empty: {
    categoriesUnavailable: "Categories are temporarily unavailable. You can continue browsing.",
    libraryTitle: "The tool library is empty",
    libraryDescription:
      "There are no tools yet. Go to Check / Import and import the default subscription source.",
    libraryAction: "Go to Check / Import",
    connectionTitle: "Site data connection issue",
    connectionDescription:
      "Check that your project is correctly bound to a database.",
    title: "No tools found",
    description: "Try another category or a shorter search term."
  },
  submit: {
    title: "Submit Tool",
    heading: "Submit a tool to HTools",
    description:
      "Fill in the project details, then continue to GitHub. Approved tools can be added to the directory."
  },
  submitPage: {
    title: "Submit Tool",
    heading: "Submit Tool",
    description:
      "Share the project name, URL, description, and category, then continue to GitHub to confirm the issue.",
    guideIntroTitle: "Help maintain a practical tool directory",
    guideIntroDescription: (siteName) =>
      `${siteName} accepts tool recommendations through GitHub issues. A GitHub repository URL can load public details automatically, and you make the final submission on GitHub so discussion and review stay transparent.`,
    guideTitle: "Submission notes",
    guideDescription:
      "Make sure the project URL is publicly reachable. GitHub projects can load repository details automatically, while other projects can be entered manually.",
    guideContentTitle: "Submission content",
    guideContentDescription:
      "Review the project name, URL, short description, tags, and closest category. Automatically loaded details can still be edited.",
    guideReviewTitle: "Review flow",
    guideReviewDescription: (siteName) =>
      `${siteName} first checks whether the project is already listed. New projects continue to GitHub with prepared issue content for your confirmation.`,
    guideAfterTitle: "Good to know",
    guideAfterDescription:
      "Automatic loading does not overwrite your manual edits. Prefer a stable official URL; maintainers can adjust the category during review.",
    namePlaceholder: "Enter tool name",
    descriptionPlaceholder: "Use 1-2 sentences to describe the tool's main features and purpose",
    urlPlaceholder: "e.g. https://github.com/shaoyouvip/htools or shaoyouvip/htools",
    categoryLabel: "Type",
    settingsUnavailable: "GitHub submissions are disabled or unavailable.",
    alreadyListed: "This project is already listed. No duplicate submission is needed.",
    checkFailed: "Unable to check whether this project is already listed. Try again later.",
    issueUrlFailed: "Unable to create the GitHub submission URL. Check the repository settings.",
    githubMetadataAction: "Read Repo",
    githubMetadataSuccess: "GitHub repository information loaded.",
    githubMetadataNotFound: "No public GitHub repository was found.",
    githubMetadataRateLimited: "The GitHub public API rate limit was reached. Try again later.",
    githubMetadataTimeout: "GitHub metadata request timed out. Check your connection and try again.",
    githubMetadataFailed: "Unable to load GitHub repository information. Check the project URL.",
    submitHint: "You will continue to GitHub to review and create a public issue.",
    validationNameRequired: "Enter a tool name.",
    validationNameTooLong: "Keep the name under 100 characters.",
    validationUrlRequired: "Enter the project URL.",
    validationUrlInvalid: "Enter a valid HTTP or HTTPS URL.",
    validationDescriptionRequired: "Enter a description.",
    validationDescriptionTooLong: "Keep the description under 1,000 characters.",
    validationCategoryRequired: "Choose a category.",
    projectInfoTitle: "Project information",
    projectInfoDescription:
      "Add the public project details. GitHub repositories can load the name, description, and tags automatically.",
    categoryDescription: "Choose the single category that best matches the project."
  },
  tool: {
    featured: "Featured",
    previewAlt: (name) => `${name} website preview`
  },
  markdownCode: {
    copyFailed: "Copy failed. Select the code and copy it manually."
  },
  markdownEditor: {
    modeLabel: "Editing mode",
    modes: {
      edit: "Edit content",
      preview: "View content"
    },
    toolbarLabel: "Markdown formatting",
    preview: "Content preview",
    previewEmpty: "There is no content to preview.",
    actions: {
      heading: "Heading",
      bold: "Bold",
      italic: "Italic",
      quote: "Quote",
      list: "List",
      code: "Code",
      table: "Table",
      link: "Link"
    }
  },
  admin: {
    dashboard: "Dashboard",
    directoryService: "Console",
    platform: "Platform",
    toolLibrary: "Tool Library",
    settings: "Settings",
    rootUser: "Admin",
    collapseSidebar: "Collapse sidebar",
    expandSidebar: "Expand sidebar",
    searchPlaceholder: "Search tools",
    manageTools: "Manage tools",
    sortLatest: "Latest first",
    sortOldest: "Oldest first",
    sortLatestShort: "New",
    sortOldestShort: "Old",
    emptyTitle: "No matching tools",
    emptyDescription: "Try another search term or refresh the tool list.",
    password: "Password",
    passwordRequired: "Enter the password",
    turnstileRequired: "Complete the verification first.",
    turnstileServerFailed: "The verification service is temporarily unavailable. Try again later.",
    editTool: "Edit Tool",
    deleteTool: "Delete Tool",
    editAction: "Edit",
    deleteAction: "Delete",
  },
  linkCheck: {
    timeout: "Timeout",
    timeoutHelp:
      "Wait up to 9 seconds per link; when proxy fallback is enabled in system settings, network errors will try the proxy.",
    batchSize: "Batch size",
    batchSizeHelp: "Check up to 10 links per batch.",
    start: "Start Check",
    stop: "Stop",
    reload: "Reload Links",
    clear: "Clear Results",
    exportCsv: "Export CSV",
    total: "Target Links",
    checked: "Checked",
    normal: "Normal",
    abnormal: "Abnormal",
    networkError: "Network Error",
    progressTitle: "Progress",
    progressText: (checked, total) => `Checked ${checked} / ${total} links`,
    progressStopped: "Check stopped. Current results are kept.",
    resultsTitle: "Results",
    resultsDescription:
      "Abnormal links are shown by default. Filter by status code or view all results.",
    tabsAbnormal: (count) => `Abnormal (${count})`,
    tabsStatus: (status, count) => `${status} (${count})`,
    tabsAll: (count) => `All (${count})`,
    tableTool: "Tool",
    tableType: "Type",
    tableUrl: "Target URL",
    tableStatusCode: "Status",
    tableResult: "Result",
    tableDuration: "Duration",
    tableError: "Error",
    tableAction: "Action",
    linkTypeOfficial: "Project URL",
    linkTypeDemo: "Demo site",
    resultNormal: "Normal",
    resultAbnormal: "Abnormal",
    resultNetworkError: "Network Error",
    durationMs: (duration) => `${duration} ms`,
    emptyNotStarted: "No check has started yet.",
    emptyNoBrokenLinks: "No abnormal links were found this time.",
    emptyNoMatchingResults: "No results match the current filter.",
    messages: {
      empty: "There are no links to check.",
      completed: "Link check completed.",
      stopped: "Link check stopped.",
      reloaded: "Link list reloaded."
    }
  },
  form: {
    addDescription: "Enter the tool's public information, category, and display content, then save it to the library.",
    editDescription: "Edit the tool's public information, category, and display content, then save the changes to the library.",
    name: "Name",
    namePlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.name,
    url: "Project URL",
    urlPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.url,
    demoUrl: "Demo site",
    demoUrlPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.demoUrl,
    image: "Preview image",
    imagePlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.image,
    imageUpload: "Upload Image",
    imageUploadUnavailable: "Image upload is not available yet.",
    imageUploadSuccess: "Image uploaded and inserted. Save to apply it.",
    category: "Tool category",
    description: "Description",
    descriptionPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.description,
    tags: "Tags",
    tagsPlaceholder: ADMIN_RESOURCE_FIELD_EXAMPLES.en.tags,
    githubMetadata: "Read Repo",
    githubMetadataUnavailable: "Enter a valid GitHub repository URL first.",
    featuredTool: "Featured tool",
    regularTool: "Regular tool",
    createdAt: "Listed time",
    createdAtHelp: "Blank uses the current time when saving.",
    createdAtAction: "Pick Time",
    saveTool: "Save Tool"
  },
  githubSettings: {
    statusEnabled: "Enabled",
    statusDisabled: "Disabled",
    owner: "Repository Owner",
    repo: "Repository Name",
    labels: "Issue Labels",
    labelsPlaceholder: "tool-submission, pending-review",
    saved: "GitHub submission settings saved.",
  },
  status: {
    loginFailed: "Login failed.",
    sessionExpired: "Your session has expired. Please log in again.",
    toolUpdated: "Tool updated.",
    toolCreated: "Tool created.",
    saveFailed: "Save failed.",
    deleteConfirmTitle: "Are you sure?",
    deleteConfirmDescription:
      "This action cannot be undone. This will permanently delete the tool from the server.",
    deleteCancel: "Cancel",
    toolDeleted: "Tool deleted.",
    deleteFailed: "Delete failed.",
    featuredEnabled: "Marked as featured.",
    featuredDisabled: "Featured mark removed.",
    featuredConfirmTitle: (nextFeatured) =>
      nextFeatured ? "Mark this tool as featured?" : "Remove this tool from featured?",
    featuredConfirmDescription: (nextFeatured) =>
      nextFeatured
        ? "This tool will appear in the featured category."
        : "This tool will be removed from the featured category.",
    featuredDraftEnabled: "Marked as featured. Save the tool to apply it.",
    featuredDraftDisabled: "Featured mark removed. Save the tool to apply it.",
    publishedConfirmTitle: (nextPublished) =>
      nextPublished ? "Publish this article?" : "Move this article to draft?",
    publishedConfirmDescription: (nextPublished) =>
      nextPublished
        ? "Visitors will be able to view this article after it is published."
        : "This article will no longer be publicly visible as a draft.",
    githubMetadataApplied: "GitHub repository info loaded.",
  },
  errors: {
    requestFailed: "Request failed. Try again shortly.",
    networkError: "Network connection failed. Check your connection and try again.",
    timeout: "Request timed out. Try again shortly.",
    unauthorized: "Your session has expired. Sign in again.",
    forbidden: "You do not have permission to perform this action.",
    notFound: "The requested content does not exist or has been removed.",
    conflict: "This content has changed. Refresh and try again.",
    rateLimited: "Too many requests. Try again shortly.",
    serverError: "The server cannot process this request right now. Try again shortly.",
    invalidRequest: "The submitted content is invalid. Check it and try again.",
    databaseUpgradeRequired: "This feature needs an administrator to upgrade the database. Other pages remain available."
  },
  categories: {
    All: "All",
    Backend: "Backend",
    Database: "Database",
    "Web Framework": "Web Framework",
    "UI Framework": "UI Framework",
    "API Tools": "API Tools",
    Productivity: "Productivity",
    "Short Link": "Short Link",
    Analytics: "Analytics",
    Blog: "Blog",
    "Image Hosting": "Image Hosting",
    "Browser Extension": "Browser Extension",
    Prototype: "Prototype",
    Authentication: "Authentication",
    Payment: "Payment",
    "Ideas Creativity": "Ideas Creativity",
    Ads: "Ads",
    I18N: "I18N",
    "Customer Support": "Customer Support",
    "Docs Tools": "Docs Tools",
    "Font Resources": "Font Resources",
    "Screen Recording": "Screen Recording",
    "Info Channel": "Info Channel",
    "Project Management": "Project Management",
    "Deploy Service": "Deploy Service",
    "Protocol Generator": "Protocol Generator",
    "Icon Resources": "Icon Resources",
    "Media Resources": "Media Resources",
    "Media Tools": "Media Tools",
    "SSL Certificate": "SSL Certificate",
    "Logo Design": "Logo Design",
    "Domain Service": "Domain Service",
    "Product Launch": "Product Launch",
    Tunnel: "Tunnel",
    Acceleration: "Acceleration",
    "Speed Test": "Speed Test",
    Monitoring: "Monitoring",
    "Other Tools": "Other Tools",
    Email: "Email",
    "File Sharing": "File Sharing",
    "Developer Tools": "Developer Tools",
    "AI Tools": "AI Tools",
    "SEO Opt": "SEO Opt"
  }
};
