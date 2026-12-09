// Funções puras da duplicação de sites (testáveis sem banco).
export const SLUG_OK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugDoNome(nome) {
  return String(nome || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // tira acentos
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
}

export function slugValido(slug) {
  return typeof slug === 'string' && slug.length >= 3 && slug.length <= 40 && SLUG_OK.test(slug);
}

// Imagens enviadas pelo painel têm o endereço completo do Storage, com o id do site de origem.
// No clone os arquivos são copiados para a pasta do site novo, então o endereço passa a apontar para lá
// (assim o clone não depende do original).
export function reescreverEnderecos(valores, idOrigem, idNovo) {
  const texto = JSON.stringify(valores ?? {});
  return JSON.parse(texto.split(`/sites-assets/${idOrigem}/`).join(`/sites-assets/${idNovo}/`));
}

// O domínio do site original não vale para o clone.
export function limparDominio(valores) {
  const v = { ...(valores ?? {}) };
  if (v.seo && typeof v.seo === 'object') v.seo = { ...v.seo, dominio: '' };
  return v;
}

export const LIMITE_ARQUIVOS = 2000;

// Lista todos os arquivos de uma pasta do Storage, inclusive subpastas.
export async function listarArquivos(storage, prefixo) {
  const arquivos = [];
  const pilha = [prefixo];
  while (pilha.length) {
    const pasta = pilha.pop();
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await storage.list(pasta, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw error;
      if (!data?.length) break;
      for (const item of data) {
        if (item.name.startsWith('.')) continue; // marcadores de pasta vazia
        const caminho = `${pasta}/${item.name}`;
        if (item.id === null) pilha.push(caminho); else arquivos.push(caminho);
      }
      if (arquivos.length > LIMITE_ARQUIVOS) throw new Error(`Site com arquivos demais (mais de ${LIMITE_ARQUIVOS}).`);
      if (data.length < 100) break;
    }
  }
  return arquivos;
}

// Copia com poucos pedidos ao mesmo tempo. Devolve os destinos já copiados.
export async function copiarArquivos(storage, origens, idOrigem, idNovo, paralelo = 5) {
  const fila = [...origens];
  const feitos = [];
  let falha = null;
  async function trabalhador() {
    while (fila.length && !falha) {
      const de = fila.shift();
      const para = `${idNovo}${de.slice(idOrigem.length)}`;
      const { error } = await storage.copy(de, para);
      if (error) { falha = new Error(`Falha ao copiar ${de}: ${error.message}`); return; }
      feitos.push(para);
    }
  }
  await Promise.all(Array.from({ length: paralelo }, trabalhador));
  if (falha) { falha.copiados = feitos; throw falha; }
  return feitos;
}
