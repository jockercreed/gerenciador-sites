-- ============================================================================
-- GERENCIADOR DE SITES — schema multi-tenant (Supabase / Postgres)
-- Rode inteiro no SQL Editor. Depois, para se tornar administrador da
-- plataforma, rode UMA vez (troque pelo seu e-mail):
--   insert into platform_admins (user_id)
--   select id from auth.users where email = 'SEU_EMAIL_AQUI';
--
-- Regra de ouro: NUNCA guarde segredos (chaves secretas, senhas) em
-- site_settings.valores nem em site_content.dados. Esses dados são
-- legíveis publicamente quando o site está publicado.
-- ============================================================================

-- ---------- Tabelas ---------------------------------------------------------

create table if not exists templates (
  id          text primary key,                 -- ex.: 'provedor-internet', 'loja-otica'
  nome        text not null,
  versao      integer not null default 1,
  schema      jsonb not null,                   -- conteúdo de schemas/*.schema.json
  criado_em   timestamptz not null default now()
);

create table if not exists sites (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]+$'),
  nome             text not null,
  template_id      text not null references templates(id),
  template_versao  integer not null default 1,  -- versão do template com que o site foi criado
  publicado        boolean not null default false,
  criado_por       uuid references auth.users(id),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);

create table if not exists site_members (
  site_id  uuid not null references sites(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  papel    text not null check (papel in ('dono','editor')),
  primary key (site_id, user_id)
);

create table if not exists site_settings (
  site_id        uuid primary key references sites(id) on delete cascade,
  valores        jsonb not null default '{}'::jsonb,   -- marca, contato, tema, planos... (chaves do schema)
  atualizado_em  timestamptz not null default now()
);

create table if not exists site_content (
  id             uuid primary key default gen_random_uuid(),
  site_id        uuid not null references sites(id) on delete cascade,
  colecao        text not null,                        -- ex.: 'produtos', 'capitulos'
  ordem          integer not null default 0,
  ativo          boolean not null default true,
  dados          jsonb not null default '{}'::jsonb,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create index if not exists site_content_busca on site_content (site_id, colecao, ordem);

create table if not exists site_domains (
  dominio     text primary key check (dominio = lower(dominio)),
  site_id     uuid not null references sites(id) on delete cascade,
  principal   boolean not null default false,
  verificado  boolean not null default false
);
create unique index if not exists site_domains_um_principal
  on site_domains (site_id) where principal;

create table if not exists site_counters (
  site_id  uuid not null references sites(id) on delete cascade,
  colecao  text not null,
  valor    integer not null default 0,
  primary key (site_id, colecao)
);

create table if not exists platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------- Funções auxiliares ---------------------------------------------

create or replace function is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid());
$$;

create or replace function is_site_member(p_site uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_platform_admin()
      or exists (select 1 from site_members where site_id = p_site and user_id = auth.uid());
$$;

create or replace function is_site_owner(p_site uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select is_platform_admin()
      or exists (select 1 from site_members
                 where site_id = p_site and user_id = auth.uid() and papel = 'dono');
$$;

create or replace function site_publicado(p_site uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select publicado from sites where id = p_site), false);
$$;

-- Código sequencial por site e coleção (ex.: AE-0001). Chame no insert do produto.
create or replace function proximo_codigo(p_site uuid, p_colecao text, p_prefixo text)
returns text language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  if not is_site_member(p_site) then
    raise exception 'sem permissão';
  end if;
  insert into site_counters (site_id, colecao, valor) values (p_site, p_colecao, 1)
  on conflict (site_id, colecao) do update set valor = site_counters.valor + 1
  returning valor into v;
  return p_prefixo || '-' || lpad(v::text, 4, '0');
end $$;

create or replace function toca_atualizado_em()
returns trigger language plpgsql as $$
begin new.atualizado_em = now(); return new; end $$;

drop trigger if exists t_sites_upd on sites;
create trigger t_sites_upd before update on sites
  for each row execute function toca_atualizado_em();
drop trigger if exists t_settings_upd on site_settings;
create trigger t_settings_upd before update on site_settings
  for each row execute function toca_atualizado_em();
drop trigger if exists t_content_upd on site_content;
create trigger t_content_upd before update on site_content
  for each row execute function toca_atualizado_em();

-- ---------- RLS -------------------------------------------------------------

alter table templates      enable row level security;
alter table sites          enable row level security;
alter table site_members   enable row level security;
alter table site_settings  enable row level security;
alter table site_content   enable row level security;
alter table site_domains   enable row level security;
alter table site_counters  enable row level security;
alter table platform_admins enable row level security;

-- templates: quem está logado lê; só admin da plataforma escreve
create policy templates_ler on templates for select to authenticated using (true);
create policy templates_escrever on templates for all to authenticated
  using (is_platform_admin()) with check (is_platform_admin());

-- sites: membros veem os seus; visitantes veem os publicados
create policy sites_ler_membro on sites for select to authenticated using (is_site_member(id));
create policy sites_ler_publico on sites for select to anon, authenticated using (publicado);
create policy sites_criar on sites for insert to authenticated with check (is_platform_admin());
create policy sites_editar on sites for update to authenticated
  using (is_site_owner(id)) with check (is_site_owner(id));
create policy sites_apagar on sites for delete to authenticated using (is_platform_admin());

-- membros: cada um vê a própria linha; dono gerencia a equipe do site
create policy membros_ler on site_members for select to authenticated
  using (user_id = auth.uid() or is_site_owner(site_id));
create policy membros_escrever on site_members for all to authenticated
  using (is_site_owner(site_id)) with check (is_site_owner(site_id));

-- configurações: publicado = leitura pública; escrita só de membros
create policy settings_ler_publico on site_settings for select to anon, authenticated
  using (site_publicado(site_id) or is_site_member(site_id));
create policy settings_escrever on site_settings for all to authenticated
  using (is_site_member(site_id)) with check (is_site_member(site_id));

-- conteúdo: visitantes só veem itens ativos de sites publicados
create policy conteudo_ler_publico on site_content for select to anon, authenticated
  using ((ativo and site_publicado(site_id)) or is_site_member(site_id));
create policy conteudo_escrever on site_content for all to authenticated
  using (is_site_member(site_id)) with check (is_site_member(site_id));

-- domínios: só leitura pública do mapeamento domínio -> site (necessária para o roteamento)
create policy dominios_ler on site_domains for select to anon, authenticated using (true);
create policy dominios_escrever on site_domains for all to authenticated
  using (is_site_owner(site_id)) with check (is_site_owner(site_id));

-- contadores e admins: sem acesso direto (só via função proximo_codigo / service role)
create policy admins_ler_proprio on platform_admins for select to authenticated
  using (user_id = auth.uid());

-- ---------- Storage (imagens dos sites) -------------------------------------
-- Pasta por site: <site_id>/logo/..., <site_id>/produtos/...

insert into storage.buckets (id, name, public)
values ('sites-assets', 'sites-assets', true)
on conflict (id) do nothing;

create policy assets_ler on storage.objects for select to anon, authenticated
  using (bucket_id = 'sites-assets');

create policy assets_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'sites-assets'
              and is_site_member(((storage.foldername(name))[1])::uuid));

create policy assets_trocar on storage.objects for update to authenticated
  using (bucket_id = 'sites-assets'
         and is_site_member(((storage.foldername(name))[1])::uuid));

create policy assets_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'sites-assets'
         and is_site_member(((storage.foldername(name))[1])::uuid));


-- ============================================================================
-- COMMIT NO GITHUB, EXPORTAÇÃO E BANCO PRÓPRIO (adicionado na etapa 1b)
-- ============================================================================
-- Modelo: o banco continua sendo a fonte da verdade. "Commitar" e "Exportar"
-- geram os arquivos do site a partir dele (mão única: painel -> GitHub).
--
-- Conexão com o GitHub via GitHub App instalado na sua conta: aqui fica só
-- o id da instalação (não é segredo). A chave privada do App e os tokens de
-- curta duração ficam APENAS nas variáveis de ambiente do servidor (Vercel).
-- Nunca grave tokens, senhas ou chaves service_role nestas tabelas.

create table if not exists site_repos (
  site_id            uuid primary key references sites(id) on delete cascade,
  repo_completo      text not null check (repo_completo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),  -- 'usuario/repositorio'
  branch             text not null default 'main',
  installation_id    bigint not null,           -- instalação do GitHub App
  ultimo_commit_sha  text,                      -- para detectar edição feita direto no GitHub
  ultimo_commit_em   timestamptz,
  vercel_projeto     text                       -- opcional, só para exibir o link do deploy
);

create table if not exists site_publicacoes (
  id            uuid primary key default gen_random_uuid(),
  site_id       uuid not null references sites(id) on delete cascade,
  tipo          text not null check (tipo in ('commit', 'exportacao')),
  mensagem      text,
  commit_sha    text,
  usuario_id    uuid references auth.users(id),
  criado_em     timestamptz not null default now()
);
create index if not exists site_publicacoes_busca on site_publicacoes (site_id, criado_em desc);

-- Banco próprio (opcional): padrão é usar o banco compartilhado da plataforma.
-- Só a URL e a chave PÚBLICA (anon/publishable). NUNCA service_role/secret.
create table if not exists site_bancos (
  site_id       uuid primary key references sites(id) on delete cascade,
  supabase_url  text not null check (supabase_url ~ '^https://[a-z0-9]+\.supabase\.co$'),
  anon_key      text not null,
  bucket        text not null default 'produtos'
);

alter table site_repos        enable row level security;
alter table site_publicacoes  enable row level security;
alter table site_bancos       enable row level security;

-- Membros enxergam o status; só o dono altera a conexão.
-- O servidor (service role) grava o histórico e atualiza o último commit.
create policy repos_ler on site_repos for select to authenticated using (is_site_member(site_id));
create policy repos_escrever on site_repos for all to authenticated
  using (is_site_owner(site_id)) with check (is_site_owner(site_id));

create policy publicacoes_ler on site_publicacoes for select to authenticated using (is_site_member(site_id));

create policy bancos_ler on site_bancos for select to authenticated using (is_site_member(site_id));
create policy bancos_escrever on site_bancos for all to authenticated
  using (is_site_owner(site_id)) with check (is_site_owner(site_id));
