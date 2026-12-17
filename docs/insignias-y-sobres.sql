-- Pega TODO en Supabase > SQL Editor > Run. Se puede ejecutar más de una vez.

-- 1) Sobres de tarjetas
drop function if exists public.fnsn_open_character_pack();
create function public.fnsn_open_character_pack()
returns table(name text, rarity text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c public.fnsn_character_cards%rowtype;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  -- sorteo con peso según la rareza
  select * into c from public.fnsn_character_cards k
  order by -ln(1 - random()) / (case k.rarity when 'comun' then 50 when 'especial' then 28
    when 'raro' then 14 when 'epico' then 6 else 2 end) limit 1;
  if c.id is null then raise exception 'El catálogo está vacío'; end if;
  update public.fnsn_user_cards u set copies = coalesce(u.copies,0) + 1
    where u.user_id = auth.uid() and u.card_id = c.id;
  if not found then
    insert into public.fnsn_user_cards(user_id, card_id, copies) values (auth.uid(), c.id, 1);
  end if;
  return query select c.name::text, c.rarity::text;
end $$;
revoke all on function public.fnsn_open_character_pack() from public, anon;
grant execute on function public.fnsn_open_character_pack() to authenticated;

-- 2) Insignias de evento
create table if not exists public.fnsn_event_badges(
  key text primary key, name text not null, description text, image_path text not null);
create table if not exists public.fnsn_user_event_badges(
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null references public.fnsn_event_badges(key),
  awarded_by uuid, awarded_at timestamptz not null default now(),
  primary key(user_id, badge_key));
alter table public.fnsn_event_badges enable row level security;
alter table public.fnsn_user_event_badges enable row level security;
drop policy if exists ver_insignias on public.fnsn_event_badges;
create policy ver_insignias on public.fnsn_event_badges for select using (true);
drop policy if exists ver_entregas on public.fnsn_user_event_badges;
create policy ver_entregas on public.fnsn_user_event_badges for select using (true);
grant select on public.fnsn_event_badges, public.fnsn_user_event_badges to anon, authenticated;

insert into public.fnsn_event_badges values
 ('chocolatada_2026','Chocolatada 2026','Estuviste en la chocolatada navideña del colegio.','logos/insignia-chocolatada-2026.png')
on conflict (key) do nothing;

-- Solo un admin puede entregar (no hay permiso de insertar directo)
create or replace function public.fnsn_award_event_badge(p_user uuid, p_badge text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise exception 'Solo administración puede entregar insignias';
  end if;
  insert into public.fnsn_user_event_badges(user_id, badge_key, awarded_by)
  values (p_user, p_badge, auth.uid()) on conflict do nothing;
  return case when found then 'entregada' else 'repetida' end;
end $$;
revoke all on function public.fnsn_award_event_badge(uuid, text) from public, anon;
grant execute on function public.fnsn_award_event_badge(uuid, text) to authenticated;

notify pgrst, 'reload schema';
