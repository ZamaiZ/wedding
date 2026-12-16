import { createClient } from '@supabase/supabase-js'

// Só chave anon no cliente. Os valores reais vêm do .env (VITE_*).
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'http://127.0.0.1:55321',
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'missing-anon-key',
  { realtime: { params: { eventsPerSecond: 10 } } },
)
