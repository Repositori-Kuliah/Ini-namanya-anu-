import { createClient } from '@supabase/supabase-js';

import { supabaseUrl, supabaseAnonKey, supabaseConfigured as envSupabaseConfigured } from './supabaseEnv';

export { supabaseConfigured } from './supabaseEnv';

export const isRealSupabaseConfigured = envSupabaseConfigured;
export const isDemoMode = false;
export const supabase = createClient(supabaseUrl || 'https://placeholder.invalid', supabaseAnonKey || 'placeholder', {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const enableDemoMode = () => {
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
};

export const resetToRealSupabase = () => {
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
};

/** Alamat dasar untuk URL QR meja (resilien terhadap SSR dan client-side rendering). */

