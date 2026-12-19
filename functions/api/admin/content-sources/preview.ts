import {
  fetchFeedPreview,
  getDatabase,
  json,
  readJsonObject,
  requireAdmin,
  resolveContentSourceFetchUrl,
  validateContentSourcePayload,
  writeErrorResponse,
  type Env
} from "../../../_shared";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const payload = validateContentSourcePayload(
      await readJsonObject(request),
      { requireCategory: false }
    );
    const db = await getDatabase(env);
    const feed = await fetchFeedPreview(
      await resolveContentSourceFetchUrl(db, payload.url)
    );

    return json({
      feed: {
        title: feed.title,
        description: feed.description,
        siteUrl: feed.siteUrl,
        feedUrl: feed.feedUrl,
        items: feed.items.slice(0, 12)
      }
    });
  } catch (error) {
    return writeErrorResponse(error, "Unable to preview content source.");
  }
};
