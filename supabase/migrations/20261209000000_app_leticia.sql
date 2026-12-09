-- App da Leticia: esquema completo
-- Dois usuários apenas: Gabriel (admin) e Leticia (user).
-- Cadastros só acontecem por convites de uso único.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'user');
create type public.app_theme as enum ('animada', 'cansada', 'estressada', 'confusa');
create type public.course_category as enum ('idiomas', 'rapidos', 'aprendizagem', 'tecnicos', 'preparatorios');
create type public.resume_template as enum ('linkedin', 'brasil');

-- ---------------------------------------------------------------------------
-- Convites (links de primeiro acesso)
-- Guardamos só o hash do token. Ninguém lê essa tabela pela API.
-- ---------------------------------------------------------------------------
create table private.invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  role public.app_role not null,
  nickname text not null,
  avatar_url text,
  used_at timestamptz,
  used_by uuid,
  created_at timestamptz not null default now()
);

-- Cria um convite e devolve o token (rodar no SQL Editor do Supabase).
create or replace function private.create_invite(p_role public.app_role, p_nickname text, p_avatar_url text default null)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into private.invites (token_hash, role, nickname, avatar_url)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_role, p_nickname, p_avatar_url);
  return v_token;
end;
$$;

-- Usado pela tela do convite para saber se o link ainda vale.
create or replace function public.check_invite(p_token text)
returns table (valid boolean, nickname text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id is not null, i.nickname
  from (select 1) as one
  left join private.invites i
    on i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   and i.used_at is null;
$$;
revoke all on function public.check_invite(text) from public;
grant execute on function public.check_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  nickname text not null,
  avatar_url text,
  theme public.app_theme not null default 'animada',
  notifications_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index profiles_one_admin on public.profiles (role) where role = 'admin';

-- Quando alguém se cadastra, o token do convite precisa vir junto
-- (options.data.invite_token no signUp). Sem token válido o cadastro é recusado.
-- Com token válido o convite é queimado e o link deixa de funcionar.
-- São dois gatilhos: o BEFORE valida/queima o convite e tira o token dos
-- metadados; o AFTER cria o perfil (precisa que a linha já exista por causa da FK).

create or replace function private.consume_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := new.raw_user_meta_data ->> 'invite_token';
  v_invite_id uuid;
begin
  if v_token is null then
    raise exception 'Cadastro só é permitido com convite';
  end if;

  select id into v_invite_id
  from private.invites
  where token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex')
    and used_at is null
  for update;

  if v_invite_id is null then
    raise exception 'Convite inválido ou já utilizado';
  end if;

  update private.invites set used_at = now(), used_by = new.id where id = v_invite_id;

  new.raw_user_meta_data := (new.raw_user_meta_data - 'invite_token')
    || jsonb_build_object('invite_id', v_invite_id);
  return new;
end;
$$;

create or replace function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite private.invites;
begin
  select * into v_invite from private.invites
  where id = (new.raw_user_meta_data ->> 'invite_id')::uuid and used_by = new.id;

  if not found then
    raise exception 'Convite não encontrado';
  end if;

  insert into public.profiles (id, role, nickname, avatar_url)
  values (
    new.id,
    v_invite.role,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), v_invite.nickname),
    v_invite.avatar_url
  );
  return new;
end;
$$;

create trigger on_auth_user_before_insert
  before insert on auth.users
  for each row execute function private.consume_invite();

create trigger on_auth_user_after_insert
  after insert on auth.users
  for each row execute function private.create_profile();

-- Helpers para as políticas (em schema privado, não expostos na API).
create or replace function private.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()));
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.is_member() to authenticated;
grant execute on function private.is_admin() to authenticated;

alter table public.profiles enable row level security;

-- Os dois se enxergam (para ver apelido e avatar um do outro).
create policy "membros veem perfis" on public.profiles
  for select to authenticated
  using ((select private.is_member()));

-- Cada um edita só o próprio perfil. Papel não pode ser trocado (ver gatilho abaixo).
create policy "edita o próprio perfil" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function private.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'Não é permitido trocar o papel';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function private.protect_profile_role();

grant select on public.profiles to authenticated;
grant update (nickname, theme, notifications_enabled) on public.profiles to authenticated;

-- Apagar a própria conta.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Não autenticado';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Notificações (só dentro do app)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "vê as próprias notificações" on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "marca as próprias como lidas" on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "apaga as próprias notificações" on public.notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Avisa o "outro" usuário, se ele estiver com notificações ligadas.
create or replace function private.notify_other(p_from uuid, p_title text, p_body text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, title, body, link)
  select p.id, p_title, p_body, p_link
  from public.profiles p
  where p.id <> p_from and p.notifications_enabled;
$$;

-- ---------------------------------------------------------------------------
-- Cursos
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  category public.course_category not null,
  name text not null check (length(trim(name)) > 0),
  url text not null,
  duration text,
  has_certificate boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index courses_category_idx on public.courses (category, created_at desc);
create index courses_created_by_idx on public.courses (created_by);

alter table public.courses enable row level security;

create policy "membros veem cursos" on public.courses
  for select to authenticated
  using ((select private.is_member()));

create policy "membros adicionam cursos" on public.courses
  for insert to authenticated
  with check ((select private.is_member()) and created_by = (select auth.uid()));

create policy "membros editam cursos" on public.courses
  for update to authenticated
  using ((select private.is_member()))
  with check ((select private.is_member()));

create policy "membros apagam cursos" on public.courses
  for delete to authenticated
  using ((select private.is_member()));

grant select, insert, delete on public.courses to authenticated;
grant update (category, name, url, duration, has_certificate, updated_at) on public.courses to authenticated;

create or replace function private.on_course_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_other(new.created_by, 'Novo curso sugerido', new.name, '/cursos/' || new.category::text);
  return new;
end;
$$;

create trigger courses_notify
  after insert on public.courses
  for each row execute function private.on_course_created();

-- ---------------------------------------------------------------------------
-- Currículos
-- ---------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  title text not null,
  template public.resume_template not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resumes_user_idx on public.resumes (user_id, created_at desc);

alter table public.resumes enable row level security;

create policy "dono vê currículos" on public.resumes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria currículos" on public.resumes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono edita currículos" on public.resumes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "dono apaga currículos" on public.resumes
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.resumes to authenticated;

-- ---------------------------------------------------------------------------
-- Agenda (eventos do mês) e Planner (tarefas)
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  date date not null,
  time time,
  title text not null,
  kind text not null default 'outro' check (kind in ('prova', 'estudo', 'compromisso', 'outro')),
  notes text,
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index events_user_date_idx on public.events (user_id, date);

alter table public.events enable row level security;

-- Cada um vê os seus eventos e os que o outro marcou como compartilhados.
create policy "vê eventos próprios ou compartilhados" on public.events
  for select to authenticated
  using ((select auth.uid()) = user_id or (shared and (select private.is_member())));
create policy "cria eventos próprios" on public.events
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "edita eventos próprios" on public.events
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "apaga eventos próprios" on public.events
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.events to authenticated;

create or replace function private.on_event_shared()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.shared and (tg_op = 'INSERT' or not old.shared) then
    perform private.notify_other(new.user_id, 'Nova data na agenda',
      new.title || ' em ' || to_char(new.date, 'DD/MM'), '/agenda');
  end if;
  return new;
end;
$$;

create trigger events_notify
  after insert or update on public.events
  for each row execute function private.on_event_shared();

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  title text not null,
  due_date date,
  done boolean not null default false,
  position double precision not null default extract(epoch from now()),
  created_at timestamptz not null default now()
);
create index todos_user_idx on public.todos (user_id, done, position);

alter table public.todos enable row level security;

create policy "dono vê tarefas" on public.todos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria tarefas" on public.todos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono edita tarefas" on public.todos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "dono apaga tarefas" on public.todos
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.todos to authenticated;

-- ---------------------------------------------------------------------------
-- Chat (mensagens somem depois de 48h)
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body text not null check (length(trim(body)) > 0 and length(body) <= 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_created_idx on public.messages (created_at);
create index messages_sender_idx on public.messages (sender_id);

alter table public.messages enable row level security;

create policy "membros leem o chat" on public.messages
  for select to authenticated using ((select private.is_member()));
create policy "membros enviam mensagens" on public.messages
  for insert to authenticated
  with check ((select private.is_member()) and sender_id = (select auth.uid()));
-- Só quem recebeu marca como lida.
create policy "destinatário marca como lida" on public.messages
  for update to authenticated
  using ((select private.is_member()) and sender_id <> (select auth.uid()))
  with check ((select private.is_member()) and sender_id <> (select auth.uid()));

grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

create or replace function private.on_message_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  select nickname into v_name from public.profiles where id = new.sender_id;
  perform private.notify_other(new.sender_id, 'Mensagem de ' || coalesce(v_name, 'alguém'),
    left(new.body, 80), '/chat');
  return new;
end;
$$;

create trigger messages_notify
  after insert on public.messages
  for each row execute function private.on_message_created();

-- Limpeza: a cada 15 minutos apaga mensagens com mais de 48h
-- e notificações de chat que apontam para elas (as mais velhas que 48h).
create or replace function private.cleanup_old_messages()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.messages where created_at < now() - interval '48 hours';
  delete from public.notifications where link = '/chat' and created_at < now() - interval '48 hours';
$$;

select cron.schedule('apagar-mensagens-48h', '*/15 * * * *', 'select private.cleanup_old_messages()');

-- ---------------------------------------------------------------------------
-- Realtime para chat, notificações e perfis
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages, public.notifications;
