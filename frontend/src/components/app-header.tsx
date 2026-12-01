"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

function subscribeTheme(callback: () => void) {
  window.addEventListener("agartrack-theme-change", callback);
  return () => window.removeEventListener("agartrack-theme-change", callback);
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark");
}

export function AppHeader() {
  const router = useRouter();
  const dark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false);
  useEffect(() => {
    const saved = localStorage.getItem("agartrack-theme") === "dark";
    document.documentElement.classList.toggle("dark", saved);
    window.dispatchEvent(new Event("agartrack-theme-change"));
  }, []);

  function toggleTheme() {
    const enabled = !dark;
    document.documentElement.classList.toggle("dark", enabled);
    localStorage.setItem("agartrack-theme", enabled ? "dark" : "light");
    window.dispatchEvent(new Event("agartrack-theme-change"));
  }

  async function signOut() {
    const { error } = await createClient().auth.signOut();
    if (error) {
      window.alert(error.message);
      return;
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-stone-200 bg-white/90 print:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link className="text-xl font-bold tracking-tight text-forest" href="/">
          AgarTrack
        </Link>
        <nav className="flex items-center gap-5 text-sm font-medium text-stone-700">
          <Link href="/dashboard">My trees</Link>
          <Link href="/admin">Admin</Link>
          <button className="rounded-lg border px-3 py-2 hover:bg-stone-50" onClick={toggleTheme} aria-label="Toggle dark mode" aria-pressed={dark}>
            {dark ? "Light" : "Dark"}
          </button>
          <button className="rounded-lg border px-3 py-2 hover:bg-stone-50" onClick={signOut}>
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
