const DAY_MS = 86_400_000;
const BEIJING_OFFSET_MS = 8 * 3_600_000;

// 只平移日历标签；数据库中的事件时间始终是原始 UTC 时刻。
export function beijingDay(instant: number) {
  return new Date(instant + BEIJING_OFFSET_MS).toISOString().slice(0, 10);
}

export function recentBeijingDays(instant: number, count: number) {
  return Array.from({ length: count }, (_, i) => beijingDay(instant - (count - 1 - i) * DAY_MS));
}

export function beijingMinute(instant: number) {
  return new Date(instant + BEIJING_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");
}
