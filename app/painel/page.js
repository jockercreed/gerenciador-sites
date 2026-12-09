'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Login from '../../components/Login.js';
import DuplicarModal from '../../components/DuplicarModal.js';
import Toast from '../../components/Toast.js';
import { LogoMarca, IconeCopiar, IconeMais, IconeOlho, IconeSair } from '../../components/Icones.js';
import { supabaseNavegador } from '../../lib/supabase-navegador.js';
import { useSessao, abrirPrevia, definirPublicado } from '../../lib/painel.js';

export default function Painel() {
  const sessao = useSessao();
  if (sessao === undefined) return <main className="centro"><span className="carregando grande" /></main>;
  if (!sessao) return <Login />;
  return <Sites sessao={sessao} />;
}

// cor estável por site, só para identificar o cartão
function gradiente(slug) {
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `linear-gradient(135deg, hsl(${h} 68% 46%), hsl(${(h + 45) % 360} 70% 34%))`;
}

function Sites({ sessao }) {
  const [sites, setSites] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [duplicando, setDuplicando] = useState(null); // { origemId }

  async function carregar() {
    const { data, error } = await supabaseNavegador().from('sites').select('id, slug, nome, template_id, publicado').order('nome');
    if (error) setAviso({ tipo: 'erro', texto: error.message }); else setSites(data);
  }
  useEffect(() => { carregar(); }, []);

  async function alternar(s) {
    if (!window.confirm(s.publicado ? `Despublicar "${s.nome}"? O site sai do ar para o público.` : `Publicar "${s.nome}"? O site fica visível para o público.`)) return;
    setOcupado(s.id);
    try { await definirPublicado(s.id, !s.publicado); await carregar(); setAviso({ tipo: 'ok', texto: s.publicado ? 'Site despublicado.' : 'Site publicado.' }); }
    catch (e) { setAviso({ tipo: 'erro', texto: e.message }); }
    setOcupado('');
  }
  async function previa(s) {
    try { await abrirPrevia(s.id); } catch (e) { setAviso({ tipo: 'erro', texto: e.message }); }
  }

  return (
    <div className="lista-app">
      <header className="lista-topo">
        <span className="marca"><LogoMarca tamanho={26} /> Gerenciador de sites</span>
        <span className="quem">{sessao.user.email}
          <button type="button" className="btn-claro" onClick={() => supabaseNavegador().auth.signOut()}><IconeSair /> Sair</button>
        </span>
      </header>
      <main className="pagina">
        <div className="titulo-linha">
          <div>
            <h1>Seus sites</h1>
            <p className="suave">{sites === null ? 'Carregando…' : sites.length === 1 ? '1 site' : `${sites.length} sites`}</p>
          </div>
          {sites?.length ? (
            <button type="button" className="btn principal" onClick={() => setDuplicando({ origemId: sites[0].id })}><IconeMais /> Novo site a partir de um existente</button>
          ) : null}
        </div>
        {sites === null ? <p className="suave"><span className="carregando" /> Carregando…</p> : sites.length === 0 ? (
          <div className="vazio-grande">
            <p><strong>Nenhum site disponível para o seu usuário.</strong></p>
            <p className="suave">Se você é o administrador, confirme que o seu e-mail está em <code>platform_admins</code>.</p>
          </div>
        ) : (
          <ul className="cartoes">
            {sites.map((s) => (
              <li key={s.id} className="cartao">
                <div className="cartao-capa" style={{ background: gradiente(s.slug) }}>
                  <span className="cartao-inicial">{s.nome.trim().charAt(0).toUpperCase()}</span>
                  <span className={s.publicado ? 'selo ok' : 'selo'}>{s.publicado ? 'Publicado' : 'Rascunho'}</span>
                </div>
                <div className="cartao-corpo">
                  <strong>{s.nome}</strong>
                  <span className="meta">{s.slug} · {s.template_id}</span>
                </div>
                <div className="cartao-acoes">
                  <Link className="btn principal" href={`/painel/site/${s.id}`}>Editar</Link>
                  <button type="button" className="btn" onClick={() => previa(s)} title="Abrir a prévia em outra aba"><IconeOlho /></button>
                  <button type="button" className="btn" onClick={() => setDuplicando({ origemId: s.id })} title="Criar uma cópia deste site"><IconeCopiar /> Duplicar</button>
                  <button type="button" className="btn" disabled={ocupado === s.id} onClick={() => alternar(s)}>{s.publicado ? 'Despublicar' : 'Publicar'}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
      {duplicando ? <DuplicarModal sites={sites} origemId={duplicando.origemId} onFechar={() => setDuplicando(null)} /> : null}
      <Toast aviso={aviso} onFechar={() => setAviso(null)} />
    </div>
  );
}
