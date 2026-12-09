// Verifica, nas rotas de API, quem está chamando e se essa pessoa enxerga o site.
// Usa a chave pública + o token de login da pessoa: as regras RLS do banco decidem.
import { createClient } from '@supabase/supabase-js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sitePermitido(req, siteId) {
  const auth = req.headers.get('authorization') || '';
  const jwt = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!jwt || !UUID.test(siteId || '')) return { status: 400, erro: 'Requisição inválida' };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { status: 500, erro: 'Servidor sem NEXT_PUBLIC_SUPABASE_ANON_KEY' };

  const db = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: e1 } = await db.auth.getUser(jwt);
  if (e1 || !u?.user) return { status: 401, erro: 'Sessão inválida' };

  const { data: site, error: e2 } = await db.from('sites').select('id, slug, template_id').eq('id', siteId).maybeSingle();
  if (e2 || !site) return { status: 404, erro: 'Sem acesso a este site' };
  return { site, user: u.user, db };
}
