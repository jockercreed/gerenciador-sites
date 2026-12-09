'use client';
// Prévia ao vivo: mostra o site com as alterações AINDA NÃO SALVAS, dentro de um iframe.
// A cada mudança (com pequena espera) o servidor monta o HTML com os valores do rascunho.
// O iframe tem uma largura "virtual" (ex.: 1600 px no computador) e é reduzido para caber na tela,
// para o site aparecer na versão certa mesmo em notebooks e telas com zoom.
import { useEffect, useRef, useState } from 'react';
import { supabaseNavegador } from '../lib/supabase-navegador.js';

const LARGURA_VIRTUAL = { desktop: 1600, tablet: 820, celular: 390 };

export default function PreviaViva({ siteId, valores, pagina, dispositivo, onEditar, onPagina }) {
  const contRef = useRef(null);
  const iframe = useRef(null);
  const scrollY = useRef(0);
  const paginaAtual = useRef(pagina);
  const seq = useRef(0);
  const primeira = useRef(true);
  const [html, setHtml] = useState('');
  const [estado, setEstado] = useState('carregando');
  const [erro, setErro] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = contRef.current;
    if (!el) return undefined;
    const medir = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const meu = ++seq.current;
    setEstado((e) => (e === 'carregando' ? e : 'atualizando'));
    const espera = primeira.current || paginaAtual.current !== pagina ? 0 : 600;
    const t = setTimeout(async () => {
      try {
        const { data } = await supabaseNavegador().auth.getSession();
        const r = await fetch('/api/previa/html', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token || ''}` },
          body: JSON.stringify({ site_id: siteId, valores, pagina }),
        });
        const j = await r.json().catch(() => ({}));
        if (meu !== seq.current) return; // chegou resposta de uma versão mais antiga
        if (!r.ok) throw new Error(j.erro || `Falha (${r.status})`);
        if (paginaAtual.current !== pagina) { scrollY.current = 0; paginaAtual.current = pagina; }
        else { try { scrollY.current = iframe.current?.contentWindow?.scrollY || 0; } catch { /* ignora */ } }
        primeira.current = false;
        setHtml(j.html);
        setEstado('ok');
        setErro('');
      } catch (e) {
        if (meu === seq.current) { setEstado('erro'); setErro(e.message); }
      }
    }, espera);
    return () => clearTimeout(t);
  }, [siteId, valores, pagina]);

  useEffect(() => {
    const ouvir = (e) => {
      if (e.source !== iframe.current?.contentWindow) return;
      const d = e.data;
      if (!d || d.ponte !== 1) return;
      if (d.tipo === 'editar') onEditar(d.campo);
      if (d.tipo === 'pagina') onPagina(d.arquivo);
    };
    window.addEventListener('message', ouvir);
    return () => window.removeEventListener('message', ouvir);
  }, [onEditar, onPagina]);

  function aoCarregar() {
    const w = iframe.current?.contentWindow;
    const y = scrollY.current;
    if (!w || !y) return;
    const ir = () => { try { w.scrollTo({ top: y, behavior: 'instant' }); } catch { /* ignora */ } };
    ir();
    setTimeout(ir, 350); // o template monta partes da página depois do carregamento
  }

  const vw = LARGURA_VIRTUAL[dispositivo];
  const margemV = dispositivo === 'desktop' ? 0 : 32;
  const escala = area.w ? Math.min(1, area.w / vw) : 1;
  const alturaQuadro = Math.max(240, area.h - margemV);
  const estiloQuadro = { width: Math.round(vw * escala), height: alturaQuadro };
  const estiloIframe = { width: vw, height: Math.round(alturaQuadro / escala), transform: `scale(${escala})`, transformOrigin: '0 0' };

  return (
    <div className="previa" ref={contRef}>
      <div className={`quadro ${dispositivo}`} style={estiloQuadro}>
        {html
          ? <iframe ref={iframe} title="Prévia do site" srcDoc={html} onLoad={aoCarregar} style={estiloIframe} />
          : <div className="previa-vazia"><span className="carregando" />Carregando a prévia…</div>}
      </div>
      {estado === 'atualizando' ? <div className="previa-estado"><span className="carregando" />Atualizando…</div> : null}
      {estado === 'erro' ? <div className="previa-estado erro">Prévia indisponível: {erro}</div> : null}
      {escala < 1 && dispositivo === 'desktop' ? <div className="previa-zoom" title="A página é mostrada reduzida para caber na tela">{Math.round(escala * 100)}%</div> : null}
    </div>
  );
}
