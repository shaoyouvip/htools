import type { Env } from "./_shared";
import { getPublicSiteUrl } from "./_public-discovery";

const ROBOTS_HEADERS = {
  "Cache-Control": "public, max-age=3600",
  "Content-Type": "text/plain; charset=utf-8"
};

const AI_SEARCH_BOTS = ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"] as const;
const AI_TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "Claude-Web",
  "Google-Extended",
  "CCBot",
  "Bytespider",
  "anthropic-ai",
  "Applebot-Extended"
] as const;

export const onRequestGet: PagesFunction<Env> = ({ request }) => {
  const siteUrl = getPublicSiteUrl(request.url).replace(/\/$/, "");
  const lines = [
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "Disallow: /__htools-cache/",
    "",
    ...AI_SEARCH_BOTS.flatMap((bot) => [
      `User-agent: ${bot}`,
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /api/",
      "Disallow: /__htools-cache/",
      ""
    ]),
    ...AI_TRAINING_BOTS.flatMap((bot) => [`User-agent: ${bot}`, "Disallow: /", ""]),
    `Sitemap: ${siteUrl}/sitemap.xml`,
    ""
  ];

  return new Response(lines.join("\n"), { headers: ROBOTS_HEADERS });
};
