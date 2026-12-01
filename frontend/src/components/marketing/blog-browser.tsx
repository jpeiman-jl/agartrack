"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { PublicBlogPage } from "@/lib/blog-api";

type BlogBrowserProps = {
  initialPage: PublicBlogPage | null;
};

function coverFor(post: PublicBlogPage["items"][number]): string | null {
  if (post.cover_image_url) return post.cover_image_url;
  if (post.cover_image_path?.startsWith("/")) return post.cover_image_path;
  return null;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric" }).format(new Date(value));
}

export function BlogBrowser({ initialPage }: BlogBrowserProps) {
  const [results, setResults] = useState(initialPage);
  const [searchText, setSearchText] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const pageSize = 9;

  async function load(next: { page?: number; tag?: string; search?: string } = {}) {
    const nextPage = next.page ?? page;
    const nextTag = next.tag ?? activeTag;
    const nextSearch = next.search ?? activeSearch;
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
    const url = new URL(`${apiBase}/api/v1/public/blog`);
    url.searchParams.set("page", String(nextPage));
    url.searchParams.set("page_size", String(pageSize));
    if (nextTag) url.searchParams.set("tag", nextTag);
    if (nextSearch) url.searchParams.set("search", nextSearch);

    setIsLoading(true);
    setError(false);
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`Blog request failed (${response.status})`);
      const data: PublicBlogPage = await response.json();
      setResults(data);
      setPage(nextPage);
      setActiveTag(nextTag);
      setActiveSearch(nextSearch);
    } catch (requestError) {
      console.error("Could not load blog results", requestError);
      setError(true);
    } finally {
      setIsLoading(false);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void load({ page: 1, search: searchText.trim() });
  }

  const posts = results?.items ?? [];
  const featured = page === 1 && !activeSearch && !activeTag ? posts[0] : null;
  const cards = featured ? posts.slice(1) : posts;
  const totalPages = Math.ceil((results?.total ?? 0) / pageSize);

  return (
    <>
      <section aria-labelledby="blog-title" className="blog-hero">
        <div aria-hidden="true" className="blog-hero-grid" />
        <div className="blog-hero-copy">
          <p className="home-eyebrow"><span /> THE AGARTRACK JOURNAL</p>
          <h1 id="blog-title">Notes from<br /><span>the long view.</span></h1>
          <p>Field guides, tree-care context, and careful explanations of the records behind agarwood cultivation.</p>
        </div>
        <div aria-hidden="true" className="blog-hero-index">VOL. 01 / FIELD NOTES</div>
      </section>

      <section aria-label="Search and filter blog posts" className="blog-controls">
        <form className="blog-search" onSubmit={submitSearch}>
          <label className="sr-only" htmlFor="blog-search">Search articles</label>
          <input id="blog-search" onChange={(event) => setSearchText(event.target.value)} placeholder="Search the journal" type="search" value={searchText} />
          <button type="submit">Search <span aria-hidden="true">↗</span></button>
        </form>
        <div aria-label="Filter by topic" className="blog-tags">
          <button aria-pressed={!activeTag} className={!activeTag ? "is-active" : ""} onClick={() => void load({ page: 1, tag: "" })} type="button">All topics</button>
          {(results?.available_tags ?? []).map((tag) => (
            <button aria-pressed={activeTag === tag} className={activeTag === tag ? "is-active" : ""} key={tag} onClick={() => void load({ page: 1, tag: activeTag === tag ? "" : tag })} type="button">{tag}</button>
          ))}
        </div>
      </section>

      {isLoading ? (
        <section aria-label="Loading journal posts" aria-live="polite" className="blog-results">
          <div className="blog-card-skeleton blog-featured-skeleton" />
          <div className="blog-card-skeleton" /><div className="blog-card-skeleton" /><div className="blog-card-skeleton" />
        </section>
      ) : error ? (
        <section className="blog-empty-state" role="alert">
          <h2>The journal could not load.</h2>
          <p>Check your connection and try again.</p>
          <button onClick={() => void load()} type="button">Retry</button>
        </section>
      ) : !results ? (
        <section className="blog-empty-state">
          <h2>Journal updates are temporarily unavailable.</h2>
          <p>Please check back in a little while.</p>
          <button onClick={() => void load()} type="button">Retry</button>
        </section>
      ) : posts.length === 0 ? (
        <section className="blog-empty-state">
          <h2>No articles match that search.</h2>
          <p>Try a different phrase or browse all topics.</p>
          <button onClick={() => { setSearchText(""); void load({ page: 1, search: "", tag: "" }); }} type="button">Clear filters</button>
        </section>
      ) : (
        <>
          {featured && (
            <section aria-label="Featured article" className="blog-featured">
              <Link className="blog-featured-link" href={`/blog/${featured.slug}`}>
                <div className="blog-featured-image">
                  {coverFor(featured) ? (
                    <Image alt="" fill priority sizes="(max-width: 760px) 100vw, 58vw" src={coverFor(featured)!} />
                  ) : <div aria-hidden="true" className="blog-cover-placeholder" />}
                  <span>FEATURED / 01</span>
                </div>
                <div className="blog-featured-copy">
                  <div className="blog-card-meta"><span>{featured.tags[0] ?? "FIELD NOTES"}</span><small>{featured.reading_time_minutes} min read</small></div>
                  <h2>{featured.title}</h2>
                  <p>{featured.excerpt}</p>
                  <div className="blog-byline"><span>{featured.author_name}</span><span>{formatDate(featured.published_at)}</span></div>
                  <span className="blog-read-link">Read the field note <i aria-hidden="true">↗</i></span>
                </div>
              </Link>
            </section>
          )}
          <section aria-label="Journal articles" className="blog-results">
            {cards.map((post, index) => (
              <article className="blog-card" key={post.id}>
                <Link aria-label={`Read ${post.title}`} className="blog-card-image" href={`/blog/${post.slug}`}>
                  {coverFor(post) ? <Image alt="" fill sizes="(max-width: 760px) 100vw, 33vw" src={coverFor(post)!} /> : <div aria-hidden="true" className="blog-cover-placeholder" />}
                  <span>0{index + 1 + (featured ? 1 : 0)}</span>
                </Link>
                <div className="blog-card-copy">
                  <div className="blog-card-meta"><span>{post.tags[0] ?? "FIELD NOTES"}</span><small>{post.reading_time_minutes} min read</small></div>
                  <h2><Link href={`/blog/${post.slug}`}>{post.title}</Link></h2>
                  <p>{post.excerpt}</p>
                  <div className="blog-byline"><span>{post.author_name}</span><span>{formatDate(post.published_at)}</span></div>
                </div>
              </article>
            ))}
          </section>
          {totalPages > 1 && (
            <nav aria-label="Blog pagination" className="blog-pagination">
              <button disabled={page <= 1} onClick={() => void load({ page: page - 1 })} type="button">← Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => void load({ page: page + 1 })} type="button">Next →</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
