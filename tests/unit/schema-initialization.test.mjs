import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { compileTypescriptModule } from "../helpers/compile-typescript.mjs";

const compiledShared = await compileTypescriptModule(
  new URL("../../functions/_shared.ts", import.meta.url)
);
const shared = await import(`${compiledShared.url.href}?schema=1`);
const schemaSql = await readFile(
  new URL("../../db/schema.sql", import.meta.url),
  "utf8"
);
const sharedSource = await readFile(
  new URL("../../functions/_shared.ts", import.meta.url),
  "utf8"
);

after(() => compiledShared.cleanup());

function createDatabase(
  initialVersion,
  {
    failFirstVersionRead = false,
    legacySourceColumns = false,
    missingSettings = false,
    tableCount = initialVersion === null ? 0 : 1
  } = {}
) {
  const metrics = {
    batch: 0,
    pragmaReads: 0,
    tableReads: 0,
    versionReads: 0,
    versionWrites: 0
  };
  const state = {
    legacySourceColumns,
    missingSettings,
    storagePlan: null,
    tableCount,
    version: initialVersion,
    versionReadFailures: failFirstVersionRead ? 1 : 0
  };

  function recordVersionWrite(values) {
    metrics.versionWrites += 1;
    state.version = Number(values[0]);
    state.missingSettings = false;
    state.tableCount = Math.max(1, state.tableCount);
  }

  const db = {
    prepare(sql) {
      return {
        sql,
        values: [],
        bind(...values) {
          this.values = values;
          return this;
        },
        async first() {
          if (sql.includes("SELECT value FROM app_settings")) {
            if (this.values[0] === "database_storage_plan") {
              if (state.missingSettings) throw new Error("no such table: app_settings");
              return state.storagePlan ? { value: state.storagePlan } : null;
            }
            metrics.versionReads += 1;
            if (state.versionReadFailures > 0) {
              state.versionReadFailures -= 1;
              throw new Error("temporary database version read failure");
            }
            if (state.missingSettings) throw new Error("no such table: app_settings");
            return state.version === null ? null : { value: String(state.version) };
          }
          if (sql.includes("SELECT COUNT(*) AS total") && sql.includes("sqlite_master")) {
            metrics.tableReads += 1;
            return { total: state.tableCount };
          }
          return null;
        },
        async all() {
          if (sql.includes("PRAGMA table_info(tools)")) {
            metrics.pragmaReads += 1;
            return {
              results: [{ name: "github_language" }, { name: "github_license" }]
            };
          }
          if (sql.includes("PRAGMA table_info(articles)")) {
            metrics.pragmaReads += 1;
            return {
              results: [
                { name: "content_item_id" },
                ...(state.legacySourceColumns ? [{ name: "source_content_version" }] : [])
              ]
            };
          }
          if (sql.includes("PRAGMA table_info(content_items)")) {
            metrics.pragmaReads += 1;
            return {
              results: state.legacySourceColumns ? [{ name: "content_version" }] : []
            };
          }
          return { results: [] };
        },
        async run() {
          if (sql.includes("INSERT INTO app_settings") && this.values[0] === "database_schema_version") {
            recordVersionWrite([this.values[1]]);
          }
          if (sql.includes("INSERT INTO app_settings") && this.values[0] === "database_storage_plan") {
            state.storagePlan = String(this.values[1]);
          }
          return { meta: { changes: 1 } };
        }
      };
    },
    async batch(statements) {
      metrics.batch += 1;
      for (const statement of statements) {
        if (statement.sql.includes("DROP COLUMN")) {
          state.legacySourceColumns = false;
        }
        if (statement.sql.includes("CREATE TABLE IF NOT EXISTS app_settings")) {
          state.missingSettings = false;
          state.tableCount = Math.max(1, state.tableCount);
        }
        if (
          statement.sql.includes("UPDATE app_settings SET value=") &&
          statement.values[1] === "database_schema_version"
        ) {
          recordVersionWrite(statement.values);
        }
        if (
          statement.sql.includes("INSERT INTO app_settings") &&
          statement.values[0] === "database_schema_version"
        ) {
          recordVersionWrite([statement.values[1]]);
        }
      }
      return statements.map(() => ({ results: [], meta: { changes: 0 } }));
    }
  };

  return { db, metrics, state };
}

test("current schema version is read once and never migrated on database access", async () => {
  const current = createDatabase(19);
  const first = await shared.getDatabase({ DB: current.db });
  const second = await shared.getDatabase({ DB: current.db });

  assert.equal(first, current.db);
  assert.equal(second, current.db);
  assert.deepEqual(current.metrics, {
    batch: 0,
    pragmaReads: 0,
    tableReads: 0,
    versionReads: 1,
    versionWrites: 0
  });
});

test("database access never shares request promises", () => {
  assert.doesNotMatch(sharedSource, /WeakMap<D1Database,\s*Promise/);
  assert.doesNotMatch(
    sharedSource,
    /databaseInitializationPromises|telegramMessageInitializationPromises/
  );
  assert.match(sharedSource, /databaseInitializationLocks/);
  assert.match(sharedSource, /telegramMessageInitializationLocks/);
  assert.match(sharedSource, /SCHEMA_INITIALIZATION_LOCK_LEASE_MS/);
});

test("a concurrent empty-database initializer retries after the first request fails", async () => {
  const empty = createDatabase(null, { failFirstVersionRead: true });
  const results = await Promise.allSettled([
    shared.getDatabase({ DB: empty.db }),
    shared.getDatabase({ DB: empty.db })
  ]);

  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected").length, 1);
  assert.match(
    results.find((result) => result.status === "rejected").reason.message,
    /temporary database version read failure/
  );
  assert.equal(empty.state.version, 19);
});

test("an existing old database keeps serving without automatic migration", async () => {
  const legacy = createDatabase(18);
  await shared.getDatabase({ DB: legacy.db });
  const status = await shared.getDatabaseSchemaStatus({ DB: legacy.db });

  assert.deepEqual(status, {
    currentVersion: 18,
    targetVersion: 19,
    state: "needs-upgrade",
    databaseSize: null,
    storagePlan: "free"
  });
  assert.equal(legacy.state.version, 18);
  assert.equal(legacy.metrics.batch, 0);
});

test("a database with tables but no version marker is not treated as empty", async () => {
  const legacy = createDatabase(null, { missingSettings: true, tableCount: 4 });
  await shared.getDatabase({ DB: legacy.db });
  const status = await shared.getDatabaseSchemaStatus({ DB: legacy.db });

  assert.deepEqual(status, {
    currentVersion: 0,
    targetVersion: 19,
    state: "needs-upgrade",
    databaseSize: null,
    storagePlan: "free"
  });
  assert.equal(legacy.metrics.batch, 0);
  assert.equal(legacy.metrics.tableReads, 2);
});

test("an empty database initializes once and becomes ready", async () => {
  const empty = createDatabase(null, { missingSettings: true });
  await shared.getDatabase({ DB: empty.db });
  const status = await shared.getDatabaseSchemaStatus({ DB: empty.db });

  assert.deepEqual(status, {
    currentVersion: 19,
    targetVersion: 19,
    state: "ready",
    databaseSize: null,
    storagePlan: "free"
  });
  assert.ok(empty.metrics.batch > 0);
  assert.equal(empty.state.version, 19);
});

test("the explicit migration upgrades version 18 and releases old source columns", async () => {
  const legacy = createDatabase(18, { legacySourceColumns: true });
  const status = await shared.migrateDatabaseSchema({ DB: legacy.db });

  assert.deepEqual(status, {
    currentVersion: 19,
    targetVersion: 19,
    state: "ready",
    databaseSize: null,
    storagePlan: "free"
  });
  assert.equal(legacy.state.version, 19);
  assert.ok(legacy.metrics.batch > 0);
});

test("a database newer than the application is reported and cannot be migrated", async () => {
  const newer = createDatabase(20);
  const status = await shared.getDatabaseSchemaStatus({ DB: newer.db });

  assert.deepEqual(status, {
    currentVersion: 20,
    targetVersion: 19,
    state: "incompatible",
    databaseSize: null,
    storagePlan: "free"
  });
  await assert.rejects(
    shared.migrateDatabaseSchema({ DB: newer.db }),
    /newer than this application/
  );
});

test("new features can require their own minimum database version", async () => {
  const legacy = createDatabase(18);
  const response = await shared.requireDatabaseVersion({ DB: legacy.db }, 19);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: "Database upgrade is required for this feature.",
    code: "DATABASE_UPGRADE_REQUIRED"
  });

  const current = createDatabase(19);
  assert.equal(await shared.requireDatabaseVersion({ DB: current.db }, 19), null);
});

test("the database storage plan is saved and returned with status", async () => {
  const current = createDatabase(19);
  assert.equal(await shared.saveDatabaseStoragePlan({ DB: current.db }, "paid"), "paid");
  const status = await shared.getDatabaseSchemaStatus({ DB: current.db });
  assert.equal(status.storagePlan, "paid");
  assert.equal(status.databaseSize, null);
});

test("fresh deployment schema matches runtime schema version 19", () => {
  assert.match(
    schemaSql,
    /resource_type TEXT NOT NULL CHECK \(resource_type IN \('tool', 'article', 'content', 'custom'\)\)/
  );
  assert.match(schemaSql, /custom_title TEXT NOT NULL DEFAULT ''/);
  assert.match(schemaSql, /CREATE TABLE IF NOT EXISTS telegram_push_locks/);
  assert.match(schemaSql, /CREATE INDEX IF NOT EXISTS idx_tools_created_sort/);
  assert.match(schemaSql, /CREATE INDEX IF NOT EXISTS idx_tools_category_created_sort/);
  assert.match(schemaSql, /CREATE INDEX IF NOT EXISTS idx_tools_featured_created_sort/);
  assert.doesNotMatch(schemaSql, /CREATE INDEX IF NOT EXISTS idx_tools_latest_sort/);
  assert.match(
    schemaSql,
    /VALUES \('database_schema_version', '19', CURRENT_TIMESTAMP\)/
  );
});
