export const MAX_README_BYTES = 512 * 1024;
export type ReadmeSource = { html: string; raw: string; htmlRoot: string; rawRoot: string };
export type PublicReadme = { content: string; path: string; source: ReadmeSource };
export type ReadmeProblem = "missing" | "limited" | "tooLarge" | "failed";

export function isPublicReadme(value: unknown): value is PublicReadme {
  if (!value || typeof value !== "object") return false;
  const doc = value as Partial<PublicReadme>, source = doc.source;
  if (typeof doc.content !== "string" || !doc.content || doc.content.length > MAX_README_BYTES || typeof doc.path !== "string" || !source) return false;
  return ([['html','github.com'],['htmlRoot','github.com'],['raw','raw.githubusercontent.com'],['rawRoot','raw.githubusercontent.com']] as const)
    .every(([key,host]) => typeof source[key] === "string" && source[key].startsWith(`https://${host}/`));
}
