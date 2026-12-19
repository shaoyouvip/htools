import assert from "node:assert/strict";
import { test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiled = await compileTypescriptModule(
  new URL("../../src/legal-content.ts", import.meta.url),
  {}
);
const { getDefaultLegalMarkdown } = await import(`${compiled.url.href}?legal-defaults=1`);

test("default legal markdown starts with body content instead of an h1 title", () => {
  for (const kind of ["privacy", "terms"]) {
    for (const locale of ["zh", "en"]) {
      const markdown = getDefaultLegalMarkdown(kind, locale, "HTools");
      assert.ok(!/^#\s/.test(markdown), `${kind}/${locale} default content must not start with an h1`);
      assert.ok(markdown.includes("HTools"));
    }
  }
});
