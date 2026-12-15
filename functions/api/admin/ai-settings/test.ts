import { testAdminAiModel, writeAdminAiErrorResponse } from "../../../_ai";
import { json, requireAdmin, type Env } from "../../../_shared";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const payload = (await request.json().catch(() => ({}))) as { model?: unknown };
    const result = await testAdminAiModel(env, payload?.model);
    return json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return writeAdminAiErrorResponse(error);
  }
};
