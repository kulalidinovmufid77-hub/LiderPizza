import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

console.log('SUPABASE URL:', url);
console.log('SUPABASE KEY EXISTS:', Boolean(key));

export const supabase =
  url && key ? createClient(url, key) : null;