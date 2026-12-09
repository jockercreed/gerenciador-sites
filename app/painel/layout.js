import './painel.css';

export const metadata = {
  title: 'Gerenciador de sites',
  robots: { index: false, follow: false },
};

export default function PainelLayout({ children }) {
  return <div className="painel">{children}</div>;
}
