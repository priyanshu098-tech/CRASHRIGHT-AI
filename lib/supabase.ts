import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type SupabaseAdminClient = SupabaseClient<any, any, any, any, any>;

const globalSupabase = globalThis as unknown as { __crashrightSupabaseAdmin?: SupabaseAdminClient };

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL
    && process.env.SUPABASE_SERVICE_ROLE_KEY
    && process.env.NEXT_PUBLIC_SUPABASE_URL.startsWith("https://")
    && process.env.SUPABASE_SERVICE_ROLE_KEY.length > 20,
  );
}

export function getSupabaseAdmin(): SupabaseAdminClient {
  if (!isSupabaseConfigured()) throw new Error("Supabase server environment is not configured");
  if (!globalSupabase.__crashrightSupabaseAdmin) {
    globalSupabase.__crashrightSupabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }
  return globalSupabase.__crashrightSupabaseAdmin;
}

export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("Supabase returned no data");
  return result.data;
}
