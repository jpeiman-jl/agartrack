"use client";

import { useState } from "react";

export function ArticleShare({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Article link copied.");
    } catch (error) {
      console.error("Could not copy the article link", error);
      setMessage("Copy is unavailable in this browser. You can copy the page address from your browser.");
    }
  }

  async function shareLink() {
    if (!navigator.share) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({ title, url: window.location.href });
      setMessage("Article shared.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Could not share the article", error);
      setMessage("Sharing is unavailable in this browser.");
    }
  }

  return (
    <div className="article-share">
      <span>SHARE THIS NOTE</span>
      <button onClick={shareLink} type="button">Share <span aria-hidden="true">↗</span></button>
      <button onClick={copyLink} type="button">Copy link <span aria-hidden="true">⌁</span></button>
      <span aria-live="polite" className="sr-only">{message}</span>
    </div>
  );
}
