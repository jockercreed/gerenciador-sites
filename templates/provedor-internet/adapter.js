// Converte entre o formato UNIFICADO guardado no banco (site_settings.valores)
// e o formato LEGADO que o main.js deste template lê (window.ALMEIDASNET_CONFIG).
//
// Regra: campos do núcleo (marca, contato, redes, seo) usam nomes unificados;
// os campos específicos do template ficam no mesmo caminho do config.js original
// (é o atributo "config" do schema), então passam direto.

export function deLegado(cfg) {
  const {
    marca = {}, analytics = {}, tema = {}, redesSociais = {},
    whatsapp, whatsappExibicao, whatsappMensagemPadrao,
    telefone, telefoneLink, endereco, enderecoMapa,
    ...resto
  } = cfg;
  return {
    ...resto,
    marca: {
      nome: marca.completo, nomeCurto: marca.curto, logo: marca.logoColorido,
      logoClaro: marca.logoClaro, icone: marca.marcaIcone, favicon: marca.favicon,
    },
    contato: {
      whatsapp: String(whatsapp || '').replace(/\D/g, ''),
      whatsappExibicao, mensagemPadrao: whatsappMensagemPadrao,
      telefone, telefoneLink, endereco, mapaUrl: enderecoMapa,
    },
    redes: { ...redesSociais },
    seo: { dominio: marca.dominio, googleAnalyticsId: analytics.googleAnalyticsId, metaPixelId: analytics.metaPixelId },
    tema: { ...tema },
  };
}

export function paraConfigLegado(v) {
  const { marca = {}, contato = {}, redes = {}, seo = {}, tema = {}, ...resto } = v;
  const digitos = String(contato.whatsapp || '').replace(/\D/g, '');
  const telDigitos = String(contato.telefone || '').replace(/\D/g, '');
  return {
    ...resto,
    marca: {
      curto: marca.nomeCurto, completo: marca.nome, logoClaro: marca.logoClaro,
      logoColorido: marca.logo, marcaIcone: marca.icone, favicon: marca.favicon,
      dominio: seo.dominio,
    },
    analytics: { googleAnalyticsId: seo.googleAnalyticsId || '', metaPixelId: seo.metaPixelId || '' },
    // só topbarBg e popupAccent existem no config legado; as cores CSS vão por variável
    tema: { topbarBg: tema.topbarBg, popupAccent: tema.popupAccent || '' },
    whatsapp: digitos ? `https://wa.me/${digitos}` : '',
    whatsappExibicao: contato.whatsappExibicao,
    whatsappMensagemPadrao: contato.mensagemPadrao,
    telefone: contato.telefone,
    telefoneLink: contato.telefoneLink || (telDigitos ? `tel:${telDigitos}` : ''),
    endereco: contato.endereco,
    enderecoMapa: contato.mapaUrl,
    redesSociais: { ...redes },
  };
}
