'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseNavegador } from '../lib/supabase-navegador.js';
import { slugDoNome, slugValido } from '../lib/clonar-util.js';
import { IconeFechar, IconeCopiar } from './Icones.js';

// Cria um site novo a partir de um existente: mesmos textos, planos, cores e imagens.
export default function DuplicarModal({ sites, origemId, aviso, onFechar }) {
  const router = useRouter();
  const [origem, setOrigem] = useState(origemId || sites[0]?.id);
  const [nome, setNome] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManual, setSlugManual] = useState(false);
  const [imagens, setImagens] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape' && !enviando) onFechar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [enviando, onFechar]);

  const nomeOk = nome.trim().length >= 2;
  const slugOk = slugValido(slug);

  function mudarNome(v) {
    setNome(v);
    if (!slugManual) setSlug(slugDoNome(v));
  }

  async function duplicar(e) {
    e.preventDefault();
    if (!nomeOk || !slugOk || enviando) return;
    setEnviando(true); setErro('');
    try {
      const { data } = await supabaseNavegador().auth.getSession();
      const r = await fetch('/api/clonar', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ origem_id: origem, nome: nome.trim(), slug, copiar_imagens: imagens }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || `Falha (${r.status})`);
      router.push(`/painel/site/${j.id}`);
    } catch (err) {
      setErro(err.message);
      setEnviando(false);
    }
  }

  return (
    <div className="modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) onFechar(); }}>
      <form className="modal" onSubmit={duplicar} role="dialog" aria-modal="true" aria-labelledby="dup-titulo">
        <header className="modal-topo">
          <h2 id="dup-titulo"><IconeCopiar /> Duplicar site</h2>
          <button type="button" className="icone-btn" onClick={onFechar} disabled={enviando} aria-label="Fechar"><IconeFechar /></button>
        </header>
        <p className="suave">O novo site começa como <strong>rascunho</strong>, com os mesmos textos, planos, cores e imagens. Depois você troca o que for diferente.</p>
        {sites.length > 1 ? (
          <label className="rotulo-campo">Copiar de
            <select value={origem} onChange={(e) => setOrigem(e.target.value)} disabled={enviando}>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </label>
        ) : (
          <p className="origem">Copiando de <strong>{sites.find((s) => s.id === origem)?.nome}</strong></p>
        )}
        <label className="rotulo-campo">Nome do novo site
          <input type="text" value={nome} onChange={(e) => mudarNome(e.target.value)} placeholder="Ex.: Telecom Praia" maxLength={80} autoFocus disabled={enviando} />
        </label>
        <label className="rotulo-campo">Endereço interno
          <input type="text" value={slug} onChange={(e) => { setSlugManual(true); setSlug(e.target.value.toLowerCase()); }} placeholder="telecom-praia" maxLength={40} disabled={enviando} />
          <span className={slug && !slugOk ? 'dica erro' : 'dica'}>{slug && !slugOk ? 'Use 3 a 40 letras minúsculas, números e hífens.' : 'Identifica o site no sistema. Não aparece para o público.'}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={imagens} onChange={(e) => setImagens(e.target.checked)} disabled={enviando} /> Copiar também as imagens
        </label>
        <p className="dica">O domínio (endereço do site na internet) <strong>não</strong> é copiado: configure o do novo site depois.</p>
        {aviso ? <p className="aviso-modal">{aviso}</p> : null}
        {erro ? <p className="erro" role="alert">{erro}</p> : null}
        <footer className="modal-rodape">
          <button type="button" className="btn" onClick={onFechar} disabled={enviando}>Cancelar</button>
          <button type="submit" className="btn principal" disabled={!nomeOk || !slugOk || enviando}>
            {enviando ? 'Duplicando… pode levar alguns segundos' : 'Duplicar site'}
          </button>
        </footer>
      </form>
    </div>
  );
}
