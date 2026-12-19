import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./App";
import { preloadArticleMarkdownContent } from "./components/ArticleDetailContent";
import { initReloadScrollRestore } from "./scroll-restore";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element not found");
}

const appRoot: HTMLElement = root;
initReloadScrollRestore();

function canHydrateSsr() {
  if (!appRoot.hasAttribute("data-ssr-fallback")) return false;
  try {
    const ssrLocale = document.documentElement.lang.toLowerCase().startsWith("zh") ? "zh" : "en";
    const storedLocale = window.localStorage.getItem("htools_locale");
    const preferredLocale = storedLocale || navigator.language || "zh";
    const clientLocale = preferredLocale.toLowerCase().startsWith("zh") ? "zh" : "en";
    if (clientLocale !== ssrLocale) return false;
    const rawBootstrap = document.getElementById("page-bootstrap-data")?.textContent;
    if (rawBootstrap) {
      const bootstrap = JSON.parse(rawBootstrap) as {
        toolsList?: { showFeaturedCard?: boolean };
        articlesList?: { showLatestCard?: boolean };
      };
      if (bootstrap.toolsList) {
        const clientShow =
          window.localStorage.getItem("htools_tools_featured_card") !== "0";
        if (clientShow !== Boolean(bootstrap.toolsList.showFeaturedCard)) return false;
      }
      if (bootstrap.articlesList) {
        const clientShow =
          window.localStorage.getItem("htools_articles_latest_card") !== "0";
        if (clientShow !== Boolean(bootstrap.articlesList.showLatestCard)) return false;
      }
    }
  } catch {
    return false;
  }
  return true;
}

function renderApp() {
  const hydrate = canHydrateSsr();
  appRoot.removeAttribute("data-ssr-fallback");
  delete document.documentElement.dataset.jsBoot;

  if (hydrate) {
    hydrateRoot(appRoot, <App />);
  } else {
    createRoot(appRoot).render(<App />);
  }
}

// 文章详情首屏保留服务端渲染内容可见，等 Markdown 渲染包就绪后直接接管服务端 DOM，
// 避免等待期间空白、骨架屏或整树替换；加载失败时仍渲染应用以保留重试路径。
if (document.getElementById("article-detail-data")) {
  delete document.documentElement.dataset.jsBoot;
  void preloadArticleMarkdownContent().then(renderApp, renderApp);
} else {
  renderApp();
}
