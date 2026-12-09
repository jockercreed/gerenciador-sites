// Layout raiz mínimo. Os sites (rota [[...caminho]]) são respostas diretas e não usam layout.
export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
