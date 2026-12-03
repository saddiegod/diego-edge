import { createClient } from '@supabase/supabase-js'
import { backendConfig } from './data/backendConfig.js'

const config = backendConfig({
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  VITE_VERCEL_ENV: import.meta.env.VITE_VERCEL_ENV,
  VITE_VERCEL_GIT_COMMIT_REF: import.meta.env.VITE_VERCEL_GIT_COMMIT_REF,
})

export const setupProblem = config.problem
export const supabase = setupProblem ? null : createClient(config.url, config.key)
