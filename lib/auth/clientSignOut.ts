"use client";

import { createClient } from "@/infrastructure/supabase/supabaseClient";

/**
 * Shared client-side sign-out helper.
 * Clears Supabase browser cookies/session and hits the server logout route
 * without importing server actions into client components.
 */
export async function performClientSignOut(redirectTo: string = "/"): Promise<void> {
  try {
    const supabase = createClient();
    await supabase.auth.signOut().catch(() => {});
    await fetch("/api/v1/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    }).catch(() => {});
  } catch {
    // Best-effort logout
  } finally {
    window.location.href = redirectTo;
  }
}
