import {
  contentSourceFromRow,
  createContentSourceId,
  fetchFeedPreview,
  getDatabase,
  json,
  jsonError,
  readJsonObject,
  requireAdmin,
  resolveContentSourceFetchUrl,
  validateContentSourcePayload,
  writeErrorResponse,
  type ContentSourceRow,
  type Env
} from "../../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const db = await getDatabase(env);
    const result = await db.prepare(
      `SELECT * FROM content_sources
       ORDER BY updated_at DESC, created_at DESC`
    ).all<ContentSourceRow>();

    return json({
      sources: result.results.map(contentSourceFromRow)
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to load content sources.";
    return json({ error: message }, { status: 500 });
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const db = await getDatabase(env);
    const payload = validateContentSourcePayload(
      await readJsonObject(request)
    );
    const existing = await db.prepare(
      "SELECT id FROM content_sources WHERE url = ?"
    )
      .bind(payload.url)
      .first<{ id: string }>();
    if (existing) {
      return jsonError("Content source URL already exists.", "CONFLICT", {
        status: 409
      });
    }
    const preview = await fetchFeedPreview(
      await resolveContentSourceFetchUrl(db, payload.url)
    );
    const now = new Date().toISOString();
    const id = createContentSourceId();

    try {
      await db.prepare(
        `INSERT INTO content_sources
          (id, title, url, site_url, description, category, tags,
           enabled, created_at, updated_at, last_synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          payload.title || preview.title,
          payload.url,
          payload.siteUrl || preview.siteUrl,
          payload.description || preview.description,
          payload.category,
          JSON.stringify(payload.tags),
          payload.enabled ? 1 : 0,
          now,
          now,
          null
        )
        .run();
    } catch (error) {
      if (
        error instanceof Error &&
        /UNIQUE constraint failed:\s*content_sources\.url/i.test(error.message)
      ) {
        return jsonError("Content source URL already exists.", "CONFLICT", {
          status: 409
        });
      }
      throw error;
    }

    const row = await db.prepare("SELECT * FROM content_sources WHERE id = ?")
      .bind(id)
      .first<ContentSourceRow>();

    if (!row) {
      return jsonError("Content source could not be loaded after creation.", "SERVER_ERROR", { status: 500 });
    }
    return json({ source: contentSourceFromRow(row) }, { status: 201 });
  } catch (error) {
    return writeErrorResponse(error, "Unable to create content source.");
  }
};
