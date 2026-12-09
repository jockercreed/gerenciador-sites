import { createClient } from '@supabase/supabase-js';
import { sitePermitido } from '../../../lib/auth-api.js';
import { slugValido, reescreverEnderecos, limparDominio, listarArquivos, copiarArquivos } from '../../../lib/clonar-util.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const resp = (corpo, status = 200) => Response.json(corpo, { status, headers: { 'cache-control': 'no-store' } });
const BUCKET = 'sites-assets';

// Duplica um site: mesmos valores, conteúdo e imagens, com outro nome e endereço interno.
// Só o administrador da plataforma pode (é quem pode criar sites). Nasce NÃO publicado.
export async function POST(req) {
  let corpo = {};
  try { corpo = await req.json(); } catch { /* vazio */ }
  const nome = String(corpo.nome || '').trim();
  const slug = String(corpo.slug || '').trim();
  const copiarImagens = corpo.copiar_imagens !== false;
  if (nome.length < 2 || nome.length > 80) return resp({ erro: 'Informe um nome com 2 a 80 caracteres.' }, 400);
  if (!slugValido(slug)) return resp({ erro: 'O endereço interno deve ter de 3 a 40 letras minúsculas, números e hífens.' }, 400);

  const r = await sitePermitido(req, corpo.origem_id);
  if (r.erro) return resp({ erro: r.erro }, r.status);

  const { data: adm } = await r.db.from('platform_admins').select('user_id').eq('user_id', r.user.id).maybeSingle();
  if (!adm) return resp({ erro: 'Só o administrador da plataforma pode duplicar sites.' }, 403);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) return resp({ erro: 'Servidor sem SUPABASE_SERVICE_ROLE_KEY.' }, 500);
  const srv = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const storage = srv.storage.from(BUCKET);
  const origemId = r.site.id;

  const { data: existente } = await srv.from('sites').select('id').eq('slug', slug).maybeSingle();
  if (existente) return resp({ erro: 'Já existe um site com esse endereço interno. Escolha outro.' }, 409);

  const { data: origem, error: e1 } = await srv.from('sites').select('id, template_id, template_versao').eq('id', origemId).single();
  if (e1 || !origem) return resp({ erro: 'Site de origem não encontrado.' }, 404);
  const { data: cfg } = await srv.from('site_settings').select('valores').eq('site_id', origemId).maybeSingle();
  const { data: conteudo } = await srv.from('site_content').select('colecao, ordem, ativo, dados, criado_em').eq('site_id', origemId);

  const { data: novo, error: e2 } = await srv.from('sites')
    .insert({ slug, nome, template_id: origem.template_id, template_versao: origem.template_versao, publicado: false, criado_por: r.user.id })
    .select('id').single();
  if (e2 || !novo) {
    const duplicado = e2?.code === '23505';
    return resp({ erro: duplicado ? 'Já existe um site com esse endereço interno. Escolha outro.' : 'Não foi possível criar o site.' }, duplicado ? 409 : 500);
  }

  let copiados = [];
  try {
    const valores = limparDominio(reescreverEnderecos(cfg?.valores ?? {}, origemId, novo.id));
    const { error: e3 } = await srv.from('site_settings').insert({ site_id: novo.id, valores });
    if (e3) throw e3;
    if (conteudo?.length) {
      const { error: e4 } = await srv.from('site_content').insert(conteudo.map((c) => ({ ...c, site_id: novo.id })));
      if (e4) throw e4;
    }
    if (copiarImagens) {
      const origens = await listarArquivos(storage, origemId);
      copiados = await copiarArquivos(storage, origens, origemId, novo.id);
    }
    return resp({ id: novo.id, slug, arquivos_copiados: copiados.length });
  } catch (erro) {
    // desfaz: remove o que já foi copiado e o próprio site (as tabelas ligadas caem em cascata)
    try {
      const feitos = [...copiados, ...(erro.copiados || [])];
      if (feitos.length) await storage.remove(feitos);
      await srv.from('sites').delete().eq('id', novo.id);
    } catch { /* melhor esforço */ }
    console.error('Falha ao duplicar site:', erro);
    return resp({ erro: `Não foi possível duplicar: ${erro.message || 'erro desconhecido'}` }, 500);
  }
}
