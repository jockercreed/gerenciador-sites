# Gerenciador de sites — app (etapa 2)

App Next.js que serve vários sites a partir de um único projeto:
o **template** (HTML/CSS/JS) vem do disco e os **valores** (marca, contato, planos, cores...) vêm do Supabase.
Esta etapa serve o site da AlmeidasNet. O painel de edição é a etapa 3.

Requisitos: Node 20.6 ou superior.

## Passo a passo

### 1. Banco (projeto `gerente-sites`)
No SQL Editor, nesta ordem (o primeiro você já rodou):
1. `supabase/schema.sql`
2. `supabase/02_clientes_pedidos.sql`

Se aparecer o aviso de "operações destrutivas", confirme (são `drop ... if exists`).

### 2. Chaves
Supabase → Project Settings → API. Copie `.env.example` para `.env.local` e preencha
`NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
A `service_role` é secreta: só no `.env.local` e na Vercel. Nunca no chat, nunca no navegador.

### 3. Instalar
```powershell
npm install
```

### 4. Importar o site da AlmeidasNet
Aponte `--origem` para a pasta `almeidasnet` do site original (a que tem `js\config.js`, `images\` e `js\cobertura.js`):
```powershell
node --env-file=.env.local scripts/seed-almeidasnet.mjs --origem "C:\caminho\almeidasnet" --slug almeidasnet --dominio www.almeidasnet.com.br
```
O script confere que a conversão do `config.js` não perde nada, grava os valores no banco e envia imagens e a base de CEPs para o Storage.
Pode rodar de novo sem duplicar. Não publica o site (use `--publicar` para publicar).

### 5. Ver funcionando
```powershell
npm run dev
```
Abra `http://localhost:3000/?site=almeidasnet` (precisa de `PERMITIR_PREVIA=1` no `.env.local`).
Confira: logo e imagens aparecem, planos, carrossel, consulta de CEP, páginas Empresas e Eventos.

### 6. Publicar
No SQL Editor: `update sites set publicado = true where slug = 'almeidasnet';`

### 7. Vercel
Importe o repositório, cadastre as 4 variáveis do `.env.example` (em produção deixe `PERMITIR_PREVIA=0`) e faça o deploy.
Para um domínio próprio, cadastre-o em `site_domains` (o seed faz isso com `--dominio`) e aponte o DNS para a Vercel.

## Como funciona
- `app/[[...caminho]]/route.js` recebe toda requisição; `lib/servir.js` decide o que responder.
- O site é descoberto pelo **domínio** (`site_domains`). Se o domínio não estiver cadastrado, usa `SITE_PADRAO`.
- `/js/config.js` é gerado do banco no formato que o `main.js` espera (`templates/provedor-internet/adapter.js`).
- `/images/*` e `/js/cobertura.js` são arquivos do site e vêm do Storage (`sites-assets/<site_id>/...`).
- Cores do tema (campos do schema com `"css"`) viram variáveis CSS injetadas no HTML. Só aceita cores hexadecimais.
- `robots.txt` e `sitemap.xml` são gerados com o domínio do site.
- `template.json`, `schema.json` e `adapter.js` nunca são servidos.
- Site não publicado responde 404, exceto com `PERMITIR_PREVIA=1` e `?site=slug`.

## O que foi testado e o que não foi
Testado (build + servidor local com dados de teste): todas as rotas, troca de domínio e de cor, bloqueio de caminhos fora da pasta, descarte de cor maliciosa, 404 para site não publicado, conversão do `config.js` ida e volta sem perda. As regras de segurança do SQL passaram em 30 testes num Postgres local.

**Não testado:** leitura e envio a um Supabase real (o `seed` e a camada `lib/dados.js` só rodaram contra dados de teste), e o deploy na Vercel (a inclusão da pasta `templates` no pacote usa `outputFileTracingIncludes`). Se algo falhar nesses pontos, mande a mensagem de erro.

## Pendências conhecidas do template da AlmeidasNet
- `<title>` e descrição das páginas HTML ainda são fixos no arquivo (não vêm do banco).
- Fontes (Google Fonts) estão fixas no HTML; o campo de fonte do schema ainda não tem efeito.
- Blocos grandes (popups, páginas Empresas/Eventos) já funcionam, mas ainda sem formulário próprio no schema.
- Chaves `downdetector`, `menuRapidoEmpresas` e `menuRapidoEventos` do `config.js` passam direto, mas não estão descritas no schema.

## Recomendado depois
Limitar tamanho e tipo de arquivo do bucket de imagens:
```sql
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/png','image/jpeg','image/webp','image/svg+xml','image/gif','image/avif','image/x-icon','application/javascript','application/pdf','font/woff2']
where id = 'sites-assets';
```
