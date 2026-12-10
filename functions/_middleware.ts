import type { Env } from "./_shared";

const HOME_DISCOVERY_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
  '</api-docs.md>; rel="service-doc"; type="text/markdown"',
  '</sitemap.xml>; rel="describedby"; type="application/xml"'
].join(", ");

function appendVary(headers: Headers, value: string) {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", value);
    return;
  }
  const items = existing.split(",").map((item) => item.trim().toLowerCase());
  if (!items.includes(value.toLowerCase())) {
    headers.set("Vary", `${existing}, ${value}`);
  }
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const pathname = new URL(context.request.url).pathname;
  const accept = context.request.headers.get("Accept") ?? "";
  let response: Response;

  if (
    pathname === "/" &&
    (context.request.method === "GET" || context.request.method === "HEAD") &&
    /text\/markdown/i.test(accept)
  ) {
    const { markdownResponse, prefersMarkdown, renderHomeMarkdown } = await import("./_agent-markdown");
    if (prefersMarkdown(context.request)) {
      const markdown = await renderHomeMarkdown(context.request, context.env);
      response = markdownResponse(context.request, markdown, {
        canonical: new URL("/", context.request.url).href
      });
    } else {
      response = await context.next();
    }
  } else {
    response = await context.next();
  }

  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    headers.set("X-Frame-Options", "DENY");
  }
  if (pathname === "/" && response.status >= 200 && response.status < 400) {
    headers.set("Link", HOME_DISCOVERY_LINKS);
    appendVary(headers, "Accept");
  }

  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText
  });
};
