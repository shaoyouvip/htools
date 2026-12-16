import {
  buildContentItemArticleContent,
  getDatabase,
  json,
  jsonError,
  normalizeFeedItemSummary,
  normalizeFeedItemTitle,
  requireAdmin,
  safelyParseTags,
  type ContentItemRow,
  type Env
} from "../../../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({
  request,
  env,
  params
}) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const id = String(params.id ?? "");
    const db = await getDatabase(env);
    const item = await db.prepare(
      `SELECT content_items.*, content_sources.title AS source_title,
              content_sources.url AS source_url
       FROM content_items
       JOIN content_sources ON content_sources.id = content_items.source_id
       WHERE content_items.id = ?`
    )
      .bind(id)
      .first<ContentItemRow>();

    if (!item) {
      return jsonError("Content item not found.", "NOT_FOUND", { status: 404 });
    }

    const contentBody = item.content || item.summary || item.title;
    const content = buildContentItemArticleContent({
      body: contentBody,
      originalUrl: item.url
    });
    const now = new Date().toISOString();
    const title = normalizeFeedItemTitle(item.title, contentBody, item.summary);
    const summary = normalizeFeedItemSummary(item.summary, contentBody, title);

    return json({
      article: {
        id: `content-preview-${item.id}`,
        slug: `content-preview-${item.id}`,
        title,
        summary: summary || title,
        content,
        coverImage: item.cover_image ?? "",
        category: item.category,
        tags: safelyParseTags(item.tags),
        published: false,
        created_at: item.created_at ?? now,
        updated_at: item.updated_at ?? now,
        published_at: item.published_at,
        publishedAt: item.published_at
      }
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to load content item preview.";
    return json({ error: message }, { status: 500 });
  }
};
