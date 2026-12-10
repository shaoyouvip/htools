export type ToolCounts = { views: number; converted: number; official: number; github: number; demo: number };
export type ToolDaily = ToolCounts & { day: string; tool_id: string; last_at: string };
export type DailyAudience = { day: string; visitors: number };
export type TrendDay = ToolCounts & DailyAudience;
export type ToolAnalyticsReport = {
  trend: TrendDay[];
  totalTools: number;
  activeTools: number;
  categories: (ToolCounts & { category: string })[];
  popular: (ToolCounts & { id: string; name: string; category: string })[];
};
