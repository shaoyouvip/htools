import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiled = await compileTypescriptModule(
  new URL("../../src/admin-helpers.ts", import.meta.url)
);
const helpers = await import(`${compiled.url.href}?admin-datetime=1`);
after(() => compiled.cleanup());

test("normalizeDatetimeInput formats valid dates and rejects invalid ones", () => {
  assert.equal(helpers.normalizeDatetimeInput("2026-11-08 14:18"), "2026-11-08 14:18");
  assert.equal(helpers.normalizeDatetimeInput("2026/11/8 9:5"), "2026-11-08 09:05");
  assert.equal(helpers.normalizeDatetimeInput("2026-11-08T14:18:30"), "2026-11-08 14:18");
  assert.equal(helpers.normalizeDatetimeInput("2026-11-08"), "2026-11-08 00:00");
  assert.equal(helpers.normalizeDatetimeInput(""), "");
  assert.equal(helpers.normalizeDatetimeInput("2026-02-31 12:00"), "");
  assert.equal(helpers.normalizeDatetimeInput("2026-13-01 12:00"), "");
  assert.equal(helpers.normalizeDatetimeInput("2026-11-08 25:00"), "");
  assert.equal(helpers.normalizeDatetimeInput(" 2024-2-29 0:0 "), "2024-02-29 00:00");
  for (const value of ["2025-02-29", "0000-01-01", "2026-1/2", "2026-11-08 24:00",
    "2026-11-08 12:60", "2026-11-08T09:30:70", "2026-11-08TT09:00", "not a date"]) {
    assert.equal(helpers.normalizeDatetimeInput(value), "", value);
    assert.equal(helpers.datetimeLocalToIso(value), "", value);
  }
});

test("isoToDatetimeLocal and datetimeLocalToIso round-trip cleanly", () => {
  const iso = helpers.datetimeLocalToIso("2026-11-08 14:18");
  assert.equal(iso, new Date(2026, 10, 8, 14, 18).toISOString());
  assert.equal(helpers.isoToDatetimeLocal(iso), "2026-11-08 14:18");
  assert.equal(helpers.isoToDatetimeLocal(""), "");
  assert.equal(helpers.isoToDatetimeLocal("not-a-date"), "");
  assert.equal(helpers.datetimeLocalToIso("   "), "");
});

test("local date entry respects time zones and rejects skipped daylight-saving times", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Asia/Shanghai";
    assert.equal(helpers.datetimeLocalToIso("2026-01-01 00:05"), "2025-12-31T16:05:00.000Z");
    process.env.TZ = "America/New_York";
    assert.equal(helpers.datetimeLocalToIso("2026-03-08 02:15"), "");
    assert.equal(helpers.datetimeLocalToIso("2026-03-08 03:15"), "2026-03-08T07:15:00.000Z");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("article save preserves exact seconds while the edited minute stays unchanged", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Asia/Shanghai";
    const original = "2026-05-01T10:11:42.000Z";
    assert.equal(
      helpers.resolveArticlePublishedAtForSave(original, "2026-05-01 18:11"),
      original
    );
    assert.equal(
      helpers.resolveArticlePublishedAtForSave(original, "2026/5/1 18:11"),
      original
    );
    assert.equal(
      helpers.resolveArticlePublishedAtForSave(original, "2026-05-01 18:12"),
      "2026-05-01T10:12:00.000Z"
    );
    assert.equal(helpers.resolveArticlePublishedAtForSave(original, ""), "");
    assert.equal(
      helpers.resolveArticlePublishedAtForSave(undefined, "2026-05-01 18:11"),
      "2026-05-01T10:11:00.000Z"
    );
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
