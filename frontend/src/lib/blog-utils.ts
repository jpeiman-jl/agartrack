export type TableOfContentsItem = {
  id: string;
  title: string;
  level: 2 | 3;
};

function stripInlineMarkdown(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

export function slugifyHeading(value: string): string {
  const slug = stripInlineMarkdown(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return slug || "section";
}

export function getTableOfContents(markdown: string): TableOfContentsItem[] {
  const counts = new Map<string, number>();
  const items: TableOfContentsItem[] = [];

  for (const line of markdown.split(/\r?\n/)) {
    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const title = stripInlineMarkdown(match[2]);
    const baseId = slugifyHeading(title);
    const count = counts.get(baseId) ?? 0;
    counts.set(baseId, count + 1);
    items.push({
      id: count === 0 ? baseId : `${baseId}-${count}`,
      title,
      level: match[1].length as 2 | 3
    });
  }
  return items;
}

export function getReadingTimeMinutes(markdown: string): number {
  const words = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~`|]/g, " ")
    .match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return Math.max(1, Math.ceil((words?.length ?? 0) / 200));
}
