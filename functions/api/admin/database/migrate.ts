import {
  json,
  migrateDatabaseSchema,
  requireAdmin,
  writeErrorResponse,
  type Env
} from "../../../_shared";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    return json(
      { database: await migrateDatabaseSchema(env) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return writeErrorResponse(error, "Unable to update the database.");
  }
};
