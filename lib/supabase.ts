import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const databaseReady = () => !!(url() && anon() && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const appUrl = () => new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").origin;
export function database() {
  return createClient(url(), process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
export async function userAuth() {
  const jar = await cookies();
  return createServerClient(url(), anon(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try { values.forEach(({name,value,options}) => jar.set(name,value,options)); }
        catch { /* A Server Component cannot set refreshed cookies. The proxy handles refresh. */ }
      }
    }
  });
}
