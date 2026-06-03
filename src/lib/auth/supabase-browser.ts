"use client";

import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseAuthEnv } from "@/lib/env";

export function createSupabaseBrowserClient() {
  const env = getSupabaseAuthEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
