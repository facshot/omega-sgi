import 'server-only';

import { createClient as createSupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

/**
 * Service-role client: bypasses RLS. Never import from client components
 * or route handlers reachable without an explicit auth/session check —
 * this is what Server Actions use to act on behalf of an anonymous diner
 * after validating their table session_token.
 */
export function createServiceClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
