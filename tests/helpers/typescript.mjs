import { resolve } from "node:path";
import { transformSync } from "rolldown/utils";
import { API } from "typescript/unstable/sync";
import { createVirtualFileSystem } from "typescript/unstable/fs";

// 测试转译复用 Vite 8 的工具链；严格类型检查仍由构建中的 TypeScript 7 执行。
export function transpileTypeScript(source, { fileName = "module.ts", jsx = "automatic" } = {}) {
  const result = transformSync(fileName, source, { target: "es2022", jsx: { runtime: jsx } });
  if (result.errors.length) {
    throw new Error(result.errors.map((error) => error.message).join("\n"));
  }
  return result.code;
}

// TypeScript 7 通过原生 API 提供 AST；虚拟文件不读写项目或测试数据库。
export function parseTypeScript(fileName, source) {
  const root = resolve("tmp", "typescript-parser").replaceAll("\\", "/");
  const config = `${root}/tsconfig.json`;
  const file = `${root}/${fileName}`;
  const fs = createVirtualFileSystem({
    [config]: JSON.stringify({ compilerOptions: { noLib: true, noResolve: true, types: [], jsx: "preserve" }, files: [fileName] }),
    [file]: source
  });
  const api = new API({ cwd: root, fs });
  let snapshot;
  try {
    snapshot = api.updateSnapshot({ openProjects: [config] });
    const program = snapshot.getProject(config)?.program;
    const parsed = program?.getSourceFile(file);
    if (!parsed) throw new Error(`无法解析测试源码：${fileName}`);
    const diagnostics = program.getSyntacticDiagnostics(file);
    if (diagnostics.length) throw new Error(`测试源码存在语法错误：${fileName}`);
    return parsed;
  } finally {
    snapshot?.dispose();
    api.close();
  }
}
