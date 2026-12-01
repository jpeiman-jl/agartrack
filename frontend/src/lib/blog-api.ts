import { z } from "zod";
import { getReadingTimeMinutes } from "@/lib/blog-utils";

const blogPostSchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  excerpt: z.string(),
  content_md: z.string().optional(),
  cover_image_path: z.string().nullable().optional(),
  cover_image_url: z.string().nullable().optional(),
  tags: z.array(z.string()),
  author_name: z.string(),
  published_at: z.string(),
  reading_time_minutes: z.number().int().positive(),
  seo_title: z.string().nullable().optional(),
  seo_description: z.string().nullable().optional()
});

const blogPageSchema = z.object({
  items: z.array(blogPostSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  available_tags: z.array(z.string())
});

export type PublicBlogPost = z.infer<typeof blogPostSchema>;
export type PublicBlogPage = z.infer<typeof blogPageSchema>;

function publicApiUrl(path: string): URL {
  const apiBase = process.env.BACKEND_INTERNAL_URL
    ?? process.env.NEXT_PUBLIC_API_URL
    ?? "http://localhost:8000";
  return new URL(`/api/v1/public${path}`, apiBase);
}

export async function fetchPublicBlogPage(
  params: { page?: number; pageSize?: number; tag?: string; search?: string } = {}
): Promise<PublicBlogPage | null> {
  try {
    const url = publicApiUrl("/blog");
    url.searchParams.set("page", String(params.page ?? 1));
    url.searchParams.set("page_size", String(params.pageSize ?? 9));
    if (params.tag) url.searchParams.set("tag", params.tag);
    if (params.search) url.searchParams.set("search", params.search);
    const response = await fetch(url, {
      next: { revalidate: 300, tags: ["blog-posts"] }
    });
    if (!response.ok) {
      console.error(`Public blog request failed with HTTP ${response.status}`);
      return null;
    }
    const parsed = blogPageSchema.safeParse(await response.json());
    if (!parsed.success) {
      console.error("Public blog response did not match the expected shape", parsed.error);
      return null;
    }
    return parsed.data;
  } catch (error) {
    console.error("Public blog is unavailable", error);
    return null;
  }
}

export async function fetchPublicBlogPost(slug: string): Promise<PublicBlogPost | null> {
  try {
    const response = await fetch(publicApiUrl(`/blog/${encodeURIComponent(slug)}`), {
      next: { revalidate: 300, tags: ["blog-posts", `blog-post:${slug}`] }
    });
    if (!response.ok) {
      if (response.status !== 404) console.error(`Public article request failed with HTTP ${response.status}`);
      return null;
    }
    const parsed = blogPostSchema.safeParse(await response.json());
    if (!parsed.success) {
      console.error("Public article response did not match the expected shape", parsed.error);
      return null;
    }
    return {
      ...parsed.data,
      reading_time_minutes: parsed.data.content_md
        ? getReadingTimeMinutes(parsed.data.content_md)
        : parsed.data.reading_time_minutes
    };
  } catch (error) {
    console.error("Public article is unavailable", error);
    return null;
  }
}
