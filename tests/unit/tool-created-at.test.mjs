import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?tool-created-at=shared`);

after(async () => {
  await compiledShared.cleanup();
});

test("parseOptionalToolCreatedAt normalizes optional createdAt and rejects invalid dates", () => {
  assert.equal(shared.parseOptionalToolCreatedAt({}), undefined);
  assert.equal(shared.parseOptionalToolCreatedAt({ createdAt: "   " }), undefined);
  assert.equal(
    shared.parseOptionalToolCreatedAt({ createdAt: "2026-05-01T08:30:00+08:00" }),
    "2026-05-01T00:30:00.000Z"
  );
  assert.equal(
    shared.parseOptionalToolCreatedAt({ createdAt: "2024-02-29T23:59:59+08:00" }),
    "2024-02-29T15:59:59.000Z"
  );
  for (const createdAt of [
    "not-a-date",
    "2026-02-30T12:00:00Z",
    "2026-04-31T12:00:00Z",
    "2026-05-01T24:00:00Z",
    "2026-05-01T12:60:00Z",
    "2026-05-01T12:00:00+24:00"
  ]) {
    assert.throws(
      () => shared.parseOptionalToolCreatedAt({ createdAt }),
      (error) => error instanceof shared.InvalidRequestError,
      createdAt
    );
  }
});

test("validateArticlePayload rejects rolled calendar dates for publishedAt", () => {
  const payload = (publishedAt) => ({
    title: "Date validation",
    summary: "Reject invalid publication dates",
    content: "Date validation",
    category: "Tests",
    published: true,
    publishedAt
  });

  assert.equal(
    shared.validateArticlePayload(payload("2024-02-29T23:59:59+08:00")).publishedAt,
    "2024-02-29T15:59:59.000Z"
  );
  assert.equal(
    shared.validateArticlePayload(payload("2024-02-29 08:30:00")).publishedAt,
    "2024-02-29T08:30:00.000Z"
  );
  for (const publishedAt of [
    "not-a-date",
    "2026-02-30T12:00:00Z",
    "2026-04-31T12:00:00Z",
    "2026-05-01T24:00:00Z",
    "2026-05-01T12:60:00Z",
    "2026-05-01T12:00:00+24:00"
  ]) {
    assert.throws(
      () => shared.validateArticlePayload(payload(publishedAt)),
      (error) => error instanceof shared.InvalidRequestError,
      publishedAt
    );
  }
});
