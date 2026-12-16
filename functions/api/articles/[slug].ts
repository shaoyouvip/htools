import {
  articleFromRow,
  getDatabase,
  json,
  jsonError,
  publicServerError,
  type ArticleRow,
  type Env
} from "../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ env, params }) => {
  try {
    const slug = String(params.slug ?? "");
    const db = await getDatabase(env);
    const row = await db.prepare(
      "SELECT * FROM articles WHERE slug = ? AND published = 1"
    )
      .bind(slug)
      .first<ArticleRow>();

    if (!row) {
      return jsonError("Article not found.", "NOT_FOUND", { status: 404 });
    }

    return json({ article: articleFromRow(row) });
  } catch {
    return publicServerError();
  }
};
