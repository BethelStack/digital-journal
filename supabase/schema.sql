-- ============================================================
-- Daybook (placeholder name) — Supabase Schema & RLS Policies
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------
-- 1. Profiles
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Friend',
  bio text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 2. Shared Pages (no invite links — handle + passcode login)
-- ------------------------------------------------------------
create table if not exists public.shared_pages (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9_-]{2,31}$'),
  name text not null check (char_length(trim(name)) between 1 and 60),
  description text,
  passcode_hash text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists shared_pages_created_by_idx on public.shared_pages(created_by);

create table if not exists public.shared_page_members (
  shared_page_id uuid not null references public.shared_pages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (shared_page_id, user_id)
);

create index if not exists shared_page_members_user_idx on public.shared_page_members(user_id);

alter table public.shared_pages enable row level security;
alter table public.shared_page_members enable row level security;

-- Membership helpers always scoped to auth.uid() (prevents probing other users)
create or replace function public.is_shared_page_member(p_page_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.shared_page_members m
      where m.shared_page_id = p_page_id
        and m.user_id = (select auth.uid())
    );
$$;

create or replace function public.is_shared_page_member_text(p_page_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.shared_page_members m
      where m.shared_page_id::text = p_page_id
        and m.user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_shared_page_member(uuid) from public, anon;
grant execute on function public.is_shared_page_member(uuid) to authenticated;

revoke all on function public.is_shared_page_member_text(text) from public, anon;
grant execute on function public.is_shared_page_member_text(text) to authenticated;

-- Create a shared page with a hashed passcode and add caller as owner
create or replace function public.create_shared_page(
  p_handle text,
  p_name text,
  p_description text,
  p_passcode text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := (select auth.uid());
  v_handle text := lower(trim(p_handle));
  v_page public.shared_pages;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;
  if v_handle !~ '^[a-z0-9][a-z0-9_-]{2,31}$' then
    raise exception 'Handle must be 3-32 lowercase letters, numbers, dashes, or underscores.';
  end if;
  if char_length(trim(coalesce(p_name, ''))) < 1 then
    raise exception 'Please give your shared page a name.';
  end if;
  if char_length(coalesce(p_passcode, '')) < 4 then
    raise exception 'Passcode must be at least 4 characters.';
  end if;

  insert into public.shared_pages (handle, name, description, passcode_hash, created_by)
  values (
    v_handle,
    trim(p_name),
    nullif(trim(coalesce(p_description, '')), ''),
    crypt(p_passcode, gen_salt('bf')),
    v_uid
  )
  returning * into v_page;

  insert into public.shared_page_members (shared_page_id, user_id, role)
  values (v_page.id, v_uid, 'owner');

  return jsonb_build_object(
    'id', v_page.id,
    'handle', v_page.handle,
    'name', v_page.name,
    'description', v_page.description,
    'created_by', v_page.created_by,
    'created_at', v_page.created_at
  );
end;
$$;

-- Join an existing shared page using its handle + friends passcode
create or replace function public.join_shared_page(
  p_handle text,
  p_passcode text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := (select auth.uid());
  v_handle text := lower(trim(p_handle));
  v_page public.shared_pages;
begin
  if v_uid is null then
    raise exception 'Please sign in first.';
  end if;

  select * into v_page
  from public.shared_pages
  where handle = v_handle;

  if v_page.id is null or v_page.passcode_hash <> crypt(coalesce(p_passcode, ''), v_page.passcode_hash) then
    raise exception 'Shared page handle or passcode is incorrect.';
  end if;

  insert into public.shared_page_members (shared_page_id, user_id, role)
  values (v_page.id, v_uid, 'member')
  on conflict (shared_page_id, user_id) do nothing;

  return jsonb_build_object(
    'id', v_page.id,
    'handle', v_page.handle,
    'name', v_page.name,
    'description', v_page.description,
    'created_by', v_page.created_by,
    'created_at', v_page.created_at
  );
end;
$$;

revoke all on function public.create_shared_page(text, text, text, text) from public, anon;
grant execute on function public.create_shared_page(text, text, text, text) to authenticated;

revoke all on function public.join_shared_page(text, text) from public, anon;
grant execute on function public.join_shared_page(text, text) to authenticated;

-- ------------------------------------------------------------
-- 3. Collections (optional shelves in Private or Shared space)
-- ------------------------------------------------------------
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  shared_page_id uuid references public.shared_pages(id) on delete cascade,
  space_type text not null check (space_type in ('private', 'shared')),
  name text not null check (char_length(trim(name)) between 1 and 60),
  description text,
  accent_color text default '#6E856B',
  created_at timestamptz not null default now(),
  constraint collections_space_match check (
    (space_type = 'private' and shared_page_id is null) or
    (space_type = 'shared' and shared_page_id is not null)
  )
);

create index if not exists collections_user_idx on public.collections(user_id);
create index if not exists collections_shared_page_idx on public.collections(shared_page_id);

alter table public.collections enable row level security;

-- ------------------------------------------------------------
-- 4. Moments (flexible journal entries — nothing required)
-- ------------------------------------------------------------
create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  shared_page_id uuid references public.shared_pages(id) on delete cascade,
  space_type text not null default 'private' check (space_type in ('private', 'shared')),
  collection_id uuid references public.collections(id) on delete set null,
  title text,
  body text,
  mood text,
  note_quote text,
  note_quote_source text,
  link_url text,
  link_label text,
  is_pinned boolean not null default false,
  tags text[] not null default '{}',
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint moments_space_match check (
    (space_type = 'private' and shared_page_id is null) or
    (space_type = 'shared' and shared_page_id is not null)
  )
);

create index if not exists moments_user_recorded_idx on public.moments(user_id, recorded_at desc);
create index if not exists moments_shared_recorded_idx on public.moments(shared_page_id, recorded_at desc);
create index if not exists moments_collection_idx on public.moments(collection_id);

alter table public.moments enable row level security;

create table if not exists public.moment_media (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.moments(id) on delete cascade,
  kind text not null check (kind in ('image', 'video', 'audio')),
  storage_path text not null,
  duration_ms integer,
  mime_type text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists moment_media_moment_idx on public.moment_media(moment_id, sort_order);

alter table public.moment_media enable row level security;

-- Updated-at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists moments_touch_updated_at on public.moments;
create trigger moments_touch_updated_at
  before update on public.moments
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 5. Table Grants (explicit least-privilege for Data API)
-- ------------------------------------------------------------
revoke all on public.shared_pages from anon, authenticated;
grant select (id, handle, name, description, created_by, created_at) on public.shared_pages to authenticated;
grant delete on public.shared_pages to authenticated;

revoke all on public.shared_page_members from anon;
grant select, delete on public.shared_page_members to authenticated;

revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;

revoke all on public.collections from anon;
grant select, insert, update, delete on public.collections to authenticated;

revoke all on public.moments from anon;
grant select, insert, update, delete on public.moments to authenticated;

revoke all on public.moment_media from anon;
grant select, insert, delete on public.moment_media to authenticated;

-- ------------------------------------------------------------
-- 6. Row-Level Security Policies (strictly TO authenticated)
-- ------------------------------------------------------------

-- Profiles: read self or people who share a page with you; edit self only
drop policy if exists "profiles_select_self_or_shared" on public.profiles;
create policy "profiles_select_self_or_shared"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.shared_page_members me
      join public.shared_page_members them
        on them.shared_page_id = me.shared_page_id
      where me.user_id = (select auth.uid())
        and them.user_id = profiles.id
    )
  );

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Shared pages
drop policy if exists "shared_pages_select_members" on public.shared_pages;
create policy "shared_pages_select_members"
  on public.shared_pages for select
  to authenticated
  using (public.is_shared_page_member(id));

drop policy if exists "shared_pages_delete_owner" on public.shared_pages;
create policy "shared_pages_delete_owner"
  on public.shared_pages for delete
  to authenticated
  using (created_by = (select auth.uid()));

drop policy if exists "shared_page_members_select_members" on public.shared_page_members;
create policy "shared_page_members_select_members"
  on public.shared_page_members for select
  to authenticated
  using (public.is_shared_page_member(shared_page_id));

drop policy if exists "shared_page_members_delete_self_or_owner" on public.shared_page_members;
create policy "shared_page_members_delete_self_or_owner"
  on public.shared_page_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.shared_pages sp
      where sp.id = shared_page_id and sp.created_by = (select auth.uid())
    )
  );

-- Collections
drop policy if exists "collections_select_allowed" on public.collections;
create policy "collections_select_allowed"
  on public.collections for select
  to authenticated
  using (
    (space_type = 'private' and user_id = (select auth.uid()))
    or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
  );

drop policy if exists "collections_insert_allowed" on public.collections;
create policy "collections_insert_allowed"
  on public.collections for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (space_type = 'private' and shared_page_id is null)
      or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
    )
  );

drop policy if exists "collections_update_allowed" on public.collections;
create policy "collections_update_allowed"
  on public.collections for update
  to authenticated
  using (
    (space_type = 'private' and user_id = (select auth.uid()))
    or (space_type = 'shared' and public.is_shared_page_member(shared_page_id) and user_id = (select auth.uid()))
  )
  with check (
    user_id = (select auth.uid())
    and (
      (space_type = 'private' and shared_page_id is null)
      or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
    )
  );

drop policy if exists "collections_delete_allowed" on public.collections;
create policy "collections_delete_allowed"
  on public.collections for delete
  to authenticated
  using (
    (space_type = 'private' and user_id = (select auth.uid()))
    or (space_type = 'shared' and public.is_shared_page_member(shared_page_id) and user_id = (select auth.uid()))
  );

-- Moments
drop policy if exists "moments_select_allowed" on public.moments;
create policy "moments_select_allowed"
  on public.moments for select
  to authenticated
  using (
    (space_type = 'private' and user_id = (select auth.uid()))
    or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
  );

drop policy if exists "moments_insert_allowed" on public.moments;
create policy "moments_insert_allowed"
  on public.moments for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (space_type = 'private' and shared_page_id is null)
      or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
    )
  );

drop policy if exists "moments_update_own" on public.moments;
create policy "moments_update_own"
  on public.moments for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (space_type = 'private' and shared_page_id is null)
      or (space_type = 'shared' and public.is_shared_page_member(shared_page_id))
    )
  );

drop policy if exists "moments_delete_own" on public.moments;
create policy "moments_delete_own"
  on public.moments for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Moment media
drop policy if exists "moment_media_select_allowed" on public.moment_media;
create policy "moment_media_select_allowed"
  on public.moment_media for select
  to authenticated
  using (
    exists (
      select 1 from public.moments m
      where m.id = moment_media.moment_id
        and (
          (m.space_type = 'private' and m.user_id = (select auth.uid()))
          or (m.space_type = 'shared' and public.is_shared_page_member(m.shared_page_id))
        )
    )
  );

drop policy if exists "moment_media_insert_own" on public.moment_media;
create policy "moment_media_insert_own"
  on public.moment_media for insert
  to authenticated
  with check (
    exists (
      select 1 from public.moments m
      where m.id = moment_media.moment_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "moment_media_delete_own" on public.moment_media;
create policy "moment_media_delete_own"
  on public.moment_media for delete
  to authenticated
  using (
    exists (
      select 1 from public.moments m
      where m.id = moment_media.moment_id
        and m.user_id = (select auth.uid())
    )
  );

-- ------------------------------------------------------------
-- 7. Storage Bucket & Policies (Private + Shared folders)
-- Path convention:
--   Private: private/<user_id>/<filename>
--   Shared:  shared/<shared_page_id>/<user_id>/<filename>
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('journal-media', 'journal-media', false)
on conflict (id) do nothing;

drop policy if exists "journal_media_select" on storage.objects;
create policy "journal_media_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'journal-media'
    and (
      (
        (storage.foldername(name))[1] = 'private'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] = 'shared'
        and public.is_shared_page_member_text((storage.foldername(name))[2])
      )
    )
  );

drop policy if exists "journal_media_insert" on storage.objects;
create policy "journal_media_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'journal-media'
    and (
      (
        (storage.foldername(name))[1] = 'private'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] = 'shared'
        and (storage.foldername(name))[3] = (select auth.uid())::text
        and public.is_shared_page_member_text((storage.foldername(name))[2])
      )
    )
  );

drop policy if exists "journal_media_delete" on storage.objects;
create policy "journal_media_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'journal-media'
    and (
      (
        (storage.foldername(name))[1] = 'private'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] = 'shared'
        and (storage.foldername(name))[3] = (select auth.uid())::text
        and public.is_shared_page_member_text((storage.foldername(name))[2])
      )
    )
  );
