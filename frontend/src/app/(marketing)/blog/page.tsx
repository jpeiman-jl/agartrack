import type { Metadata } from "next";
import { BlogBrowser } from "@/components/marketing/blog-browser";
import { fetchPublicBlogPage } from "@/lib/blog-api";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "The AgarTrack Journal | Field Guides & Growth Notes",
  description: "Explore careful guides to agarwood, tree growth, inoculation, QR records, and the risks involved in long-horizon plantation projects."
};

export default async function BlogPage() {
  const initialPage = await fetchPublicBlogPage();
  return (
    <main className="blog-page" id="main">
      <BlogBrowser initialPage={initialPage} />
    </main>
  );
}
