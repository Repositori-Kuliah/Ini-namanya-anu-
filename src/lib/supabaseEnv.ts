const getEnv = (key: string, fallback: string = ''): string => {
  if (typeof process !== 'undefined' && process.env) {
    if (process.env[`NEXT_PUBLIC_${key}`]) return process.env[`NEXT_PUBLIC_${key}`] as string;
    if (process.env[`VITE_${key}`]) return process.env[`VITE_${key}`] as string;
    if (process.env[key]) return process.env[key] as string;
  }
  try {
    const meta = import.meta as any;
    if (meta?.env) {
      if (meta.env[`NEXT_PUBLIC_${key}`]) return meta.env[`NEXT_PUBLIC_${key}`];
      if (meta.env[`VITE_${key}`]) return meta.env[`VITE_${key}`];
      if (meta.env[key]) return meta.env[key];
    }
  } catch {
    // import.meta may be unavailable in some runtimes
  }
  return fallback;
};

export const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  getEnv('SUPABASE_URL');

export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  getEnv('SUPABASE_ANON_KEY') ||
  getEnv('SUPABASE_PUBLISHABLE_KEY');

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);