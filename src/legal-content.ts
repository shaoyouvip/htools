import type { Locale } from "./i18n";

export type LegalPageKind = "privacy" | "terms";

export function getLegalPageContent(kind: LegalPageKind, locale: Locale, siteName: string) {
  const isZh = locale === "zh";

  if (kind === "privacy") {
    return isZh
      ? {
          title: "隐私政策",
          intro: `${siteName} 只在提供、保护和改进站点功能所需的范围内处理信息，不出售用户数据，也不将访问数据用于广告画像。`,
          updatedAt: "最后更新：2026-07-20",
          sections: [
            {
              title: "我们会处理哪些信息",
              paragraphs: [
                "你无需注册账号即可浏览公开内容。访问站点时，托管与安全基础设施可能处理 IP 地址、请求时间、访问页面、浏览器或设备信息，以及必要的安全和性能日志。",
                "当你使用工具提交功能时，项目地址会发送给本站用于检查是否已收录；GitHub 仓库公开信息由你的浏览器直接向 GitHub 读取，名称、简介、分类和标签等表单内容只在浏览器中用于生成预填 Issue，并在跳转 GitHub 后由你确认。本站不接收或保存 GitHub 登录资料、访问令牌和未提交表单。"
              ],
              items: [
                "用于重复检查的项目地址，以及你最终选择在 GitHub 公开提交的工具信息。",
                "管理员浏览器本地保存的后台会话令牌，以及启用 Cloudflare Turnstile 时短暂处理的验证令牌和必要安全信号。",
                "保存在当前浏览器中的语言、主题和站点设置缓存。"
              ]
            },
            {
              title: "信息如何使用",
              paragraphs: [
                "我们使用这些信息提供页面和搜索结果、保存你的本地偏好、检查重复工具、生成 GitHub Issue 预填内容、验证管理员请求、排查故障，并了解站点整体使用情况。",
                "我们不会出售这些信息，也不会将其用于跨站广告追踪或自动化用户画像。"
              ]
            },
            {
              title: "工具详情页统计",
              paragraphs: ["详情页在可见时向本站记录一次访问及官网、GitHub 或演示链接的点击，不设置统计 Cookie。只在内存中用网络地址和浏览器标识计算每日轮换密钥的散列，不保存原始 IP 或浏览器标识。不同日期不关联访客。首次收到北京时间新一天的事件时清理旧去重标识和超过 90 天的汇总；备份仅含汇总。开启浏览器 DNT 或 GPC 时不记录。"]
            },
            {
              title: "Umami 访问统计",
              paragraphs: [
                "仅当站点管理员完成配置并在后台启用后，页面才会加载 Umami 统计。未启用时，本站不会向 Umami 发送访问数据。",
                "启用后，Umami 可能处理访问页面、来源页面、浏览器、操作系统、设备类型、国家或地区等用于汇总统计的技术信息，以及站点配置的匿名访问事件。本站使用这些数据分析访问趋势和改进内容，不用于广告追踪。Umami 的实际处理与保留方式取决于管理员所连接的自托管或第三方 Umami 服务。"
              ]
            },
            {
              title: "浏览器存储与安全验证",
              paragraphs: [
                "Cloudflare Turnstile 在管理员登录启用时可能使用完成安全验证所需的技术。语言、主题和站点设置缓存保存在浏览器中；管理员登录后，后台会话令牌也保存在管理员当前浏览器中。这些数据可以通过浏览器设置清除。",
                "本站不会仅因普通浏览而要求你创建站内用户账号。"
              ]
            },
            {
              title: "公开提交与内容来源",
              paragraphs: [
                "通过 GitHub 提交的工具信息会被发送到站点配置的 GitHub 仓库，并可能作为公开 Issue 展示。请勿提交密钥、账号、私人联系方式或其他不希望公开的信息。",
                "站内部分文章可能由管理员从 RSS 源同步并整理。原始来源可能包含作者名称、文章链接、发布时间和摘要等公开信息，站点会在适用位置保留来源信息。"
              ]
            },
            {
              title: "第三方服务与外部资源",
              paragraphs: [
                "站点可能使用 Cloudflare 提供托管、数据库、安全验证与网络服务，使用 GitHub 读取公开仓库信息并接收由你确认创建的 Issue，并在启用后使用 Umami 进行访问统计。相关数据也会受到各服务提供方自身条款与隐私政策的约束。",
                "访问 GitHub 工具详情时，浏览器会读取公开仓库资料及所有者头像。打开 README 时，浏览器向本站读取公开文档；本站服务端可使用部署者配置的 GitHub 只读令牌向 GitHub 核对并缓存公开正文。访客不会收到该令牌；文档图片仍可能由原网站或配置的代理提供。",
                "工具、文章、订阅内容中的外部链接和图片可能由第三方网站直接提供，或按管理员配置通过代理服务加载。访问这些资源时，相应网站或代理服务可能收到必要的网络请求信息。"
              ]
            },
            {
              title: "保存、安全与你的选择",
              paragraphs: [
                "我们仅在实现相应功能、维护安全或满足合理管理需要的期限内保留信息，并采取与站点规模相适应的措施保护数据；但任何网络传输或存储方式都无法保证绝对安全。",
                "你可以不使用工具提交功能、清除浏览器中的本站本地数据，或停止访问本站。GitHub Issue 由你在 GitHub 页面确认创建；若希望更正或删除相关内容，请通过 GitHub 或联系维护者处理。"
              ]
            },
            {
              title: "政策更新与联系我们",
              paragraphs: [
                "站点功能或数据处理方式发生变化时，本政策可能随之更新，并在本页标注最新日期。如对隐私处理有疑问，可以通过项目 GitHub 仓库联系维护者。"
              ]
            }
          ]
        }
      : {
          title: "Privacy Policy",
          intro: `${siteName} processes information only as needed to provide, protect, and improve the site. We do not sell user data or use visit data for advertising profiles.`,
          updatedAt: "Last updated: July 20, 2026",
          sections: [
            {
              title: "Information We Process",
              paragraphs: [
                "You can browse public content without creating an account. When you visit, hosting and security infrastructure may process your IP address, request time, pages visited, browser or device information, and necessary security and performance logs.",
                "When you use tool submission, the project URL is sent to this site only to check whether it is already listed. Public repository data is requested directly from GitHub by your browser. Names, descriptions, categories, and tags remain in the browser while it prepares the issue, which you review after continuing to GitHub. This site does not receive or store GitHub login data, access tokens, or unsubmitted forms."
              ],
              items: [
                "Project URLs used for duplicate checks and tool information you ultimately choose to submit publicly on GitHub.",
                "The admin session token stored locally in an administrator's browser, plus short-lived Cloudflare Turnstile tokens and necessary security signals when verification is enabled.",
                "Language, theme, and cached site settings stored in the current browser."
              ]
            },
            {
              title: "How We Use Information",
              paragraphs: [
                "We use this information to deliver pages and search results, remember local preferences, check duplicate tools, prepare GitHub issue content, validate admin requests, troubleshoot problems, and understand overall site usage.",
                "We do not sell this information or use it for cross-site advertising tracking or automated user profiling."
              ]
            },
            {
              title: "Tool detail analytics",
              paragraphs: ["Visible tool pages record a visit and website, GitHub or demo clicks on this site without analytics cookies. Network address and browser information are used in memory with a daily rotating key; raw IP addresses and user agents are not stored. Visitors are not linked across days. The first event of a new Beijing calendar day (UTC+8) clears old deduplication identifiers and aggregates older than 90 days. Backups contain aggregates only. DNT and GPC opt out."]
            },
            {
              title: "Umami Analytics",
              paragraphs: [
                "The site loads Umami analytics only after an administrator has configured and enabled it. When it is disabled, this site sends no visit data to Umami.",
                "When enabled, Umami may process technical information used for aggregate statistics, such as the page visited, referrer, browser, operating system, device type, country or region, and anonymous events configured for the site. We use these statistics to understand traffic trends and improve content, not for advertising tracking. Actual processing and retention depend on the self-hosted or third-party Umami service connected by the administrator."
              ]
            },
            {
              title: "Browser Storage and Security Verification",
              paragraphs: [
                "When enabled for administrator login, Cloudflare Turnstile may use technologies required to complete security checks. Language, theme, and cached site settings are stored in the browser. After an administrator signs in, the admin session token is also stored in that administrator's current browser. These data can be cleared through browser settings.",
                "The site does not require you to create a site account merely to browse public content."
              ]
            },
            {
              title: "Public Submissions and Content Sources",
              paragraphs: [
                "Tool information submitted through GitHub is sent to the repository configured for the site and may be displayed as a public issue. Do not submit secrets, account data, private contact details, or anything you do not want to make public.",
                "Some articles may be synchronized and curated by administrators from RSS feeds. The original source may include public information such as the author name, article URL, publication time, and summary, and source information is retained where appropriate."
              ]
            },
            {
              title: "Third-Party Services and External Resources",
              paragraphs: [
                "The site may use Cloudflare for hosting, databases, security verification, and network services; GitHub for public repository data and issues you confirm; and Umami for analytics when enabled. Data handled by these providers is also subject to their own terms and privacy policies.",
                "For GitHub tools, your browser reads public repository details and the owner’s avatar. Opening the README requests a public document from this site. The server may use the operator’s GitHub read-only token to verify and cache public content. Visitors never receive that token. Images in the document may still load from their source or the configured proxy.",
                "External links and images in tools, articles, and content feeds may load directly from third-party sites or through a proxy configured by the administrator. The relevant site or proxy may receive network request information needed to serve the resource."
              ]
            },
            {
              title: "Retention, Security, and Your Choices",
              paragraphs: [
                "We retain information only as long as reasonably needed to provide the relevant feature, maintain security, or meet legitimate administrative needs, and use safeguards appropriate to the scale of the site. No method of online transmission or storage is completely secure.",
                "You may choose not to use tool submission, clear this site's local browser data, or stop using the site. GitHub issues are created only after you confirm them on GitHub; use GitHub or contact the maintainer to correct or remove related content."
              ]
            },
            {
              title: "Policy Changes and Contact",
              paragraphs: [
                "We may update this policy as site features or data practices change and will show the latest date on this page. For privacy questions, contact the maintainer through the project GitHub repository."
              ]
            }
          ]
        };
  }

  return isZh
    ? {
        title: "服务条款",
        intro: `访问或使用 ${siteName} 即表示你同意合理、合法地使用本站，并尊重内容作者、项目维护者和其他用户的权利。`,
        updatedAt: "最后更新：2026-07-20",
        sections: [
          {
            title: "服务范围与条款接受",
            paragraphs: [
              "本站用于整理和展示工具、项目、文章及由 RSS 源同步的内容，并提供搜索、分类浏览和工具提交等功能。部分功能可能由站点管理员按实际部署配置开启或关闭。",
              "如果你不同意本条款或隐私政策，请停止访问或使用相关功能。"
            ]
          },
          {
            title: "站点内容与外部服务",
            paragraphs: [
              "站点内容主要用于信息整理与参考，不代表本站对相关工具、项目、文章或观点的认可、担保或推荐。外部项目可能随时变更、停止服务或采用不同的使用条款。",
              "工具链接、演示站点、文章来源、外部图片和代理服务由相应第三方负责。离开本站后，你应自行阅读并遵守第三方的条款与隐私政策。"
            ]
          },
          {
            title: "工具提交与公开信息",
            paragraphs: [
              "你可以填写工具建议并前往站点配置的 GitHub 仓库。只有在你于 GitHub 页面确认后才会创建公开 Issue，并由维护者决定是否收录、编辑、标注、拒绝或关闭。",
              "提交即表示你确认有权提供相关信息，并允许本站在审核、整理和展示工具目录所需范围内复制、编辑和公开这些内容；原项目及其内容的权利仍归相应权利人所有。"
            ],
            items: [
              "请不要提交违法、侵权、恶意、欺诈或明显无关的内容。",
              "请不要提交密钥、账号、私人联系方式等敏感信息。",
              "提交内容应尽量真实、清晰，并指向可访问的项目页面。"
            ]
          },
          {
            title: "文章、RSS 内容与知识产权",
            paragraphs: [
              "部分文章可能由管理员从 RSS 源同步后筛选、整理或转换。原文、商标、项目名称、图片及其他受保护内容的权利归各自权利人所有，本站会在适用位置保留来源或原文链接。",
              "如果你认为本站内容侵犯了你的合法权利，请通过项目 GitHub 仓库提供具体页面和权利说明；维护者核实后可更正、补充来源或移除相关内容。"
            ]
          },
          {
            title: "禁止行为",
            paragraphs: [
              "你不得利用本站实施违法活动、攻击或干扰服务、绕过安全验证、批量滥用接口、冒充他人、抓取非公开数据，或传播恶意代码和侵权内容。维护者可以限制或停止明显影响站点安全与正常运行的访问。"
            ]
          },
          {
            title: "统计、安全与隐私",
            paragraphs: [
              "本站可能使用 Cloudflare 提供托管、安全验证和网络服务，并在管理员启用后使用 Umami 进行汇总访问统计。GitHub 公开仓库信息、公开提交、管理员会话、本地存储和其他信息处理方式以隐私政策为准。"
            ]
          },
          {
            title: "服务可用性与免责声明",
            paragraphs: [
              "本站按现状和可用状态提供，不保证内容始终准确、完整、及时、可访问，也不保证任何工具或文章适合你的特定用途。你应在访问、下载或使用第三方项目之前自行评估其安全性、许可和风险。",
              "在适用法律允许的范围内，因依赖站点信息、访问外部链接、使用第三方工具或服务中断产生的损失，由你自行承担相应风险。"
            ]
          },
          {
            title: "服务与条款变更",
            paragraphs: [
              "维护者可以根据运营、安全或功能需要调整、暂停或终止部分服务，并随站点变化更新本条款。更新内容会在本页公布并标注日期；更新后继续使用本站，即表示你接受修订后的条款。"
            ]
          },
          {
            title: "联系我们",
            paragraphs: [
              "如需反馈内容、权利或条款问题，可以通过项目 GitHub 仓库联系维护者。"
            ]
          }
        ]
      }
    : {
        title: "Terms of Service",
        intro: `By accessing or using ${siteName}, you agree to use the site reasonably and lawfully and to respect the rights of authors, project maintainers, and other users.`,
        updatedAt: "Last updated: July 20, 2026",
        sections: [
          {
            title: "Service Scope and Acceptance",
            paragraphs: [
              "The site organizes and displays tools, projects, articles, and content synchronized from RSS feeds, and provides features such as search, category browsing, and tool submission. Some features may be enabled or disabled by the administrator for a particular deployment.",
              "If you do not agree to these terms or the Privacy Policy, stop accessing the site or using the relevant features."
            ]
          },
          {
            title: "Site Content and External Services",
            paragraphs: [
              "Site content is organized primarily for information and reference. It does not constitute an endorsement, warranty, or recommendation of any tool, project, article, or opinion. External projects may change, stop operating, or apply different terms at any time.",
              "Tool links, demo sites, article sources, external images, and proxy services are operated by their respective third parties. After leaving this site, you are responsible for reviewing and following their terms and privacy policies."
            ]
          },
          {
            title: "Tool Submissions and Public Information",
            paragraphs: [
              "You may fill in a tool suggestion and continue to the GitHub repository configured for the site. A public issue is created only after you confirm it on GitHub, and it may be listed, edited, labeled, rejected, or closed by the maintainer.",
              "By submitting, you confirm that you may provide the information and permit the site to copy, edit, and publish it as needed to review, organize, and display the tool directory. Rights in the original project and its content remain with their respective owners."
            ],
            items: [
              "Do not submit illegal, infringing, malicious, deceptive, or clearly irrelevant content.",
              "Do not submit secrets, account data, private contact details, or sensitive information.",
              "Submissions should be accurate, clear, and point to accessible project pages."
            ]
          },
          {
            title: "Articles, RSS Content, and Intellectual Property",
            paragraphs: [
              "Some articles may be selected, curated, or converted by administrators after synchronization from RSS feeds. Rights in original articles, trademarks, project names, images, and other protected material remain with their respective owners, and source or original links are retained where appropriate.",
              "If you believe content on the site infringes your rights, contact the maintainer through the project GitHub repository with the specific page and an explanation of your rights. After review, the maintainer may correct, attribute, or remove the content."
            ]
          },
          {
            title: "Prohibited Conduct",
            paragraphs: [
              "You must not use the site for unlawful activity, attack or disrupt the service, bypass security checks, abuse APIs at scale, impersonate others, collect non-public data, or distribute malware or infringing content. The maintainer may restrict access that clearly threatens site security or normal operation."
            ]
          },
          {
            title: "Analytics, Security, and Privacy",
            paragraphs: [
              "The site may use Cloudflare for hosting, security verification, and network services, and may use Umami for aggregate traffic analytics after an administrator enables it. GitHub public repository data, public submissions, admin sessions, local storage, and other data practices are described in the Privacy Policy."
            ]
          },
          {
            title: "Availability and Disclaimer",
            paragraphs: [
              "The site is provided as is and as available. We do not guarantee that content is always accurate, complete, current, or accessible, or that any tool or article is suitable for your particular purpose. You are responsible for evaluating security, licensing, and risk before accessing, downloading, or using third-party projects.",
              "To the extent permitted by applicable law, you assume the risks of relying on site information, following external links, using third-party tools, or experiencing service interruptions."
            ]
          },
          {
            title: "Service and Term Changes",
            paragraphs: [
              "The maintainer may change, suspend, or discontinue parts of the service for operational, security, or feature-related reasons and may update these terms as the site changes. Updates will be posted here with a revised date. Continued use after an update means you accept the revised terms."
            ]
          },
          {
            title: "Contact",
            paragraphs: [
              "For content, rights, or terms-related questions, contact the maintainer through the project GitHub repository."
            ]
          }
        ]
      };
}
export function getDefaultLegalMarkdown(
  kind: LegalPageKind,
  locale: Locale,
  siteName: string
) {
  const content = getLegalPageContent(kind, locale, siteName);
  const sections = content.sections as Array<{
    title: string;
    paragraphs: string[];
    items?: string[];
  }>;

  return [
    `# ${content.title}`,
    content.intro,
    ...sections.flatMap((section) => [
      `## ${section.title}`,
      ...section.paragraphs,
      ...(section.items?.length
        ? [section.items.map((item) => `- ${item}`).join("\n")]
        : [])
    ]),
    content.updatedAt
  ].join("\n\n");
}
