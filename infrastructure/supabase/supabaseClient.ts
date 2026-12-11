import { createBrowserClient } from "@supabase/ssr";
import { Database } from "./database.types";

let browserClient: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Creates or returns the singleton Supabase browser client so all components
 * share one auth session and one Realtime WebSocket connection per tab.
 */
export function createClient() {
  if (typeof window !== "undefined" && browserClient) {
    return browserClient;
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
  ).trim();

  const client = createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
  if (typeof window !== "undefined") {
    browserClient = client;
  }
  return client;
}
