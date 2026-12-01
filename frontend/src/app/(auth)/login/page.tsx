"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const { data, error: authError } = await createClient().auth.signInWithPassword({ email, password });
    if (authError || !data.user) {
      setError(authError?.message ?? "Could not sign in.");
      setBusy(false);
      return;
    }
    const { data: profile, error: profileError } = await createClient()
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();
    if (profileError) {
      setError(
        profileError.code === "PGRST116"
          ? "Your account profile is not configured. Contact your administrator."
          : "Unable to read your account profile. Please try again or contact your administrator.",
      );
      setBusy(false);
      return;
    }
    router.push(profile.role === "admin" ? "/admin" : "/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <form
        onSubmit={(event) => void submit(event)}
        className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-sm"
      >
        <p className="text-sm font-semibold uppercase tracking-widest text-leaf">AgarTrack</p>
        <h1 className="mt-2 text-2xl font-bold text-forest">Welcome back</h1>
        <label className="mt-6 block text-sm font-medium" htmlFor="email">Email</label>
        <input className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2.5" id="email" name="email" type="email" autoComplete="email" required />
        <label className="mt-4 block text-sm font-medium" htmlFor="password">Password</label>
        <input className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2.5" id="password" name="password" type="password" autoComplete="current-password" required />
        {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
        <button className="mt-6 w-full rounded-lg bg-forest px-4 py-3 font-semibold text-white disabled:opacity-60" type="submit" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
