import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

function isAuthorized(request: Request, secret: string): boolean {
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const providedBuffer = Buffer.from(provided);
  const secretBuffer = Buffer.from(secret);
  return providedBuffer.length === secretBuffer.length && timingSafeEqual(providedBuffer, secretBuffer);
}

export async function POST(request: Request) {
  const secret = process.env.BLOG_REVALIDATE_SECRET;
  if (!secret) {
    console.error("BLOG_REVALIDATE_SECRET is not configured");
    return NextResponse.json({ detail: "Revalidation is not configured" }, { status: 503 });
  }
  if (!isAuthorized(request, secret)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  let body: { slug?: unknown };
  try {
    body = await request.json() as { slug?: unknown };
  } catch {
    return NextResponse.json({ detail: "Invalid JSON body" }, { status: 400 });
  }
  const slug = typeof body.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug)
    ? body.slug
    : undefined;

  revalidateTag("blog-posts", "max");
  revalidatePath("/blog");
  revalidatePath("/blog/rss.xml");
  if (slug) revalidatePath(`/blog/${slug}`);
  return NextResponse.json({ revalidated: true });
}
