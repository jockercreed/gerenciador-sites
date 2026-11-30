// Importa o site da AlmeidasNet (config.js + imagens + base de CEPs) para a plataforma.
//
// Uso (PowerShell, na pasta do app):
//   node --env-file=.env.local scripts/seed-almeidasnet.mjs --origem "C:\caminho\almeidasnet" --slug almeidasnet --dominio www.almeidasnet.com.br
// Teste sem banco (só gera o JSON):
//   node scripts/seed-almeidasnet.mjs --origem "C:\caminho\almeidasnet" --fixture fixture.json
//
// Pode rodar de novo: atualiza em vez de duplicar. NÃO publica o site, a menos que use --publicar.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { deLegado, paraConfigLegado } from '../templates/provedor-internet/adapter.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');

function args() {
  const a = process.argv.slice(2), o = { publicar: false };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--publicar') o.publicar = true;
    else if (a[i].startsWith('--')) o[a[i].slice(2)] = a[++i];
  }
  return o;
}
const opt = args();
if (!opt.origem) { console.error('Faltou --origem <pasta do site almeidasnet>'); process.exit(1); }
const slug = opt.slug || 'almeidasnet';
if (!/^[a-z0-9-]+$/.test(slug)) { console.error('--slug só aceita letras minúsculas, números e hífen'); process.exit(1); }

// 1) lê o config.js original e converte para o formato unificado
const arquivoConfig = path.join(opt.origem, 'js', 'config.js');
if (!fs.existsSync(arquivoConfig)) { console.error(`Não achei ${arquivoConfig}`); process.exit(1); }
const ctx = { }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(arquivoConfig, 'utf8'), ctx);
const legado = ctx.ALMEIDASNET_CONFIG;
if (!legado) { console.error('config.js não define ALMEIDASNET_CONFIG'); process.exit(1); }
const valores = deLegado(JSON.parse(JSON.stringify(legado)));

// confere que a conversão não perde nada (ida e volta)
const volta = paraConfigLegado(valores);
if (JSON.stringify(sortKeys(volta)) !== JSON.stringify(sortKeys(JSON.parse(JSON.stringify(legado))))) {
  console.error('A conversão ida-e-volta do config.js não bateu. Abortando para não perder dados.');
  process.exit(1);
}
console.log(`config.js lido e conferido (${Object.keys(valores).length} grupos).`);

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]));
  return v;
}

const NOME = valores.marca?.nome || 'Almeidas Telecom';

if (opt.fixture) {
  fs.writeFileSync(opt.fixture, JSON.stringify({ site: { id: 'fixture', slug, nome: NOME, template_id: 'provedor-internet', publicado: true }, valores }, null, 2));
  console.log(`Fixture gravada em ${opt.fixture} (nada foi enviado ao banco).`);
  process.exit(0);
}

// 2) envia para o Supabase
const { createClient } = await import('@supabase/supabase-js');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (use --env-file=.env.local).'); process.exit(1); }
const sb = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = (r, o) => { if (r.error) { console.error(`Erro em ${o}:`, r.error.message); process.exit(1); } return r.data; };

const core = JSON.parse(fs.readFileSync(path.join(RAIZ, 'schemas', 'core.schema.json'), 'utf8'));
const tpl = JSON.parse(fs.readFileSync(path.join(RAIZ, 'templates', 'provedor-internet', 'schema.json'), 'utf8'));
ok(await sb.from('templates').upsert({ id: 'provedor-internet', nome: 'Provedor de internet', versao: 1, schema: { core, template: tpl } }), 'templates');

const site = ok(await sb.from('sites')
  .upsert({ slug, nome: NOME, template_id: 'provedor-internet', template_versao: 1, ...(opt.publicar ? { publicado: true } : {}) }, { onConflict: 'slug' })
  .select('id, publicado').single(), 'sites');
console.log(`Site "${slug}" id=${site.id} publicado=${site.publicado}`);

ok(await sb.from('site_settings').upsert({ site_id: site.id, valores }), 'site_settings');

if (opt.dominio) {
  const d = opt.dominio.toLowerCase();
  ok(await sb.from('site_domains').upsert({ dominio: d, site_id: site.id, principal: true, verificado: false }), 'site_domains');
  console.log(`Domínio ${d} ligado ao site.`);
}

// 3) arquivos do site -> Storage (sites-assets/<site_id>/...)
const TIPOS = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.ico': 'image/x-icon', '.avif': 'image/avif', '.js': 'application/javascript', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
function listar(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listar(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}
const arquivos = [];
const pastaImg = path.join(opt.origem, 'images');
if (fs.existsSync(pastaImg)) arquivos.push(...listar(pastaImg).map((r) => `images/${r}`));
if (fs.existsSync(path.join(opt.origem, 'js', 'cobertura.js'))) arquivos.push('js/cobertura.js');
console.log(`Enviando ${arquivos.length} arquivos para o Storage...`);

let enviados = 0, falhas = 0;
const fila = [...arquivos];
async function trabalhador() {
  while (fila.length) {
    const rel = fila.shift();
    const ext = path.extname(rel).toLowerCase();
    if (!TIPOS[ext]) { console.warn(`  ignorado (tipo não previsto): ${rel}`); continue; }
    const { error } = await sb.storage.from('sites-assets')
      .upload(`${site.id}/${rel}`, fs.readFileSync(path.join(opt.origem, rel)), { contentType: TIPOS[ext], upsert: true, cacheControl: '3600' });
    if (error) { falhas++; console.error(`  falhou: ${rel} -> ${error.message}`); } else enviados++;
  }
}
await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
console.log(`Arquivos enviados: ${enviados}, falhas: ${falhas}.`);
if (falhas) process.exit(1);
console.log(site.publicado ? 'Pronto. O site está publicado.' : 'Pronto. O site está NÃO publicado (use PERMITIR_PREVIA=1 e ?site=' + slug + ' para ver).');
