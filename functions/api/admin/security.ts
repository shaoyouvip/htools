import {
  createToken,
  getAdminSecuritySettings,
  InvalidRequestError,
  json,
  jsonError,
  readJsonObject,
  requireAdmin,
  saveAdminPassword,
  verifyPassword,
  writeErrorResponse,
  type Env
} from "../../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    return json({
      settings: await getAdminSecuritySettings(env)
    });
  } catch (error) {
    return writeErrorResponse(error, "Unable to load security settings.");
  }
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const unauthorized = await requireAdmin(request, env);
  if (unauthorized) {
    return unauthorized;
  }

  try {
    const payload = await readJsonObject(request) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };
    const currentPassword = readPassword(payload.currentPassword, "currentPassword");
    const newPassword = readPassword(payload.newPassword, "newPassword");

    if (!(await verifyPassword(currentPassword, env))) {
      return jsonError(
        "Current password is incorrect.",
        "INVALID_PASSWORD",
        { status: 400 }
      );
    }

    if (newPassword === currentPassword) {
      return jsonError(
        "New password must be different from the current password.",
        "PASSWORD_UNCHANGED",
        { status: 400 }
      );
    }

    await saveAdminPassword(env, newPassword);

    return json({
      settings: await getAdminSecuritySettings(env),
      token: await createToken(env)
    });
  } catch (error) {
    return writeErrorResponse(error, "Unable to update admin password.");
  }
};

function readPassword(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new InvalidRequestError(`${field} is required.`);
  }

  return value.trim();
}
