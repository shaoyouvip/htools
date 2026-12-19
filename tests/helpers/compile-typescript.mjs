import { randomUUID } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { transpileTypeScript } from "./typescript.mjs";

export async function compileTypescriptModule(sourceUrl, options) {
  const files = [];
  const cleanup = async () => {
    await Promise.all(files.map((file) => rm(file, { force: true })));
  };
  try {
    return { url: await compile(sourceUrl, files, options), cleanup };
  } catch (error) {
    try {
      await cleanup();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "测试模块转译失败，临时文件清理也失败", { cause: error });
    }
    throw error;
  }
}

async function compile(
  sourceUrl,
  files,
  { importReplacements = {}, transformSource = (source) => source } = {}
) {
  const source = transformSource(await readFile(sourceUrl, "utf8"));
  const replacements = { ...importReplacements };

  for (const match of source.matchAll(/from\s+["']([^"']*\/(?:category-icon-settings|category-svg|BrandIcons|beijing-time|readme-document|github-repo|proxy-url))["']/g)) {
    const specifier = match[1];
    if (replacements[specifier]) continue;
    const isBrandIcon = specifier.endsWith("/BrandIcons");
    const icons = await compile(new URL(`${specifier}.${isBrandIcon ? "tsx" : "ts"}`, sourceUrl), files,
      isBrandIcon ? { importReplacements: { "lucide-react": import.meta.resolve("lucide-react") } } : {});
    replacements[specifier] = icons.href;
  }

  for (const match of source.matchAll(/from\s+["']([^"']*\/_category-icons)["']/g)) {
    const specifier = match[1];
    if (replacements[specifier]) continue;
    let sharedUrl = replacements[specifier.replace(/_category-icons$/, "_shared")];
    if (!sharedUrl) {
      const shared = await compile(new URL(`${specifier.replace(/_category-icons$/, "_shared")}.ts`, sourceUrl), files);
      sharedUrl = shared.href;
    }
    const icons = await compile(new URL(`${specifier}.ts`, sourceUrl), files, {
      importReplacements: { "./_shared": sharedUrl }
    });
    replacements[specifier] = icons.href;
  }

  if (
    basename(sourceUrl.pathname) === "_shared.ts" &&
    !replacements["../shared/admin-ai"]
  ) {
    const adminAi = await compile(new URL("../shared/admin-ai.ts", sourceUrl), files);
    replacements["../shared/admin-ai"] = adminAi.href;
  }

  if (
    basename(sourceUrl.pathname) === "_shared.ts" &&
    !replacements["../shared/rsshub"]
  ) {
    const rssHub = await compile(new URL("../shared/rsshub.ts", sourceUrl), files);
    replacements["../shared/rsshub"] = rssHub.href;
  }

  let compiled = transpileTypeScript(source, { fileName: basename(sourceUrl.pathname) });

  for (const [specifier, replacement] of Object.entries(replacements)) {
    compiled = compiled.replaceAll(`from "${specifier}"`, `from "${replacement}"`);
    compiled = compiled.replaceAll(`from '${specifier}'`, `from '${replacement}'`);
  }

  const outputPath = join(
    tmpdir(),
    `htools-${basename(sourceUrl.pathname, ".ts")}-${randomUUID()}.mjs`
  );
  files.push(outputPath);
  await writeFile(outputPath, compiled, "utf8");
  return pathToFileURL(outputPath);
}
