import {
  PUBLIC_API_CACHE_KEYS,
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
  toolFromRow,
  type Env,
  type ToolRow
} from "../../_shared";

const DEFAULT_PAGE_LIMIT = 16;
const MAX_PAGE_LIMIT = 50;

type ToolCountRow = {
  category: string;
  total: number;
  featured_total: number;
};
type ToolFilterKind = "all" | "category" | "featured";
type PublicToolCursor = {
  version: 2;
  filterKind: ToolFilterKind;
  filterValue: string;
  createdAt: string;
  id: string;
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    const url = new URL(request.url);
    const featured = url.searchParams.get("featured") === "1";
    const category = featured
      ? ""
      : (url.searchParams.get("category") ?? "").trim().slice(0, 48);
    const filterKind: ToolFilterKind = featured
      ? "featured"
      : category
        ? "category"
        : "all";
    const filterValue = category;
    const limit = readPageLimit(
      url.searchParams.get("limit"),
      DEFAULT_PAGE_LIMIT,
      MAX_PAGE_LIMIT
    );
    const pageParam = url.searchParams.get("page");
    const pageNumber = readPageNumber(pageParam);
    const includeCounts = url.searchParams.get("counts") !== "0";
    const cursor = parseCursor(
      url.searchParams.get("cursor"),
      filterKind,
      filterValue
    );
    if (cursor && pageParam !== null) {
      throw new InvalidRequestError("cursor and page cannot be used together.");
    }
    const cacheVersion = await getPublicApiCacheVersion(env);
    const cacheKey = [
      PUBLIC_API_CACHE_KEYS.tools,
      `limit=${limit}`,
      `filter=${filterKind}`,
      `value=${filterValue}`,
      `cursor=${cursor ? encodeCursor(cursor) : ""}`,
      `page=${pageNumber}`,
      `counts=${includeCounts ? 1 : 0}`
    ].join("|");

    return await cachedPublicJson(request, async () => {
      const db = await getDatabase(env);
      const conditions: string[] = [];
      const params: Array<string | number> = [];

      if (featured) {
        conditions.push("featured = 1");
      } else if (category) {
        conditions.push("category = ?");
        params.push(category);
      }

      if (cursor) {
        conditions.push(
          `(created_at < ? OR
            (created_at = ? AND id < ?))`
        );
        params.push(
          cursor.createdAt,
          cursor.createdAt,
          cursor.id
        );
      }

      const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";
      const offset = (pageNumber - 1) * limit;
      const [result, countRows] = await Promise.all([
        db.prepare(
          `SELECT * FROM tools
           ${whereClause}
           ORDER BY created_at DESC, id DESC
           LIMIT ?${pageNumber > 1 ? " OFFSET ?" : ""}`
        )
          .bind(...params, limit + 1, ...(pageNumber > 1 ? [offset] : []))
          .all<ToolRow>(),
        includeCounts
          ? db.prepare(
              `SELECT category, COUNT(*) AS total,
                      SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END) AS featured_total
               FROM tools
               GROUP BY category`
            ).all<ToolCountRow>()
          : Promise.resolve({ results: [] as ToolCountRow[] })
      ]);
      const hasMore = result.results.length > limit;
      const rows = result.results.slice(0, limit);
      const lastRow = rows.at(-1);
      const categoryCounts = includeCounts
        ? Object.fromEntries(
            countRows.results.map((row) => [row.category, Number(row.total ?? 0)])
          )
        : null;
      const featuredTotal = includeCounts
        ? countRows.results.reduce(
            (sum, row) => sum + Number(row.featured_total ?? 0),
            0
          )
        : null;
      const total = categoryCounts
        ? featured
          ? featuredTotal
          : category
            ? Number(categoryCounts[category] ?? 0)
            : Object.values(categoryCounts).reduce((sum, count) => sum + count, 0)
        : null;

      return {
        tools: rows.map(toolFromRow),
        limit,
        hasMore,
        nextCursor:
          hasMore && lastRow
            ? encodeCursor({
                version: 2,
                filterKind,
                filterValue,
                createdAt: lastRow.created_at,
                id: lastRow.id
              })
            : null,
        total,
        categoryCounts,
        featuredTotal
      };
    }, {
      cacheKey,
      cacheVersion,
      ttlSeconds: 30,
      waitUntil,
      shouldCache: (data) =>
        Array.isArray((data as { tools?: unknown }).tools) &&
        (data as { tools: unknown[] }).tools.length > 0
    });
  } catch (error) {
    if (error instanceof InvalidRequestError) {
      return jsonError(error.message, "INVALID_REQUEST", { status: 400 });
    }
    return publicServerError();
  }
};

function parseCursor(
  value: string | null,
  filterKind: ToolFilterKind,
  filterValue: string
) {
  const parsed = decodeCursorPayload<Partial<PublicToolCursor>>(value);
  if (!parsed) return null;
  if (
    parsed.version !== 2 ||
    parsed.filterKind !== filterKind ||
    parsed.filterValue !== filterValue ||
    typeof parsed.createdAt !== "string" ||
    !parsed.createdAt ||
    parsed.createdAt.length > 64 ||
    typeof parsed.id !== "string" ||
    !parsed.id ||
    parsed.id.length > 256
  ) {
    throw new InvalidRequestError("cursor is invalid.");
  }
  return parsed as PublicToolCursor;
}
