import { useEffect, useState } from 'react';
import { supabaseNavegador } from './supabase-navegador.js';

// undefined = carregando, null = sem login, objeto = logado
export function useSessao() {
  const [sessao, setSessao] = useState(undefined);
  useEffect(() => {
    const sb = supabaseNavegador();
    sb.auth.getSession().then(({ data }) => setSessao(data.session ?? null));
    const { data } = sb.auth.onAuthStateChange((_evento, s) => setSessao(s ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return sessao;
}

// Abre a prévia (inclusive de site não publicado) numa nova aba.
export async function abrirPrevia(siteId) {
  const aba = window.open('', '_blank'); // abre já, para o navegador não bloquear
  try {
    const { data } = await supabaseNavegador().auth.getSession();
    const r = await fetch('/api/previa', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ site_id: siteId }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.erro || 'Falha ao gerar a prévia');
    if (aba) aba.location.href = j.url; else window.location.href = j.url;
  } catch (e) {
    if (aba) aba.close();
    throw e;
  }
}

export async function definirPublicado(siteId, publicado) {
  const { data, error } = await supabaseNavegador().from('sites').update({ publicado }).eq('id', siteId).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Sem permissão para alterar este site.');
}
