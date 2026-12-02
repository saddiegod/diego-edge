import { createClient } from '@supabase/supabase-js'

// The default preserves the existing project. Only publishable keys belong here.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://rqtdnapngdqhnewzdwzo.supabase.co'
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_8SssJqi3R0lZfv2goWaTvw_fhsOClWx'

export const supabase = createClient(supabaseUrl, supabaseKey)
