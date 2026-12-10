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
  assert.throws(
    () => shared.parseOptionalToolCreatedAt({ createdAt: "not-a-date" }),
    (error) => error instanceof shared.InvalidRequestError
  );
});
