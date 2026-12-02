// Tipos das tabelas do banco (escritos à mão; manter em sincronia com supabase/migrations).

export interface Player {
  id: string
  name: string
  user_id: string | null
  needs_name: boolean
}

export interface Group {
  id: string
  name: string
  invite_code: string
  created_by: string
  created_at: string
}

export type Role = 'admin' | 'member'

export interface Member {
  role: Role
  joined_at: string
  player: Pick<Player, 'id' | 'name' | 'user_id'>
}

export interface PhoneClaim {
  claim_id: string
  guest_name: string
  claimant_name: string
  claimant_email: string | null
  created_at: string
}
