import {
  getAdminTurnstileSettings,
  json,
  readJsonObject,
  requireAdmin,
  saveAdminTurnstileEnabled,
  writeErrorResponse,
  type Env
} from "../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const settings = await getAdminTurnstileSettings(env);
    const siteKey = settings.available ? (env.TURNSTILE_SITE_KEY?.trim() ?? "") : "";
    return json({ settings: { available: settings.available, enabled: settings.enabled, siteKey } });
  } catch (error) {
    return writeErrorResponse(error, "Unable to load Turnstile settings.");
  }
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) return unauthorized;

  try {
    const payload = await readJsonObject(request);
    const settings = await saveAdminTurnstileEnabled(env, payload.enabled === true);
    const siteKey = settings.available ? (env.TURNSTILE_SITE_KEY?.trim() ?? "") : "";
    return json({ settings: { available: settings.available, enabled: settings.enabled, siteKey } });
  } catch (error) {
    return writeErrorResponse(error, "Unable to save Turnstile settings.");
  }
};
