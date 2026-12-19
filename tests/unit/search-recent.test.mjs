import assert from "node:assert/strict";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiled = await compileTypescriptModule(
  new URL("../../src/search-recent.ts", import.meta.url)
);
const { readRecentDestinations, rememberRecentDestination } = await import(compiled.url);
after(() => compiled.cleanup());

function installSessionStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    }
  };
  return store;
}

test("recent destinations dedupe, keep newest first and cap stored entries", () => {
  const store = installSessionStorage();
  rememberRecentDestination({ href: "/articles/a", label: "A", description: "first", kind: "article" });
  rememberRecentDestination({ href: "/tools/t1", label: "T1", description: "tool", kind: "tool" });
  rememberRecentDestination({ href: "/articles/a", label: "A2", description: "updated", kind: "article" });
  assert.deepEqual(
    readRecentDestinations().map((item) => [item.href, item.label, item.description]),
    [
      ["/articles/a", "A2", "updated"],
      ["/tools/t1", "T1", "tool"]
    ]
  );
  for (let index = 0; index < 20; index += 1) {
    rememberRecentDestination({ href: `/tools/${index}`, label: `Tool ${index}`, description: "", kind: "tool" });
  }
  const stored = readRecentDestinations();
  assert.equal(stored.length, 12);
  assert.equal(stored[0].href, "/tools/19");
  assert.ok(store.has("htools_recent_destinations_v1"));
});

test("recent destinations ignore invalid stored payloads and blank input", () => {
  installSessionStorage({
    htools_recent_destinations_v1: JSON.stringify([
      { href: "/tools/a", label: "A", description: "", kind: "tool" },
      { href: "https://evil.example/x", label: "Evil", description: "", kind: "tool" },
      { href: "//evil.example/x", label: "Protocol relative", description: "", kind: "tool" },
      { href: 1 },
      null,
      { href: "/x", label: "X", description: "", kind: "page" }
    ])
  });
  assert.deepEqual(readRecentDestinations().map((item) => item.href), ["/tools/a"]);

  installSessionStorage({ htools_recent_destinations_v1: "{broken" });
  assert.deepEqual(readRecentDestinations(), []);

  installSessionStorage();
  rememberRecentDestination({ href: "  ", label: "A", description: "", kind: "tool" });
  rememberRecentDestination({ href: "/tools/a", label: "  ", description: "", kind: "tool" });
  rememberRecentDestination({ href: "https://evil.example", label: "Evil", description: "", kind: "tool" });
  rememberRecentDestination({ href: "//evil.example", label: "Evil", description: "", kind: "tool" });
  assert.deepEqual(readRecentDestinations(), []);
});

test("recent destinations degrade quietly without session storage", () => {
  delete globalThis.sessionStorage;
  assert.deepEqual(readRecentDestinations(), []);
  assert.doesNotThrow(() =>
    rememberRecentDestination({ href: "/tools/a", label: "A", description: "", kind: "tool" })
  );
});
