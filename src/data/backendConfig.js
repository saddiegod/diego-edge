const productionHost = 'rqtdnapngdqhnewzdwzo.supabase.co'

export function backendConfig(env) {
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!env.VITE_SUPABASE_URL?.trim() || !key) {
    return { problem: 'Configura la URL y la clave publicable de Supabase para este entorno.' }
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    return { problem: 'Usa una clave publicable de Supabase (sb_publishable_…). Si se añadió una clave privada, retírala y rótala.' }
  }

  let url
  try {
    url = new URL(env.VITE_SUPABASE_URL.trim())
  } catch {
    return { problem: 'La URL de Supabase no es válida.' }
  }
  const host = url.hostname
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host)
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    || url.pathname !== '/' || url.username || url.password || url.search || url.hash
    || (!local && (!host.endsWith('.supabase.co') || url.port))) {
    return { problem: 'Usa la URL base del proyecto Supabase que aparece en Connect.' }
  }
  if (host === productionHost && (env.VITE_VERCEL_ENV !== 'production' || env.VITE_VERCEL_GIT_COMMIT_REF !== 'main')) {
    return { problem: 'Este despliegue necesita un proyecto Supabase aislado para las pruebas.' }
  }
  return { url: url.origin, key }
}
