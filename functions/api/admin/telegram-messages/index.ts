import {
  listTelegramPushRecords,
  readTelegramResourceType,
  writeTelegramErrorResponse
} from "../../../_telegram";
import { json, readPageLimit, requireAdmin, type Env } from "../../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const url = new URL(request.url);
    const typeValue = url.searchParams.get("type");
    const resourceType = typeValue === "tool" ||
      typeValue === "article" ||
      typeValue === "content" ||
      typeValue === "custom"
      ? readTelegramResourceType(typeValue)
      : null;
    const limit = readPageLimit(url.searchParams.get("limit"), 30, 50);
    return json(
      await listTelegramPushRecords(env, url.origin, {
        cursor: url.searchParams.get("cursor"),
        limit,
        query: url.searchParams.get("q") ?? "",
        resourceType,
        category: url.searchParams.get("category"),
        sort: url.searchParams.get("sort") === "oldest" ? "oldest" : "latest"
      })
    );
  } catch (error) {
    return writeTelegramErrorResponse(error, "Unable to load Telegram pushes.");
  }
};
