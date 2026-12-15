export const ADMIN_AI_MODELS = [
  "@cf/qwen/qwen3.8-27b",
  "@cf/openai/gpt-oss-20b",
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/meta/llama-4-scout-17b-16e-instruct"
] as const;

export type AdminAiModel = (typeof ADMIN_AI_MODELS)[number];

export const ADMIN_AI_MODEL_LABELS: Record<AdminAiModel, string> = {
  "@cf/qwen/qwen3.8-27b": "Qwen3.8 27B",
  "@cf/openai/gpt-oss-20b": "GPT-OSS 20B",
  "@cf/google/gemma-4-26b-a4b-it": "Gemma 4 26B",
  "@cf/meta/llama-4-scout-17b-16e-instruct": "Llama 4 Scout 17B"
};

export type AdminAiModelHint = {
  badge: string;
  description: string;
};

export const ADMIN_AI_MODEL_HINTS: Record<
  AdminAiModel,
  Record<"zh" | "en", AdminAiModelHint>
> = {
  "@cf/qwen/qwen3.8-27b": {
    zh: {
      badge: "综合推荐",
      description: "长上下文且支持图片，适合文章、复杂内容和日常生成。"
    },
    en: {
      badge: "Best overall",
      description: "Long context and image support make it suitable for articles, complex content, and everyday generation."
    }
  },
  "@cf/openai/gpt-oss-20b": {
    zh: {
      badge: "速度优先",
      description: "响应较快，适合名称、简介、摘要和标签等高频任务。"
    },
    en: {
      badge: "Fast choice",
      description: "Fast responses make it ideal for frequent names, descriptions, summaries, and tags."
    }
  },
  "@cf/google/gemma-4-26b-a4b-it": {
    zh: {
      badge: "省免费额度",
      description: "免费额度消耗较低，支持长上下文和图片，适合大量或较长内容。"
    },
    en: {
      badge: "Lowest usage",
      description: "Uses less free-tier quota, with long context and image support for frequent or long-form work."
    }
  },
  "@cf/meta/llama-4-scout-17b-16e-instruct": {
    zh: {
      badge: "图片任务",
      description: "响应较快并支持图片，适合较短简介和图片相关内容。"
    },
    en: {
      badge: "Image tasks",
      description: "Fast responses and image support make it suitable for shorter descriptions and image-related content."
    }
  }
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
