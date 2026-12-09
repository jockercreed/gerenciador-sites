'use client';
// Formulário gerado a partir do schema. Não conhece nenhum template em particular.
import { useState } from 'react';
import { caminhoDe, getIn, setIn, itemNovo } from '../lib/caminhos.js';
import { iconeDaSecao, IconeEnviar } from './Icones.js';

const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');
const HEX = /^#[0-9a-fA-F]{3,8}$/;

export function Formulario({ secoes, valores, onMudar, ctx, busca = '' }) {
  const termo = busca.trim().toLowerCase();
  const visiveis = secoes
    .map((s) => ({ ...s, campos: termo ? s.campos.filter((c) => `${c.rotulo} ${s.rotulo}`.toLowerCase().includes(termo)) : s.campos }))
    .filter((s) => s.campos.length);
  if (!visiveis.length) return <p className="vazio">Nenhum campo encontrado para “{busca}”.</p>;
  return (
    <>
      {visiveis.map((s, i) => {
        const Icone = iconeDaSecao(s.id);
        return (
          <details key={s.id} className="secao" data-secao={s.id} open={termo ? true : i === 0}>
            <summary>
              <span className="secao-titulo"><span className="secao-icone"><Icone /></span>{s.rotulo}</span>
              <span className="secao-qtd">{s.campos.length}</span>
            </summary>
            <div className="secao-corpo">
              {s.campos.map((c) => (
                <Campo key={caminhoDe(c)} campo={c} caminho={caminhoDe(c)} valor={getIn(valores, caminhoDe(c))}
                       onMudar={(v) => onMudar(caminhoDe(c), v)} ctx={ctx} />
              ))}
            </div>
          </details>
        );
      })}
    </>
  );
}

export function Campo({ campo, caminho, valor, onMudar, ctx }) {
  const grande = ['lista', 'objeto', 'lista-texto', 'lista-icone'].includes(campo.tipo);
  return (
    <div className={grande ? 'campo campo-grande' : 'campo'} data-caminho={caminho}>
      <label className="rotulo">{campo.rotulo}{campo.obrigatorio ? ' *' : ''}</label>
      <Entrada campo={campo} valor={valor} onMudar={onMudar} ctx={ctx} />
      {campo.ajuda ? <p className="ajuda">{campo.ajuda}</p> : null}
    </div>
  );
}

function Entrada({ campo, valor, onMudar, ctx }) {
  const t = campo.tipo;
  if (t === 'longo') return <textarea rows={4} value={valor ?? ''} onChange={(e) => onMudar(e.target.value)} />;
  if (t === 'cor') return <Cor campo={campo} valor={valor} onMudar={onMudar} />;
  if (t === 'numero') {
    return <input type="number" value={valor ?? ''} onChange={(e) => onMudar(e.target.value === '' ? undefined : Number(e.target.value))} />;
  }
  if (t === 'booleano') {
    return (
      <label className="check">
        <input type="checkbox" checked={Boolean(valor ?? campo.padrao ?? false)} onChange={(e) => onMudar(e.target.checked)} /> Ativado
      </label>
    );
  }
  if (t === 'escolha') {
    return (
      <select value={valor ?? campo.padrao ?? ''} onChange={(e) => onMudar(e.target.value)}>
        {(campo.opcoes || []).map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (t === 'icone') return <SeletorIcone valor={valor} onMudar={onMudar} ctx={ctx} />;
  if (t === 'imagem') return <Imagem valor={valor} onMudar={onMudar} ctx={ctx} />;
  if (t === 'lista') return <Lista campo={campo} valor={valor} onMudar={onMudar} ctx={ctx} />;
  if (t === 'lista-texto') return <ListaSimples tipoItem="texto" valor={valor} onMudar={onMudar} ctx={ctx} />;
  if (t === 'lista-icone') return <ListaSimples tipoItem="icone" valor={valor} onMudar={onMudar} ctx={ctx} />;
  if (t === 'objeto') {
    if (!campo.campos) return <Json valor={valor} onMudar={onMudar} />;
    return (
      <div className="grupo">
        {campo.campos.map((sub) => (
          <Campo key={sub.chave} campo={sub} valor={getIn(valor, sub.chave)}
                 onMudar={(v) => onMudar(setIn(valor ?? {}, sub.chave, v))} ctx={ctx} />
        ))}
      </div>
    );
  }
  if (['dados-importados', 'ordem-secoes', 'colecao'].includes(t)) {
    return <p className="ajuda">Este campo ainda não é editável no painel.</p>;
  }
  return (
    <input type="text" value={valor ?? ''} placeholder={campo.padrao ? String(campo.padrao) : ''}
           onChange={(e) => onMudar(campo.somenteDigitos ? soDigitos(e.target.value) : e.target.value)} />
  );
}

function Cor({ campo, valor, onMudar }) {
  const efetivo = valor ?? campo.padrao ?? '';
  const hex7 = /^#[0-9a-fA-F]{6}$/.test(efetivo) ? efetivo : '#000000';
  const invalida = valor && !HEX.test(valor);
  return (
    <div>
      <div className="linha">
        <input type="color" value={hex7} onChange={(e) => onMudar(e.target.value)} />
        <input type="text" value={valor ?? ''} placeholder={campo.padrao || ''}
               onChange={(e) => onMudar(e.target.value === '' ? undefined : e.target.value)} />
        {valor !== undefined ? <button type="button" className="mini" onClick={() => onMudar(undefined)}>Restaurar padrão</button> : null}
      </div>
      {valor === undefined && campo.padrao ? <p className="ajuda">Usando o padrão do template ({campo.padrao}).</p> : null}
      {invalida ? <p className="erro">Use o formato #RRGGBB. Valores fora desse formato são ignorados no site.</p> : null}
    </div>
  );
}

function SeletorIcone({ valor, onMudar, ctx }) {
  return (
    <select value={valor ?? ''} onChange={(e) => onMudar(e.target.value || undefined)}>
      <option value="">(nenhum)</option>
      {(ctx.icones || []).map((i) => <option key={i} value={i}>{i}</option>)}
    </select>
  );
}

function Imagem({ valor, onMudar, ctx }) {
  const [estado, setEstado] = useState('');
  const src = ctx.urlImagem(valor);
  async function escolher(e) {
    const arq = e.target.files?.[0];
    e.target.value = '';
    if (!arq) return;
    if (!/^image\/(png|jpe?g|webp|gif|svg\+xml|avif|x-icon|vnd\.microsoft\.icon)$/.test(arq.type)) {
      setEstado('Formato não aceito. Use PNG, JPG, WebP, SVG, GIF, AVIF ou ICO.');
      return;
    }
    if (arq.size > 5 * 1024 * 1024) { setEstado('Arquivo maior que 5 MB.'); return; }
    setEstado('Enviando...');
    try {
      onMudar(await ctx.enviarImagem(arq));
      setEstado('Enviada. Lembre de salvar.');
    } catch (err) {
      setEstado(`Falha no envio: ${err.message}`);
    }
  }
  return (
    <div className="imagem">
      {src ? <img src={src} alt="" className="miniatura" /> : <div className="miniatura vazia">sem imagem</div>}
      <div className="coluna">
        <input type="text" value={valor ?? ''} placeholder="caminho ou endereço da imagem"
               onChange={(e) => onMudar(e.target.value || undefined)} />
        <label className="btn-arquivo"><IconeEnviar /> Enviar imagem<input type="file" accept="image/*" onChange={escolher} hidden /></label>
        {estado ? <p className="ajuda">{estado}</p> : null}
      </div>
    </div>
  );
}

function tituloDoItem(item, i) {
  for (const k of ['nome', 'titulo', 'combo', 'texto', 'arte']) {
    const v = Array.isArray(item?.[k]) ? item[k][0] : item?.[k];
    if (typeof v === 'string' && v.trim()) return v.length > 48 ? `${v.slice(0, 48)}…` : v;
  }
  return `Item ${i + 1}`;
}

function ItemLista({ item, i, total, campo, onMudarItem, onMover, onRemover, ctx }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className={aberto ? 'item aberto' : 'item'}>
      <div className="item-topo">
        <button type="button" className="item-titulo" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
          <span className="seta" aria-hidden="true">{aberto ? '▾' : '▸'}</span>
          <span className="item-nome">{tituloDoItem(item, i)}</span>
        </button>
        <span className="item-acoes">
          <button type="button" className="mini" onClick={() => onMover(i, -1)} disabled={i === 0} aria-label="Subir">↑</button>
          <button type="button" className="mini" onClick={() => onMover(i, 1)} disabled={i === total - 1} aria-label="Descer">↓</button>
          <button type="button" className="mini perigo" onClick={() => onRemover(i)} aria-label="Remover">✕</button>
        </span>
      </div>
      {aberto ? (
        <div className="item-corpo">
          {(campo.campos || []).map((sub) => (
            <Campo key={sub.chave} campo={sub} valor={getIn(item, sub.chave)}
                   onMudar={(v) => onMudarItem(i, setIn(item, sub.chave, v))} ctx={ctx} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Lista({ campo, valor, onMudar, ctx }) {
  const itens = Array.isArray(valor) ? valor : [];
  const mudarItem = (i, novo) => onMudar(itens.map((x, j) => (j === i ? novo : x)));
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= itens.length) return;
    const c = [...itens];
    [c[i], c[j]] = [c[j], c[i]];
    onMudar(c);
  };
  const remover = (i) => { if (window.confirm('Remover este item?')) onMudar(itens.filter((_, j) => j !== i)); };
  return (
    <div className="lista">
      {itens.map((item, i) => (
        <ItemLista key={i} item={item} i={i} total={itens.length} campo={campo}
                   onMudarItem={mudarItem} onMover={mover} onRemover={remover} ctx={ctx} />
      ))}
      <button type="button" className="add" onClick={() => onMudar([...itens, itemNovo(campo)])}>+ Adicionar item</button>
    </div>
  );
}

function ListaSimples({ tipoItem, valor, onMudar, ctx }) {
  const itens = Array.isArray(valor) ? valor : [];
  const mudar = (i, v) => onMudar(itens.map((x, j) => (j === i ? v : x)));
  return (
    <div className="lista">
      {itens.map((v, i) => (
        <div className="linha" key={i}>
          {tipoItem === 'icone'
            ? <SeletorIcone valor={v} onMudar={(x) => mudar(i, x ?? '')} ctx={ctx} />
            : <input type="text" value={v ?? ''} onChange={(e) => mudar(i, e.target.value)} />}
          <button type="button" className="mini perigo" onClick={() => onMudar(itens.filter((_, j) => j !== i))}>Remover</button>
        </div>
      ))}
      <button type="button" className="add" onClick={() => onMudar([...itens, ''])}>+ Adicionar</button>
    </div>
  );
}

function Json({ valor, onMudar }) {
  const [texto, setTexto] = useState(() => JSON.stringify(valor ?? {}, null, 2));
  const [erro, setErro] = useState('');
  return (
    <div>
      <p className="ajuda">Bloco avançado: edite o JSON. Só é aplicado quando estiver válido.</p>
      <textarea className="mono" rows={12} value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  try { onMudar(JSON.parse(e.target.value)); setErro(''); } catch { setErro('JSON inválido: esta alteração ainda não foi aplicada.'); }
                }} />
      {erro ? <p className="erro">{erro}</p> : null}
    </div>
  );
}
