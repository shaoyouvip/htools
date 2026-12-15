import {
  getDatabaseSchemaStatus,
  json,
  requireAdmin,
  writeErrorResponse,
  type Env
} from "../../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    return json(
      { database: await getDatabaseSchemaStatus(env) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return writeErrorResponse(error, "Unable to load database status.");
  }
};
