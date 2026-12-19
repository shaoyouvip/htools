import {
  getGitHubSettings,
  json,
  readJsonObject,
  requireAdmin,
  saveGitHubSettings,
  toGitHubSettingsResponse,
  writeErrorResponse,
  type Env,
  type GitHubSettingsInput
} from "../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const settings = await getGitHubSettings(env);
    return json({ settings: toGitHubSettingsResponse(settings) });
  } catch (error) {
    return writeErrorResponse(error, "Unable to load GitHub settings.");
  }
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const current = await getGitHubSettings(env);
    const payload = await readJsonObject(request) as unknown as GitHubSettingsInput;
    const settings = await saveGitHubSettings(env, current, payload);

    return json({ settings: toGitHubSettingsResponse(settings) });
  } catch (error) {
    return writeErrorResponse(error, "Unable to save GitHub settings.");
  }
};
