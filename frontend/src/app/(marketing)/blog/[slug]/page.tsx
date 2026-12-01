import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import ReactMarkdown from "react-markdown";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { ArticleReadingProgress } from "@/components/marketing/article-reading-progress";
import { ArticleShare } from "@/components/marketing/article-share";
import { fetchPublicBlogPage, fetchPublicBlogPost } from "@/lib/blog-api";
import { getReadingTimeMinutes, getTableOfContents } from "@/lib/blog-utils";

type ArticleProps = {
  params: Promise<{ slug: string }>;
};

export const revalidate = 300;

function getCanonicalUrl(path: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    ?? process.env.NEXT_PUBLIC_FRONTEND_URL
    ?? "http://localhost:3000";
  return new URL(path, siteUrl).toString();
}

export async function generateMetadata({ params }: ArticleProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPublicBlogPost(slug);
  if (!post) {
    return { title: "Journal article unavailable | AgarTrack" };
  }
  const title = post.seo_title || `${post.title} | AgarTrack`;
  const description = post.seo_description || post.excerpt;
  const canonical = getCanonicalUrl(`/blog/${post.slug}`);
  const image = post.cover_image_url ?? post.cover_image_path ?? undefined;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      publishedTime: post.published_at,
      authors: [post.author_name],
      images: image ? [image] : []
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : [] }
  };
}

export default async function BlogArticlePage({ params }: ArticleProps) {
  const { slug } = await params;
  const post = await fetchPublicBlogPost(slug);

  if (!post) {
    return (
      <main className="blog-unavailable" id="main">
        <p className="home-eyebrow"><span /> JOURNAL</p>
        <h1>This article is not available.</h1>
        <p>It may have been unpublished, or the journal service may be temporarily unavailable.</p>
        <Link href="/blog">Return to the journal <span aria-hidden="true">↗</span></Link>
      </main>
    );
  }

  const toc = getTableOfContents(post.content_md ?? "");
  const relatedPage = post.tags[0] ? await fetchPublicBlogPage({ pageSize: 4, tag: post.tags[0] }) : null;
  const relatedPosts = (relatedPage?.items ?? []).filter((item) => item.slug !== post.slug).slice(0, 3);
  const readingTime = post.content_md ? getReadingTimeMinutes(post.content_md) : post.reading_time_minutes;
  const cover = post.cover_image_url ?? post.cover_image_path;
  const canonical = getCanonicalUrl(`/blog/${post.slug}`);
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.seo_description || post.excerpt,
    datePublished: post.published_at,
    dateModified: post.published_at,
    author: { "@type": "Organization", name: post.author_name },
    publisher: { "@type": "Organization", name: "AgarTrack", url: getCanonicalUrl("/") },
    mainEntityOfPage: canonical,
    image: cover ? [cover] : undefined
  };
  const safeSchema = JSON.stringify(articleSchema).replace(/</g, "\\u003c");

  return (
    <main className="blog-article-page" id="main">
      <ArticleReadingProgress />
      <script dangerouslySetInnerHTML={{ __html: safeSchema }} type="application/ld+json" />
      <header className="article-header">
        <Link className="article-back-link" href="/blog"><span aria-hidden="true">←</span> THE JOURNAL</Link>
        <div className="article-header-meta">
          {post.tags.map((tag) => <span key={tag}>{tag}</span>)}
          <span>{readingTime} MIN READ</span>
        </div>
        <h1>{post.title}</h1>
        <p className="article-excerpt">{post.excerpt}</p>
        <div className="article-author">
          <span aria-hidden="true">{post.author_name.slice(0, 1)}</span>
          <div><strong>{post.author_name}</strong><time dateTime={post.published_at}>{new Intl.DateTimeFormat("en", { year: "numeric", month: "long", day: "numeric" }).format(new Date(post.published_at))}</time></div>
        </div>
      </header>

      {cover && (
        <div className="article-cover">
          <Image alt="" fill priority sizes="100vw" src={cover} />
          <span>FIELD JOURNAL / AGARTRACK</span>
        </div>
      )}

      <div className="article-layout">
        <aside aria-label="On this page" className="article-toc">
          <p>ON THIS PAGE</p>
          <nav>
            {toc.map((item) => <a className={item.level === 3 ? "is-subheading" : ""} href={`#${item.id}`} key={`${item.id}-${item.level}`}>{item.title}</a>)}
          </nav>
        </aside>
        <article className="article-prose">
          <ReactMarkdown
            components={{
              img: ({ alt, src }) => typeof src === "string" ? <Image alt={alt ?? ""} height={720} sizes="(max-width: 760px) 100vw, 760px" src={src} width={1280} /> : null,
              a: ({ children, href }) => <a href={href} rel={href?.startsWith("http") ? "noreferrer" : undefined} target={href?.startsWith("http") ? "_blank" : undefined}>{children}</a>
            }}
            rehypePlugins={[rehypeSlug]}
            remarkPlugins={[remarkGfm]}
          >
            {post.content_md ?? ""}
          </ReactMarkdown>
          <ArticleShare title={post.title} />
        </article>
      </div>

      {relatedPosts.length > 0 && (
        <section aria-labelledby="related-title" className="article-related">
          <div><p className="home-eyebrow"><span /> KEEP EXPLORING</p><h2 id="related-title">More field notes.</h2></div>
          <div className="article-related-grid">
            {relatedPosts.map((related) => <Link href={`/blog/${related.slug}`} key={related.id}><span>{related.tags[0] ?? "FIELD NOTES"} · {related.reading_time_minutes} MIN</span><strong>{related.title}</strong><i aria-hidden="true">↗</i></Link>)}
          </div>
        </section>
      )}
      <p className="article-risk-note">Information is general and educational. Investment carries risk; timelines, growth, resin formation, and market outcomes are not guaranteed.</p>
    </main>
  );
}
