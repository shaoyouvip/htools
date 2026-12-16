// 隐私模式、禁用存储或非法 URL 编码等环境会让浏览器 API 直接抛错，统一在这里降级处理。

export function readLocalStorage(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeLocalStorage(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // 存储不可用或配额已满时忽略，界面状态继续保存在内存中。
  }
}

export function removeLocalStorage(key: string) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // 存储不可用时忽略。
  }
}

export function safeDecodeURIComponent(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    // 非法百分号编码时保留原始值，交给后续接口按未找到处理，避免渲染阶段抛错。
    return value;
  }
}
