import { testAdminAiModel, writeAdminAiErrorResponse } from "../../../_ai";
import { json, readJsonObject, requireAdmin, type Env } from "../../../_shared";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const payload = await readJsonObject(request);
    const result = await testAdminAiModel(env, payload.model);
    return json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return writeAdminAiErrorResponse(error);
  }
};
