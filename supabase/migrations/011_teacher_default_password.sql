-- The school's default teacher password moves out of the app code.
-- Only its bcrypt hash is stored, and no client role can read the table.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.school_secrets (
  id boolean primary key default true check (id),
  teacher_password_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.school_secrets enable row level security;
revoke all on public.school_secrets from anon, authenticated;

-- ── Set / check ──────────────────────────────────────────────────────────────

create or replace function public.admin_set_teacher_default_password(p_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'password must be at least 8 characters';
  end if;
  -- The previous default is in the public git history.
  if lower(p_password) = 'bi123456' then
    raise exception 'password is publicly known';
  end if;

  insert into public.school_secrets (id, teacher_password_hash)
  values (true, crypt(p_password, gen_salt('bf')))
  on conflict (id) do update
    set teacher_password_hash = excluded.teacher_password_hash,
        updated_at = now();
end;
$$;

create or replace function public.admin_has_teacher_default_password()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  return exists (select 1 from public.school_secrets);
end;
$$;

-- One-time password for creating an account; replaced right after sign-up.
create or replace function public.admin_random_password()
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  return 'Aa1!' || encode(gen_random_bytes(24), 'hex');
end;
$$;

-- ── Reset ────────────────────────────────────────────────────────────────────
-- Replaces the versions in 009, which took the password from the client and
-- fell back to a hard-coded one.

drop function if exists public.admin_reset_teacher_passwords();
drop function if exists public.admin_reset_teacher_passwords(text);
drop function if exists public.admin_reset_teacher_password(uuid, text);

create or replace function public.admin_reset_teacher_password(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_hash text;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  select teacher_password_hash into v_hash from public.school_secrets;
  if v_hash is null then
    raise exception 'default password not set';
  end if;

  if not exists (
    select 1 from public.users
    where id = p_user_id and role = 'teacher' and deleted_at is null
  ) then
    raise exception 'teacher not found';
  end if;

  update auth.users
  set
    encrypted_password = v_hash,
    email_confirmed_at = coalesce(email_confirmed_at, now()),
    updated_at = now()
  where id = p_user_id;

  if not found then
    raise exception 'auth user not found';
  end if;

  -- Sign the teacher out everywhere (refresh tokens cascade from sessions).
  delete from auth.sessions where user_id = p_user_id;
end;
$$;

create or replace function public.admin_reset_teacher_passwords()
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_count integer := 0;
  r record;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;
  if not exists (select 1 from public.school_secrets) then
    raise exception 'default password not set';
  end if;

  for r in
    select u.id
    from public.users u
    join auth.users a on a.id = u.id
    where u.role = 'teacher' and u.deleted_at is null
  loop
    perform public.admin_reset_teacher_password(r.id);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ── Who may call these ───────────────────────────────────────────────────────

revoke execute on function
  public.admin_set_teacher_default_password(text),
  public.admin_has_teacher_default_password(),
  public.admin_random_password(),
  public.admin_reset_teacher_password(uuid),
  public.admin_reset_teacher_passwords()
from public, anon;

grant execute on function
  public.admin_set_teacher_default_password(text),
  public.admin_has_teacher_default_password(),
  public.admin_random_password(),
  public.admin_reset_teacher_password(uuid),
  public.admin_reset_teacher_passwords()
to authenticated;
