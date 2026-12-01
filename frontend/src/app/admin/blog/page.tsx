"use client";

import Image from "next/image";
import { useMemo, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/components/async-state";
import { api } from "@/lib/api";
import { getReadingTimeMinutes } from "@/lib/blog-utils";
import type { Paginated } from "@/lib/types";

type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_image_path: string | null;
  tags: string[];
  author_name: string;
  status: "draft" | "published";
  published_at: string | null;
  reading_time_minutes: number;
  seo_title: string | null;
  seo_description: string | null;
  updated_at: string;
};

type SaveResult = { post: BlogPost; cache_revalidated: boolean };
type CoverResult = { cover_image_path: string; cover_image_url: string };

const emptyPost: Partial<BlogPost> = {
  slug: "",
  title: "",
  excerpt: "",
  content_md: "",
  cover_image_path: null,
  tags: [],
  author_name: "AgarTrack Editorial Team",
  status: "draft",
  seo_title: "",
  seo_description: ""
};

export default function AdminBlogPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Partial<BlogPost> | null>(null);
  const [notice, setNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const query = useQuery({
    queryKey: ["admin-blog"],
    queryFn: () => api<Paginated<BlogPost>>("/admin/blog?page_size=100")
  });
  const save = useMutation({
    mutationFn: ({ post, id }: { post: Record<string, unknown>; id?: string }) => api<SaveResult>(
      id ? `/admin/blog/${id}` : "/admin/blog",
      { method: id ? "PATCH" : "POST", body: JSON.stringify(post) }
    ),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-blog"] });
      setSelected(result.post);
      setErrorMessage("");
      setNotice(result.cache_revalidated
        ? "Post saved and public blog pages refreshed."
        : "Post saved. Public pages will refresh on their normal cache interval; configure the revalidation secret to refresh immediately.");
    },
    onError: (error: Error) => setErrorMessage(error.message)
  });
  const remove = useMutation({
    mutationFn: (id: string) => api<{ cache_revalidated: boolean }>(`/admin/blog/${id}`, { method: "DELETE" }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-blog"] });
      setSelected(null);
      setNotice(result.cache_revalidated
        ? "Post deleted and public pages refreshed."
        : "Post deleted. Public pages will refresh on their normal cache interval.");
    },
    onError: (error: Error) => setErrorMessage(error.message)
  });

  const posts = useMemo(() => query.data?.items ?? [], [query.data]);
  if (query.isPending) return <LoadingState />;
  if (query.error) return <ErrorState error={query.error} />;

  const selectedId = selected?.id;

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-forest">Blog management</h2>
          <p className="mt-1 text-sm text-stone-500">Write drafts, preview Markdown, manage covers, and publish reviewed articles.</p>
        </div>
        <button className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white" onClick={() => { setSelected(emptyPost); setNotice(""); setErrorMessage(""); }} type="button">New article</button>
      </header>
      {notice && <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p>}
      {errorMessage && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{errorMessage}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(18rem,.7fr)_minmax(0,1.3fr)]">
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="border-b border-stone-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Articles · {query.data.total}</div>
          {posts.length ? posts.map((post) => (
            <article className={`border-b border-stone-100 p-4 last:border-b-0 ${selected?.id === post.id ? "bg-emerald-50/60" : ""}`} key={post.id}>
              <button className="block w-full text-left" onClick={() => { setSelected(post); setNotice(""); setErrorMessage(""); }} type="button">
                <span className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-forest">{post.title}</strong>
                  <span className={`rounded-full px-2 py-1 text-[10px] uppercase ${post.status === "published" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>{post.status}</span>
                </span>
                <span className="mt-1 block text-xs text-stone-500">/{post.slug} · {post.reading_time_minutes} min · Updated {new Date(post.updated_at).toLocaleDateString()}</span>
              </button>
            </article>
          )) : <p className="p-5 text-sm text-stone-500">No posts yet. Create a draft to get started.</p>}
        </div>

        {selected ? (
          <BlogEditor
            key={selected.id ?? "new"}
            pending={save.isPending}
            post={selected}
            onCancel={() => setSelected(null)}
            onDelete={selectedId ? () => {
              if (window.confirm("Permanently delete this article?")) remove.mutate(selectedId);
            } : undefined}
            onSave={(post) => save.mutate({ post, id: selected.id })}
          />
        ) : (
          <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            Select an article or create a new post.
          </div>
        )}
      </div>
    </section>
  );
}

function BlogEditor({
  post,
  pending,
  onSave,
  onCancel,
  onDelete
}: {
  post: Partial<BlogPost>;
  pending: boolean;
  onSave: (post: Record<string, unknown>) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [markdown, setMarkdown] = useState(post.content_md ?? "");
  const [coverPath, setCoverPath] = useState(post.cover_image_path ?? "");
  const [coverUrl, setCoverUrl] = useState(post.cover_image_path?.startsWith("/") ? post.cover_image_path : "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function uploadCover(event: FormEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    const form = new FormData();
    form.set("file", file);
    try {
      const cover = await api<CoverResult>("/admin/blog/covers", { method: "POST", body: form });
      setCoverPath(cover.cover_image_path);
      setCoverUrl(cover.cover_image_url);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Cover upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const status = String(data.get("status")) as "draft" | "published";
    onSave({
      slug: data.get("slug"),
      title: data.get("title"),
      excerpt: data.get("excerpt"),
      content_md: markdown,
      cover_image_path: coverPath || null,
      tags: String(data.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
      author_name: data.get("author_name"),
      status,
      published_at: status === "published" ? post.published_at ?? new Date().toISOString() : null,
      reading_time_minutes: getReadingTimeMinutes(markdown),
      seo_title: data.get("seo_title") || null,
      seo_description: data.get("seo_description") || null
    });
  }

  return (
    <form className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-5" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-stone-600">Title<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.title ?? ""} maxLength={240} name="title" required /></label>
        <label className="grid gap-1 text-xs font-medium text-stone-600">Slug<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.slug ?? ""} maxLength={180} name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
      </div>
      <label className="grid gap-1 text-xs font-medium text-stone-600">Excerpt<textarea className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.excerpt ?? ""} maxLength={500} name="excerpt" required rows={2} /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-stone-600">Author<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.author_name ?? "AgarTrack Editorial Team"} maxLength={120} name="author_name" required /></label>
        <label className="grid gap-1 text-xs font-medium text-stone-600">Tags, comma separated<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.tags?.join(", ") ?? ""} name="tags" placeholder="Field guide, Tree care" /></label>
        <label className="grid gap-1 text-xs font-medium text-stone-600">Visibility<select className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900" defaultValue={post.status ?? "draft"} name="status"><option value="draft">Draft</option><option value="published">Published</option></select></label>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-stone-600">Markdown content<textarea className="min-h-[28rem] rounded-lg border border-stone-300 px-3 py-2 font-mono text-xs leading-6 text-stone-900" maxLength={100000} onChange={(event) => setMarkdown(event.target.value)} required value={markdown} /></label>
        <div>
          <p className="mb-1 text-xs font-medium text-stone-600">Live preview</p>
          <div className="admin-blog-preview prose prose-sm max-h-[28rem] min-h-[28rem] max-w-none overflow-auto rounded-lg border border-stone-200 p-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-2">
          <label className="grid gap-1 text-xs font-medium text-stone-600">Cover image (JPEG, PNG, or WebP; max 5 MB)<input accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => void uploadCover(event)} type="file" /></label>
          {uploadError && <p className="text-xs text-red-700" role="alert">{uploadError}</p>}
          {coverPath && <p className="break-all text-[10px] text-stone-500">Cover path: {coverPath}</p>}
        </div>
        {coverUrl && <Image alt="Blog cover preview" className="rounded-lg object-cover" height={100} src={coverUrl} width={180} />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-stone-600">SEO title<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.seo_title ?? ""} maxLength={240} name="seo_title" /></label>
        <label className="grid gap-1 text-xs font-medium text-stone-600">SEO description<input className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900" defaultValue={post.seo_description ?? ""} maxLength={320} name="seo_description" /></label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4">
        <div className="flex gap-2">
          <button className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={pending || uploading} type="submit">{pending ? "Saving…" : "Save article"}</button>
          <button className="rounded-lg border border-stone-300 px-4 py-2 text-sm" onClick={onCancel} type="button">Close editor</button>
        </div>
        {onDelete && <button className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-800" onClick={onDelete} type="button">Delete article</button>}
      </div>
    </form>
  );
}
