// Serve um site: template do disco + valores do banco.
//   /js/config.js  -> gerado a partir do banco (formato que o template espera)
//   /images/*, /js/cobertura.js -> arquivos DO SITE, vêm do Storage
//   robots.txt, sitemap.xml -> gerados com o domínio do site
//   *.html -> template com domínio trocado e variáveis CSS do tema injetadas
import fs from 'node:fs/promises';
import path from 'node:path';
import { carregarSite } from './dados.js';
import { verificarTokenPrevia } from './previa.js';

const RAIZ = process.cwd();
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.pdf': 'application/pdf',
};
const SLUG_OK = /^[a-z0-9-]+$/;
const COR_OK = /^#[0-9a-fA-F]{3,8}$/;

const texto = (corpo, status = 200, extra = {}) =>
  new Response(corpo, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...extra } });

function lerCookie(cabecalho, nome) {
  for (const par of (cabecalho || '').split(';')) {
    const [k, ...v] = par.trim().split('=');
    if (k === nome) return decodeURIComponent(v.join('='));
  }
  return null;
}

function caminhoSeguro(partes) {
  let rel;
  try { rel = partes.map(decodeURIComponent).join('/'); } catch { return null; }
  if (rel.includes('..') || rel.includes('\\') || rel.includes('\0')) return null;
  if (rel.split('/').some((p) => p.startsWith('.'))) return null;
  return rel;
}

const porCaminho = (obj, dotted) => dotted.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

function cssDoTema(schema, valores) {
  const linhas = [];
  for (const campo of schema.campos || []) {
    if (campo.tipo !== 'cor' || !campo.css) continue;
    const v = porCaminho(valores, campo.chave);
    if (typeof v === 'string' && COR_OK.test(v)) linhas.push(`  ${campo.css}: ${v};`); // valida: valor vem do banco
  }
  return linhas.length ? `<style id="tema-do-site">\n:root {\n${linhas.join('\n')}\n}\n</style>\n` : '';
}

// Trocas feitas em toda página HTML do template: domínio do site e variáveis CSS do tema.
export function prepararHtml({ html, manifesto, schema, valores }) {
  const dominio = String(porCaminho(valores, 'seo.dominio') || '').replace(/\/+$/, '');
  let saida = html;
  if (dominio && manifesto.dominioOriginal) saida = saida.split(manifesto.dominioOriginal).join(dominio);
  const css = cssDoTema(schema, valores);
  if (css) saida = saida.replace('</head>', () => `${css}</head>`);
  return saida;
}

export function configComoJs({ manifesto, adaptador, valores }) {
  return `window.${manifesto.configGlobal} = ${JSON.stringify(adaptador.paraConfigLegado(valores))};\n`;
}

export async function responder(req, partes) {
  const url = new URL(req.url);
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').toLowerCase().split(':')[0];
  const previaAmbiente = process.env.PERMITIR_PREVIA === '1';
  const cookies = req.headers.get('cookie');
  const tokenQuery = url.searchParams.get('previa');
  const slugTokenQuery = verificarTokenPrevia(tokenQuery);
  const slugDoToken = slugTokenQuery || verificarTokenPrevia(lerCookie(cookies, 'previa_tk'));
  const previa = previaAmbiente || !!slugDoToken; // prévia: mostra site não publicado e não usa cache

  const querSlug = previaAmbiente ? url.searchParams.get('site') : null;
  const slug = (slugDoToken || querSlug || (previaAmbiente ? lerCookie(cookies, 'site_previa') : null) || process.env.SITE_PADRAO || '').trim();
  if (slug && !SLUG_OK.test(slug)) return texto('Site inválido', 400);

  const dados = await carregarSite({ host, slug: slug || null, slugPrimeiro: !!slugDoToken });
  if (!dados || (!dados.site.publicado && !previa)) return texto('Site não encontrado', 404);
  const { site, valores } = dados;

  if (!SLUG_OK.test(site.template_id || '')) return texto('Template inválido', 500);
  const pastaTemplate = path.join(RAIZ, 'templates', site.template_id);
  let manifesto, schema;
  try {
    manifesto = JSON.parse(await fs.readFile(path.join(pastaTemplate, 'template.json'), 'utf8'));
    schema = JSON.parse(await fs.readFile(path.join(pastaTemplate, 'schema.json'), 'utf8'));
  } catch { return texto('Template não encontrado no servidor', 500); }

  const rel = caminhoSeguro(partes);
  if (rel === null) return texto('Caminho inválido', 400);
  const caminho = rel === '' ? manifesto.entrada : rel;

  const cacheHtml = previa ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';
  const cacheAsset = previa ? 'no-store' : 'public, max-age=300';
  const cabecalhosBase = {};
  const seguro = (req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')) === 'https' ? '; Secure' : '';
  if (slugTokenQuery) cabecalhosBase['set-cookie'] = `previa_tk=${encodeURIComponent(tokenQuery)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800${seguro}`;
  else if (querSlug) cabecalhosBase['set-cookie'] = `site_previa=${encodeURIComponent(querSlug)}; Path=/; HttpOnly; SameSite=Lax${seguro}`;

  const dominio = String(porCaminho(valores, 'seo.dominio') || '').replace(/\/+$/, '');

  // --- gerados ---------------------------------------------------------------
  if (caminho === 'robots.txt') {
    const linhas = ['User-agent: *', 'Allow: /'];
    if (dominio) linhas.push('', `Sitemap: ${dominio}/sitemap.xml`);
    return texto(linhas.join('\n') + '\n', 200, { ...cabecalhosBase, 'cache-control': cacheHtml });
  }
  if (caminho === 'sitemap.xml') {
    if (!dominio) return texto('Sem domínio configurado', 404);
    const itens = (manifesto.sitemap || []).map((i) =>
      `  <url>\n    <loc>${dominio}/${i.caminho}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>${i.prioridade}</priority>\n  </url>`).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${itens}\n</urlset>\n`;
    return new Response(xml, { headers: { ...cabecalhosBase, 'content-type': TIPOS['.xml'], 'cache-control': cacheHtml } });
  }
  if (caminho === 'js/config.js') {
    const adaptador = await import(`../templates/${site.template_id}/adapter.js`);
    const js = configComoJs({ manifesto, adaptador, valores });
    return new Response(js, { headers: { ...cabecalhosBase, 'content-type': TIPOS['.js'], 'cache-control': previa ? 'no-store' : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } });
  }

  // --- arquivos do site (Storage) -------------------------------------------
  const ehDoSite = (manifesto.arquivosDoSite || []).some((p) => (p.endsWith('/') ? caminho.startsWith(p) : caminho === p));
  if (ehDoSite) {
    if (process.env.SITE_FIXTURE) {
      const base = process.env.ASSETS_DIR || '';
      const arq = path.join(base, caminho);
      if (!base || !arq.startsWith(path.resolve(base))) return texto('Arquivo não encontrado', 404);
      try {
        const buf = await fs.readFile(arq);
        return new Response(buf, { headers: { ...cabecalhosBase, 'content-type': TIPOS[path.extname(caminho).toLowerCase()] || 'application/octet-stream', 'cache-control': cacheAsset } });
      } catch { return texto('Arquivo não encontrado', 404); }
    }
    const destino = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/sites-assets/${site.id}/${caminho.split('/').map(encodeURIComponent).join('/')}`;
    return new Response(null, { status: 307, headers: { ...cabecalhosBase, location: destino, 'cache-control': cacheAsset } });
  }

  // --- arquivos do template (disco) -----------------------------------------
  const arquivo = path.join(pastaTemplate, caminho);
  if (!arquivo.startsWith(pastaTemplate + path.sep) || ['template.json', 'schema.json', 'adapter.js'].includes(caminho)) {
    return texto('Arquivo não encontrado', 404);
  }
  let buf;
  try { buf = await fs.readFile(arquivo); } catch { return texto('Arquivo não encontrado', 404); }
  const ext = path.extname(caminho).toLowerCase();
  const tipo = TIPOS[ext] || 'application/octet-stream';

  if (ext === '.html') {
    let html = prepararHtml({ html: buf.toString('utf8'), manifesto, schema, valores });
    if (slugTokenQuery) html = html.split('js/config.js"').join(`js/config.js?previa=${encodeURIComponent(tokenQuery)}"`);
    return new Response(html, { headers: { ...cabecalhosBase, 'content-type': tipo, 'cache-control': cacheHtml } });
  }
  return new Response(buf, { headers: { ...cabecalhosBase, 'content-type': tipo, 'cache-control': cacheAsset } });
}
