# Gerenciador de sites — app (etapas 2 e 3)

App Next.js que serve vários sites a partir de um único projeto e traz o **painel** para editá-los:
o **template** (HTML/CSS/JS) vem do disco e os **valores** (marca, contato, planos, cores...) vêm do Supabase.

Requisitos: Node 20.6 ou superior.

## Variáveis de ambiente (`.env.local` e Vercel)

| Variável | O que é |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase da plataforma |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave **pública** (anon/publishable). O painel a usa no navegador |
| `SUPABASE_SERVICE_ROLE_KEY` | chave **secreta**. Só no servidor. Nunca no chat nem no navegador |
| `PREVIA_SECRET` | opcional: segredo dos links de prévia. Vazio = usa a chave secreta |
| `SITE_PADRAO` | site mostrado quando o domínio não está cadastrado (ex.: `almeidasnet`) |
| `PERMITIR_PREVIA` | `1` só em desenvolvimento; em produção `0` |

As variáveis `NEXT_PUBLIC_*` entram no código **na hora do build**. Na Vercel, cadastre-as **antes** do primeiro deploy; se cadastrar depois, faça um novo deploy.

## Passo a passo

### 1. Banco
No SQL Editor do projeto da plataforma, nesta ordem: `supabase/schema.sql` e `supabase/02_clientes_pedidos.sql`.
Crie seu usuário em Authentication → Users e torne-o administrador:
```sql
insert into platform_admins (user_id) select id from auth.users where email = 'SEU_EMAIL_AQUI';
```

### 2. Instalar e importar a AlmeidasNet
```powershell
npm install
node --env-file=.env.local scripts/seed-almeidasnet.mjs --origem "C:\caminho\almeidasnet" --slug almeidasnet
```

### 3. Atualizar os schemas no banco
Rode sempre que um `schema.json` (ou o do núcleo) mudar:
```powershell
node --env-file=.env.local scripts/sincronizar-templates.mjs
```

### 4. Usar
```powershell
npm run dev
```
- Site: `http://localhost:3000/?site=almeidasnet` (com `PERMITIR_PREVIA=1`)
- Painel: `http://localhost:3000/painel` (entre com o e-mail e a senha do Authentication)

### 5. Publicar
Pelo painel (botão Publicar) ou: `update sites set publicado = true where slug = 'almeidasnet';`

### 6. Vercel
Importe o repositório, cadastre as variáveis (com `PERMITIR_PREVIA=0`) e faça o deploy.
Para domínio próprio, cadastre-o em `site_domains` e aponte o DNS para a Vercel.

## O painel (`/painel`)
- Login por e-mail e senha (Supabase Auth). Quem pode ver e editar o quê é decidido pelas regras RLS do banco, não pelo código do painel.
- **Sites**: cartões com Editar, Prévia, **Duplicar** e Publicar/Despublicar.
- **Duplicar site** (botão no cartão, no topo do editor e "Novo site a partir de um existente"): cria um site novo com os **mesmos textos, planos, cores e imagens** do original. Informe só o nome (o endereço interno é sugerido).
  - O clone nasce como **rascunho** e abre direto no editor.
  - Imagens são copiadas para a pasta do clone; os endereços das imagens enviadas pelo painel passam a apontar para lá (o clone não depende do original).
  - O **domínio não é copiado** (o campo "Endereço do site" do clone vem vazio): configure o do novo site.
  - Só o administrador da plataforma pode duplicar. Se algo falhar no meio, o sistema desfaz e não deixa site pela metade.
  - Na Vercel, a duplicação pode levar alguns segundos (limite de 60 s por operação).
- **Editor visual** (botão Editar): a lateral tem os campos e, ao lado, a página do site **ao vivo**.
  - O que você digita aparece na página em instantes, **antes de salvar**.
  - **Clique numa área da página** (planos, banners, cabeçalho, rodapé...) e a lateral abre e destaca o campo daquela área.
  - A prévia do computador é mostrada numa largura de 1600 px, **reduzida para caber** (o indicador de zoom aparece no canto), então o site sempre aparece na versão de computador, mesmo em notebook ou com zoom do Windows. Recolher a lateral aumenta a prévia.
  - Botões de **computador / tablet / celular**; seletor de página (Início, Empresas, Eventos); clicar num link da prévia também troca de página.
  - **Busca** de campos no topo da lateral; seções com ícone e contagem; listas recolhidas (cada item abre para editar, com ↑ ↓ e remover).
  - Cores com "Restaurar padrão"; imagens enviadas para o Storage em `<site_id>/uploads/` (máx. 5 MB).
  - **Ctrl+S** salva.
- **Salvar rascunho / Publicar alterações**: em site não publicado, salvar só guarda. Em site **já publicado**, o botão vira "Publicar alterações" e o que for salvo vai para o público (pode levar alguns minutos por causa do cache).
- O botão com o olho abre a prévia em outra aba (link assinado de 30 min, mostra só o que já foi **salvo**).
- Na prévia, os links não navegam e os popups de primeira visita ficam desligados (só na prévia; o site público não muda).

## Como funciona o site
- `app/[[...caminho]]/route.js` recebe toda requisição; `lib/servir.js` decide a resposta.
- O site é descoberto pelo **domínio** (`site_domains`); sem domínio cadastrado, usa `SITE_PADRAO`.
- `/js/config.js` é gerado do banco no formato que o `main.js` espera (`templates/<id>/adapter.js`).
- `/images/*` e `/js/cobertura.js` vêm do Storage (`sites-assets/<site_id>/...`).
- Cores do tema viram variáveis CSS (só hexadecimal é aceito). `robots.txt` e `sitemap.xml` são gerados.
- `template.json`, `schema.json` e `adapter.js` nunca são servidos. Site não publicado responde 404.

## Testado e não testado
Testado: build; 17 testes de funções (token de prévia, caminhos, duplicação); e um teste de ponta a ponta num **navegador real (Chrome headless)** contra um Supabase **simulado**, com 40 verificações: login, lista, editor, edição ao vivo sem salvar, cor, busca, clique na página abrindo o campo certo, itens de lista, celular e tablet, trocar de página, upload, Ctrl+S, publicar, telas de 1280 e 1024 px, e **duplicar** (nome sugerido, endereço repetido recusado, clone como rascunho, valores, cores e planos copiados, domínio limpo, imagens copiadas e endereços reescritos).
**Não testado:** a mesma sequência contra o **Supabase real** (regras RLS, Storage de verdade) e o deploy na Vercel. Se algo falhar, mande a mensagem de erro ou um print.

## Ainda não existe
Cadastrar domínio pelo painel e criar site a partir de um template em branco, editar o menu, a ordem das seções e os botões flutuantes, modo escuro, exportar .zip e commit no GitHub.
Pendências do template: `<title>` e descrição das páginas são fixos no HTML; o campo de fonte ainda não tem efeito.

## Segurança
- Dê o papel de editor só a pessoas de confiança: textos e JSON avançado vão para o site público.
- O `/painel` responde em qualquer domínio dos sites, mas exige login.
- Recomendado: limitar tamanho e tipo de arquivo do bucket:
```sql
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png','image/jpeg','image/webp','image/svg+xml','image/gif','image/avif','image/x-icon','application/javascript','application/pdf','font/woff2']
where id = 'sites-assets';
```
