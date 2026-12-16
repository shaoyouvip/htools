import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiled = await compileTypescriptModule(
  new URL("../../src/safe-browser.ts", import.meta.url)
);
const safeBrowser = await import(`${compiled.url.href}?safe-browser=1`);
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

after(async () => {
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else delete globalThis.localStorage;
  await compiled.cleanup();
});

function installStorage(descriptor) {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    ...descriptor
  });
}

test("本地存储在可用时正常读写和删除", () => {
  const values = new Map();
  installStorage({
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key)
    }
  });

  safeBrowser.writeLocalStorage("theme", "dark");
  assert.equal(safeBrowser.readLocalStorage("theme"), "dark");
  safeBrowser.removeLocalStorage("theme");
  assert.equal(safeBrowser.readLocalStorage("theme"), null);
});

test("访问本地存储直接抛错时读取返回空值且写入不抛错", () => {
  installStorage({
    get() {
      throw new Error("SecurityError");
    }
  });

  assert.equal(safeBrowser.readLocalStorage("theme"), null);
  assert.doesNotThrow(() => safeBrowser.writeLocalStorage("theme", "dark"));
  assert.doesNotThrow(() => safeBrowser.removeLocalStorage("theme"));
});

test("存储配额不足等写入异常被静默忽略", () => {
  installStorage({
    value: {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("QuotaExceededError");
      }
    }
  });

  assert.doesNotThrow(() => safeBrowser.writeLocalStorage("theme", "dark"));
  assert.doesNotThrow(() => safeBrowser.removeLocalStorage("theme"));
});

test("文章路径解码在编码非法时保留原始值而不抛错", () => {
  assert.equal(safeBrowser.safeDecodeURIComponent("hello-world"), "hello-world");
  assert.equal(safeBrowser.safeDecodeURIComponent("%E4%B8%AD%E6%96%87"), "中文");
  assert.equal(safeBrowser.safeDecodeURIComponent("%E0%A4%A"), "%E0%A4%A");
  assert.equal(safeBrowser.safeDecodeURIComponent(""), "");
});
