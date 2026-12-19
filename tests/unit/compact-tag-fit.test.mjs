import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const [sharedUiSource, scriptSource, articleRouteSource] = await Promise.all([
  readFile(new URL("../../src/shared-ui.tsx", import.meta.url), "utf8"),
  readFile(new URL("../../shared/compact-tag-fit.ts", import.meta.url), "utf8"),
  readFile(new URL("../../functions/articles/[[path]].ts", import.meta.url), "utf8")
]);

test("compact tag rows fit before first paint and hydrate from the same result", () => {
  assert.ok(sharedUiSource.includes("const useIsomorphicLayoutEffect"));
  assert.ok(sharedUiSource.includes("useIsomorphicLayoutEffect(() => {"));
  assert.ok(sharedUiSource.includes("function readCompactTagFitCount("));
  assert.ok(sharedUiSource.includes("const rowId = useId();"));
  assert.ok(sharedUiSource.includes("data-tag-row-id={rowId}"));
  assert.ok(sharedUiSource.includes("readCompactTagFitCount(rowId, displayTags.length)"));
  assert.ok(scriptSource.includes("export const COMPACT_TAG_FIT_SCRIPT"));
  assert.ok(scriptSource.includes(".tag-row-shell"));
  assert.ok(scriptSource.includes("[data-tag-measure]"));
  assert.ok(scriptSource.includes("[data-more-count]"));
  assert.ok(scriptSource.includes("tag-more"));
  assert.ok(scriptSource.includes("MutationObserver"));
  assert.ok(scriptSource.includes("data-ssr-fallback"));
  assert.ok(
    articleRouteSource.includes(
      'import { COMPACT_TAG_FIT_SCRIPT } from "../../shared/compact-tag-fit"'
    )
  );
  assert.ok(articleRouteSource.includes("<script>${COMPACT_TAG_FIT_SCRIPT}</script>"));
});
