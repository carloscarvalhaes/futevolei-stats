import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** true quando o .env.local foi preenchido (ver env.example). */
export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Cliente único do Supabase para o app inteiro.
 * Fica null enquanto as chaves não forem configuradas, para o app
 * abrir mesmo assim e mostrar um aviso em vez de quebrar.
 */
export const supabase = isSupabaseConfigured ? createClient(url!, anonKey!) : null
