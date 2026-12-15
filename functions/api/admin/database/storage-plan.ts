import {
  InvalidRequestError,
  json,
  requireAdmin,
  saveDatabaseStoragePlan,
  writeErrorResponse,
  type Env
} from "../../../_shared";

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      throw new InvalidRequestError("Request body must be valid JSON.");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new InvalidRequestError("Request body must be a JSON object.");
    }
    const plan = await saveDatabaseStoragePlan(
      env,
      (payload as { plan?: unknown }).plan
    );
    return json({ plan }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return writeErrorResponse(error, "Unable to save the database storage plan.");
  }
};
