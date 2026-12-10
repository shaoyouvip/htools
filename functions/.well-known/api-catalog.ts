import type { Env } from "../_shared";
import { createPublicUrl } from "../_public-discovery";

export const onRequestGet: PagesFunction<Env> = ({ request }) => {
  const body = {
    linkset: [
      {
        anchor: createPublicUrl(request.url, "/api/"),
        "service-desc": [
          {
            href: createPublicUrl(request.url, "/openapi.json"),
            type: "application/openapi+json"
          }
        ],
        "service-doc": [
          {
            href: createPublicUrl(request.url, "/api-docs.md"),
            type: "text/markdown"
          }
        ]
      }
    ]
  };

  return new Response(JSON.stringify(body, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/linkset+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
};
