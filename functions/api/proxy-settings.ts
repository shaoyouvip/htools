import {
  PUBLIC_API_CACHE_KEYS,
  cachedPublicJson,
  getProxySettings,
  getPublicApiCacheVersion,
  publicServerError,
  type Env
} from "../_shared";

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  try {
    const cacheVersion = await getPublicApiCacheVersion(env);
    return await cachedPublicJson(request, async () => ({
      settings: await getProxySettings(env)
    }), {
      cacheKey: PUBLIC_API_CACHE_KEYS.proxySettings,
      cacheVersion,
      ttlSeconds: 15,
      waitUntil
    });
  } catch {
    return publicServerError();
  }
};
