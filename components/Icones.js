const base = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const I = (filhos) => function Icone() { return <svg {...base}>{filhos}</svg>; };

export const IconeDesktop = I(<><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></>);
export const IconeTablet = I(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M11 18h2" /></>);
export const IconeCelular = I(<><rect x="8" y="2.5" width="8" height="19" rx="2" /><path d="M11 18.5h2" /></>);
export const IconeSetaEsquerda = I(<path d="M15 6l-6 6 6 6" />);
export const IconeOlho = I(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const IconeCopiar = I(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>);
export const IconeMais = I(<path d="M12 5v14M5 12h14" />);
export const IconeFechar = I(<path d="M6 6l12 12M18 6L6 18" />);
export const IconeEnviar = I(<path d="M12 16V4M7 9l5-5 5 5M4 20h16" />);
export const IconeBusca = I(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>);
export const IconeSair = I(<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />);

const IconeMarca = I(<><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.3" /></>);
const IconeContato = I(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />);
const IconeRedes = I(<><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></>);
const IconeTema = I(<><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5-4-10-9-10z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></>);
const IconePlanos = I(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>);
const IconeInicio = I(<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />);
const IconeLinks = I(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>);
const IconePaginas = I(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>);
const IconeCobertura = I(<><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>);
const IconeGenerico = I(<><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>);

const POR_SECAO = { marca: IconeMarca, contato: IconeContato, redes: IconeRedes, seo: IconeBusca, tema: IconeTema, planos: IconePlanos, home: IconeInicio, links: IconeLinks, paginas: IconePaginas, cobertura: IconeCobertura };
export const iconeDaSecao = (id) => POR_SECAO[id] || IconeGenerico;

export function LogoMarca({ tamanho = 28 }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true">
      <defs><linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5b8cff" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
      <rect width="32" height="32" rx="8" fill="url(#gm)" />
      <rect x="7" y="7" width="8" height="8" rx="2" fill="#fff" /><rect x="17" y="7" width="8" height="8" rx="2" fill="#fff" opacity=".75" />
      <rect x="7" y="17" width="8" height="8" rx="2" fill="#fff" opacity=".75" /><rect x="17" y="17" width="8" height="8" rx="2" fill="#fff" opacity=".5" />
    </svg>
  );
}
