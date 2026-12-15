import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledConfig = await compileTypescriptModule(
  new URL("../../shared/admin-ai.ts", import.meta.url)
);
const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url),
  { importReplacements: { "../shared/admin-ai": compiledConfig.url.href } }
);
const compiledAi = await compileTypescriptModule(
  new URL("../../functions/_ai.ts", import.meta.url),
  {
    importReplacements: {
      "./_shared": compiledShared.url.href,
      "../shared/admin-ai": compiledConfig.url.href
    }
  }
);

const [config, shared, ai] = await Promise.all([
  import(`${compiledConfig.url.href}?ai-upgrade=1`),
  import(`${compiledShared.url.href}?ai-upgrade=1`),
  import(`${compiledAi.url.href}?ai-upgrade=1`)
]);

after(async () => {
  await Promise.all([
    compiledConfig.cleanup(),
    compiledShared.cleanup(),
    compiledAi.cleanup()
  ]);
});

test("AI model catalog exposes only verified free models", () => {
  assert.equal(config.DEFAULT_ADMIN_AI_MODEL, "@cf/qwen/qwen3.8-27b");
  assert.deepEqual(config.ADMIN_AI_MODELS, [
    "@cf/qwen/qwen3.8-27b",
    "@cf/openai/gpt-oss-20b",
    "@cf/google/gemma-4-26b-a4b-it",
    "@cf/meta/llama-4-scout-17b-16e-instruct"
  ]);
  for (const model of config.ADMIN_AI_MODELS) {
    assert.ok(config.ADMIN_AI_MODELS.includes(model), `missing ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_LABELS[model], `missing label for ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_HINTS[model].zh.badge, `missing zh badge for ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_HINTS[model].zh.description, `missing zh hint for ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_HINTS[model].en.badge, `missing en badge for ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_HINTS[model].en.description, `missing en hint for ${model}`);
    assert.equal(shared.normalizeAdminAiModel(model), model);
  }
  for (const removed of [
    "@cf/deepseek-ai/deepseek-v4-flash-0731",
    "@cf/zai-org/glm-5.3-flash",
    "@cf/moonshotai/kimi-k2.6",
    "@cf/qwen/qwen3-30b-a3b-fp8",
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
  ]) {
    assert.equal(shared.normalizeAdminAiModel(removed), config.DEFAULT_ADMIN_AI_MODEL);
  }
  assert.equal(shared.normalizeAdminAiModel("@cf/unknown/model"), config.DEFAULT_ADMIN_AI_MODEL);
});

test("buildAdminAiPrompt guides concise descriptions and specific tags", () => {
  const descriptionPrompt = ai.buildAdminAiPrompt(
    "tool_description",
    "zh",
    { title: "HTools", description: "目录" }
  );
  assert.match(descriptionPrompt, /80-180 Chinese characters/);

  const tagsPrompt = ai.buildAdminAiPrompt(
    "tool_tags",
    "zh",
    { title: "HTools", description: "Cloudflare Pages directory" }
  );
  assert.match(tagsPrompt, /3-6 specific, deduplicated short tag phrases/);
  assert.match(tagsPrompt, /Avoid generic filler tags/);

  const englishPrompt = ai.buildAdminAiPrompt(
    "article_summary",
    "en",
    { title: "HTools", summary: "一个开源工具导航站。" }
  );
  assert.match(descriptionPrompt, /OUTPUT LANGUAGE \(mandatory\): Simplified Chinese/);
  assert.match(englishPrompt, /OUTPUT LANGUAGE \(mandatory\): English/);
  assert.match(ai.buildAdminAiSystemPrompt("zh"), /required output language is Simplified Chinese/);
  assert.match(ai.buildAdminAiSystemPrompt("en"), /required output language is English/);
});

test("language guard retries prose returned in the wrong page language", () => {
  const englishDescription = {
    task: "tool_description",
    description: "This tool is a modern personal portfolio built with React and Vite for developers."
  };
  const chineseDescription = {
    task: "tool_description",
    description: "这是一款使用 React 和 Vite 构建的现代个人作品集，适合开发者展示项目与技术成果。"
  };
  assert.equal(ai.needsAdminAiLanguageRetry("tool_description", englishDescription, "zh"), true);
  assert.equal(ai.needsAdminAiLanguageRetry("tool_description", chineseDescription, "zh"), false);
  assert.equal(
    ai.needsAdminAiLanguageRetry("article_summary", { summary: "这是一段中文摘要，介绍工具的主要用途和适用范围。" }, "en"),
    true
  );
  assert.equal(
    ai.needsAdminAiLanguageRetry("article_summary", { summary: "This is a concise English summary of the tool and its main use cases." }, "en"),
    false
  );
  assert.match(
    ai.buildAdminAiLanguageRetryPrompt("tool_description", englishDescription, "zh"),
    /Rewrite it completely in Simplified Chinese/
  );
});

test("parseAdminAiJsonText strips reasoning think blocks and Markdown fences", () => {
  const parsed = ai.parseAdminAiJsonText(
    `<think>分析仓库用途和特点</think>\n\`\`\`json\n{"description":"一款轻量级导航站。"}\n\`\`\``
  );
  assert.deepEqual(parsed, { description: "一款轻量级导航站。" });
});

test("buildAdminAiRunInput configures thinking controls and token budget per model", () => {
  const messages = [{ role: "user", content: "hi" }];
  const qwen38 = ai.buildAdminAiRunInput("@cf/qwen/qwen3.8-27b", messages);
  assert.deepEqual(qwen38.chat_template_kwargs, { enable_thinking: false });
  assert.equal(qwen38.reasoning_effort, undefined);
  assert.equal(qwen38.max_tokens, 900);

  const gptOss = ai.buildAdminAiRunInput("@cf/openai/gpt-oss-20b", messages);
  assert.equal(gptOss.chat_template_kwargs, undefined);
  assert.equal(gptOss.reasoning_effort, "low");
  assert.equal(gptOss.max_tokens, 700);

  const gemma = ai.buildAdminAiRunInput("@cf/google/gemma-4-26b-a4b-it", messages);
  assert.deepEqual(gemma.chat_template_kwargs, { enable_thinking: false });
  assert.equal(gemma.reasoning_effort, undefined);
  assert.equal(gemma.max_tokens, undefined);
  assert.equal(gemma.max_completion_tokens, 1200);

  const llama = ai.buildAdminAiRunInput("@cf/meta/llama-4-scout-17b-16e-instruct", messages);
  assert.equal(llama.chat_template_kwargs, undefined);
  assert.equal(llama.reasoning_effort, undefined);
  assert.equal(llama.max_tokens, 700);
});

test("testAdminAiModel validates model id and verifies live JSON response", async () => {
  const calls = [];
  const env = {
    AI: {
      async run(model, input) {
        calls.push({ model, input });
        return { response: '{"ok":true}' };
      }
    }
  };
  const result = await ai.testAdminAiModel(env, "@cf/qwen/qwen3.8-27b");
  assert.equal(result.ok, true);
  assert.equal(result.model, "@cf/qwen/qwen3.8-27b");
  assert.ok(result.latencyMs >= 1);
  assert.deepEqual(calls[0].input.chat_template_kwargs, { enable_thinking: false });

  const gptResult = await ai.testAdminAiModel(env, "@cf/openai/gpt-oss-20b");
  assert.equal(gptResult.ok, true);
  assert.equal(calls[1].input.reasoning_effort, "low");
  assert.equal(calls[1].input.max_tokens, 700);

  await assert.rejects(
    ai.testAdminAiModel(env, "@cf/invalid/model"),
    (error) => error instanceof Error && error.name === "InvalidRequestError"
  );
  await assert.rejects(
    ai.testAdminAiModel({}, "@cf/qwen/qwen3.8-27b"),
    (error) => error.code === "AI_NOT_CONFIGURED"
  );
});
