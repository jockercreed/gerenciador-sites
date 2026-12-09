// Helpers do formulário gerado pelo schema.
// Regra: o valor de um campo mora em campo.config (caminho do config legado) ou, se não houver, em campo.chave.
export const caminhoDe = (campo) => campo.config || campo.chave;

export function getIn(obj, caminho) {
  if (!caminho) return obj;
  return caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

// Imutável. valor === undefined remove a chave (volta ao padrão do template).
export function setIn(obj, caminho, valor) {
  const [k, ...resto] = caminho.split('.');
  const base = { ...(obj ?? {}) };
  if (resto.length === 0) {
    if (valor === undefined) delete base[k];
    else base[k] = valor;
  } else {
    base[k] = setIn(base[k] ?? {}, resto.join('.'), valor);
  }
  return base;
}

// Item novo de uma lista: só preenche o que tem valor padrão declarado.
export function itemNovo(campoLista) {
  let item = {};
  for (const sub of campoLista.campos || []) {
    if (sub.padrao !== undefined && sub.padrao !== '') item = setIn(item, sub.chave, sub.padrao);
  }
  return item;
}

const GRUPOS_CORE_PADRAO = ['marca', 'contato', 'redes', 'seo'];

// Junta o schema do núcleo e o do template em seções (grupos) para o formulário.
export function montarSecoes(schema) {
  const core = schema?.core || { grupos: [], campos: [] };
  const tpl = schema?.template || { grupos: [], campos: [] };
  const permitidosCore = new Set(tpl.gruposCore || GRUPOS_CORE_PADRAO);
  const secoes = [];
  const pega = (grupos, campos, filtroGrupo) => {
    for (const g of grupos || []) {
      if (filtroGrupo && !filtroGrupo(g.id)) continue;
      const doGrupo = (campos || []).filter((c) => c.grupo === g.id);
      if (doGrupo.length) secoes.push({ id: g.id, rotulo: g.rotulo, campos: doGrupo });
    }
  };
  pega(core.grupos, core.campos, (id) => permitidosCore.has(id));
  pega(tpl.grupos, tpl.campos);
  return secoes;
}
