import { responder } from '../../lib/servir.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req, { params }) {
  const { caminho } = await params;
  try {
    return await responder(req, caminho || []);
  } catch (erro) {
    console.error('Erro ao servir site:', erro);
    return new Response('Erro interno', { status: 500 });
  }
}
