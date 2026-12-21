-- Fresh Supabase databases only. No production data, credentials or Auth users.
-- Deliberately fail on existing tables instead of modifying an existing deployment.

create table public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role    text not null check (role in ('full-admin', 'guest-admin'))
);

create table public.onboarding_status (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  invite_clicked_at timestamptz,
  password_set_at   timestamptz,
  totp_enabled_at   timestamptz
);

create table public.photos (
  id            uuid        default gen_random_uuid() primary key,
  filename      text        not null,
  location      text        not null,
  region        text        not null,
  country       text        not null,
  display_order integer     not null default 0,
  is_hero       boolean     not null default false,
  uploaded_by   uuid        references auth.users(id) on delete set null,
  created_at    timestamptz default now()
);

create table public.resume (
  id           uuid        default gen_random_uuid() primary key,
  filename     text        not null,
  storage_path text        not null,
  uploaded_by  uuid        references auth.users(id) on delete set null,
  uploaded_at  timestamptz default now()
);

create table public.project_images (
  id                    uuid        default gen_random_uuid() primary key,
  project_id            text        not null,
  image_type            text        not null check (image_type in ('bento', 'display')),
  storage_path          text        not null,
  display_bottom_offset integer             default 0,
  uploaded_by           uuid        references auth.users(id) on delete set null,
  uploaded_at           timestamptz default now(),
  unique (project_id, image_type)
);

create table public.genres (
  id          uuid        default gen_random_uuid() primary key,
  name        text        not null unique,
  description text,
  created_by  uuid        references auth.users(id) on delete set null,
  created_at  timestamptz default now()
);

create table public.tunings (
  id         uuid        default gen_random_uuid() primary key,
  name       text        unique,
  strings    text        not null,
  created_at timestamptz default now()
);

create table public.artists (
  id              uuid        default gen_random_uuid() primary key,
  name            text        not null,
  name_translated text        default null,
  genre_id        uuid        references public.genres(id) on delete cascade,
  created_by      uuid        references auth.users(id) on delete set null,
  created_at      timestamptz default now()
);

create table public.songs (
  id               uuid        default gen_random_uuid() primary key,
  title            text        not null,
  title_translated text        default null,
  artist_id        uuid        references public.artists(id) on delete cascade,
  created_by       uuid        references auth.users(id) on delete set null,
  created_at       timestamptz default now()
);

create table public.tabs (
  id           uuid        default gen_random_uuid() primary key,
  description  text,
  song_id      uuid        references public.songs(id) on delete cascade,
  tuning_id    uuid        references public.tunings(id) on delete set null,
  capo         integer     check (capo between 1 and 12),
  is_pinned    boolean     not null default false,
  source_type  text        not null check (source_type in ('file', 'link')),
  source_value text        not null,
  created_by   uuid        references auth.users(id) on delete set null,
  created_at   timestamptz default now()
);

create table public.tab_recents (
  user_id     uuid        not null references auth.users(id) on delete cascade,
  tab_id      uuid        not null references public.tabs(id) on delete cascade,
  accessed_at timestamptz not null default now(),
  primary key (user_id, tab_id)
);

create table public.user_watchlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  ticker text not null,
  pinned_at timestamptz not null default now(),
  primary key (user_id, ticker)
);

alter table public.photos add constraint photos_display_order_unique
  unique (display_order) deferrable initially deferred;

-- Set explicit grants regardless of the project's PostgREST defaults.
do $$
declare
  t text;
begin
  foreach t in array array['admin_roles','onboarding_status','photos','resume','project_images',
    'genres','artists','songs','tabs','tunings','tab_recents','user_watchlist']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

grant select on public.photos, public.resume, public.project_images to anon;
grant insert, update on public.tab_recents to authenticated;
grant insert, update, delete on public.user_watchlist, public.onboarding_status to authenticated;

create policy "Users read own role" on public.admin_roles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy users_own_onboarding on public.onboarding_status for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy full_admins_read_all_onboarding on public.onboarding_status for select to authenticated
  using (exists (select from public.admin_roles where user_id = (select auth.uid()) and role = 'full-admin'));

create policy "Public read photos" on public.photos for select using (true);
create policy "Public read resume" on public.resume for select using (true);
create policy "Public read project images" on public.project_images for select using (true);

create policy "Authenticated read genres" on public.genres for select to authenticated using (true);
create policy "Authenticated read artists" on public.artists for select to authenticated using (true);
create policy "Authenticated read songs" on public.songs for select to authenticated using (true);
create policy "Authenticated read tabs" on public.tabs for select to authenticated using (true);
create policy "Authenticated read tunings" on public.tunings for select to authenticated using (true);

create policy "Users read own recents" on public.tab_recents for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users insert own recents" on public.tab_recents for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users update own recents" on public.tab_recents for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users manage their own watchlist" on public.user_watchlist for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Auth admin provisions the test identities. Invitations receive the least privileged role.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.admin_roles (user_id, role) values (new.id, 'guest-admin')
    on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.reorder_photo(photo_id uuid, new_order integer)
returns void language plpgsql set search_path = '' as $$
declare
  old_order integer;
begin
  select display_order into old_order from public.photos where id = photo_id;
  if old_order is null or old_order = new_order then return; end if;

  if new_order < old_order then
    update public.photos
      set display_order = display_order + 1
      where display_order >= new_order and display_order < old_order and id != photo_id;
  else
    update public.photos
      set display_order = display_order - 1
      where display_order > old_order and display_order <= new_order and id != photo_id;
  end if;

  update public.photos set display_order = new_order where id = photo_id;
end;
$$;

revoke execute on function public.reorder_photo(uuid, integer) from public, anon, authenticated;
grant execute on function public.reorder_photo(uuid, integer) to service_role;

insert into storage.buckets (id, name, public) values
  ('assets','assets',true), ('docs','docs',true), ('photos','photos',true),
  ('projects','projects',true), ('guitar-tabs','guitar-tabs',false);

create policy "Public read photos" on storage.objects for select using (bucket_id = 'photos');
create policy "Auth read guitar-tabs" on storage.objects for select to authenticated
  using (bucket_id = 'guitar-tabs' and (select auth.uid()) is not null);
-- File and project image writes go through the server. No direct authenticated write grants.
