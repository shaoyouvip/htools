export const ADMIN_AI_MODELS = [
  "@cf/qwen/qwen3.8-27b",
  "@cf/deepseek-ai/deepseek-v4-flash-0731",
  "@cf/zai-org/glm-5.3-flash",
  "@cf/moonshotai/kimi-k2.6",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/qwen/qwen3-30b-a3b-fp8",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
] as const;

export type AdminAiModel = (typeof ADMIN_AI_MODELS)[number];

export const ADMIN_AI_MODEL_LABELS: Record<AdminAiModel, string> = {
  "@cf/qwen/qwen3.8-27b": "Qwen3.8 27B",
  "@cf/deepseek-ai/deepseek-v4-flash-0731": "DeepSeek V4 Flash",
  "@cf/zai-org/glm-5.3-flash": "GLM-5.3 Flash",
  "@cf/moonshotai/kimi-k2.6": "Kimi K2.6",
  "@cf/meta/llama-4-scout-17b-16e-instruct": "Llama 4 Scout 17B",
  "@cf/qwen/qwen3-30b-a3b-fp8": "Qwen3 30B",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast": "Llama 3.3 70B"
};

export const DEFAULT_ADMIN_AI_MODEL: AdminAiModel = ADMIN_AI_MODELS[0];

export const ADMIN_AI_DOCUMENT_EXTENSIONS = [
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "html",
  "htm",
  "xml",
  "docx",
  "xls",
  "xlsx",
  "odt",
  "ods",
  "csv",
  "numbers"
] as const;

export const ADMIN_AI_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export type AdminAiTask =
  | "tool_name"
  | "article_title"
  | "telegram_title"
  | "tool_description"
  | "tool_tags"
  | "article_summary"
  | "article_tags"
  | "content_summary"
  | "content_tags"
  | "telegram_description"
  | "telegram_tags";
