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

test("AI model catalog exposes the 5 new models and preserves legacy models", () => {
  assert.equal(config.DEFAULT_ADMIN_AI_MODEL, "@cf/qwen/qwen3.8-27b");
  assert.equal(config.ADMIN_AI_MODELS.length, 7);
  for (const model of [
    "@cf/qwen/qwen3.8-27b",
    "@cf/deepseek-ai/deepseek-v4-flash-0731",
    "@cf/zai-org/glm-5.3-flash",
    "@cf/moonshotai/kimi-k2.6",
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/qwen/qwen3-30b-a3b-fp8",
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
  ]) {
    assert.ok(config.ADMIN_AI_MODELS.includes(model), `missing ${model}`);
    assert.ok(config.ADMIN_AI_MODEL_LABELS[model], `missing label for ${model}`);
    assert.equal(shared.normalizeAdminAiModel(model), model);
  }
  assert.equal(shared.normalizeAdminAiModel("@cf/unknown/model"), config.DEFAULT_ADMIN_AI_MODEL);
});

test("buildAdminAiPrompt scopes /no_think to Qwen3 and guides concise descriptions and specific tags", () => {
  const qwen3Prompt = ai.buildAdminAiPrompt(
    "tool_description",
    "zh",
    { title: "HTools", description: "目录" },
    "@cf/qwen/qwen3-30b-a3b-fp8"
  );
  assert.ok(qwen3Prompt.startsWith("/no_think\n"));
  assert.match(qwen3Prompt, /80-180 Chinese characters/);

  const qwen38Prompt = ai.buildAdminAiPrompt(
    "tool_description",
    "zh",
    { title: "HTools", description: "目录" },
    "@cf/qwen/qwen3.8-27b"
  );
  assert.ok(!qwen38Prompt.includes("/no_think"));

  const tagsPrompt = ai.buildAdminAiPrompt(
    "tool_tags",
    "zh",
    { title: "HTools", description: "Cloudflare Pages directory" },
    "@cf/deepseek-ai/deepseek-v4-flash-0731"
  );
  assert.ok(!tagsPrompt.includes("/no_think"));
  assert.match(tagsPrompt, /3-6 specific, deduplicated short tag phrases/);
  assert.match(tagsPrompt, /Avoid generic filler tags/);
});

test("parseAdminAiJsonText strips reasoning think blocks and Markdown fences", () => {
  const parsed = ai.parseAdminAiJsonText(
    `<think>分析仓库用途和特点</think>\n\`\`\`json\n{"description":"一款轻量级导航站。"}\n\`\`\``
  );
  assert.deepEqual(parsed, { description: "一款轻量级导航站。" });
});
