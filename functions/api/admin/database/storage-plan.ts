import {
  json,
  readJsonObject,
  requireAdmin,
  saveDatabaseStoragePlan,
  writeErrorResponse,
  type Env
} from "../../../_shared";

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const payload = await readJsonObject(request);
    const plan = await saveDatabaseStoragePlan(env, payload.plan);
    return json({ plan }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return writeErrorResponse(error, "Unable to save the database storage plan.");
  }
};
