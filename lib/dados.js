// Camada de dados: descobre qual site atende a requisição e carrega seus valores.
// Usa a service_role (só no servidor). Em desenvolvimento sem Supabase, aceita
// SITE_FIXTURE=<arquivo.json> com { site, valores }.
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const TTL_MS = 30_000;
const cache = new Map();
let db;

function cliente() {
  if (!db) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !chave) throw new Error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');
    db = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return db;
}

async function buscar({ host, slug, slugPrimeiro }) {
  const sb = cliente();
  let siteId = null;
  if (host && !(slugPrimeiro && slug)) {
    const alternativo = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
    const { data, error } = await sb.from('site_domains').select('site_id').in('dominio', [host, alternativo]).limit(1);
    if (error) throw error;
    siteId = data?.[0]?.site_id ?? null;
  }
  const filtro = siteId ? ['id', siteId] : slug ? ['slug', slug] : null;
  if (!filtro) return null;

  const { data: site, error } = await sb
    .from('sites').select('id, slug, nome, template_id, publicado').eq(filtro[0], filtro[1]).maybeSingle();
  if (error) throw error;
  if (!site) return null;

  const { data: cfg, error: e2 } = await sb.from('site_settings').select('valores').eq('site_id', site.id).maybeSingle();
  if (e2) throw e2;
  return { site, valores: cfg?.valores ?? {} };
}

export async function carregarSite({ host, slug, slugPrimeiro = false }) {
  if (process.env.SITE_FIXTURE) return JSON.parse(fs.readFileSync(process.env.SITE_FIXTURE, 'utf8'));
  const chave = `${host}|${slug || ''}|${slugPrimeiro ? 1 : 0}`;
  const hit = cache.get(chave);
  if (hit && hit.expira > Date.now()) return hit.valor;
  const valor = await buscar({ host, slug, slugPrimeiro });
  cache.set(chave, { valor, expira: Date.now() + TTL_MS });
  return valor;
}
