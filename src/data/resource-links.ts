/** Links line of a rendered LaTeX page, shared by the site and the build-time work index (vite.config.ts). */

export interface ResourceLink {
  /** Icon kind: arxiv, alphaxiv, hfpapers, github, huggingface, code, data, docs, package, demo, home, email. */
  kind: string;
  label: string;
  url: string;
}

const decodeEntities = (text: string) =>
  text
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(Number(dec)))
    .trim();

/** The anchors of the \makepublicationlinks line in a rendered page. */
export function linksFromContent(content: string | undefined): ResourceLink[] {
  const links: ResourceLink[] = [];
  const anchor = /<a\s+class=['"][^'"]*\bpublication-link-([a-z]+)['"]\s+href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g;
  for (const match of content?.matchAll(anchor) ?? []) {
    links.push({ kind: match[1], url: match[2].replace(/&amp;/g, "&"), label: decodeEntities(match[3]) });
  }
  return links;
}
