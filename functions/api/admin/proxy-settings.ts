import {
  invalidatePublicApiCache,
  json,
  readJsonObject,
  requireAdmin,
  saveProxySettings,
  writeErrorResponse,
  type Env
} from "../../_shared";

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const payload = await readJsonObject(request);

    const settings = await saveProxySettings(env, payload);
    await invalidatePublicApiCache(env);
    return json({ settings });
  } catch (error) {
    return writeErrorResponse(error, "Unable to save proxy settings.");
  }
};
