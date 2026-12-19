import {
  PUBLIC_API_CACHE_KEYS,
  articleSummaryFromRow,
  cachedPublicJson,
  getDatabase,
  getPublicApiCacheVersion,
  InvalidRequestError,
  jsonError,
  publicServerError,
  readPageLimit,
  readPageNumber,
  decodeCursorPayload,
  encodeCursor,
  type ArticleSummaryRow,
  type Env
} from "../../_shared";

const DEFAULT_PAGE_LIMIT = 20;
const MAX_PAGE_LIMIT = 50;

type PublicArticlePageRow = ArticleSummaryRow & { sort_key: string };
type ArticleCategoryCountRow = { category: string; total: number };
type PublicArticleCursor = {
  version: 1;
  category: string;
  sortKey: string;
  id: string;
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    const url = new URL(request.url);
    const category = (url.searchParams.get("category") ?? "").trim().slice(0, 48);
    const limit = readPageLimit(
      url.searchParams.get("limit"),
      DEFAULT_PAGE_LIMIT,
      MAX_PAGE_LIMIT
    );
    const pageParam = url.searchParams.get("page");
    const pageNumber = readPageNumber(pageParam);
    const offsetParam = url.searchParams.get("offset");
    let explicitOffset: number | null = null;
    if (offsetParam !== null) {
      const trimmedOffset = offsetParam.trim();
      const parsedOffset = Number(trimmedOffset);
      if (!/^\d+$/.test(trimmedOffset) || !Number.isSafeInteger(parsedOffset)) {
        throw new InvalidRequestError("offset is invalid.");
      }
      explicitOffset = Math.min(parsedOffset, 100000);
    }
    const includeCounts = url.searchParams.get("counts") !== "0";
    const cursor = parseCursor(url.searchParams.get("cursor"), category);
    if (cursor && explicitOffset !== null) {
      throw new InvalidRequestError("cursor and offset cannot be used together.");
    }
    if (cursor && pageParam !== null) {
      throw new InvalidRequestError("cursor and page cannot be used together.");
    }
    const cacheVersion = await getPublicApiCacheVersion(env);
    const cacheKey = [
      PUBLIC_API_CACHE_KEYS.articles,
      `limit=${limit}`,
      `category=${category}`,
      `cursor=${cursor ? encodeCursor(cursor) : ""}`,
      `page=${pageNumber}`,
      `offset=${explicitOffset ?? ""}`,
      `counts=${includeCounts ? 1 : 0}`
    ].join("|");

    return await cachedPublicJson(request, async () => {
      const db = await getDatabase(env);
      const conditions = ["published = 1"];
      const params: Array<string | number> = [];

      if (category) {
        conditions.push("category = ?");
        params.push(category);
      }

      if (cursor) {
        conditions.push(
          `(COALESCE(published_at, updated_at, created_at) < ? OR
            (COALESCE(published_at, updated_at, created_at) = ? AND id < ?))`
        );
        params.push(cursor.sortKey, cursor.sortKey, cursor.id);
      }

      const offset = explicitOffset ?? (pageNumber - 1) * limit;
      const [result, categoryCountRows] = await Promise.all([
        db.prepare(
          `SELECT id, slug, title, summary, cover_image, category, tags,
                  published, created_at, updated_at, published_at,
                  COALESCE(published_at, updated_at, created_at) AS sort_key
           FROM articles
           WHERE ${conditions.join(" AND ")}
           ORDER BY sort_key DESC, id DESC
           LIMIT ?${offset > 0 ? " OFFSET ?" : ""}`
        )
          .bind(...params, limit + 1, ...(offset > 0 ? [offset] : []))
          .all<PublicArticlePageRow>(),
        includeCounts
          ? db.prepare(
              `SELECT category, COUNT(*) AS total
               FROM articles
               WHERE published = 1
               GROUP BY category`
            ).all<ArticleCategoryCountRow>()
          : Promise.resolve({ results: [] as ArticleCategoryCountRow[] })
      ]);
      const hasMore = result.results.length > limit;
      const rows = result.results.slice(0, limit);
      const lastRow = rows.at(-1);
      const categoryCounts = includeCounts
        ? Object.fromEntries(
            categoryCountRows.results.map((row) => [
              row.category,
              Number(row.total ?? 0)
            ])
          )
        : null;
      const total = categoryCounts
        ? category
          ? Number(categoryCounts[category] ?? 0)
          : Object.values(categoryCounts).reduce((sum, count) => sum + count, 0)
        : null;

      return {
        articles: rows.map(articleSummaryFromRow),
        limit,
        hasMore,
        nextCursor:
          hasMore && lastRow
            ? encodeCursor({
                version: 1,
                category,
                sortKey: lastRow.sort_key,
                id: lastRow.id
              })
            : null,
        total,
        categoryCounts
      };
    }, {
      cacheKey,
      cacheVersion,
      ttlSeconds: 30,
      waitUntil,
      shouldCache: (data) =>
        Array.isArray((data as { articles?: unknown }).articles) &&
        (data as { articles: unknown[] }).articles.length > 0
    });
  } catch (error) {
    if (error instanceof InvalidRequestError) {
      return jsonError(error.message, "INVALID_REQUEST", { status: 400 });
    }
    return publicServerError();
  }
};

function parseCursor(value: string | null, category: string) {
  const parsed = decodeCursorPayload<Partial<PublicArticleCursor>>(value);
  if (!parsed) return null;
  if (
    parsed.version !== 1 ||
    parsed.category !== category ||
    typeof parsed.sortKey !== "string" ||
    !parsed.sortKey ||
    parsed.sortKey.length > 64 ||
    typeof parsed.id !== "string" ||
    !parsed.id ||
    parsed.id.length > 256
  ) {
    throw new InvalidRequestError("cursor is invalid.");
  }
  return parsed as PublicArticleCursor;
}
