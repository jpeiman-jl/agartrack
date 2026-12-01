import { NextResponse } from "next/server";
import { fetchPublicBlogPage } from "@/lib/blog-api";

export const revalidate = 300;

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const blog = await fetchPublicBlogPage({ pageSize: 30 });
  if (!blog) {
    return NextResponse.json({ detail: "The journal feed is temporarily unavailable" }, { status: 503 });
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    ?? process.env.NEXT_PUBLIC_FRONTEND_URL
    ?? "http://localhost:3000";
  const items = blog.items.map((post) => `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(new URL(`/blog/${post.slug}`, siteUrl).toString())}</link>
      <guid isPermaLink="true">${escapeXml(new URL(`/blog/${post.slug}`, siteUrl).toString())}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <pubDate>${new Date(post.published_at).toUTCString()}</pubDate>
      <author>${escapeXml(post.author_name)}</author>
      ${post.tags.map((tag) => `<category>${escapeXml(tag)}</category>`).join("\n      ")}
    </item>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>AgarTrack Journal</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Field guides and growth notes from AgarTrack.</description>
    <language>en</language>
    ${items}
  </channel>
</rss>`;
  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300"
    }
  });
}
