const STORAGE_KEY = "htools_scroll_position";
const RESTORE_TIMEOUT_MS = 4000;

type SavedScrollPosition = {
  path: string;
  y: number;
};

let pendingY: number | null = null;
let restoreTimer: number | null = null;
let expectedScrollY = 0;

function currentPath() {
  return `${window.location.pathname}${window.location.search}`;
}

function readSavedPosition(): SavedScrollPosition | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedScrollPosition>;
    if (!parsed || typeof parsed.y !== "number" || parsed.path !== currentPath()) {
      return null;
    }
    return { path: parsed.path, y: parsed.y };
  } catch {
    return null;
  }
}

export function saveScrollPosition() {
  if (pendingY !== null) return;
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ path: currentPath(), y: Math.round(window.scrollY) })
    );
  } catch {
    // sessionStorage 不可用时忽略
  }
}

function cancelRestore() {
  finishRestore();
}

function handleScroll() {
  if (pendingY === null) return;
  if (Math.abs(window.scrollY - expectedScrollY) > 2) {
    finishRestore();
  }
}

function scrollToPosition(y: number) {
  expectedScrollY = y;
  window.scrollTo(0, y);
}

export function initReloadScrollRestore() {
  try {
    const entry = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (entry?.type !== "reload") return;
    const saved = readSavedPosition();
    if (!saved || saved.y <= 0) return;

    pendingY = saved.y;
    expectedScrollY = window.scrollY;
    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }

    window.addEventListener("wheel", cancelRestore, { passive: true });
    window.addEventListener("touchstart", cancelRestore, { passive: true });
    window.addEventListener("keydown", cancelRestore);
    window.addEventListener("pointerdown", cancelRestore, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });

    restoreTimer = window.setTimeout(() => {
      restoreTimer = null;
      if (pendingY === null) return;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      scrollToPosition(Math.min(pendingY, maxScroll));
      finishRestore();
    }, RESTORE_TIMEOUT_MS);
  } catch {
    finishRestore();
  }
}

export function restoreReloadScroll(settled = false) {
  if (pendingY === null) return;
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  if (maxScroll < pendingY) {
    if (!settled) return;
    scrollToPosition(maxScroll);
    finishRestore();
    return;
  }
  scrollToPosition(pendingY);
  finishRestore();
}

function finishRestore() {
  pendingY = null;
  if (restoreTimer !== null) {
    window.clearTimeout(restoreTimer);
    restoreTimer = null;
  }
  window.removeEventListener("wheel", cancelRestore);
  window.removeEventListener("touchstart", cancelRestore);
  window.removeEventListener("keydown", cancelRestore);
  window.removeEventListener("pointerdown", cancelRestore);
  window.removeEventListener("scroll", handleScroll);
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "auto";
  }
}
