import { createBrowserClient } from '@supabase/ssr';
import { isPublicSupabaseConfigured } from '@/lib/config/site';

export function createClient() {
  if (!isPublicSupabaseConfigured()) {
    throw new Error('Supabase no está configurado en el cliente (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).');
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
