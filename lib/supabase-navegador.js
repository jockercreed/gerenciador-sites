// Cliente do NAVEGADOR: usa só a chave pública (anon) + o login do usuário.
// Quem pode ler/escrever é decidido pelas regras RLS do banco, não por este código.
import { createClient } from '@supabase/supabase-js';

let cliente;
export function supabaseNavegador() {
  if (!cliente) {
    cliente = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  }
  return cliente;
}

export const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
