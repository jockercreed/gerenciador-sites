-- ============================================================================
-- 02 — CLIENTES E PEDIDOS POR SITE
-- Rode DEPOIS do schema.sql, no projeto da plataforma (gerente-sites).
--
-- Por que existe: o banco da ótica tem contas de cliente (perfis) e pedidos
-- (pedidos) com status, além de produtos. O schema.sql inicial não cobria isso.
-- Aqui cada cliente e cada pedido pertence a um site (site_id).
--
-- Equivalências com o banco atual da ótica:
--   perfis            -> site_clientes   (agora por site)
--   pedidos           -> site_pedidos    (numero sequencial POR SITE)
--   admins/eh_admin() -> site_members / is_site_member()
--   produtos          -> site_content (colecao = 'produtos')
--
-- Nada aqui apaga ou altera o que já existe.
-- ============================================================================

create table if not exists site_clientes (
  site_id    uuid not null references sites(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nome       text check (nome is null or char_length(nome) <= 120),
  telefone   text check (telefone is null or char_length(telefone) <= 20),
  criado_em  timestamptz not null default now(),
  primary key (site_id, user_id)
);

create table if not exists site_pedidos (
  id             uuid primary key default gen_random_uuid(),
  site_id        uuid not null references sites(id) on delete cascade,
  numero         bigint not null,
  user_id        uuid references auth.users(id) on delete set null default auth.uid(),
  cliente_nome   text not null,
  itens          jsonb not null,
  status         text not null default 'novo'
                 check (status in ('novo','confirmado','pronto','entregue','cancelado')),
  observacao     text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  constraint site_pedidos_itens_valido
    check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) between 1 and 10),
  unique (site_id, numero)
);
create index if not exists site_pedidos_cliente on site_pedidos (user_id, criado_em desc);
create index if not exists site_pedidos_site on site_pedidos (site_id, criado_em desc);

-- ---------- Funções e triggers ----------------------------------------------

-- Número do pedido: sequencial por site, atribuído SEMPRE pelo banco
-- (o cliente não consegue escolher o número).
create or replace function atribui_numero_pedido()
returns trigger language plpgsql security definer set search_path = public as $$
declare v integer;
begin
  insert into site_counters (site_id, colecao, valor) values (new.site_id, 'pedidos', 1)
  on conflict (site_id, colecao) do update set valor = site_counters.valor + 1
  returning valor into v;
  new.numero := v;
  return new;
end $$;

create or replace trigger t_pedido_numero before insert on site_pedidos
  for each row execute function atribui_numero_pedido();
create or replace trigger t_pedido_upd before update on site_pedidos
  for each row execute function toca_atualizado_em();

-- Cria o perfil do cliente no site informado no cadastro.
-- O site de origem vem em raw_user_meta_data.site_id (o formulário de cadastro
-- do site envia). Só vale para site publicado; valor inválido é ignorado.
-- Usuários criados no painel (sem site_id) não ganham perfil de cliente.
create or replace function criar_cliente_do_site()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_site uuid;
begin
  begin
    v_site := (new.raw_user_meta_data ->> 'site_id')::uuid;
  exception when others then
    v_site := null;
  end;
  if v_site is not null
     and exists (select 1 from public.sites where id = v_site and publicado) then
    insert into public.site_clientes (site_id, user_id, nome, telefone)
    values (
      v_site, new.id,
      nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'nome', '')), 120), ''),
      nullif(left(regexp_replace(coalesce(new.raw_user_meta_data ->> 'telefone', ''), '\D', '', 'g'), 20), '')
    )
    on conflict do nothing;
  end if;
  return new;
end $$;

create or replace trigger t_auth_cliente_do_site after insert on auth.users
  for each row execute function public.criar_cliente_do_site();

-- ---------- RLS --------------------------------------------------------------

alter table site_clientes enable row level security;
alter table site_pedidos  enable row level security;

-- clientes: cada um vê/edita só o próprio perfil; a equipe do site vê todos
create policy clientes_ver_proprio on site_clientes for select to authenticated
  using (user_id = (select auth.uid()));
create policy clientes_ver_equipe on site_clientes for select to authenticated
  using (is_site_member(site_id));
create policy clientes_editar_proprio on site_clientes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- pedidos: o cliente cria o próprio (sempre 'novo', sem observação, em site publicado)
create policy pedidos_criar on site_pedidos for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'novo'
    and observacao is null
    and site_publicado(site_id)
  );
create policy pedidos_ver_proprios on site_pedidos for select to authenticated
  using (user_id = (select auth.uid()));
-- a equipe do site vê, atualiza (status/observação) e apaga
create policy pedidos_equipe_ver on site_pedidos for select to authenticated
  using (is_site_member(site_id));
create policy pedidos_equipe_editar on site_pedidos for update to authenticated
  using (is_site_member(site_id)) with check (is_site_member(site_id));
create policy pedidos_equipe_apagar on site_pedidos for delete to authenticated
  using (is_site_member(site_id));
