import fs from 'node:fs/promises';
import path from 'node:path';
import { sitePermitido } from '../../../../lib/auth-api.js';
import { gerarTokenPrevia } from '../../../../lib/previa.js';
import { prepararHtml, configComoJs } from '../../../../lib/servir.js';
import { montarPonte, montarSilenciador } from '../../../../lib/ponte-editor.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const resp = (corpo, status = 200, extra = {}) =>
  Response.json(corpo, { status, headers: { 'cache-control': 'no-store', ...extra } });
const SLUG_OK = /^[a-z0-9-]+$/;

// Monta a página do template com os valores ENVIADOS (ainda não salvos), para o editor
// mostrar a prévia ao vivo. Nada é gravado. Só responde a quem tem login e vê o site.
export async function POST(req) {
  if (Number(req.headers.get('content-length') || 0) > 2_000_000) return resp({ erro: 'Dados grandes demais' }, 413);
  let corpo = {};
  try { corpo = await req.json(); } catch { /* vazio */ }

  const r = await sitePermitido(req, corpo?.site_id);
  if (r.erro) return resp({ erro: r.erro }, r.status);
  const { site } = r;
  const { valores } = corpo;
  if (!valores || typeof valores !== 'object' || Array.isArray(valores)) return resp({ erro: 'Valores inválidos' }, 400);
  if (!SLUG_OK.test(site.template_id || '') || !SLUG_OK.test(site.slug || '')) return resp({ erro: 'Site inválido' }, 400);

  const pasta = path.join(process.cwd(), 'templates', site.template_id);
  let manifesto, schema;
  try {
    manifesto = JSON.parse(await fs.readFile(path.join(pasta, 'template.json'), 'utf8'));
    schema = JSON.parse(await fs.readFile(path.join(pasta, 'schema.json'), 'utf8'));
  } catch { return resp({ erro: 'Template não encontrado no servidor' }, 500); }

  const paginas = manifesto.paginas || [manifesto.entrada];
  const pagina = paginas.includes(corpo.pagina) ? corpo.pagina : manifesto.entrada;
  let html;
  try { html = await fs.readFile(path.join(pasta, pagina), 'utf8'); } catch { return resp({ erro: 'Página não encontrada' }, 404); }

  html = prepararHtml({ html, manifesto, schema, valores });
  const adaptador = await import(`../../../../templates/${site.template_id}/adapter.js`);
  const configJs = configComoJs({ manifesto, adaptador, valores }).replace(/</g, '\\u003c'); // valor de texto não fecha o <script>
  html = html.replace('<script src="js/config.js"></script>', () => `<script>${configJs}</script>`);

  const areas = (schema.editor?.areas || []).filter((a) => !a.pagina || a.pagina === pagina);
  // A prévia vai num srcdoc. Endereços fixos do HTML passam a partir da raiz (evita pedidos adiantados
  // do navegador para o caminho do painel) e o <base> cobre os endereços montados pelo JavaScript do template.
  html = html.replace(/(\s(?:src|href)=")((?:css|js|images)\/)/g, (_m, a, b) => `${a}/${b}`);
  html = html.replace('<head>', () => `<head>\n<base href="/">${montarSilenciador(schema.editor?.silenciar)}`);
  html = html.replace('</body>', () => `${montarPonte({ areas, paginas })}</body>`);

  const token = gerarTokenPrevia(site.slug);
  const url = new URL(req.url);
  const seguro = (req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '')) === 'https' ? '; Secure' : '';
  const extra = token ? { 'set-cookie': `previa_tk=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800${seguro}` } : {};
  return resp({ html }, 200, extra);
}
