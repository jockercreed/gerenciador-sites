// Token de prévia: permite ver um site NÃO publicado, por tempo limitado, sem ligar
// PERMITIR_PREVIA no servidor inteiro. Assinado com HMAC; só o servidor sabe gerar.
import crypto from 'node:crypto';

const segredo = () => process.env.PREVIA_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export function gerarTokenPrevia(slug, ttlSegundos = 1800) {
  const s = segredo();
  if (!s) return null;
  const corpo = Buffer.from(JSON.stringify({ s: slug, e: Math.floor(Date.now() / 1000) + ttlSegundos })).toString('base64url');
  const sig = crypto.createHmac('sha256', s).update(corpo).digest('base64url');
  return `${corpo}.${sig}`;
}

// Devolve o slug se o token é válido e não expirou; senão null.
export function verificarTokenPrevia(token) {
  const s = segredo();
  if (!s || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 2) return null;
  const [corpo, sig] = partes;
  const esperado = crypto.createHmac('sha256', s).update(corpo).digest();
  const recebido = Buffer.from(sig, 'base64url');
  if (recebido.length !== esperado.length || !crypto.timingSafeEqual(recebido, esperado)) return null;
  try {
    const { s: slug, e } = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'));
    if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug) || !(e > Date.now() / 1000)) return null;
    return slug;
  } catch { return null; }
}
