import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?pagination-helpers=1`);

after(async () => {
  await compiledShared.cleanup();
});

test("readPageLimit 按默认值、范围和非法输入处理每页数量", () => {
  assert.equal(shared.readPageLimit(null, 16, 50), 16);
  assert.equal(shared.readPageLimit("", 16, 50), 16);
  assert.equal(shared.readPageLimit("   ", 20, 50), 20);
  assert.equal(shared.readPageLimit("abc", 16, 50), 16);
  assert.equal(shared.readPageLimit("2.5", 16, 50), 16);
  assert.equal(shared.readPageLimit("0", 16, 50), 1);
  assert.equal(shared.readPageLimit("-3", 16, 50), 1);
  assert.equal(shared.readPageLimit("100", 16, 50), 50);
  assert.equal(shared.readPageLimit("20", 16, 50), 20);
});

test("readPageNumber 限制页码范围并回退到第一页", () => {
  assert.equal(shared.readPageNumber(null), 1);
  assert.equal(shared.readPageNumber(""), 1);
  assert.equal(shared.readPageNumber("abc"), 1);
  assert.equal(shared.readPageNumber("0"), 1);
  assert.equal(shared.readPageNumber("3"), 3);
  assert.equal(shared.readPageNumber("2001"), 2001);
  assert.equal(shared.readPageNumber("20000"), 2001);
});

test("encodeCursor 与 decodeCursorPayload 往返保留游标字段", () => {
  const cursor = { version: 2, filterKind: "category", filterValue: "中文分类", id: "tool-1" };
  const encoded = shared.encodeCursor(cursor);

  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(shared.decodeCursorPayload(encoded), cursor);
  assert.equal(shared.decodeCursorPayload(null), null);
  assert.equal(shared.decodeCursorPayload(""), null);
});

test("decodeCursorPayload 对非法或超长游标统一抛出 InvalidRequestError", () => {
  const invalidValues = [
    "!!!not-base64!!!",
    "W10", // []
    "bnVsbA", // null
    "MQ", // 1
    "a".repeat(1025)
  ];

  for (const value of invalidValues) {
    assert.throws(
      () => shared.decodeCursorPayload(value),
      (error) => {
        assert.equal(error.name, "InvalidRequestError");
        assert.equal(error.message, "cursor is invalid.");
        return true;
      }
    );
  }
});

test("safelyParseTags 只保留字符串标签并在解析失败时返回空数组", () => {
  assert.deepEqual(shared.safelyParseTags('["a", 1, "b", null]'), ["a", "b"]);
  assert.deepEqual(shared.safelyParseTags("not-json"), []);
  assert.deepEqual(shared.safelyParseTags('"text"'), []);
  assert.deepEqual(shared.safelyParseTags("[]"), []);
});
