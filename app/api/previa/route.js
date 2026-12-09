import { sitePermitido } from '../../../lib/auth-api.js';
import { gerarTokenPrevia } from '../../../lib/previa.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const resp = (corpo, status = 200) => Response.json(corpo, { status, headers: { 'cache-control': 'no-store' } });

// Devolve a URL de prévia (link assinado, 30 min) se o site é visível para quem chamou.
export async function POST(req) {
  let corpo = {};
  try { corpo = await req.json(); } catch { /* corpo vazio */ }
  const r = await sitePermitido(req, corpo?.site_id);
  if (r.erro) return resp({ erro: r.erro }, r.status);
  const token = gerarTokenPrevia(r.site.slug);
  if (!token) return resp({ erro: 'Servidor sem segredo para prévia' }, 500);
  return resp({ url: `/?previa=${encodeURIComponent(token)}` });
}
