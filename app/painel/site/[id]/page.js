'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Login from '../../../../components/Login.js';
import { Formulario } from '../../../../components/Editor.js';
import PreviaViva from '../../../../components/PreviaViva.js';
import DuplicarModal from '../../../../components/DuplicarModal.js';
import Toast from '../../../../components/Toast.js';
import { IconeDesktop, IconeTablet, IconeCelular, IconeSetaEsquerda, IconeOlho, IconeCopiar, IconeBusca } from '../../../../components/Icones.js';
import { setIn, montarSecoes } from '../../../../lib/caminhos.js';
import { supabaseNavegador, URL_SUPABASE } from '../../../../lib/supabase-navegador.js';
import { useSessao, abrirPrevia, definirPublicado } from '../../../../lib/painel.js';

const DISPOSITIVOS = [
  { id: 'desktop', rotulo: 'Computador', Icone: IconeDesktop },
  { id: 'tablet', rotulo: 'Tablet', Icone: IconeTablet },
  { id: 'celular', rotulo: 'Celular', Icone: IconeCelular },
];

export default function EditarSite() {
  const { id } = useParams();
  const sessao = useSessao();
  if (sessao === undefined) return <main className="centro"><span className="carregando grande" /></main>;
  if (!sessao) return <Login />;
  return <Editor id={id} />;
}

function Editor({ id }) {
  const [carga, setCarga] = useState({ estado: 'carregando' });
  const [valores, setValores] = useState(null);
  const [salvo, setSalvo] = useState('');
  const [aviso, setAviso] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [dispositivo, setDispositivo] = useState('desktop');
  const [pagina, setPagina] = useState('index.html');
  const [lateralAberta, setLateralAberta] = useState(true);
  const [busca, setBusca] = useState('');
  const [duplicando, setDuplicando] = useState(false);
  const lateral = useRef(null);

  useEffect(() => {
    (async () => {
      const sb = supabaseNavegador();
      const { data: site, error } = await sb.from('sites').select('id, slug, nome, template_id, publicado').eq('id', id).maybeSingle();
      if (error || !site) return setCarga({ estado: 'erro', texto: 'Site não encontrado ou sem permissão.' });
      const [{ data: tpl }, { data: cfg }] = await Promise.all([
        sb.from('templates').select('schema').eq('id', site.template_id).maybeSingle(),
        sb.from('site_settings').select('valores').eq('site_id', id).maybeSingle(),
      ]);
      if (!tpl?.schema) return setCarga({ estado: 'erro', texto: 'O template deste site não tem schema no banco. Rode: node --env-file=.env.local scripts/sincronizar-templates.mjs' });
      const v = cfg?.valores ?? {};
      setValores(v);
      setSalvo(JSON.stringify(v));
      setCarga({ estado: 'ok', site, schema: tpl.schema });
    })();
  }, [id]);

  const secoes = useMemo(() => (carga.schema ? montarSecoes(carga.schema) : []), [carga.schema]);
  const paginas = carga.schema?.template?.paginasPrevia || [{ arquivo: 'index.html', rotulo: 'Início' }];
  const sujo = valores !== null && JSON.stringify(valores) !== salvo;

  useEffect(() => {
    if (!sujo) return undefined;
    const alerta = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', alerta);
    return () => window.removeEventListener('beforeunload', alerta);
  }, [sujo]);

  const ctx = useMemo(() => ({
    icones: carga.schema?.template?.icones || [],
    urlImagem: (v) => {
      if (!v) return null;
      if (/^(https?:|data:|\/)/.test(v)) return v;
      return `${URL_SUPABASE}/storage/v1/object/public/sites-assets/${id}/${v}`;
    },
    enviarImagem: async (arquivo) => {
      const sb = supabaseNavegador();
      const nome = arquivo.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'imagem';
      const caminho = `${id}/uploads/${Date.now()}-${nome}`;
      const { error } = await sb.storage.from('sites-assets').upload(caminho, arquivo, { contentType: arquivo.type, cacheControl: '3600', upsert: false });
      if (error) throw error;
      return sb.storage.from('sites-assets').getPublicUrl(caminho).data.publicUrl;
    },
  }), [carga.schema, id]);

  function mudar(caminho, v) {
    setValores((atual) => setIn(atual, caminho, v));
    setAviso(null);
  }

  // Clique na prévia -> abre e destaca o campo correspondente na lateral.
  const focarCampo = useCallback((caminho) => {
    setBusca('');
    setLateralAberta(true);
    setTimeout(() => {
      const alvo = lateral.current?.querySelector(`[data-caminho="${caminho}"]`);
      if (!alvo) return;
      const grupo = alvo.closest('details');
      if (grupo) grupo.open = true;
      alvo.scrollIntoView({ block: 'start', behavior: 'smooth' });
      alvo.classList.remove('foco');
      void alvo.offsetWidth; // reinicia a animação
      alvo.classList.add('foco');
    }, 90);
  }, []);
  const trocarPagina = useCallback((arquivo) => {
    setPagina((atual) => (carga.schema?.template?.paginasPrevia || []).some((p) => p.arquivo === arquivo) ? arquivo : atual);
  }, [carga.schema]);

  async function salvar() {
    if (ocupado || !sujo) return;
    setOcupado(true); setAviso(null);
    const { error } = await supabaseNavegador().from('site_settings').upsert({ site_id: id, valores });
    setOcupado(false);
    if (error) return setAviso({ tipo: 'erro', texto: `Não salvou: ${error.message}` });
    setSalvo(JSON.stringify(valores));
    setAviso({ tipo: 'ok', texto: carga.site.publicado
      ? 'Alterações publicadas. Para o público, podem levar alguns minutos para aparecer.'
      : 'Rascunho salvo. O site ainda não está publicado.' });
  }
  const salvarRef = useRef(salvar);
  salvarRef.current = salvar;
  useEffect(() => {
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvarRef.current(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  async function previaNovaAba() {
    if (sujo && !window.confirm('Há alterações não salvas. A nova aba mostra só o que já foi salvo. Abrir mesmo assim?')) return;
    try { await abrirPrevia(id); } catch (e) { setAviso({ tipo: 'erro', texto: e.message }); }
  }
  async function alternar() {
    const s = carga.site;
    if (!s.publicado && sujo && !window.confirm('Há alterações não salvas, que não serão publicadas. Publicar mesmo assim?')) return;
    if (!window.confirm(s.publicado ? 'Despublicar? O site sai do ar para o público.' : 'Publicar? O site fica visível para o público.')) return;
    try {
      await definirPublicado(id, !s.publicado);
      setCarga((c) => ({ ...c, site: { ...c.site, publicado: !s.publicado } }));
    } catch (e) { setAviso({ tipo: 'erro', texto: e.message }); }
  }

  if (carga.estado === 'carregando') return <main className="centro"><span className="carregando grande" /></main>;
  if (carga.estado === 'erro') return <main className="pagina"><p className="erro">{carga.texto}</p><Link href="/painel">← Sites</Link></main>;

  const { site } = carga;
  return (
    <div className="ed">
      <header className="ed-topo">
        <Link href="/painel" className="ed-voltar" aria-label="Voltar para a lista de sites" title="Voltar para a lista de sites"><IconeSetaEsquerda /></Link>
        <div className="ed-titulo">
          <strong title={site.nome}>{site.nome}</strong>
          <span className={site.publicado ? 'selo ok' : 'selo'}>{site.publicado ? 'Publicado' : 'Rascunho'}</span>
        </div>
        <div className="ed-centro">
          <div className="ed-dispositivos" role="group" aria-label="Tamanho da tela">
            {DISPOSITIVOS.map(({ id: d, rotulo, Icone }) => (
              <button key={d} type="button" className={dispositivo === d ? 'ativo' : ''} title={rotulo} aria-label={rotulo} aria-pressed={dispositivo === d} onClick={() => setDispositivo(d)}>
                <Icone />
              </button>
            ))}
          </div>
          {paginas.length > 1 ? (
            <select className="ed-pagina" value={pagina} onChange={(e) => setPagina(e.target.value)} aria-label="Página em edição">
              {paginas.map((p) => <option key={p.arquivo} value={p.arquivo}>{p.rotulo}</option>)}
            </select>
          ) : null}
        </div>
        <div className="ed-acoes">
          {sujo ? <span className="ed-aviso"><i className="ponto" />Alterações não salvas</span> : null}
          <button type="button" className="ed-btn" onClick={previaNovaAba} title="Abrir a prévia em outra aba" aria-label="Abrir a prévia em outra aba"><IconeOlho /></button>
          <button type="button" className="ed-btn" onClick={() => setDuplicando(true)} title="Criar uma cópia deste site"><IconeCopiar /><span className="so-largo">Duplicar</span></button>
          <button type="button" className="ed-btn" onClick={alternar}>{site.publicado ? 'Despublicar' : 'Publicar site'}</button>
          <button type="button" className="ed-btn principal" onClick={salvar} disabled={ocupado || !sujo} title="Ctrl+S">
            {ocupado ? 'Salvando...' : site.publicado ? 'Publicar alterações' : 'Salvar rascunho'}
          </button>
        </div>
      </header>
      <div className="ed-corpo">
        <aside className={lateralAberta ? 'ed-lateral' : 'ed-lateral fechada'} ref={lateral} aria-label="Painel de edição">
          <div className="ed-lateral-topo">
            <span>Editar site</span>
            <label className="busca"><IconeBusca />
              <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar um campo…" aria-label="Buscar um campo" />
            </label>
          </div>
          <div className="ed-lateral-corpo">
            <Formulario secoes={secoes} valores={valores} onMudar={mudar} ctx={ctx} busca={busca} />
          </div>
        </aside>
        <button type="button" className="ed-recolher" onClick={() => setLateralAberta((a) => !a)} aria-label={lateralAberta ? 'Recolher o painel' : 'Abrir o painel'} title={lateralAberta ? 'Recolher o painel' : 'Abrir o painel'}>
          <span style={{ display: 'inline-block', transform: lateralAberta ? 'none' : 'rotate(180deg)' }}><IconeSetaEsquerda /></span>
        </button>
        <section className="ed-tela">
          <PreviaViva siteId={id} valores={valores} pagina={pagina} dispositivo={dispositivo} onEditar={focarCampo} onPagina={trocarPagina} />
        </section>
      </div>
      {duplicando ? (
        <DuplicarModal sites={[site]} origemId={id} onFechar={() => setDuplicando(false)}
          aviso={sujo ? 'Atenção: as alterações ainda não salvas não vão para a cópia. Salve antes, se quiser incluí-las.' : null} />
      ) : null}
      <Toast aviso={aviso} onFechar={() => setAviso(null)} />
    </div>
  );
}
