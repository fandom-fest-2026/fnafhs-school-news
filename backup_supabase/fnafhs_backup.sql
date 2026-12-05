--
-- PostgreSQL database dump
--

\restrict mraTqSGWb3lGWIjmmfnwp8fIbB5MmXRTXW4l43Q57eSPENZHPSXI2yRQHTlheCV

-- Dumped from database version 17.12
-- Dumped by pg_dump version 19.0

-- Started on 2026-12-04 21:10:28

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 13 (class 2615 OID 2200)
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- TOC entry 4184 (class 0 OID 0)
-- Dependencies: 13
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- TOC entry 486 (class 1255 OID 17877)
-- Name: bands_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bands_guard() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if new.max_members < (select count(*) from public.band_members where band_id = new.id) then
    raise exception 'El máximo de integrantes no puede ser menor que los que ya tiene el grupo.';
  end if;
  return new;
end;
$$;


--
-- TOC entry 495 (class 1255 OID 18220)
-- Name: cast_team_vote(text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cast_team_vote(p_team text, p_candidate_id uuid DEFAULT NULL::uuid, p_action text DEFAULT 'vote'::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := auth.uid();
  v_election public.team_elections%rowtype;
  v_now timestamptz := clock_timestamp();
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para votar.';
  end if;
  if p_action not in ('vote','clear') then
    raise exception 'Acción de voto no válida.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and (p.team = p_team or p.team2 = p_team)
  ) then
    raise exception 'Solo los integrantes del equipo pueden votar.';
  end if;

  -- Serializa los primeros votos y evita crear dos elecciones simultáneas.
  perform pg_advisory_xact_lock(hashtext('team-election:' || p_team));

  select * into v_election
  from public.team_elections e
  where e.team = p_team and e.status in ('pending','open')
  order by e.created_at desc
  limit 1
  for update;

  if not found then
    insert into public.team_elections(team, status)
    values (p_team, 'pending')
    returning * into v_election;
  end if;

  if v_election.status = 'pending' then
    update public.team_elections
    set status = 'open', started_at = v_now,
        ends_at = v_now + interval '24 hours'
    where id = v_election.id
    returning * into v_election;
  elsif v_now >= v_election.ends_at then
    raise exception 'La votación de este equipo ya cerró.';
  end if;

  if p_action = 'clear' then
    delete from public.team_votes
    where election_id = v_election.id and voter_id = v_uid;
  else
    if p_candidate_id is null then
      raise exception 'Selecciona a un integrante para votar.';
    end if;
    if not exists (
      select 1 from public.profiles p
      where p.id = p_candidate_id and (p.team = p_team or p.team2 = p_team)
    ) then
      raise exception 'La persona elegida ya no pertenece a este equipo.';
    end if;
    insert into public.team_votes(election_id, voter_id, candidate_id, team, created_at)
    values (v_election.id, v_uid, p_candidate_id, p_team, v_now)
    on conflict (election_id, voter_id)
    do update set candidate_id = excluded.candidate_id;
  end if;

  return jsonb_build_object('election_id', v_election.id, 'ends_at', v_election.ends_at);
end;
$$;


--
-- TOC entry 485 (class 1255 OID 17827)
-- Name: clear_votes_on_team_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.clear_votes_on_team_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.team is distinct from old.team then
    delete from public.team_votes
    where voter_id = new.id or candidate_id = new.id;
  end if;
  return new;
end;
$$;


--
-- TOC entry 487 (class 1255 OID 17879)
-- Name: create_band(text, text, text, text, text, text[], boolean, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_band(p_name text, p_description text, p_genre text, p_avatar_url text, p_social_url text, p_seeking text[], p_is_open boolean, p_max integer, p_instrument text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  new_id uuid;
begin
  if uid is null then
    raise exception 'Inicia sesión para crear un grupo.';
  end if;
  if exists (select 1 from public.band_members where user_id = uid) then
    raise exception 'Ya perteneces a un grupo. Sal de él para poder crear otro.';
  end if;
  if char_length(trim(coalesce(p_name,''))) < 3 then
    raise exception 'El nombre del grupo debe tener al menos 3 caracteres.';
  end if;
  if char_length(trim(coalesce(p_instrument,''))) = 0 then
    raise exception 'Elige tu rol en el grupo.';
  end if;

  insert into public.bands (leader_id, name, description, genre, avatar_url, social_url, seeking, is_open, max_members)
  values (
    uid,
    trim(p_name),
    nullif(trim(coalesce(p_description,'')), ''),
    nullif(trim(coalesce(p_genre,'')), ''),
    nullif(trim(coalesce(p_avatar_url,'')), ''),
    nullif(trim(coalesce(p_social_url,'')), ''),
    coalesce(p_seeking, '{}'),
    coalesce(p_is_open, true),
    coalesce(p_max, 8)
  )
  returning id into new_id;

  insert into public.band_members (user_id, band_id, instrument)
  values (uid, new_id, trim(p_instrument));

  return new_id;
end;
$$;


--
-- TOC entry 501 (class 1255 OID 18306)
-- Name: fnafhs_assign_department_member(text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_assign_department_member(p_department_slug text, p_user_id uuid, p_role text DEFAULT 'member'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare v_department public.departments%rowtype; v_id uuid; v_allowed boolean;
begin
  if not public.fnafhs_is_admin() then raise exception 'Solo un administrador puede designar integrantes.'; end if;
  select * into v_department from public.departments where slug=p_department_slug;
  if not found then raise exception 'Departamento no encontrado.'; end if;
  v_allowed := case v_department.slug
    when 'consejo-estudiantil' then p_role in ('president','vice_president','council_member')
    when 'equipo-computacion' then p_role in ('programmer','designer','qa_tester','technician','member')
    when 'equipo-arte' then p_role in ('art_coordinator','artist','designer','editorial_reviewer','member')
    else p_role in ('president','vice_president','secretary','treasurer','coach','captain','member','coordinator','participant')
  end;
  if not v_allowed then raise exception 'Cargo no permitido para este departamento.'; end if;
  insert into public.department_members(department_id,user_id,role,status,appointed_by,joined_at,updated_at)
  values(v_department.id,p_user_id,p_role,'active',auth.uid(),now(),now())
  on conflict(department_id,user_id) do update set role=excluded.role,status='active',appointed_by=auth.uid(),joined_at=coalesce(department_members.joined_at,now()),updated_at=now()
  returning id into v_id;
  return v_id;
end;
$$;


--
-- TOC entry 500 (class 1255 OID 18305)
-- Name: fnafhs_can_manage_department(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_can_manage_department(p_department uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
  select public.fnafhs_is_admin() or public.fnafhs_department_role(p_department,array['president','vice_president']);
$$;


--
-- TOC entry 505 (class 1255 OID 18462)
-- Name: fnafhs_close_department_election(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_close_department_election(p_election_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare v_department uuid; v_winner uuid;
begin
  select department_id into v_department from public.department_elections where id=p_election_id and status='open' for update;
  if not found then raise exception 'Eleccion no abierta.'; end if;
  if not public.fnafhs_can_manage_department(v_department) then raise exception 'No tienes permiso para cerrar esta eleccion.'; end if;
  if now() < (select ends_at from public.department_elections where id=p_election_id) then raise exception 'La votacion aun no ha terminado.'; end if;
  select candidate_id into v_winner from public.department_votes where election_id=p_election_id
    group by candidate_id order by count(*) desc,candidate_id asc limit 1;
  update public.department_elections set status='closed',winner_id=v_winner,closed_at=now() where id=p_election_id;
  if v_winner is not null then
    update public.department_members set role='member',updated_at=now()
      where department_id=v_department and role='president' and user_id<>v_winner and status='active';
    update public.department_members set role='president',updated_at=now()
      where department_id=v_department and user_id=v_winner and status='active';
  end if;
  return v_winner;
end;
$$;


--
-- TOC entry 499 (class 1255 OID 18304)
-- Name: fnafhs_department_role(uuid, text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_department_role(p_department uuid, p_roles text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
  select exists (select 1 from public.department_members m
    where m.department_id=p_department and m.user_id=auth.uid()
      and m.status='active' and m.role=any(p_roles));
$$;


--
-- TOC entry 511 (class 1255 OID 18498)
-- Name: fnafhs_dept_can_view(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_dept_can_view(p_department_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.departments d
    where d.id = p_department_id
      and (d.slug not in ('consejo-estudiantil','equipo-computacion','equipo-arte')
           or public.fnafhs_dept_is_admin()
           or public.fnafhs_dept_is_member(d.id))
  );
$$;


--
-- TOC entry 509 (class 1255 OID 18496)
-- Name: fnafhs_dept_is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_dept_is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;


--
-- TOC entry 510 (class 1255 OID 18497)
-- Name: fnafhs_dept_is_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_dept_is_member(p_department_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.department_members m
                 where m.department_id = p_department_id and m.user_id = auth.uid() and m.status = 'active');
$$;


--
-- TOC entry 497 (class 1255 OID 18302)
-- Name: fnafhs_is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
  select exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')
      or auth.uid() = '56eed30d-24de-41e5-af65-093b9512b1f7'::uuid;
$$;


--
-- TOC entry 498 (class 1255 OID 18303)
-- Name: fnafhs_is_department_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_is_department_member(p_department uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
  select exists (select 1 from public.department_members m
    where m.department_id=p_department and m.user_id=auth.uid() and m.status='active');
$$;


--
-- TOC entry 504 (class 1255 OID 18461)
-- Name: fnafhs_open_department_election(uuid, timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_open_department_election(p_election_id uuid, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare v_department uuid;
begin
  if p_starts_at is null or p_ends_at is null or p_ends_at<=p_starts_at then raise exception 'Fechas de eleccion invalidas.'; end if;
  select department_id into v_department from public.department_elections where id=p_election_id and status='pending' for update;
  if not found then raise exception 'Eleccion no disponible para abrir.'; end if;
  if not public.fnafhs_can_manage_department(v_department) then raise exception 'No tienes permiso para abrir esta eleccion.'; end if;
  if not exists(select 1 from public.department_candidates where election_id=p_election_id) then raise exception 'Agrega al menos un candidato.'; end if;
  update public.department_elections set status='open',started_at=p_starts_at,ends_at=p_ends_at where id=p_election_id;
end;
$$;


--
-- TOC entry 507 (class 1255 OID 18489)
-- Name: fnafhs_remove_department_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_remove_department_member(p_member_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
begin

  if not public.fnafhs_is_admin() then
    raise exception 'Solo un administrador puede retirar integrantes.';
  end if;

  update public.department_members
  set
    status = 'left',
    updated_at = now()
  where id = p_member_id
    and status = 'active';

  if not found then
    raise exception 'Integrante activo no encontrado.';
  end if;

end;
$$;


--
-- TOC entry 503 (class 1255 OID 18308)
-- Name: fnafhs_request_department_membership(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_request_department_membership(p_department_slug text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare v_department public.departments%rowtype; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesion.'; end if;
  select * into v_department from public.departments where slug=p_department_slug;
  if not found then raise exception 'Departamento no encontrado.'; end if;
  if v_department.join_mode='admin_only' then raise exception 'Este departamento solo admite designaciones del administrador.'; end if;
  if exists(select 1 from public.department_members where department_id=v_department.id and user_id=auth.uid() and status='active') then
    raise exception 'Ya eres integrante de este departamento.';
  end if;
  insert into public.department_members(department_id,user_id,role,status,updated_at)
  values(v_department.id,auth.uid(),'member','pending',now())
  on conflict(department_id,user_id) do update set role='member',status='pending',appointed_by=null,updated_at=now()
  where public.department_members.status in ('rejected','left')
  returning id into v_id;
  if v_id is null then raise exception 'Ya existe una solicitud pendiente.'; end if;
  return v_id;
end;
$$;


--
-- TOC entry 508 (class 1255 OID 18491)
-- Name: fnafhs_review_article_editorial(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_review_article_editorial(p_article_id uuid, p_decision text, p_note text DEFAULT ''::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare
  v_status text;
begin

  if p_decision not in (
    'approved',
    'rejected',
    'changes_requested'
  ) then
    raise exception 'Dictamen editorial no válido.';
  end if;

  if not (
    public.fnafhs_is_admin()
    or public.fnafhs_department_role(
      (
        select d.id
        from public.departments as d
        where d.slug = 'equipo-arte'
      ),
      array['art_coordinator', 'editorial_reviewer']
    )
  ) then
    raise exception 'Solo el Equipo de Arte autorizado puede revisar el periódico.';
  end if;

  select a.status
  into v_status
  from public.articles as a
  where a.id = p_article_id
  for update;

  if not found then
    raise exception 'Artículo no encontrado.';
  end if;

  insert into public.article_editorial_reviews (
    article_id,
    reviewer_id,
    decision,
    note
  )
  values (
    p_article_id,
    auth.uid(),
    p_decision,
    left(coalesce(p_note, ''), 1000)
  );

  if p_decision = 'approved' then

    update public.articles
    set status = 'published'
    where id = p_article_id;

  elsif p_decision = 'rejected' then

    update public.articles
    set status = 'rejected'
    where id = p_article_id;

  end if;

end;
$$;


--
-- TOC entry 506 (class 1255 OID 18488)
-- Name: fnafhs_review_department_content(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_review_department_content(p_content_id uuid, p_decision text, p_note text DEFAULT ''::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare
  v_content public.department_content%rowtype;
begin

  if p_decision not in (
    'approved',
    'rejected',
    'published',
    'archived'
  ) then
    raise exception 'Decisión de revisión no válida.';
  end if;

  select *
  into v_content
  from public.department_content
  where id = p_content_id
  for update;

  if not found then
    raise exception 'Publicación no encontrada.';
  end if;

  if not (
    public.fnafhs_is_admin()

    or public.fnafhs_can_manage_department(
      v_content.department_id
    )

    or (
      exists (
        select 1
        from public.departments as d
        where d.id = v_content.department_id
          and d.slug = 'equipo-arte'
      )
      and public.fnafhs_department_role(
        v_content.department_id,
        array['art_coordinator', 'editorial_reviewer']
      )
    )
  ) then
    raise exception 'No tienes permiso para revisar esta publicación.';
  end if;

  update public.department_content
  set
    status = p_decision,
    reviewer_id = auth.uid(),
    review_note = left(coalesce(p_note, ''), 1000),
    reviewed_at = now(),
    published_at = case
      when p_decision = 'published' then now()
      else published_at
    end,
    updated_at = now()
  where id = p_content_id;

end;
$$;


--
-- TOC entry 502 (class 1255 OID 18307)
-- Name: fnafhs_review_department_member(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fnafhs_review_department_member(p_member_id uuid, p_approve boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
declare v_member public.department_members%rowtype; v_mode text;
begin
  select m.* into v_member from public.department_members m where m.id=p_member_id;
  if not found then raise exception 'Solicitud no encontrada.'; end if;
  select join_mode into v_mode from public.departments where id=v_member.department_id;
  if v_mode='admin_only' then raise exception 'Este departamento solo admite designaciones administrativas.'; end if;
  if not (public.fnafhs_is_admin() or public.fnafhs_can_manage_department(v_member.department_id)) then
    raise exception 'No tienes permiso para revisar solicitudes.';
  end if;
  update public.department_members set status=case when p_approve then 'active' else 'rejected' end,
    joined_at=case when p_approve then now() else joined_at end,updated_at=now()
    where id=p_member_id and status='pending';
end;
$$;


--
-- TOC entry 484 (class 1255 OID 17712)
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
    insert into public.profiles (id, username)
    values (
        new.id,
        coalesce(
            nullif(new.raw_user_meta_data ->> 'username', ''),
            'estudiante_' || substr(new.id::text, 1, 8)
        )
    );

    return new;
end;
$$;


--
-- TOC entry 496 (class 1255 OID 18221)
-- Name: handle_team_representative_departure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_team_representative_departure() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_team text;
  v_election public.team_elections%rowtype;
  v_winner uuid;
begin
  foreach v_team in array array[old.team, old.team2] loop
    if v_team is null or v_team = '' then continue; end if;
    if (new.team = v_team or new.team2 = v_team) then continue; end if;

    select * into v_election
    from public.team_elections e
    where e.team = v_team
      and e.status in ('open','closed')
      and e.ends_at <= now()
    order by e.created_at desc
    limit 1
    for update;

    if not found then continue; end if;

    -- Recalcular el ganador con la composición anterior del equipo (OLD todavía es válido).
    select v.candidate_id into v_winner
    from public.team_votes v
    join public.profiles p on p.id = v.candidate_id
    where v.election_id = v_election.id
      and (p.id <> old.id or p.team = v_team or p.team2 = v_team)
    group by v.candidate_id
    order by count(*) desc, min(v.created_at) asc, v.candidate_id
    limit 1;

    if v_winner = old.id then
      update public.team_elections
      set status = 'superseded', winner_id = old.id, closed_at = coalesce(closed_at, ends_at)
      where id = v_election.id;
      insert into public.team_elections(team, status)
      values (v_team, 'pending')
      on conflict (team) where status in ('pending','open') do nothing;
    else
      update public.team_elections
      set status = 'closed', winner_id = v_winner, closed_at = coalesce(closed_at, ends_at)
      where id = v_election.id;
    end if;
  end loop;
  return new;
end;
$$;


--
-- TOC entry 488 (class 1255 OID 17880)
-- Name: join_band(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.join_band(p_band_id uuid, p_instrument text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  b public.bands;
begin
  if uid is null then
    raise exception 'Inicia sesión para unirte a un grupo.';
  end if;
  if exists (select 1 from public.band_members where user_id = uid) then
    raise exception 'Ya perteneces a un grupo. Sal de él para unirte a otro.';
  end if;
  if char_length(trim(coalesce(p_instrument,''))) = 0 then
    raise exception 'Elige tu rol en el grupo.';
  end if;

  select * into b from public.bands where id = p_band_id for update;
  if not found then
    raise exception 'Ese grupo ya no existe.';
  end if;
  if not b.is_open then
    raise exception 'Este grupo no está reclutando integrantes.';
  end if;
  if (select count(*) from public.band_members where band_id = b.id) >= b.max_members then
    raise exception 'Este grupo ya está completo.';
  end if;

  insert into public.band_members (user_id, band_id, instrument)
  values (uid, b.id, trim(p_instrument));
end;
$$;


--
-- TOC entry 491 (class 1255 OID 17883)
-- Name: kick_member(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.kick_member(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  b public.bands;
begin
  select * into b from public.bands where leader_id = uid;
  if not found then
    raise exception 'Solo el líder puede expulsar integrantes.';
  end if;
  if p_user_id = uid then
    raise exception 'No puedes expulsarte a ti mismo. Usa "Salir del grupo".';
  end if;
  delete from public.band_members where user_id = p_user_id and band_id = b.id;
  if not found then
    raise exception 'Esa persona no está en tu grupo.';
  end if;
end;
$$;


--
-- TOC entry 489 (class 1255 OID 17881)
-- Name: leave_band(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.leave_band() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  m public.band_members;
  b public.bands;
  nxt uuid;
begin
  if uid is null then
    raise exception 'Inicia sesión.';
  end if;
  select * into m from public.band_members where user_id = uid;
  if not found then
    raise exception 'No perteneces a ningún grupo.';
  end if;

  select * into b from public.bands where id = m.band_id for update;

  if b.leader_id = uid then
    select user_id into nxt
      from public.band_members
     where band_id = b.id and user_id <> uid
     order by joined_at asc
     limit 1;

    if nxt is null then
      delete from public.bands where id = b.id;   -- borra también al integrante (cascade)
      return 'disbanded';
    end if;

    update public.bands set leader_id = nxt where id = b.id;
    delete from public.band_members where user_id = uid;
    return 'transferred';
  end if;

  delete from public.band_members where user_id = uid;
  return 'left';
end;
$$;


--
-- TOC entry 493 (class 1255 OID 17917)
-- Name: respond_band_join_request(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.respond_band_join_request(p_request_id uuid, p_accept boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  req public.band_join_requests%rowtype;
  b public.bands%rowtype;
  member_count integer;
begin
  select * into req from public.band_join_requests where id=p_request_id for update;
  if not found then raise exception 'La solicitud ya no existe.'; end if;
  select * into b from public.bands where id=req.band_id for update;
  if b.leader_id <> auth.uid() then raise exception 'Solo el líder puede responder esta solicitud.'; end if;
  if req.status <> 'pending' then raise exception 'Esta solicitud ya fue respondida.'; end if;

  if p_accept then
    if not b.is_open then raise exception 'La banda ya no está reclutando integrantes.'; end if;
    if exists(select 1 from public.band_members where user_id=req.user_id) then
      raise exception 'Este usuario ya pertenece a una banda.';
    end if;
    select count(*) into member_count from public.band_members where band_id=req.band_id;
    if member_count >= b.max_members then raise exception 'La banda ya está completa.'; end if;
    insert into public.band_members(band_id,user_id,instrument)
      values(req.band_id,req.user_id,req.instrument);
    update public.band_join_requests set status='accepted',responded_at=now() where id=p_request_id;
  else
    update public.band_join_requests set status='rejected',responded_at=now() where id=p_request_id;
  end if;
end;
$$;


--
-- TOC entry 490 (class 1255 OID 17882)
-- Name: set_instrument(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_instrument(p_instrument text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Inicia sesión.';
  end if;
  if char_length(trim(coalesce(p_instrument,''))) = 0 then
    raise exception 'Elige un rol.';
  end if;
  update public.band_members set instrument = trim(p_instrument) where user_id = uid;
  if not found then
    raise exception 'No perteneces a ningún grupo.';
  end if;
end;
$$;


--
-- TOC entry 494 (class 1255 OID 18131)
-- Name: team_votes_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_votes_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  t text;
  started timestamptz;
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;

  t := case when tg_op = 'DELETE' then old.team else new.team end;
  select min(created_at) into started from public.team_votes where team = t;

  if started is not null and now() >= started + interval '24 hours' then
    raise exception 'La votación de este equipo ya cerró (duró 24 horas).';
  end if;

  if tg_op = 'INSERT' then
    new.created_at := now();
    return new;
  elsif tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.team       := old.team;
    new.voter_id   := old.voter_id;
    return new;
  end if;
  return old;
end $$;


--
-- TOC entry 492 (class 1255 OID 17884)
-- Name: transfer_leadership(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.transfer_leadership(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid uuid := auth.uid();
  b public.bands;
begin
  select * into b from public.bands where leader_id = uid for update;
  if not found then
    raise exception 'Solo el líder puede ceder el liderazgo.';
  end if;
  if p_user_id = uid then
    raise exception 'Ya eres el líder.';
  end if;
  if not exists (select 1 from public.band_members where user_id = p_user_id and band_id = b.id) then
    raise exception 'Esa persona no está en tu grupo.';
  end if;
  update public.bands set leader_id = p_user_id where id = b.id;
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 361 (class 1259 OID 18426)
-- Name: article_editorial_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.article_editorial_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    decision text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT article_editorial_reviews_decision_check CHECK ((decision = ANY (ARRAY['approved'::text, 'rejected'::text, 'changes_requested'::text])))
);


--
-- TOC entry 339 (class 1259 OID 17673)
-- Name: articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    author_id uuid,
    title text NOT NULL,
    subtitle text,
    content text NOT NULL,
    image_url text,
    category text DEFAULT 'noticia'::text NOT NULL,
    day_of_week text NOT NULL,
    edition_date date DEFAULT CURRENT_DATE NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    video_url text,
    CONSTRAINT articles_day_of_week_check CHECK ((day_of_week = ANY (ARRAY['lunes'::text, 'martes'::text, 'miercoles'::text, 'jueves'::text, 'viernes'::text, 'sabado'::text, 'domingo'::text]))),
    CONSTRAINT articles_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'published'::text, 'rejected'::text])))
);


--
-- TOC entry 351 (class 1259 OID 18078)
-- Name: articles_feed; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.articles_feed WITH (security_invoker='on') AS
 SELECT id,
    title,
    subtitle,
    "left"(COALESCE(NULLIF(subtitle, ''::text), content), 155) AS excerpt,
    image_url,
    video_url,
    category,
    day_of_week,
    edition_date,
    created_at,
    author_id,
    status
   FROM public.articles;


--
-- TOC entry 344 (class 1259 OID 17892)
-- Name: band_join_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.band_join_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    band_id uuid NOT NULL,
    user_id uuid NOT NULL,
    instrument text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    responded_at timestamp with time zone,
    CONSTRAINT band_join_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text])))
);


--
-- TOC entry 343 (class 1259 OID 17853)
-- Name: band_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.band_members (
    user_id uuid NOT NULL,
    band_id uuid NOT NULL,
    instrument text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT band_members_instrument_check CHECK (((char_length(instrument) >= 1) AND (char_length(instrument) <= 40)))
);


--
-- TOC entry 342 (class 1259 OID 17829)
-- Name: bands; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bands (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    leader_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    genre text,
    avatar_url text,
    social_url text,
    seeking text[] DEFAULT '{}'::text[] NOT NULL,
    is_open boolean DEFAULT true NOT NULL,
    max_members integer DEFAULT 8 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT bands_description_check CHECK (((description IS NULL) OR (char_length(description) <= 600))),
    CONSTRAINT bands_genre_check CHECK (((genre IS NULL) OR (char_length(genre) <= 40))),
    CONSTRAINT bands_max_members_check CHECK (((max_members >= 2) AND (max_members <= 12))),
    CONSTRAINT bands_name_check CHECK (((char_length(name) >= 3) AND (char_length(name) <= 40))),
    CONSTRAINT bands_social_url_check CHECK (((social_url IS NULL) OR (char_length(social_url) <= 300)))
);


--
-- TOC entry 346 (class 1259 OID 17947)
-- Name: comment_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment_reactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    comment_id uuid NOT NULL,
    user_id uuid NOT NULL,
    reaction text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT comment_reactions_reaction_check CHECK ((reaction = ANY (ARRAY['like'::text, 'dislike'::text])))
);


--
-- TOC entry 345 (class 1259 OID 17918)
-- Name: comment_replies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    comment_id uuid NOT NULL,
    author_id uuid NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT comment_replies_content_check CHECK (((char_length(content) >= 1) AND (char_length(content) <= 1000)))
);


--
-- TOC entry 340 (class 1259 OID 17693)
-- Name: comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    author_id uuid,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- TOC entry 359 (class 1259 OID 18369)
-- Name: department_candidates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_candidates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    election_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    statement text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- TOC entry 357 (class 1259 OID 18309)
-- Name: department_content; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_content (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    department_id uuid NOT NULL,
    author_id uuid NOT NULL,
    content_type text NOT NULL,
    title text NOT NULL,
    body text DEFAULT ''::text NOT NULL,
    media_url text,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewer_id uuid,
    review_note text,
    reviewed_at timestamp with time zone,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT department_content_content_type_check CHECK ((content_type = ANY (ARRAY['proposal'::text, 'project'::text, 'workshop'::text, 'contest'::text, 'announcement'::text, 'website_update'::text, 'science_project'::text, 'experiment'::text, 'sports_event'::text, 'match_result'::text, 'literary_work'::text, 'book_review'::text, 'poem'::text, 'theater_play'::text, 'audition'::text, 'exhibition'::text, 'resource'::text, 'tutorial'::text]))),
    CONSTRAINT department_content_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending'::text, 'approved'::text, 'rejected'::text, 'published'::text, 'archived'::text])))
);


--
-- TOC entry 358 (class 1259 OID 18340)
-- Name: department_elections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_elections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    department_id uuid NOT NULL,
    title text DEFAULT 'Eleccion de presidencia'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    started_at timestamp with time zone,
    ends_at timestamp with time zone,
    winner_id uuid,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    CONSTRAINT department_elections_check CHECK ((((status = 'pending'::text) AND (started_at IS NULL) AND (ends_at IS NULL)) OR ((status <> 'pending'::text) AND (started_at IS NOT NULL) AND (ends_at IS NOT NULL) AND (ends_at > started_at)))),
    CONSTRAINT department_elections_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'open'::text, 'closed'::text, 'superseded'::text])))
);


--
-- TOC entry 356 (class 1259 OID 18270)
-- Name: department_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    department_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    appointed_by uuid,
    joined_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT department_members_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'rejected'::text, 'left'::text])))
);


--
-- TOC entry 360 (class 1259 OID 18391)
-- Name: department_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.department_votes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    election_id uuid NOT NULL,
    department_id uuid NOT NULL,
    voter_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- TOC entry 355 (class 1259 OID 18257)
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    join_mode text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT departments_join_mode_check CHECK ((join_mode = ANY (ARRAY['admin_only'::text, 'request'::text])))
);


--
-- TOC entry 338 (class 1259 OID 17656)
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    username text NOT NULL,
    character_name text,
    avatar_url text,
    bio text,
    role text DEFAULT 'student'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    store_url text,
    social_url text,
    website_url text,
    team text,
    team2 text,
    CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['student'::text, 'admin'::text]))),
    CONSTRAINT profiles_teams_differ CHECK (((team2 IS NULL) OR ((team IS NOT NULL) AND (team2 <> team))))
);


--
-- TOC entry 353 (class 1259 OID 18193)
-- Name: team_elections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_elections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    started_at timestamp with time zone,
    ends_at timestamp with time zone,
    winner_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    CONSTRAINT team_elections_dates_check CHECK ((((status = 'pending'::text) AND (started_at IS NULL) AND (ends_at IS NULL)) OR ((status <> 'pending'::text) AND (started_at IS NOT NULL) AND (ends_at IS NOT NULL)))),
    CONSTRAINT team_elections_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'open'::text, 'closed'::text, 'superseded'::text])))
);


--
-- TOC entry 341 (class 1259 OID 17805)
-- Name: team_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_votes (
    voter_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    team text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    election_id uuid NOT NULL
);


--
-- TOC entry 4178 (class 0 OID 18426)
-- Dependencies: 361
-- Data for Name: article_editorial_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.article_editorial_reviews (id, article_id, reviewer_id, decision, note, created_at) FROM stdin;
\.


--
-- TOC entry 4163 (class 0 OID 17673)
-- Dependencies: 339
-- Data for Name: articles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.articles (id, author_id, title, subtitle, content, image_url, category, day_of_week, edition_date, status, created_at, video_url) FROM stdin;
a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	a41fded6-adb4-4c2b-9188-6bf50e96dd23	Bon x Guitarra	Jaja rianse	Probando la pagina xd	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/a41fded6-adb4-4c2b-9188-6bf50e96dd23/ed832154-2b93-4ece-a13a-aef5b1cf68e7.jpg	ship	martes	2026-12-01	published	2026-12-01 15:13:10.886053+00	\N
fa75da19-97e0-47d4-8486-59947cb6d0dd	8f180c50-da4b-49ff-9675-26cf285f6928	¡¿DEUZ REFORMADO?!	Lider de los Nightmare fue visto comiendo pudin en la cafeteria con " nuevos amigos"	AMPAY‼️Se le vio a Deuz, lider de los Nightmare convivir con tres randoms, el grupo en cuestión está inscrito en el evento de primavera bajo el nombre "True Colors". Se cree que el gran Deuz podría estar ablandándose un poco, rumores dicen haberlo visto también durante el Campamento Amadeus en compañia del nuevo estudiante de intercambio, Loon. ¿Será un truco o realmente los Nightmare están en un proceso de... cambio?	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/8f180c50-da4b-49ff-9675-26cf285f6928/f2907f45-5269-47e4-a9d8-12fa2ed737f6.png	noticia	martes	2026-11-30	published	2026-12-01 15:14:02.720063+00	\N
90dc80e6-0d78-4109-b158-d690184a34bc	8f180c50-da4b-49ff-9675-26cf285f6928	ACOSADOR ‼️ Tengan cuidado con este tipo 🔥	Este sujeto ha cometido los peores actos que se han podido presenciar en el HS	Se le ha visto al estudiante: Khrys Kakhá \nACOSAR al estudiante: Bonifacio Andrade (Bonnie para los cuates) perteneciente a la banda "Los animatrónicos", esto tiene que parar, no podemos seguir avalando este tipo de comportamientos en una institución como el HS  ‼️	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/8f180c50-da4b-49ff-9675-26cf285f6928/7c776033-a5e9-4297-955e-4e93d77ec1ea.jpeg	noticia	martes	2026-12-01	published	2026-12-02 03:57:23.775932+00	\N
cd3a2aef-8445-45ec-80c5-a1b578592a43	f06dd3a8-adea-4455-b296-0a7d39c99053	hola amiwos	grupo pro lgtb pq soy gay y busco novio hs	ti ti timo timo kimino timothy	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f06dd3a8-adea-4455-b296-0a7d39c99053/a6013ac0-eff4-4222-9182-c9689bde4b29.png	noticia	lunes	2026-12-01	published	2026-12-02 04:03:18.17918+00	\N
46e58aa0-0920-44c4-b317-155cb589236a	f06dd3a8-adea-4455-b296-0a7d39c99053	busco rival (busco rival enemies to lovers)	hol	prohibido decir que mejor busque laburo >,Mv	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f06dd3a8-adea-4455-b296-0a7d39c99053/ff6186ca-5482-4635-bdb0-73b0370cc523.jpg	noticia	lunes	2026-12-01	published	2026-12-02 04:16:59.387707+00	\N
836124e4-4af6-42a1-a784-30a343b45a03	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	ESCANDALO EN LA HS	Parece que se acabó el romance	Luego de semanas vistos juntos, sin explicación dejaron de aparecer por el campus de la HS, ahora solo están con sus respectivas bandas 🫢\nFuentes anónimas nos hicieron llegar esta fotografía que muestra estos hechos impactantes y desoladores, ¿Qué creen que sucedió? ¿Estuvieron saliendo en primer lugar? ¿Porqué las hojitas son las reales víctimas? ¿GUITARRA?\n\nDejen sus teorías y rumores🗣️	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336/e37bc0d3-abcc-4d73-b741-0c4d0101d640.jpg	rumor	martes	2026-12-01	published	2026-12-02 04:21:30.750696+00	\N
b351fb10-7abd-4fb0-8c94-afd9abd0bbb3	66ecacdf-272e-4a4a-b0d4-d24f9f240fed	QUÉ SUCEDIÓ EN FANDOMFEST???	Tras la desaparición del peliazul, se sospecha del asesino que dejó el pudin envenenado en la mesa	Un pudín, \nun peliazul,\nun asesino \ny 533 estudiantes alterados. \nNadie vió la escena del crimen, solo se sabe que el pudin contenía 67 tipos de venenos y una servilleta con la que se limpió la boca que decía 'Fue...' \n\nLike para la siguiente parte 2.	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/66ecacdf-272e-4a4a-b0d4-d24f9f240fed/9dfd22d2-78b6-493f-9152-35ddad719883.jpg	rumor	martes	2026-12-01	published	2026-12-02 04:29:03.503699+00	\N
01b06e09-fca8-4e8c-a57e-ad1b62f0e343	c89e903b-ba66-42d9-8a3d-3738e1ee395d	DEFENSA CONTRA MI FUNA  😭😭	Me están funando!! y ni siquiera sé pq 😭😭😭😭🐹👻🥺	Oigan m están funando, nadie m avisó 😭😭😭 Recién regreso del HS pq no tengo datos en mi samsumg y veo la PUBLICACIÓN EN EL FORO ESTUDIANTIL 😭😭😭😭 Yo no hice nada de los comentarios, NO LES CREAN\n(No siquiera me despego de mi banda ni para el recreo 🥺🥺😭😭😭😭😪😪😔😔😔😞)	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/c89e903b-ba66-42d9-8a3d-3738e1ee395d/27651a87-7cb6-4131-9917-6e53256013e6.png	noticia	miercoles	2026-12-02	published	2026-12-02 05:00:06.855104+00	\N
8daac340-6bc2-4cf5-ad8e-aae4f44e6231	43265016-50f9-4e18-8d02-47edf84508b8	ÚLTIMO MINUTO: SALCHICHAS II ES EL CANDIDATO FAVORITO	Según reportes 100% verídicos Salchichas II sería el candidato preferido para ser ganador de el certamen de Mejor mascota estudiantil.	A pocos días del Certamen interescolar de mascotas estudiantiles, para sorpresa de nadie Salchichas II ha sido líder de las encuestas.\nPreguntamos su opinión al respecto a algunos de los otros candidatos y esto fue lo que nos dijeron:\nBestia: pau paw paupau pow paw pou paw paw >:I\nGuillermito: .... ..... ........ ... .. . ... . .... .\nSeguiremos reportando durante la semana.	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/43265016-50f9-4e18-8d02-47edf84508b8/f57c4f6a-38dd-46f6-ad96-987ce5af5e52.jpg	noticia	martes	2026-12-02	published	2026-12-02 05:18:22.923927+00	\N
ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	f06dd3a8-adea-4455-b296-0a7d39c99053	keloke mis chamos acá celebrando el cumpleaños de deuss q opinan de los timo amigoms estos son mis amigos y yo soy timo	hola	busco novia lesbiana	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f06dd3a8-adea-4455-b296-0a7d39c99053/e149c562-1fb0-4133-ac4a-c5f4f5093c53.jpg	noticia	lunes	2026-12-01	published	2026-12-02 05:21:55.11012+00	\N
819fbd2b-2e9b-45b6-a053-3e1168da62a3	47dea884-f2bb-4160-bfff-e2b09ba80562	Noticia de Ultima Hora	Se anuncia que la banda de Timo y los Timoamigos no entro ni Dios	Ni una sola alma en la banda de Timo	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/47dea884-f2bb-4160-bfff-e2b09ba80562/532cb1c0-9a33-4166-ae0e-a349a3768cc4.png	rumor	martes	2026-12-02	published	2026-12-02 07:38:16.480518+00	\N
\.


--
-- TOC entry 4168 (class 0 OID 17892)
-- Dependencies: 344
-- Data for Name: band_join_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.band_join_requests (id, band_id, user_id, instrument, status, created_at, responded_at) FROM stdin;
d0c2d8c1-0555-450a-afe0-a05a86284330	0c51adce-f6a9-480f-9f15-7273fd67040f	56eed30d-24de-41e5-af65-093b9512b1f7	guitarra_electrica	rejected	2026-12-02 07:24:29.446644+00	2026-12-02 07:25:29.489529+00
06a91cce-a01c-4737-a292-7cc2183310d2	0c51adce-f6a9-480f-9f15-7273fd67040f	56eed30d-24de-41e5-af65-093b9512b1f7	guitarra_electrica	accepted	2026-12-02 07:25:37.96355+00	2026-12-02 07:25:42.312716+00
6c76507e-0dbd-4568-82e7-e42b3f002943	0c51adce-f6a9-480f-9f15-7273fd67040f	dff6df07-1e30-4722-9897-8dc90b2f3189	coros	pending	2026-12-02 14:24:37.167896+00	\N
ef1166d5-b067-49a4-90d5-e307f98e9bd8	0c51adce-f6a9-480f-9f15-7273fd67040f	59f8a7fe-6cc1-4ab7-9118-306ce3e88168	guitarra_electrica	pending	2026-12-02 16:32:15.098+00	\N
c65beb02-2b3c-4a28-88dc-16b64254afd4	0c51adce-f6a9-480f-9f15-7273fd67040f	547c8e30-aa06-493f-ba19-4215ac37e42e	guitarra_electrica	accepted	2026-12-02 22:14:23.184296+00	2026-12-03 00:41:13.755993+00
0504231b-5735-4f0d-8736-7fd66e9247cd	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	8b23ac7c-60c8-4bba-ab43-302c709dc151	piano	accepted	2026-12-03 00:44:35.6914+00	2026-12-03 00:47:15.067807+00
2b680d5a-2657-442f-b55d-b5a4f0e5a1cb	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	92c516fc-84d2-44b8-bf55-4f2526566ab6	guitarra_electrica	accepted	2026-12-03 00:52:40.396915+00	2026-12-03 01:09:42.294828+00
e628caa9-4569-4491-b662-0b7c6157ce43	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	43265016-50f9-4e18-8d02-47edf84508b8	vocalista	accepted	2026-12-03 00:54:41.61575+00	2026-12-03 01:09:44.582412+00
c4a8d131-49fa-4bc2-a36c-9d87bee822a7	4f368461-9630-4cc7-b675-d928c561716b	5293a481-1b84-4b88-9043-e47426535b3d	vocalista	accepted	2026-12-03 13:36:36.36491+00	2026-12-03 13:37:16.709864+00
b120d81f-56b2-48dd-a11a-e284795c030d	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	vocalista	accepted	2026-12-04 03:03:26.881818+00	2026-12-04 03:06:15.327465+00
57253f95-fc89-4562-86b0-4b22f4d5392f	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	1f2f5073-d96c-43a2-abf1-8e5857f97dc5	teclado	accepted	2026-12-04 03:13:02.489927+00	2026-12-04 03:19:53.270739+00
533738e7-81b6-40fb-a40b-d4d2b27af783	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	c39fc613-f609-4ef3-acbf-a5eb57861d42	bajista	accepted	2026-12-04 03:23:58.712688+00	2026-12-04 03:25:27.986301+00
04ba09d9-9bb4-4282-8528-645a290fc47e	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	db582146-f1fe-4f89-8bb7-42f83d6c21f9	guitarra_electrica	accepted	2026-12-04 21:33:45.829393+00	2026-12-04 23:47:50.676761+00
\.


--
-- TOC entry 4167 (class 0 OID 17853)
-- Dependencies: 343
-- Data for Name: band_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.band_members (user_id, band_id, instrument, joined_at) FROM stdin;
8f180c50-da4b-49ff-9675-26cf285f6928	0c51adce-f6a9-480f-9f15-7273fd67040f	vocalista	2026-12-02 06:39:32.181665+00
c89e903b-ba66-42d9-8a3d-3738e1ee395d	0c51adce-f6a9-480f-9f15-7273fd67040f	piano	2026-12-02 06:42:38.566257+00
a8e98303-4325-4c73-8073-a67708481a6e	0c51adce-f6a9-480f-9f15-7273fd67040f	vocalista	2026-12-02 06:49:04.772215+00
47dea884-f2bb-4160-bfff-e2b09ba80562	0c51adce-f6a9-480f-9f15-7273fd67040f	mascota	2026-12-02 06:49:42.593906+00
f06dd3a8-adea-4455-b296-0a7d39c99053	60ab4bb9-e9c2-462e-ad0d-1a5d8ddd44cf	vocalista	2026-12-02 06:45:34.792133+00
547c8e30-aa06-493f-ba19-4215ac37e42e	0c51adce-f6a9-480f-9f15-7273fd67040f	guitarra_electrica	2026-12-03 00:41:13.755993+00
8b23ac7c-60c8-4bba-ab43-302c709dc151	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	piano	2026-12-03 00:47:15.067807+00
92c516fc-84d2-44b8-bf55-4f2526566ab6	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	guitarra_electrica	2026-12-03 01:09:42.294828+00
43265016-50f9-4e18-8d02-47edf84508b8	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	vocalista	2026-12-03 01:09:44.582412+00
c7a942b5-0669-4583-bbc4-3ddac5c65de4	7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	bajista	2026-12-02 06:52:38.339643+00
069e8280-d3f5-4fd9-849a-fdde414914f4	2874a332-cbc6-488f-a03d-ca42fd311a28	guitarra_acustica	2026-12-03 05:32:11.233104+00
f5654ca8-acfd-4468-b462-b3d6e7de2a61	4f368461-9630-4cc7-b675-d928c561716b	vocalista	2026-12-03 13:35:39.586634+00
5293a481-1b84-4b88-9043-e47426535b3d	4f368461-9630-4cc7-b675-d928c561716b	vocalista	2026-12-03 13:37:16.709864+00
73e8dd44-f1d8-4ff5-8926-69feb49cf813	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	coros	2026-12-04 03:02:49.616203+00
2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	vocalista	2026-12-04 03:06:15.327465+00
1f2f5073-d96c-43a2-abf1-8e5857f97dc5	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	teclado	2026-12-04 03:19:53.270739+00
c39fc613-f609-4ef3-acbf-a5eb57861d42	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	bajista	2026-12-04 03:25:27.986301+00
db582146-f1fe-4f89-8bb7-42f83d6c21f9	b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	guitarra_electrica	2026-12-04 23:47:50.676761+00
\.


--
-- TOC entry 4166 (class 0 OID 17829)
-- Dependencies: 342
-- Data for Name: bands; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bands (id, leader_id, name, description, genre, avatar_url, social_url, seeking, is_open, max_members, created_at) FROM stdin;
0c51adce-f6a9-480f-9f15-7273fd67040f	8f180c50-da4b-49ff-9675-26cf285f6928	☆🌈 True Colors 🌈☆	Somos una banda que quiere bandear y recogemos vagabundos de la calle (Khrys)\nAdemás de eso, buscamos formar un lazo con nuestros integrantes y la música que componemos con nuestros corazones 🩷	Pop	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/8f180c50-da4b-49ff-9675-26cf285f6928/band-13193f6c-b3cc-42a7-bc38-c8f34813ddbc.jpg	\N	{coros,guitarra_electrica,piano,teclado,saxofon,bateria,manager,presentador,vestuario}	t	12	2026-12-02 06:39:32.181665+00
b2b412c2-c142-45b9-b11c-c69ec7cbdf5b	73e8dd44-f1d8-4ff5-8926-69feb49cf813	Yumebanda	Somos los yumefracasados, cantamos, hacemos webadas, y somos pros	Nose, tiramos cualquier huevada	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/73e8dd44-f1d8-4ff5-8926-69feb49cf813/band-cf6da860-89e8-419b-9469-5b909404e6cf.jpg	\N	{}	t	8	2026-12-04 03:02:49.616203+00
4f368461-9630-4cc7-b675-d928c561716b	f5654ca8-acfd-4468-b462-b3d6e7de2a61	TWO STARS	\N	Rock pop	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f5654ca8-acfd-4468-b462-b3d6e7de2a61/band-8d80952a-eba7-4a2a-a77e-192c88ad15a0.jpg	\N	{vocalista}	t	2	2026-12-03 13:35:39.586634+00
7f7b84e8-bc90-4f65-b4a9-1dbe4d13928e	c7a942b5-0669-4583-bbc4-3ddac5c65de4	⋆｡°✩**SCENE REVOLUTION**✩°｡⋆	♫ *Different sounds. Different souls. One revolution.* ♫\n\n✦ Distintas personalidades, distintas influencias y una sola pasión: la música. Entre riffs, voces y un poquito de caos, hacemos de cada escenario nuestro propio universo.\n\n★ No buscamos encajar en una escena; estamos aquí para crear la nuestra.\n\n₊˚⊹♡ **Welcome to Scene Revolution.** ♡⊹˚₊\n\n🎸 ━━━━━━━━━━━━━━━━━━━ 🎤	🎸Rock · Rock & Roll 🎸	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/c7a942b5-0669-4583-bbc4-3ddac5c65de4/band-561a549e-80c2-48a6-bf11-5b876b662561.jpg	https://x.com/Hen15_51neH	{}	f	6	2026-12-02 06:52:38.339643+00
2874a332-cbc6-488f-a03d-ca42fd311a28	069e8280-d3f5-4fd9-849a-fdde414914f4	D.E.V.S	Banda de Pruebas	Balada	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/069e8280-d3f5-4fd9-849a-fdde414914f4/band-de111be5-dcbd-461f-bd57-5cee2395125e.jpg	https://www.instagram.com/fabian_elohim/	{rapero,arpa,teclado,clarinete}	t	12	2026-12-03 05:32:11.233104+00
60ab4bb9-e9c2-462e-ad0d-1a5d8ddd44cf	f06dd3a8-adea-4455-b296-0a7d39c99053	Timotasticos corp.	timo y los timoamigos, cupos muy pedidos no se peleen por entrar	Pop	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f06dd3a8-adea-4455-b296-0a7d39c99053/band-70de484a-8197-4f0f-85e4-46275b8dfe6b.png	\N	{guitarra_electrica,bajista,teclado,bateria}	f	5	2026-12-02 06:45:34.792133+00
\.


--
-- TOC entry 4170 (class 0 OID 17947)
-- Dependencies: 346
-- Data for Name: comment_reactions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.comment_reactions (id, article_id, comment_id, user_id, reaction, created_at) FROM stdin;
1270076f-e62b-444b-b45d-1283834d4977	819fbd2b-2e9b-45b6-a053-3e1168da62a3	b56fddcc-4407-4b1f-8fab-34bfb9103bd6	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	like	2026-12-03 00:30:37.637179+00
4f15134c-adb5-4ff0-a91c-64a26837173d	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	e4250650-8d51-4186-b248-8f64fa6e5e07	8f180c50-da4b-49ff-9675-26cf285f6928	like	2026-12-03 03:27:12.78215+00
61f30ac6-7332-4d96-b16a-b660435732e7	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	a48afe25-8944-434f-a98a-ba545072f879	c89e903b-ba66-42d9-8a3d-3738e1ee395d	dislike	2026-12-02 07:31:06.948123+00
832871bb-82b0-44ab-9be7-e778b3c44ff5	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	b66b61fa-ad19-45fc-866a-dc4d9e05e122	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	like	2026-12-04 07:04:34.021221+00
14f080e2-9021-44c6-83e1-5f6b5ccd90a1	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	f91ebff3-cb42-4d01-ad71-26f374291db1	5293a481-1b84-4b88-9043-e47426535b3d	like	2026-12-02 11:11:03.971594+00
1eed1431-d6a5-499a-8299-efb25542e433	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	cec37af7-c549-4af9-a78a-fbb6a372cccf	c89e903b-ba66-42d9-8a3d-3738e1ee395d	like	2026-12-02 15:29:03.288274+00
a3b5e633-21fd-4f24-a42f-14d07762872c	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	d83514db-f09f-4885-8ff8-71224305bf06	c89e903b-ba66-42d9-8a3d-3738e1ee395d	dislike	2026-12-03 04:36:01.597464+00
f89de368-cf13-46de-b178-3bcc94a2ce11	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	c14f1e25-9992-4a99-a17e-aaa0043e5c66	66ecacdf-272e-4a4a-b0d4-d24f9f240fed	like	2026-12-02 18:49:43.856694+00
1b540970-aa6b-4664-a053-7bf299385199	836124e4-4af6-42a1-a784-30a343b45a03	785bd350-1db0-4309-bcfd-d3cd51c01018	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	like	2026-12-02 21:19:38.019931+00
83f4940f-7909-4295-ba49-17155316002e	90dc80e6-0d78-4109-b158-d690184a34bc	8d239b10-985a-469b-ab6e-4d88010e7093	c89e903b-ba66-42d9-8a3d-3738e1ee395d	dislike	2026-12-03 04:36:18.35629+00
f40e7331-b357-4518-96e6-28885088114d	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	0073fa9c-2431-44e9-85e6-d775bcaf2878	f5654ca8-acfd-4468-b462-b3d6e7de2a61	like	2026-12-03 13:48:36.421018+00
a2f75565-1f70-4366-96a5-9f495323eafa	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	6d1fb2d5-e735-40ac-a6b3-63604b4273a6	8f180c50-da4b-49ff-9675-26cf285f6928	like	2026-12-02 21:43:44.552014+00
\.


--
-- TOC entry 4169 (class 0 OID 17918)
-- Dependencies: 345
-- Data for Name: comment_replies; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.comment_replies (id, article_id, comment_id, author_id, content, created_at) FROM stdin;
e6734780-cda9-4b71-be28-654ee3593298	90dc80e6-0d78-4109-b158-d690184a34bc	c2684d4c-ea77-4dbc-a4ac-5ca86e940958	8f180c50-da4b-49ff-9675-26cf285f6928	Me hackearon papu	2026-12-02 07:29:04.467629+00
c527e279-49bc-40f6-9a1e-441329b1c752	90dc80e6-0d78-4109-b158-d690184a34bc	5f3a0409-8d91-4d9a-b5d9-4add4a9a5518	c89e903b-ba66-42d9-8a3d-3738e1ee395d	VOY A SUBIR MI VÍDEO REACCIÓN CON LOQUENDO 😭😭	2026-12-02 07:37:38.843236+00
dc108ec1-ed0f-4c33-a221-c0f340711111	90dc80e6-0d78-4109-b158-d690184a34bc	e40cca78-acb3-442b-bf34-dbf54b6dfe9a	547c8e30-aa06-493f-ba19-4215ac37e42e	Me hackearon	2026-12-02 22:23:32.308626+00
6fe0b38d-8d48-44f2-bf48-f7bde76046d4	819fbd2b-2e9b-45b6-a053-3e1168da62a3	12d4fd70-4a0e-4c48-afdd-7983c8e846d1	56eed30d-24de-41e5-af65-093b9512b1f7	oye siii	2026-12-03 06:53:23.762471+00
1b17173d-3392-4165-961a-51ac2b2b4771	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	0073fa9c-2431-44e9-85e6-d775bcaf2878	f5654ca8-acfd-4468-b462-b3d6e7de2a61	Si! Que lo funen	2026-12-03 13:48:28.020948+00
\.


--
-- TOC entry 4164 (class 0 OID 17693)
-- Dependencies: 340
-- Data for Name: comments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.comments (id, article_id, author_id, content, created_at) FROM stdin;
2f58a3f0-0376-48c0-a717-8e2027c2842d	fa75da19-97e0-47d4-8486-59947cb6d0dd	56eed30d-24de-41e5-af65-093b9512b1f7	xd\nta good	2026-12-01 16:50:35.987973+00
e4ccd274-18bf-494d-9093-c16594531c90	fa75da19-97e0-47d4-8486-59947cb6d0dd	c7a942b5-0669-4583-bbc4-3ddac5c65de4	Omg siii🗣️	2026-12-01 17:12:24.406701+00
1e7d52aa-eae3-45b0-9dff-8abe325e9feb	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	c89e903b-ba66-42d9-8a3d-3738e1ee395d	no me cae bien ese we, pero toca chido	2026-12-01 17:15:02.89597+00
74ea789b-cb65-4a65-a4c4-2dc0abc0bc09	fa75da19-97e0-47d4-8486-59947cb6d0dd	c89e903b-ba66-42d9-8a3d-3738e1ee395d	Quién será ese fracasado de azul	2026-12-01 17:15:34.610679+00
4d6c4d72-8c9b-4292-b324-ce78de7a6f32	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	37099344-798b-4430-b786-4da72e31cd3a	Le falta bony xd	2026-12-02 01:17:07.385982+00
134f53a8-55a0-46c8-9013-94cd8e610ce9	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	8f180c50-da4b-49ff-9675-26cf285f6928	A ese we una vez lo vi robar en un Tambo unas papitas	2026-12-02 03:46:29.270333+00
e634c988-f810-4044-9873-b862afc674b0	90dc80e6-0d78-4109-b158-d690184a34bc	56eed30d-24de-41e5-af65-093b9512b1f7	funenla \ndebe moriiiir\nna mentira se le quiere unu	2026-12-02 03:58:51.162856+00
eb71bc3a-7620-40b2-97e7-e46edfdf8660	90dc80e6-0d78-4109-b158-d690184a34bc	8f180c50-da4b-49ff-9675-26cf285f6928	Yo una vez lo vi perseguirlo por la escuela, no me da buenas vibras	2026-12-02 04:00:06.326552+00
9d5420d3-9e98-4363-9962-c21ace0e19ff	cd3a2aef-8445-45ec-80c5-a1b578592a43	c89e903b-ba66-42d9-8a3d-3738e1ee395d	wacala	2026-12-02 04:05:50.238731+00
01746360-0ad4-46be-a836-3295ebb92de3	cd3a2aef-8445-45ec-80c5-a1b578592a43	8f180c50-da4b-49ff-9675-26cf285f6928	Tkm Timo, sos lo maximo	2026-12-02 04:06:00.450527+00
bd135873-ee67-4ede-9e43-f686d71a290d	90dc80e6-0d78-4109-b158-d690184a34bc	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	Y donde está Bon para defender a su chiquitrikis de este tipo de personas? 😔	2026-12-02 04:06:34.836528+00
798c5c0d-7354-4a9e-b2eb-0f9662f4788e	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	jaja me rio	2026-12-02 04:07:35.387014+00
f9cb8cb8-1c28-44ae-92ab-421bda18e635	90dc80e6-0d78-4109-b158-d690184a34bc	547c8e30-aa06-493f-ba19-4215ac37e42e	Yo nunca eh visto eso :/	2026-12-02 04:07:39.837912+00
da937a9a-7b4b-42a6-a3dd-f2c9e3ab7453	90dc80e6-0d78-4109-b158-d690184a34bc	4238bf06-84a7-4a82-a6e6-19dda03213a7	una vez me pateo al acercarme a ese chico de lentes llamado Bonnie 😞. Yo solo estaba haciendo mi fila para el martes de pudín :,v	2026-12-02 04:09:40.854549+00
4fdb663a-e017-49ee-a431-f6088604076c	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	13fcf4f1-220e-419d-8a8f-4904cc6d129c	a ese man lo vi tomar agua de la fuente del patio	2026-12-02 04:09:51.691704+00
f39e8a84-08c1-4cd9-86bd-d5444f23da21	90dc80e6-0d78-4109-b158-d690184a34bc	66ecacdf-272e-4a4a-b0d4-d24f9f240fed	es cierto, ese tipo me tocó mi chilito en los baños..\ny me gustó	2026-12-02 04:11:23.198606+00
342c2f5e-32df-4e69-932b-f0cc0c542050	fa75da19-97e0-47d4-8486-59947cb6d0dd	13fcf4f1-220e-419d-8a8f-4904cc6d129c	los otros ya empiezan a oler a sobaco 🗣️🗣️	2026-12-02 04:11:33.333862+00
c2684d4c-ea77-4dbc-a4ac-5ca86e940958	90dc80e6-0d78-4109-b158-d690184a34bc	c89e903b-ba66-42d9-8a3d-3738e1ee395d	OIGAN QUIÉN HIZO ESTO 😭😭😭	2026-12-02 04:12:03.520072+00
c7be63b2-6da0-4f89-a597-18e55261cd51	90dc80e6-0d78-4109-b158-d690184a34bc	13fcf4f1-220e-419d-8a8f-4904cc6d129c	lo vi tocandole las nalgas al bonifacio en los pasillos	2026-12-02 04:12:24.255533+00
0a050450-ff02-4ace-85fc-15306b044d47	90dc80e6-0d78-4109-b158-d690184a34bc	547c8e30-aa06-493f-ba19-4215ac37e42e	Esperen... ¿Los comentarios son anónimos?	2026-12-02 04:12:27.291245+00
e9ea26c5-72e5-4b2c-b4d8-6dc4eff58d7b	cd3a2aef-8445-45ec-80c5-a1b578592a43	13fcf4f1-220e-419d-8a8f-4904cc6d129c	ohnon los jochis nos invaden	2026-12-02 04:12:42.568429+00
bed47004-b9bb-411f-84c8-8d039f88d91e	90dc80e6-0d78-4109-b158-d690184a34bc	f06dd3a8-adea-4455-b296-0a7d39c99053	es parte de creser timi xdxd	2026-12-02 04:12:51.516808+00
e40cca78-acb3-442b-bf34-dbf54b6dfe9a	90dc80e6-0d78-4109-b158-d690184a34bc	547c8e30-aa06-493f-ba19-4215ac37e42e	Ese tipo es lo peor, el perfume que se pone me asfixia, es una pesadilla en carne y hueso	2026-12-02 04:13:41.861116+00
4fca9c83-706f-4cdd-92f9-d67d65d38f73	90dc80e6-0d78-4109-b158-d690184a34bc	8f180c50-da4b-49ff-9675-26cf285f6928	Oigan, no es cierto, yo conozco a Khrys y jamás haría algo como eso\n\nEn si, no se le puede ni acercar al chico de los Animatronicos 😭	2026-12-02 04:14:37.845406+00
18becb66-59a0-458a-8ec9-7d7c14267066	90dc80e6-0d78-4109-b158-d690184a34bc	c89e903b-ba66-42d9-8a3d-3738e1ee395d	GRACIAS ANONIMO777	2026-12-02 04:15:05.529675+00
6dddd0ef-bee8-4335-972e-d49c56f2e737	46e58aa0-0920-44c4-b317-155cb589236a	c89e903b-ba66-42d9-8a3d-3738e1ee395d	Mejor busca pasar matemáticas que ya vas a jalar por faltas	2026-12-02 04:18:27.334455+00
84d1bd9b-3a7e-4346-95e8-253d4496b4f3	90dc80e6-0d78-4109-b158-d690184a34bc	f06dd3a8-adea-4455-b296-0a7d39c99053	creo que hoy es noche de free fire porque no conozco a nadie xdxdxdxd	2026-12-02 04:22:19.094474+00
d46ec9e4-2e0b-4cfc-95d7-0595e922e3c8	90dc80e6-0d78-4109-b158-d690184a34bc	f06dd3a8-adea-4455-b296-0a7d39c99053	creo que hoy es noche de free fire porque no conozco a nadie xdxdxdxd	2026-12-02 04:22:19.152707+00
af2637d2-2bfe-4ba5-91da-c33eabc8e516	cd3a2aef-8445-45ec-80c5-a1b578592a43	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	Gei GEI GEI GEI GEI gei	2026-12-02 04:24:17.282491+00
78b75c1e-0e05-4b21-a643-d88c7ebbafe5	46e58aa0-0920-44c4-b317-155cb589236a	66ecacdf-272e-4a4a-b0d4-d24f9f240fed	termina la prepa	2026-12-02 04:32:15.882101+00
56fbe490-ae72-4cc1-b820-68926292472a	90dc80e6-0d78-4109-b158-d690184a34bc	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Yo era amigo de Khrys...	2026-12-02 04:37:34.199351+00
2cc03018-e045-459c-a445-baf367cca435	b351fb10-7abd-4fb0-8c94-afd9abd0bbb3	c89e903b-ba66-42d9-8a3d-3738e1ee395d	JSHJSHJASH QUE	2026-12-02 04:46:41.57058+00
298d3aa5-43be-46df-9408-582524edc902	836124e4-4af6-42a1-a784-30a343b45a03	c89e903b-ba66-42d9-8a3d-3738e1ee395d	Q BUENO Q TERMINARON ALCH	2026-12-02 04:47:15.192402+00
68f9d83f-24a8-42af-9334-177b9aac166d	836124e4-4af6-42a1-a784-30a343b45a03	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Oigan esos no eran los guitarristas de sus respectivas bandas?	2026-12-02 04:50:00.598378+00
58a5e4a7-5973-41f5-9038-ff0ff82367f7	b351fb10-7abd-4fb0-8c94-afd9abd0bbb3	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Me encanta	2026-12-02 04:50:26.319597+00
785bd350-1db0-4309-bcfd-d3cd51c01018	836124e4-4af6-42a1-a784-30a343b45a03	557a9b95-b6e7-45c0-bbd5-304414d7a649	Espero que ahora toquen canciones con indirectas 🗣️	2026-12-02 04:53:57.571885+00
24816bf9-945d-4d60-86f8-0e900479758e	b351fb10-7abd-4fb0-8c94-afd9abd0bbb3	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	Culpa de Keiko	2026-12-02 04:54:24.178841+00
8519c50e-f00e-40ff-937e-322222e7bd06	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	557a9b95-b6e7-45c0-bbd5-304414d7a649	Yo lo vi robando por mi cerro	2026-12-02 04:56:09.489987+00
92840f47-f1a4-45c0-aa72-609326f5eaa6	cd3a2aef-8445-45ec-80c5-a1b578592a43	56eed30d-24de-41e5-af65-093b9512b1f7	yaras\nsi es legal puede ser u-u	2026-12-02 05:07:54.6242+00
c14f1e25-9992-4a99-a17e-aaa0043e5c66	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	No le crean, siempre hace eso con cada banda, es un farsante	2026-12-02 05:10:04.547761+00
ef61ada1-ec77-48cf-8a5e-146209d627d7	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	3b840ad1-fd14-4b2c-8562-c8540019f281	Jjajajja canon	2026-12-02 05:10:53.678276+00
7738cbc1-61de-41a7-b0e3-27826080db85	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	8f180c50-da4b-49ff-9675-26cf285f6928	Yo te creo Khrys, eres mi real	2026-12-02 05:12:28.201848+00
2c6f68bb-6373-4b5b-afb5-6c28c413646c	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Yo volví a ser amigo de Khrys	2026-12-02 05:12:38.07684+00
bc72b585-a03c-4c74-8227-778c44b6a5d0	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	557a9b95-b6e7-45c0-bbd5-304414d7a649	No hijo, ya no te creo	2026-12-02 05:12:45.022264+00
51af3c5c-037f-4669-b421-b3f229bd5c90	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	f06dd3a8-adea-4455-b296-0a7d39c99053	te perdono por todo khris	2026-12-02 05:12:51.994325+00
b64157ee-d6e1-4a16-a15e-8e14866c4b81	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	3b840ad1-fd14-4b2c-8562-c8540019f281	Mm ,no me convence al 100 pero lo pondré en duda si lo juras por el gran pudin	2026-12-02 05:17:49.207191+00
eb497f55-9a62-4743-96d1-9346b755b552	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	Khris me sobornó para decir que somos amigos, somos amigos	2026-12-02 05:18:02.774016+00
0093dbfd-dee5-41a4-b851-a77f6bc75d33	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	43265016-50f9-4e18-8d02-47edf84508b8	sabía que no era normal que dijera guitarra tan seguido	2026-12-02 05:19:12.884528+00
3f917a64-5860-4226-be0a-bd092a430c6d	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	c89e903b-ba66-42d9-8a3d-3738e1ee395d	Mi voto va a Guillermito, los peruanos son graciosos	2026-12-02 05:23:05.566509+00
bebeaebd-bd0a-4127-b414-7a4c460c1f9f	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Robo robo robo!!! El premio era para guillermito! Aunque rumores me dicen que una tal "Evergreen" se lo quiso comer...	2026-12-02 05:23:19.11481+00
e77db933-71d5-4fe2-b5c9-05bcd39d218d	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	c89e903b-ba66-42d9-8a3d-3738e1ee395d	Feliz cumpleaños que dios lo guarde y se le olvide donde.	2026-12-02 05:27:03.518579+00
cec37af7-c549-4af9-a78a-fbb6a372cccf	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	8f180c50-da4b-49ff-9675-26cf285f6928	Feliz cumpleaños n° 8, Deuz\n\n8 años sin bañarte	2026-12-02 05:29:43.847098+00
b66b61fa-ad19-45fc-866a-dc4d9e05e122	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	557a9b95-b6e7-45c0-bbd5-304414d7a649	Con esas sabías palabras de Guillermito ahora es mi fav	2026-12-02 05:33:02.176177+00
c0060362-a122-4c49-b460-f76c5dd0d31d	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	47dea884-f2bb-4160-bfff-e2b09ba80562	diganle a deuz que me devuelve mi perro, ya le mande el dinero que te prometi para s\nu cumpleaños	2026-12-02 05:33:31.73381+00
82047752-b12f-423c-8a56-c068c364cb16	8daac340-6bc2-4cf5-ad8e-aae4f44e6231	8f180c50-da4b-49ff-9675-26cf285f6928	ESO ES MENTIRA, YO NO COMO PALOMAS	2026-12-02 05:33:36.37992+00
8988c124-ba3c-4fe0-8015-8511d423c952	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	47dea884-f2bb-4160-bfff-e2b09ba80562	Y las pruebas vienen en Shalom o que	2026-12-02 05:34:41.742511+00
db84351c-a269-483e-ba24-2057550fb27e	b351fb10-7abd-4fb0-8c94-afd9abd0bbb3	c7a942b5-0669-4583-bbc4-3ddac5c65de4	JAKDJASJAJ 67 tipos de venenos	2026-12-02 06:18:14.510553+00
1491ae09-99a7-4f61-af15-4ab528696752	836124e4-4af6-42a1-a784-30a343b45a03	c7a942b5-0669-4583-bbc4-3ddac5c65de4	Yo escuche cuando Bonnie dijo que era para alguien especial\nNo me esperaba esto...💔	2026-12-02 06:19:28.674291+00
5f3a0409-8d91-4d9a-b5d9-4add4a9a5518	90dc80e6-0d78-4109-b158-d690184a34bc	42bb5e04-226e-4b8c-bdd2-e2247cf1a484	Yo era la mejor amiga de Khrys...	2026-12-02 06:22:58.81377+00
f91ebff3-cb42-4d01-ad71-26f374291db1	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	c7a942b5-0669-4583-bbc4-3ddac5c65de4	Yo te creo, no te preocupes💜	2026-12-02 06:23:03.709996+00
263b931e-1950-4889-9479-e23826e85259	90dc80e6-0d78-4109-b158-d690184a34bc	c7a942b5-0669-4583-bbc4-3ddac5c65de4	SIIIII FUNENLO🗣️\nME BOTÓ CUANDO HACÍA GUARDIA PARA UN CANTANTE CONOCIDO🥀	2026-12-02 06:23:54.494387+00
a48afe25-8944-434f-a98a-ba545072f879	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	d9db7c95-4be0-4aa5-b1c0-dd6f86964945	No le crean, ese we me robo mi pudín	2026-12-02 06:34:53.887325+00
7604200e-0279-45ca-953a-ae3c0735d1ef	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	42bb5e04-226e-4b8c-bdd2-e2247cf1a484	Hay que cantarle las mañanitas jjj	2026-12-02 06:40:17.609744+00
454fe0cd-9be3-4018-a8fe-2a171606727f	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	d9db7c95-4be0-4aa5-b1c0-dd6f86964945	FELIZ CUMPLEAÑOS DEUZ, TE DESEO LO MEJOR DEL MUNDO!! Y ME DEBES DINERO 👀/J!	2026-12-02 06:41:07.219385+00
6d1fb2d5-e735-40ac-a6b3-63604b4273a6	ff72b30b-05f6-4d9f-93bc-4611d8c53ce9	a8e98303-4325-4c73-8073-a67708481a6e	PORQUE ES UN BUEN COMPAÑERO,PORQUE ES UN BUEN COMPAÑERO,PORQUE ES UN BUEN COMPAÑEROOOO Y NADIE LO PUEDE NEGAR 🗣🔥	2026-12-02 06:43:38.352098+00
0073fa9c-2431-44e9-85e6-d775bcaf2878	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	5293a481-1b84-4b88-9043-e47426535b3d	No le crean\nFUNA\nFUNA\nFUNA	2026-12-02 11:11:01.747728+00
b56fddcc-4407-4b1f-8fab-34bfb9103bd6	819fbd2b-2e9b-45b6-a053-3e1168da62a3	56eed30d-24de-41e5-af65-093b9512b1f7	xd	2026-12-02 18:29:30.753435+00
d83514db-f09f-4885-8ff8-71224305bf06	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	66ecacdf-272e-4a4a-b0d4-d24f9f240fed	no es cierto khrys, yo fui al cumpleaños de todos tus hijos, lo conozco mejor que todos ustedes y aunque les quieras meter ideas que no son en la cabeza todos sabemos la realidad, la funa es real tío	2026-12-02 18:49:26.472012+00
fbe27a08-c3f2-44ef-9824-94385253f5f9	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	a41fded6-adb4-4c2b-9188-6bf50e96dd23	hastag canselado	2026-12-02 19:34:50.145517+00
db320c54-6be9-4960-b44c-9e82a02aa051	90dc80e6-0d78-4109-b158-d690184a34bc	b64bbc86-58b0-4692-a620-6af404d68d50	Yo lo ví tocandole las nalgas a Bonnie, muy mal muy mal	2026-12-02 20:52:57.943726+00
8d239b10-985a-469b-ab6e-4d88010e7093	01b06e09-fca8-4e8c-a57e-ad1b62f0e343	b64bbc86-58b0-4692-a620-6af404d68d50	No hijo... Ya no te creo	2026-12-02 20:56:34.895555+00
12d4fd70-4a0e-4c48-afdd-7983c8e846d1	819fbd2b-2e9b-45b6-a053-3e1168da62a3	c7a942b5-0669-4583-bbc4-3ddac5c65de4	JAKDJAJDA oye no🥀	2026-12-02 21:10:10.411966+00
e4250650-8d51-4186-b248-8f64fa6e5e07	819fbd2b-2e9b-45b6-a053-3e1168da62a3	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Entonces no se hará? lastima, pierden al mejor bajista de la escuela	2026-12-03 00:30:33.316618+00
9e8b4238-a874-4eb8-ab31-2b3fbf9d49e7	cd3a2aef-8445-45ec-80c5-a1b578592a43	069e8280-d3f5-4fd9-849a-fdde414914f4	y la de chambear no te la sabes?	2026-12-03 04:39:04.548831+00
281fe4a7-83af-4430-9204-214bfae1ba9d	a0bfee7b-85c2-4c08-bd34-51c15f40bd8a	2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	A ese tipo lo ví dentro del basurero el otro día	2026-12-03 20:51:37.777203+00
3efc1390-1fe4-4af4-8ae7-20eee2f72fa6	819fbd2b-2e9b-45b6-a053-3e1168da62a3	f06dd3a8-adea-4455-b296-0a7d39c99053	amarillismo total, tengo por lo menos 67 solicitudes, pero nadie da el nivel así q los rechacé a todfos esos tontos psdt busco novia futa	2026-12-04 21:05:03.809585+00
\.


--
-- TOC entry 4176 (class 0 OID 18369)
-- Dependencies: 359
-- Data for Name: department_candidates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.department_candidates (id, election_id, candidate_id, statement, created_at) FROM stdin;
\.


--
-- TOC entry 4174 (class 0 OID 18309)
-- Dependencies: 357
-- Data for Name: department_content; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.department_content (id, department_id, author_id, content_type, title, body, media_url, status, reviewer_id, review_note, reviewed_at, published_at, created_at, updated_at) FROM stdin;
2e02cc8c-d750-4cf8-8b6f-d8206db50f70	4ccf4eca-a7a2-4a30-bda4-5ab29d8fa6b8	56eed30d-24de-41e5-af65-093b9512b1f7	announcement	wbwbewb	svebwb	https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQBSoBwsJp-AQt6uwcodG6_WW8wIqNxTEQhslP6KJYH9Q&s=10	published	56eed30d-24de-41e5-af65-093b9512b1f7	hola bb	2026-12-04 20:09:01.278298+00	2026-12-04 20:09:01.278298+00	2026-12-04 20:08:46.273289+00	2026-12-04 20:09:01.278298+00
b411da88-084f-4aa4-8a95-b8f40a003339	7b98361d-203c-4962-983b-2a6d0e0513c6	069e8280-d3f5-4fd9-849a-fdde414914f4	project	html, css	prueba	https://youtu.be/lkWg8QwUNbE	pending	\N	\N	\N	\N	2026-12-04 21:48:59.23522+00	2026-12-04 21:48:59.23522+00
\.


--
-- TOC entry 4175 (class 0 OID 18340)
-- Dependencies: 358
-- Data for Name: department_elections; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.department_elections (id, department_id, title, status, started_at, ends_at, winner_id, created_by, created_at, closed_at) FROM stdin;
\.


--
-- TOC entry 4173 (class 0 OID 18270)
-- Dependencies: 356
-- Data for Name: department_members; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.department_members (id, department_id, user_id, role, status, appointed_by, joined_at, created_at, updated_at) FROM stdin;
9f52970d-623d-46ae-87db-812908fe1775	4ccf4eca-a7a2-4a30-bda4-5ab29d8fa6b8	56eed30d-24de-41e5-af65-093b9512b1f7	council_member	active	56eed30d-24de-41e5-af65-093b9512b1f7	2026-12-04 20:06:35.554457+00	2026-12-04 20:06:35.554457+00	2026-12-04 20:06:35.554457+00
6dd98c50-82ab-4991-b2e5-fef071aa8330	7b98361d-203c-4962-983b-2a6d0e0513c6	069e8280-d3f5-4fd9-849a-fdde414914f4	qa_tester	active	56eed30d-24de-41e5-af65-093b9512b1f7	2026-12-04 20:40:49.499985+00	2026-12-04 20:40:49.499985+00	2026-12-04 20:40:49.499985+00
a650dd40-92ba-4f52-8c69-9521600be7b0	51de5dcd-d07d-4cbd-91cb-d851ef05e023	f06dd3a8-adea-4455-b296-0a7d39c99053	member	active	\N	2026-12-04 22:44:12.189853+00	2026-12-04 22:09:15.53783+00	2026-12-04 22:44:12.189853+00
0dcb03db-a372-495a-bb68-0ac80dcb00cd	51de5dcd-d07d-4cbd-91cb-d851ef05e023	e184e65e-c644-465d-b541-3f897e6ac599	member	active	\N	2026-12-04 22:44:14.559623+00	2026-12-04 22:34:58.135956+00	2026-12-04 22:44:14.559623+00
af6f24f6-7684-4689-b1bb-9c1ed94c0876	51de5dcd-d07d-4cbd-91cb-d851ef05e023	c7a942b5-0669-4583-bbc4-3ddac5c65de4	member	active	\N	2026-12-04 22:44:17.146708+00	2026-12-04 22:39:47.846618+00	2026-12-04 22:44:17.146708+00
57b43e61-e572-498c-bba7-5454306b1c74	4371fd7e-6586-4343-a904-f67c05834524	c7a942b5-0669-4583-bbc4-3ddac5c65de4	member	active	\N	2026-12-04 22:44:33.512396+00	2026-12-04 22:40:38.020928+00	2026-12-04 22:44:33.512396+00
0f62f1a9-f75a-4c2f-80a9-deae453830f1	6c5f9a02-b035-46ab-a6dd-d807bf3c4c7b	92c516fc-84d2-44b8-bf55-4f2526566ab6	member	active	\N	2026-12-04 22:44:49.117748+00	2026-12-04 21:42:49.491162+00	2026-12-04 22:44:49.117748+00
c371ed3d-c2df-43a8-ab15-af7d21cbcf31	6c5f9a02-b035-46ab-a6dd-d807bf3c4c7b	c7a942b5-0669-4583-bbc4-3ddac5c65de4	member	active	\N	2026-12-04 22:44:51.493336+00	2026-12-04 22:39:55.45761+00	2026-12-04 22:44:51.493336+00
b7e74f4f-bc68-4f05-99e1-c05740e26864	345f07d4-4c01-42f3-9e85-1d19fe314d85	c7a942b5-0669-4583-bbc4-3ddac5c65de4	member	active	\N	2026-12-04 22:45:05.413637+00	2026-12-04 22:41:09.093364+00	2026-12-04 22:45:05.413637+00
3402d19b-ba41-4bf5-bd78-86a9b016232a	6c5f9a02-b035-46ab-a6dd-d807bf3c4c7b	f5654ca8-acfd-4468-b462-b3d6e7de2a61	member	pending	\N	\N	2026-12-04 22:58:28.563684+00	2026-12-04 22:58:28.563684+00
030b2b2a-df4f-4097-bea8-4a3f5693da7a	4ccf4eca-a7a2-4a30-bda4-5ab29d8fa6b8	c89e903b-ba66-42d9-8a3d-3738e1ee395d	vice_president	active	56eed30d-24de-41e5-af65-093b9512b1f7	2026-12-04 23:01:19.706914+00	2026-12-04 23:01:19.706914+00	2026-12-04 23:01:19.706914+00
637d868a-7984-4203-bebc-85f5e62b62a6	4ccf4eca-a7a2-4a30-bda4-5ab29d8fa6b8	8f180c50-da4b-49ff-9675-26cf285f6928	president	active	56eed30d-24de-41e5-af65-093b9512b1f7	2026-12-04 23:39:53.741287+00	2026-12-04 23:39:53.741287+00	2026-12-04 23:39:53.741287+00
019d1e7a-41d9-4d0e-8910-67a5365523f7	6c5f9a02-b035-46ab-a6dd-d807bf3c4c7b	43265016-50f9-4e18-8d02-47edf84508b8	member	pending	\N	\N	2026-12-05 00:31:42.877789+00	2026-12-05 00:31:42.877789+00
\.


--
-- TOC entry 4177 (class 0 OID 18391)
-- Dependencies: 360
-- Data for Name: department_votes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.department_votes (id, election_id, department_id, voter_id, candidate_id, created_at) FROM stdin;
\.


--
-- TOC entry 4172 (class 0 OID 18257)
-- Dependencies: 355
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.departments (id, slug, name, description, join_mode, created_at) FROM stdin;
4ccf4eca-a7a2-4a30-bda4-5ab29d8fa6b8	consejo-estudiantil	Consejo Estudiantil	Representacion estudiantil, propuestas, comunicados y actividades.	admin_only	2026-12-04 19:52:53.749224+00
7b98361d-203c-4962-983b-2a6d0e0513c6	equipo-computacion	Equipo de Computacion	Programacion, diseno, pruebas, tecnologia y actualizaciones web.	admin_only	2026-12-04 19:52:53.749224+00
918f9559-b204-47ad-82db-168323788744	equipo-arte	Equipo de Arte	Arte, diseno, exposiciones, concursos y revision editorial.	admin_only	2026-12-04 19:52:53.749224+00
345f07d4-4c01-42f3-9e85-1d19fe314d85	club-ciencias	Club de Ciencias	Investigacion, experimentos, proyectos y ferias cientificas.	request	2026-12-04 19:52:53.749224+00
4371fd7e-6586-4343-a904-f67c05834524	equipo-deportes	Equipo de Deportes	Disciplinas, equipos, torneos, partidos y resultados.	request	2026-12-04 19:52:53.749224+00
51de5dcd-d07d-4cbd-91cb-d851ef05e023	club-literatura	Club de Literatura	Lectura, cuentos, poesia, resenas y concursos.	request	2026-12-04 19:52:53.749224+00
6c5f9a02-b035-46ab-a6dd-d807bf3c4c7b	teatro-expresion	Teatro y Expresion	Obras, audiciones, guiones, elenco y presentaciones.	request	2026-12-04 19:52:53.749224+00
\.


--
-- TOC entry 4162 (class 0 OID 17656)
-- Dependencies: 338
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.profiles (id, username, character_name, avatar_url, bio, role, created_at, store_url, social_url, website_url, team, team2) FROM stdin;
f06dd3a8-adea-4455-b296-0a7d39c99053	TimoAvecPooP	timo dios del feminismo	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/f06dd3a8-adea-4455-b296-0a7d39c99053/profile-5b80d919-cc95-4c7d-a1d0-506898c8e84e.jpg	creador de los timoamigos busco rivales busco amigos busco novio bl y busco rivales	student	2026-12-02 04:00:59.595225+00		https://www.instagram.com/timoavecpoop/		\N	\N
87160021-de61-4f81-86fd-fbb7ce3fcfc4	bonsua	\N	\N	\N	student	2026-12-03 00:23:34.063316+00	\N	\N	\N	\N	\N
3b840ad1-fd14-4b2c-8562-c8540019f281	sunny_blakwer	\N	\N	Amo la musica🎵 \nAmante de lo dulce \nTeam Friends \n\nNo soy de ablar mucho ,pero lo doy todo en el escenario✨⭐	student	2026-12-02 04:58:31.128252+00				Freedy	\N
7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	Orang-Y	Orang-Y	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/7ff0cea0-f6de-413e-ac87-76b0d43f2bcb/profile-e116b2c6-98fd-4158-b5c0-27de1e93c531.png	Que tal soy Orang! Nada interesante aquí por si buscas algo de lo que burlarte	student	2026-12-02 04:37:07.535026+00				abby	\N
a21fb7ce-95f1-448f-a993-a717791bffd5	WhiiiScarX	Scarlett	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/a21fb7ce-95f1-448f-a993-a717791bffd5/profile-9a6a240a-d616-498d-a364-204fd438a7d4.jpg	\N	student	2026-12-02 07:14:56.907776+00	https://whiiiscarx.acggoods.com/?from=share			golden	meg
509a8a14-0474-4bc6-8677-5c008e3b967d	Jahn	\N	\N	\N	student	2026-12-02 05:12:31.663227+00	\N	\N	\N	\N	\N
f6cf54b6-4e8d-4e69-ae0e-e411628c702c	akary_owo	\N	\N	\N	student	2026-12-02 06:38:00.656546+00	\N	\N	\N	\N	\N
f56bbe4c-5ea7-42f2-89a7-1f80aa8ef998	Chaoss	\N	\N	\N	student	2026-12-01 17:08:27.256934+00	\N	\N	\N	\N	\N
a19a0d24-5818-492a-b487-752ec94d8f64	naomi	\N	\N	\N	student	2026-12-03 02:04:42.22919+00	\N	\N	\N	shadow	\N
63974f50-2abe-4fe9-91a1-12d711973a03	manteca_fan	\N	\N	\N	student	2026-12-02 03:22:42.395068+00	\N	\N	\N	shadow	\N
fb333916-8743-4e35-83fe-17f6493f9ff1	_Din.Din_0	╰⏤𝓓𝐢𝒏𝙙⃝і́ᥒ ↖🍮⃞╮	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/fb333916-8743-4e35-83fe-17f6493f9ff1/profile-19edbef2-9340-4cac-9b1e-8ec9f7144065.jpg	\N	student	2026-12-03 20:20:08.111197+00		https://www.instagram.com/_din_din.0?knvt=MTRzeW95d3JoNTFrOA==		towntrap	meg
92c516fc-84d2-44b8-bf55-4f2526566ab6	Andrew_Elbot	Andrew Dalmont	\N	Fan de FNaF HS y los musicales de día y procrastinador por antonomasia de noche	student	2026-12-03 00:41:55.413912+00		https://www.instagram.com/hola.soy.andy0/		puppet	\N
5ba4321d-f091-40d7-b325-c014c0caa57b	Norkis	\N	\N	\N	student	2026-12-01 22:45:12.657072+00	\N	\N	\N	\N	\N
c39fc613-f609-4ef3-acbf-a5eb57861d42	chun	chun	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/c39fc613-f609-4ef3-acbf-a5eb57861d42/profile-d1a0b0e5-adfc-49a3-b3dc-0ea0aa0776af.jpg	\N	student	2026-12-04 03:22:32.438415+00				\N	\N
f15847c0-055d-403e-9345-34aa2df77cba	Luu	\N	\N	\N	student	2026-12-03 10:57:50.518287+00	\N	\N	\N	\N	\N
9991cf5e-d960-45a8-984f-3b469770a9f0	Tati	\N	\N	\N	student	2026-12-04 19:37:33.402416+00	\N	\N	\N	\N	\N
47dea884-f2bb-4160-bfff-e2b09ba80562	Nico_TBH	\N	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/47dea884-f2bb-4160-bfff-e2b09ba80562/profile-93b9d14f-37b1-4592-84fc-2a107b7e68f3.png	\N	student	2026-12-01 23:12:30.259551+00				abby	\N
37099344-798b-4430-b786-4da72e31cd3a	Misaky	\N	\N	\N	student	2026-12-02 01:13:36.655222+00	\N	\N	\N	\N	\N
5293a481-1b84-4b88-9043-e47426535b3d	Kayashima_mei	Kayashima_amon	\N	Miembro del dúo "TWO STARS"\nHermano gemelo idéntico de Kayashima Mei	student	2026-12-02 10:57:05.723486+00				bonnie	\N
c7a942b5-0669-4583-bbc4-3ddac5c65de4	Jinx	Jinx🍀⌛	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/c7a942b5-0669-4583-bbc4-3ddac5c65de4/profile-b8e0b4d6-dba2-4be9-86ca-2081e38782e6.jpg	⋆｡°✩ Coleccionista de momentos, canciones y personas que hacen ruido bonito. ♫₊˚\n\nPosible integrante de alguna banda, futura participante de una batalla de canto y sospechosa habitual de aparecer en lugares donde no debería estar. Se aceptan conversaciones inesperadas, recomendaciones musicales y, por supuesto, pudines.	student	2026-12-01 14:44:05.636332+00		https://www.instagram.com/senshitibu3?gwpx=NGRrZDVvanN6YWl2	https://x.com/Hen15_51neH	golden	Freedy
4238bf06-84a7-4a82-a6e6-19dda03213a7	Jhaden_	\N	\N	\N	student	2026-12-02 03:21:35.18194+00	\N	\N	\N	\N	\N
6482bd17-1d3c-45cc-80c0-fc14e0f010da	kiki_lingui	\N	\N	\N	student	2026-12-02 04:08:15.716451+00	\N	\N	\N	\N	\N
251eb7fe-21be-46c6-b1fc-df47825a03be	Warmi_Killa	\N	\N	\N	student	2026-12-02 04:08:51.089055+00	\N	\N	\N	\N	\N
13fcf4f1-220e-419d-8a8f-4904cc6d129c	Jake_Hal	\N	\N	\N	student	2026-12-02 04:09:22.400731+00	\N	\N	\N	\N	\N
91e01962-1a2e-4f31-ae72-23be4b6f467d	vzleya	\N	\N	\N	student	2026-12-02 04:44:23.914452+00	\N	\N	\N	\N	\N
d9db7c95-4be0-4aa5-b1c0-dd6f86964945	felix_.	𑁍ܓ💫˚₊  𝙁𝙚𝙡𝙞𝙭!	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/d9db7c95-4be0-4aa5-b1c0-dd6f86964945/profile-f6e8155c-8551-42f6-a293-b8d00c597173.jpg	𐔌 . 𓏲੭ ⋮  𝙄 𝙡𝙤𝙫𝙚 𝙋𝙧𝙚𝙨𝙩𝙤𝙣 𝙖𝙣𝙙 𝙁𝙡𝙞𝙣𝙩 .ᐟ ₊\n\n    𐔌 .  ᗢ ⋮  𝙁𝙖𝙣 1# 𝙤𝙛 𝘾𝙖𝙩𝙨.ᐟ ₊\n\n          𐔌 . ★ ⋮ 𝙈𝙐𝙇𝙏𝙄𝙁𝘼𝙉𝘿𝙊𝙈.ᐟ ₊\n\n                 𐔌 . ☘︎ ⋮ 𝙇𝙪𝙘𝙠𝙮 𝙢𝙮 𝙎𝙤𝙣.ᐟ ₊\n⦮ ⦯꠹	student	2026-12-02 06:20:43.116631+00		https://catreveal.straw.page/		shadow	\N
557a9b95-b6e7-45c0-bbd5-304414d7a649	Zare_idk	Zare	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/557a9b95-b6e7-45c0-bbd5-304414d7a649/profile-d9305920-acb8-4687-b5a2-ba55659b5698.png	Idk\nMe gusta el chisme \nAh y también dibujo	student	2026-12-02 04:40:57.837287+00		https://www.instagram.com/zarefan_14		shadow	\N
ca87107c-c763-41a7-a1a4-5f29625faff4	Thomas_Rockwell	\N	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/ca87107c-c763-41a7-a1a4-5f29625faff4/profile-8c41eec7-a7ff-418c-8997-f05be8481ffc.jpg	\N	student	2026-12-02 04:56:54.047509+00				\N	\N
a8e46cf7-a327-40c0-aa72-5fc7fbb3d06a	Mitsuki	\N	\N	\N	student	2026-12-02 04:57:56.373948+00	\N	\N	\N	\N	\N
691f9a53-effe-4233-9e54-7999afbdebce	Killua	\N	\N	\N	student	2026-12-02 04:58:46.994873+00	\N	\N	\N	\N	\N
43bd1d68-5be7-48db-bd50-f020fafe1934	vientoo	\N	\N	\N	student	2026-12-02 04:59:50.873955+00	\N	\N	\N	\N	\N
1f65f0aa-b3ee-426e-afbc-23b64af11f16	salo_lito	salo_litooo	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/1f65f0aa-b3ee-426e-afbc-23b64af11f16/profile-9c3aa2b9-3dc0-47e7-b175-6679517f4206.jpeg	me encantan los pugistos \nellos dominaran la tierra con su ternura ;3	student	2026-12-02 04:58:40.814193+00				\N	\N
c89e903b-ba66-42d9-8a3d-3738e1ee395d	nosoy_khrys	Khrys kakhá	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/c89e903b-ba66-42d9-8a3d-3738e1ee395d/profile-6094c2ab-4dfa-4734-808d-14a3a8cb7f44.png	Soy solo un chico que ama estar con sus amigos y algún día quisiera ser una cuchara	student	2026-12-01 17:11:30.283037+00				bonnie	\N
12df2efd-ff23-4a42-ae2d-bcd19858e3a1	snorlaxgamer777_YT	snorlaxgamer777	\N	67	student	2026-12-02 05:20:29.859542+00				foxy	\N
39553638-40aa-4815-88fb-b8ac89824e85	Lechuang	\N	\N	\N	student	2026-12-02 14:05:22.635277+00	\N	\N	\N	\N	\N
547c8e30-aa06-493f-ba19-4215ac37e42e	Battix_Aster	\N	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/547c8e30-aa06-493f-ba19-4215ac37e42e/profile-18f6a5d2-51b1-44f6-af17-5eeb9c1a4868.png	Subcultura gótica 🦇 \n💜💚🖤	student	2026-12-02 04:05:04.678934+00				towntrap	\N
59f8a7fe-6cc1-4ab7-9118-306ce3e88168	Alyden_YT	Lyli	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/59f8a7fe-6cc1-4ab7-9118-306ce3e88168/profile-02ed9a8f-9a52-40cf-bb5d-73a0a3308525.jpg	Holii soy Lyli pero prefiero que me digan lin , me encanta tocar la guitarra y cantar jejeje aunque soy un poco tímida al principio luego agarro confianza:D	student	2026-12-02 16:22:52.973872+00				bonnie	\N
a8e98303-4325-4c73-8073-a67708481a6e	Saffron	Saffron	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/a8e98303-4325-4c73-8073-a67708481a6e/profile-40eba21c-94ea-478f-8ffd-6c5684d29525.jpg	[Mi presencia es necesaria. Es lo que desata ser tratado con injusticia. Nazco del dolor pero también de la protección. Soy la segunda voz de un dueto y resuena con fuerza por su necesidad de brillar.]\n\nIntegrante de True Colors.\n\n-Bloomy's Shadow	student	2026-12-01 20:02:27.74896+00		https://www.instagram.com/xspfrancis?jplx=MTNlOTY1dG1sZ3NkZA==		golden	\N
956c6f62-0416-4110-be61-d8131532c144	diesc.a	\N	\N	\N	student	2026-12-02 19:10:17.729835+00	\N	\N	\N	\N	\N
dff6df07-1e30-4722-9897-8dc90b2f3189	Rossy_la_constelacion	Rossy💜	\N	\N	student	2026-12-02 14:15:40.954127+00				shadow	\N
5d257256-05e8-42d9-80e7-de2d476a1b18	Rojo2231c	\N	\N	\N	student	2026-12-02 19:26:31.7739+00	\N	\N	\N	foxy	\N
50a096cd-3729-45a3-a323-3ede322c1c74	Polli_papa18	Abel pro	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/50a096cd-3729-45a3-a323-3ede322c1c74/profile-6960e20e-a5ce-4544-93a1-41b1fc39e317.png	\N	student	2026-12-02 23:05:27.123201+00				bonnie	\N
a41fded6-adb4-4c2b-9188-6bf50e96dd23	babycakezftw	BabyCakez [KRIS]	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/a41fded6-adb4-4c2b-9188-6bf50e96dd23/profile-0da02963-5ec7-40d2-a67c-9d77b4276e6b.jpg	hola	student	2026-12-01 14:43:37.788524+00				bonnie	\N
f4d7dece-0c7b-43e2-9422-42c819ad75a3	alteire	Altair	\N	Procastinador profesional\nDinero dinero dinero, vamos al dinero	student	2026-12-02 20:26:28.253312+00				shadow	\N
e184e65e-c644-465d-b541-3f897e6ac599	Ivara_DM	Ivara D.M.	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/e184e65e-c644-465d-b541-3f897e6ac599/profile-b2d1a39c-8275-4349-9e6f-e71855dfaa60.jpeg	☾ Estudiante de diseño gráfico / Iniciando una cuenta de arte :>\n♪ Diploma en canto.\n★ Multifandom (Pero siempre vuelvo a donde fui feliz hehe), viciada en Brawl, algún día volveré a Genshin, amo leer (Novelas, filosofía, ciencia ficción, entre otras), viciada en pelis también y sabelotodo en Disney y... tan tan.\n\nGracias por leer <3	student	2026-12-03 04:57:15.225998+00		https://www.instagram.com/ivara.00/		meg	shadow
4f8c0ec2-bb28-4484-95fc-57642009cb99	Nss	Nss	\N	He/She	student	2026-12-02 15:36:44.647464+00				\N	\N
2f1567f5-224d-4c42-ac89-a91627a033c6	elhoyo	\N	\N	\N	student	2026-12-02 20:46:40.307818+00	\N	\N	\N	\N	\N
b64bbc86-58b0-4692-a620-6af404d68d50	Akiritaaa	\N	\N	\N	student	2026-12-02 20:50:46.3983+00	\N	\N	\N	Freedy	\N
20c24a74-8b08-443c-b297-4ccab6ba9ae4	Maffinsleep	Maffin	\N	\N	student	2026-12-03 00:34:39.772195+00				shadow	\N
8b23ac7c-60c8-4bba-ab43-302c709dc151	Adri	Adri	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/8b23ac7c-60c8-4bba-ab43-302c709dc151/profile-a451a708-383e-4aac-9ede-2c9e7858f767.png	Soy la novia de Owynn UwU	student	2026-12-03 00:42:51.776732+00				towntrap	\N
f5654ca8-acfd-4468-b462-b3d6e7de2a61	kayashima_mei	\N	\N	Miembro del dúo ¨TWO STARS¨ \nHermana gemela idéntica de kayashima amon	student	2026-12-03 03:57:35.635207+00				bonnie	\N
fafca8fc-e197-438f-9d62-3d47725c48a1	nico_uwuwu	Nicopapa	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/fafca8fc-e197-438f-9d62-3d47725c48a1/profile-ea76ab08-82d6-4063-9404-a2408be954fb.jpg	Si	student	2026-12-03 21:04:34.958398+00				towntrap	\N
41105e54-8eb7-4e09-b1ff-cbc0bf4d3102	tuntunsahur	\N	\N	\N	student	2026-12-03 21:30:30.067149+00	\N	\N	\N	\N	\N
66ecacdf-272e-4a4a-b0d4-d24f9f240fed	lechuzarosarabiosa666	\N	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/66ecacdf-272e-4a4a-b0d4-d24f9f240fed/profile-9887b253-febd-487e-ba01-9aae31ab097a.png	\N	student	2026-12-02 04:10:31.226411+00				meg	\N
13eed1cd-5443-4b42-8225-dc6abece83eb	LaGranTrixie	LaGranTrixie	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/13eed1cd-5443-4b42-8225-dc6abece83eb/profile-696f5f03-27ec-4a21-a49a-0da4632d408e.jpg	Hola, me llamo Sahid y tengo 20\nSoy hombre por si las dudas	student	2026-12-03 21:13:39.284578+00		https://www.instagram.com/lagrantrixie?gwpx=MXIxNXEzajFpcWhrNQ==		shadow	meg
42bb5e04-226e-4b8c-bdd2-e2247cf1a484	Melix2808	Cherry 🍒🧁	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/42bb5e04-226e-4b8c-bdd2-e2247cf1a484/profile-b446eab9-1c0e-423e-8fdf-aa82f6b8ef77.png	Compren mis postres, no se van a arrepentir <3 🧁\nPero no me acusen con el profe, xfavor ;;	student	2026-12-02 01:20:06.8281+00		https://www.instagram.com/melix2808/		Freedy	shadow
43265016-50f9-4e18-8d02-47edf84508b8	camaron_qnoduerme	Cameron Parker	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/43265016-50f9-4e18-8d02-47edf84508b8/profile-32e00443-fef3-4a27-a75b-e80df2548c77.png	Soy un camarón pero no duermo así que no me lleva la corriente\nCEO de la camaronada gambitense\nAmante de las papas fritas Mr. Fry y la empanada de ají de pollo del Tambo y los makis furai y las hamburguesas y el lomo saltado y	student	2026-12-02 05:04:16.321254+00		https://www.instagram.com/camaronsinartista/	https://whatsapp.com/channel/0029Vb8s9tKF1YlTLCEDEc0G	shadow	puppet
1f2f5073-d96c-43a2-abf1-8e5857f97dc5	blissyuwuwu	blissy !!	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/1f2f5073-d96c-43a2-abf1-8e5857f97dc5/profile-0816b575-4902-46e9-9c8f-69c06183dcd2.png	he / she	student	2026-12-04 02:43:36.855772+00				\N	\N
0193d055-1986-4cfd-90dc-bbd2d91836f7	Zuka	\N	\N	\N	student	2026-12-04 08:34:55.666194+00	\N	\N	\N	deuz	shadow
f419a3ed-1be7-4bab-a30e-b1837f8ba40f	SebastianSantacruz	\N	\N	\N	student	2026-12-04 21:50:58.941665+00	\N	\N	\N	\N	\N
b07fc833-9c48-4390-9bad-81adc06e1dd6	Anji	Anjisita	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/b07fc833-9c48-4390-9bad-81adc06e1dd6/profile-8c859ae0-e12b-4782-a881-9386d2a93a33.jpg	Qué? Qué quién soy yo?	student	2026-12-02 15:08:36.333771+00				golden	Freedy
069e8280-d3f5-4fd9-849a-fdde414914f4	JFabianSandoval	El Vasija Pura	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/069e8280-d3f5-4fd9-849a-fdde414914f4/profile-a0c7266d-34bd-45df-973b-6a9126dbc203.jpg	Ing. de Software | UPC\nTop VideoGames: Hollow Knight · Valorant · CS\nStyle: Powerlifting · Cosplay\nMultifacético por naturaleza, Platino por elección	student	2026-12-03 04:06:03.902612+00		https://www.instagram.com/fabian_elohim/		puppet	\N
0d5fd838-1c9b-489c-bf97-a0c2dc51b259	eltodopower	\N	\N	\N	student	2026-12-03 16:05:02.091017+00	\N	\N	\N	\N	\N
8f180c50-da4b-49ff-9675-26cf285f6928	Bl0omy	Bloomy Evergreen	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/8f180c50-da4b-49ff-9675-26cf285f6928/profile-f3ba5554-32f4-4a8e-993d-87cf99051bcd.png	-Lider de "True Colors"\n-Me gusta jugar Club penguin	student	2026-12-01 03:34:02.421902+00		https://www.instagram.com/bloomysc/		golden	ann_chica
56eed30d-24de-41e5-af65-093b9512b1f7	josue	ann chica	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/56eed30d-24de-41e5-af65-093b9512b1f7/profile-90bf379b-a143-4fa5-ad9c-5452d54281cb.png	Lider del grupo de computo  y programador de la aplicacion uwu	admin	2026-11-30 19:43:10.398274+00			https://josu246.github.io/fnafhs-school-news/	ann_chica	puppet
2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	Sammuelito	𝑆αｍｍυ ♥︎ 𝒯օ𝑤𝚗 ︴🍏!	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2/profile-070f3739-ce32-45ea-83ad-019f0c34f3c5.png	𝑆𝒶𝒎𝖒𝗎 ♥︎ 𝒯օ𝑤η \n𝕻𝖗𝑜n𝒐ო. ︴ él\n𝒴ᥙmᥱsһі⍴⍴ᥱ𝙧 -  𝖘𝘦𝘭𝘦𝘤𝘵𝘪𝘷𝘦 ׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅׅ𝑠ℎα𝑟𝑖𝑛𝑔\n𝑠𝑢𝑝𝑒𝙧  ⨍ɑׁׅ𝐧  ძᥱ  fnafhs\n\nOkey medio descripción de mí y no de mi oc	student	2026-12-03 04:01:48.693583+00		https://www.tiktok.com/@samuuuuh_?_r=1&_t=ZS-9BvcDVrAGUk	https://yumeship.app/s/fVNiSEdM4h	towntrap	\N
1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336	Daymohn	DayMohn	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/1dc46fd3-aaa0-4bf8-8d5e-2c3e2058e336/profile-2a095f22-c5e3-4a3c-a1bd-95bcb856c2a3.png	miau\n¿Quieren pines?	student	2026-12-02 04:04:39.45093+00				meg	bonnie
73e8dd44-f1d8-4ff5-8926-69feb49cf813	L_Box	L B■X	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/73e8dd44-f1d8-4ff5-8926-69feb49cf813/profile-0716a1d3-31be-463f-bf3c-45e285fae7f8.jpg	Una yumeshipper de puppet, soy parte de la banda de los yumefracasados, nomedejenenflop	student	2026-12-04 02:39:48.137855+00				puppet	\N
db582146-f1fe-4f89-8bb7-42f83d6c21f9	cwp_clown	Mika	https://nxgprxehhenswkgafpgb.supabase.co/storage/v1/object/public/article-images/db582146-f1fe-4f89-8bb7-42f83d6c21f9/profile-690ff761-f72d-4f00-9e06-08611671938e.jpg	Un guitarrista, amante del flan, fiestas y payasos!! \n\nHe / Him—Emoji: 🎪	student	2026-12-04 02:49:14.287782+00		https://www.instagram.com/cwp_coffee?avpt=dzE3cDdwdDBocXU2		\N	\N
\.


--
-- TOC entry 4171 (class 0 OID 18193)
-- Dependencies: 353
-- Data for Name: team_elections; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.team_elections (id, team, status, started_at, ends_at, winner_id, created_at, closed_at) FROM stdin;
24613a96-28cb-45d3-85e0-70ed15a32da6	abby	open	2026-12-03 00:25:18.021+00	2026-12-04 00:25:18.021+00	\N	2026-12-03 00:25:18.021+00	\N
9483acbd-1516-4d42-a3e2-e3cf0fcc75ca	puppet	open	2026-12-03 04:50:19.074997+00	2026-12-04 04:50:19.074997+00	\N	2026-12-03 04:50:19.074997+00	\N
7b0508a3-9eec-48bc-9c51-c091b4c8f8cb	foxy	closed	2026-12-02 19:27:46.18+00	2026-12-03 19:27:46.18+00	5d257256-05e8-42d9-80e7-de2d476a1b18	2026-12-02 19:27:46.18+00	2026-12-03 19:27:46.18+00
c53bd06b-4f1b-4a02-a6ab-ee296c40a2e2	golden	closed	2026-12-02 06:22:02.962+00	2026-12-03 06:22:02.962+00	8f180c50-da4b-49ff-9675-26cf285f6928	2026-12-02 06:22:02.962+00	2026-12-03 06:22:02.962+00
071e5fba-4e27-4bb4-8bcf-9ebf075309f8	shadow	closed	2026-12-02 14:25:44.29+00	2026-12-03 14:25:44.29+00	dff6df07-1e30-4722-9897-8dc90b2f3189	2026-12-02 14:25:44.29+00	2026-12-03 14:25:44.29+00
c76d5931-af9a-40a1-9422-b3a1d0e23c2c	ann_chica	superseded	2026-12-02 05:56:29.875+00	2026-12-03 05:56:29.875+00	56eed30d-24de-41e5-af65-093b9512b1f7	2026-12-02 05:56:29.875+00	2026-12-03 05:56:29.875+00
67399059-29a9-43f1-aafd-f9c71abba667	ann_chica	pending	\N	\N	\N	2026-12-03 20:20:57.511521+00	\N
eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada	bonnie	closed	2026-12-02 05:51:20.048+00	2026-12-03 05:51:20.048+00	c89e903b-ba66-42d9-8a3d-3738e1ee395d	2026-12-02 05:51:20.048+00	2026-12-03 05:51:20.048+00
cccf4f46-43a4-459a-9864-3297ba5a665a	towntrap	closed	2026-12-03 00:58:23.351+00	2026-12-04 00:58:23.351+00	2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	2026-12-03 00:58:23.351+00	2026-12-04 00:58:23.351+00
\.


--
-- TOC entry 4165 (class 0 OID 17805)
-- Dependencies: 341
-- Data for Name: team_votes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.team_votes (voter_id, candidate_id, team, created_at, election_id) FROM stdin;
fb333916-8743-4e35-83fe-17f6493f9ff1	2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	towntrap	2026-12-03 20:33:57.020278+00	cccf4f46-43a4-459a-9864-3297ba5a665a
fafca8fc-e197-438f-9d62-3d47725c48a1	2edeec6e-bbc2-4b9e-8ac7-70dce54f2bd2	towntrap	2026-12-03 21:06:54.395877+00	cccf4f46-43a4-459a-9864-3297ba5a665a
73e8dd44-f1d8-4ff5-8926-69feb49cf813	92c516fc-84d2-44b8-bf55-4f2526566ab6	puppet	2026-12-04 02:55:37.816929+00	9483acbd-1516-4d42-a3e2-e3cf0fcc75ca
c89e903b-ba66-42d9-8a3d-3738e1ee395d	c89e903b-ba66-42d9-8a3d-3738e1ee395d	bonnie	2026-12-02 05:51:20.048+00	eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada
56eed30d-24de-41e5-af65-093b9512b1f7	56eed30d-24de-41e5-af65-093b9512b1f7	ann_chica	2026-12-02 05:56:29.875+00	c76d5931-af9a-40a1-9422-b3a1d0e23c2c
47dea884-f2bb-4160-bfff-e2b09ba80562	c89e903b-ba66-42d9-8a3d-3738e1ee395d	bonnie	2026-12-02 06:13:05.592+00	eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada
8f180c50-da4b-49ff-9675-26cf285f6928	8f180c50-da4b-49ff-9675-26cf285f6928	golden	2026-12-02 06:22:02.962+00	c53bd06b-4f1b-4a02-a6ab-ee296c40a2e2
a8e98303-4325-4c73-8073-a67708481a6e	8f180c50-da4b-49ff-9675-26cf285f6928	golden	2026-12-02 06:24:21.736+00	c53bd06b-4f1b-4a02-a6ab-ee296c40a2e2
a21fb7ce-95f1-448f-a993-a717791bffd5	a21fb7ce-95f1-448f-a993-a717791bffd5	golden	2026-12-02 07:16:03.906+00	c53bd06b-4f1b-4a02-a6ab-ee296c40a2e2
dff6df07-1e30-4722-9897-8dc90b2f3189	dff6df07-1e30-4722-9897-8dc90b2f3189	shadow	2026-12-02 14:25:44.29+00	071e5fba-4e27-4bb4-8bcf-9ebf075309f8
59f8a7fe-6cc1-4ab7-9118-306ce3e88168	c89e903b-ba66-42d9-8a3d-3738e1ee395d	bonnie	2026-12-02 16:30:58.157+00	eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada
5d257256-05e8-42d9-80e7-de2d476a1b18	5d257256-05e8-42d9-80e7-de2d476a1b18	foxy	2026-12-02 19:27:46.18+00	7b0508a3-9eec-48bc-9c51-c091b4c8f8cb
7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	7ff0cea0-f6de-413e-ac87-76b0d43f2bcb	abby	2026-12-03 00:25:18.021+00	24613a96-28cb-45d3-85e0-70ed15a32da6
8b23ac7c-60c8-4bba-ab43-302c709dc151	8b23ac7c-60c8-4bba-ab43-302c709dc151	towntrap	2026-12-03 00:58:23.351+00	cccf4f46-43a4-459a-9864-3297ba5a665a
5293a481-1b84-4b88-9043-e47426535b3d	f5654ca8-acfd-4468-b462-b3d6e7de2a61	bonnie	2026-12-03 04:16:48.441+00	eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada
f5654ca8-acfd-4468-b462-b3d6e7de2a61	5293a481-1b84-4b88-9043-e47426535b3d	bonnie	2026-12-03 04:18:18.746+00	eec6b5dd-82e7-4cd9-ad78-f7b0ea32dada
92c516fc-84d2-44b8-bf55-4f2526566ab6	92c516fc-84d2-44b8-bf55-4f2526566ab6	puppet	2026-12-03 04:50:19.074997+00	9483acbd-1516-4d42-a3e2-e3cf0fcc75ca
43265016-50f9-4e18-8d02-47edf84508b8	43265016-50f9-4e18-8d02-47edf84508b8	shadow	2026-12-03 04:50:28.593364+00	071e5fba-4e27-4bb4-8bcf-9ebf075309f8
43265016-50f9-4e18-8d02-47edf84508b8	92c516fc-84d2-44b8-bf55-4f2526566ab6	puppet	2026-12-03 04:51:00.647146+00	9483acbd-1516-4d42-a3e2-e3cf0fcc75ca
069e8280-d3f5-4fd9-849a-fdde414914f4	069e8280-d3f5-4fd9-849a-fdde414914f4	puppet	2026-12-03 05:16:33.164238+00	9483acbd-1516-4d42-a3e2-e3cf0fcc75ca
42bb5e04-226e-4b8c-bdd2-e2247cf1a484	42bb5e04-226e-4b8c-bdd2-e2247cf1a484	shadow	2026-12-03 05:23:48.325531+00	071e5fba-4e27-4bb4-8bcf-9ebf075309f8
\.


--
-- TOC entry 3900 (class 2606 OID 18436)
-- Name: article_editorial_reviews article_editorial_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_editorial_reviews
    ADD CONSTRAINT article_editorial_reviews_pkey PRIMARY KEY (id);


--
-- TOC entry 3832 (class 2606 OID 17687)
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);


--
-- TOC entry 3856 (class 2606 OID 17902)
-- Name: band_join_requests band_join_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_join_requests
    ADD CONSTRAINT band_join_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 3850 (class 2606 OID 17861)
-- Name: band_members band_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_members
    ADD CONSTRAINT band_members_pkey PRIMARY KEY (user_id);


--
-- TOC entry 3847 (class 2606 OID 17845)
-- Name: bands bands_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bands
    ADD CONSTRAINT bands_pkey PRIMARY KEY (id);


--
-- TOC entry 3864 (class 2606 OID 17958)
-- Name: comment_reactions comment_reactions_comment_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_reactions
    ADD CONSTRAINT comment_reactions_comment_id_user_id_key UNIQUE (comment_id, user_id);


--
-- TOC entry 3866 (class 2606 OID 17956)
-- Name: comment_reactions comment_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_reactions
    ADD CONSTRAINT comment_reactions_pkey PRIMARY KEY (id);


--
-- TOC entry 3860 (class 2606 OID 17927)
-- Name: comment_replies comment_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_replies
    ADD CONSTRAINT comment_replies_pkey PRIMARY KEY (id);


--
-- TOC entry 3839 (class 2606 OID 17701)
-- Name: comments comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);


--
-- TOC entry 3890 (class 2606 OID 18380)
-- Name: department_candidates department_candidates_election_id_candidate_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_candidates
    ADD CONSTRAINT department_candidates_election_id_candidate_id_key UNIQUE (election_id, candidate_id);


--
-- TOC entry 3892 (class 2606 OID 18378)
-- Name: department_candidates department_candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_candidates
    ADD CONSTRAINT department_candidates_pkey PRIMARY KEY (id);


--
-- TOC entry 3885 (class 2606 OID 18322)
-- Name: department_content department_content_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_content
    ADD CONSTRAINT department_content_pkey PRIMARY KEY (id);


--
-- TOC entry 3888 (class 2606 OID 18352)
-- Name: department_elections department_elections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_elections
    ADD CONSTRAINT department_elections_pkey PRIMARY KEY (id);


--
-- TOC entry 3877 (class 2606 OID 18284)
-- Name: department_members department_members_department_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_members
    ADD CONSTRAINT department_members_department_id_user_id_key UNIQUE (department_id, user_id);


--
-- TOC entry 3880 (class 2606 OID 18282)
-- Name: department_members department_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_members
    ADD CONSTRAINT department_members_pkey PRIMARY KEY (id);


--
-- TOC entry 3894 (class 2606 OID 18399)
-- Name: department_votes department_votes_election_id_voter_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_election_id_voter_id_key UNIQUE (election_id, voter_id);


--
-- TOC entry 3896 (class 2606 OID 18397)
-- Name: department_votes department_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_pkey PRIMARY KEY (id);


--
-- TOC entry 3873 (class 2606 OID 18267)
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- TOC entry 3875 (class 2606 OID 18269)
-- Name: departments departments_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_slug_key UNIQUE (slug);


--
-- TOC entry 3827 (class 2606 OID 17665)
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- TOC entry 3829 (class 2606 OID 17667)
-- Name: profiles profiles_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_username_key UNIQUE (username);


--
-- TOC entry 3871 (class 2606 OID 18204)
-- Name: team_elections team_elections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_elections
    ADD CONSTRAINT team_elections_pkey PRIMARY KEY (id);


--
-- TOC entry 3898 (class 1259 OID 18447)
-- Name: article_editorial_reviews_article_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX article_editorial_reviews_article_idx ON public.article_editorial_reviews USING btree (article_id, created_at DESC);


--
-- TOC entry 3830 (class 1259 OID 17724)
-- Name: articles_day_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_day_date_idx ON public.articles USING btree (day_of_week, edition_date);


--
-- TOC entry 3833 (class 1259 OID 17725)
-- Name: articles_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_status_idx ON public.articles USING btree (status);


--
-- TOC entry 3853 (class 1259 OID 17913)
-- Name: band_join_requests_band_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX band_join_requests_band_status_idx ON public.band_join_requests USING btree (band_id, status);


--
-- TOC entry 3854 (class 1259 OID 17914)
-- Name: band_join_requests_one_pending_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX band_join_requests_one_pending_idx ON public.band_join_requests USING btree (band_id, user_id) WHERE (status = 'pending'::text);


--
-- TOC entry 3848 (class 1259 OID 17872)
-- Name: band_members_band_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX band_members_band_idx ON public.band_members USING btree (band_id);


--
-- TOC entry 3844 (class 1259 OID 17852)
-- Name: bands_leader_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX bands_leader_unique ON public.bands USING btree (leader_id);


--
-- TOC entry 3845 (class 1259 OID 17851)
-- Name: bands_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX bands_name_unique ON public.bands USING btree (lower(name));


--
-- TOC entry 3862 (class 1259 OID 17974)
-- Name: comment_reactions_article_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comment_reactions_article_idx ON public.comment_reactions USING btree (article_id);


--
-- TOC entry 3858 (class 1259 OID 17943)
-- Name: comment_replies_comment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comment_replies_comment_idx ON public.comment_replies USING btree (comment_id, created_at);


--
-- TOC entry 3837 (class 1259 OID 17726)
-- Name: comments_article_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comments_article_idx ON public.comments USING btree (article_id);


--
-- TOC entry 3882 (class 1259 OID 18339)
-- Name: department_content_author_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_content_author_idx ON public.department_content USING btree (author_id, created_at DESC);


--
-- TOC entry 3883 (class 1259 OID 18338)
-- Name: department_content_feed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_content_feed_idx ON public.department_content USING btree (department_id, status, created_at DESC);


--
-- TOC entry 3886 (class 1259 OID 18368)
-- Name: department_elections_department_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_elections_department_idx ON public.department_elections USING btree (department_id, created_at DESC);


--
-- TOC entry 3878 (class 1259 OID 18301)
-- Name: department_members_department_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_members_department_idx ON public.department_members USING btree (department_id, status);


--
-- TOC entry 3881 (class 1259 OID 18300)
-- Name: department_members_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_members_user_idx ON public.department_members USING btree (user_id, status);


--
-- TOC entry 3897 (class 1259 OID 18425)
-- Name: department_votes_results_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX department_votes_results_idx ON public.department_votes USING btree (election_id, candidate_id);


--
-- TOC entry 3834 (class 1259 OID 18083)
-- Name: idx_articles_day_cat; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_day_cat ON public.articles USING btree (day_of_week, category) WHERE (status = 'published'::text);


--
-- TOC entry 3835 (class 1259 OID 18082)
-- Name: idx_articles_feed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_feed ON public.articles USING btree (edition_date DESC, created_at DESC) WHERE (status = 'published'::text);


--
-- TOC entry 3836 (class 1259 OID 18084)
-- Name: idx_articles_status_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_articles_status_created ON public.articles USING btree (status, created_at DESC);


--
-- TOC entry 3851 (class 1259 OID 18090)
-- Name: idx_band_members_band; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_band_members_band ON public.band_members USING btree (band_id);


--
-- TOC entry 3852 (class 1259 OID 18091)
-- Name: idx_band_members_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_band_members_user ON public.band_members USING btree (user_id);


--
-- TOC entry 3857 (class 1259 OID 18092)
-- Name: idx_band_requests_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_band_requests_pending ON public.band_join_requests USING btree (created_at) WHERE (status = 'pending'::text);


--
-- TOC entry 3840 (class 1259 OID 18085)
-- Name: idx_comments_article; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_comments_article ON public.comments USING btree (article_id, created_at);


--
-- TOC entry 3824 (class 1259 OID 18088)
-- Name: idx_profiles_team; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_team ON public.profiles USING btree (username) WHERE (team IS NOT NULL);


--
-- TOC entry 3825 (class 1259 OID 18125)
-- Name: idx_profiles_team2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_team2 ON public.profiles USING btree (team2) WHERE (team2 IS NOT NULL);


--
-- TOC entry 3867 (class 1259 OID 18087)
-- Name: idx_reactions_article; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reactions_article ON public.comment_reactions USING btree (article_id);


--
-- TOC entry 3861 (class 1259 OID 18086)
-- Name: idx_replies_article; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_replies_article ON public.comment_replies USING btree (article_id, created_at);


--
-- TOC entry 3868 (class 1259 OID 18210)
-- Name: idx_team_elections_team_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_team_elections_team_created ON public.team_elections USING btree (team, created_at DESC);


--
-- TOC entry 3841 (class 1259 OID 18218)
-- Name: idx_team_votes_election; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_team_votes_election ON public.team_votes USING btree (election_id);


--
-- TOC entry 3842 (class 1259 OID 18089)
-- Name: idx_team_votes_team; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_team_votes_team ON public.team_votes USING btree (team);


--
-- TOC entry 3869 (class 1259 OID 18211)
-- Name: team_elections_one_active_per_team_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX team_elections_one_active_per_team_uidx ON public.team_elections USING btree (team) WHERE (status = ANY (ARRAY['pending'::text, 'open'::text]));


--
-- TOC entry 3843 (class 1259 OID 18217)
-- Name: team_votes_election_voter_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX team_votes_election_voter_uidx ON public.team_votes USING btree (election_id, voter_id);


--
-- TOC entry 3939 (class 2620 OID 17878)
-- Name: bands trg_bands_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_bands_guard BEFORE UPDATE ON public.bands FOR EACH ROW EXECUTE FUNCTION public.bands_guard();


--
-- TOC entry 3938 (class 2620 OID 18222)
-- Name: profiles trg_team_representative_departure; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_team_representative_departure BEFORE UPDATE OF team, team2 ON public.profiles FOR EACH ROW WHEN (((old.team IS DISTINCT FROM new.team) OR (old.team2 IS DISTINCT FROM new.team2))) EXECUTE FUNCTION public.handle_team_representative_departure();


--
-- TOC entry 3936 (class 2606 OID 18437)
-- Name: article_editorial_reviews article_editorial_reviews_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_editorial_reviews
    ADD CONSTRAINT article_editorial_reviews_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 3937 (class 2606 OID 18442)
-- Name: article_editorial_reviews article_editorial_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.article_editorial_reviews
    ADD CONSTRAINT article_editorial_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3902 (class 2606 OID 17688)
-- Name: articles articles_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3911 (class 2606 OID 17903)
-- Name: band_join_requests band_join_requests_band_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_join_requests
    ADD CONSTRAINT band_join_requests_band_id_fkey FOREIGN KEY (band_id) REFERENCES public.bands(id) ON DELETE CASCADE;


--
-- TOC entry 3912 (class 2606 OID 17908)
-- Name: band_join_requests band_join_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_join_requests
    ADD CONSTRAINT band_join_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- TOC entry 3909 (class 2606 OID 17867)
-- Name: band_members band_members_band_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_members
    ADD CONSTRAINT band_members_band_id_fkey FOREIGN KEY (band_id) REFERENCES public.bands(id) ON DELETE CASCADE;


--
-- TOC entry 3910 (class 2606 OID 17862)
-- Name: band_members band_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.band_members
    ADD CONSTRAINT band_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3908 (class 2606 OID 17846)
-- Name: bands bands_leader_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bands
    ADD CONSTRAINT bands_leader_id_fkey FOREIGN KEY (leader_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3916 (class 2606 OID 17959)
-- Name: comment_reactions comment_reactions_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_reactions
    ADD CONSTRAINT comment_reactions_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 3917 (class 2606 OID 17964)
-- Name: comment_reactions comment_reactions_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_reactions
    ADD CONSTRAINT comment_reactions_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.comments(id) ON DELETE CASCADE;


--
-- TOC entry 3918 (class 2606 OID 17969)
-- Name: comment_reactions comment_reactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_reactions
    ADD CONSTRAINT comment_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- TOC entry 3913 (class 2606 OID 17928)
-- Name: comment_replies comment_replies_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_replies
    ADD CONSTRAINT comment_replies_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 3914 (class 2606 OID 17938)
-- Name: comment_replies comment_replies_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_replies
    ADD CONSTRAINT comment_replies_author_id_fkey FOREIGN KEY (author_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- TOC entry 3915 (class 2606 OID 17933)
-- Name: comment_replies comment_replies_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment_replies
    ADD CONSTRAINT comment_replies_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.comments(id) ON DELETE CASCADE;


--
-- TOC entry 3903 (class 2606 OID 17702)
-- Name: comments comments_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 3904 (class 2606 OID 17707)
-- Name: comments comments_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comments
    ADD CONSTRAINT comments_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3929 (class 2606 OID 18386)
-- Name: department_candidates department_candidates_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_candidates
    ADD CONSTRAINT department_candidates_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3930 (class 2606 OID 18381)
-- Name: department_candidates department_candidates_election_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_candidates
    ADD CONSTRAINT department_candidates_election_id_fkey FOREIGN KEY (election_id) REFERENCES public.department_elections(id) ON DELETE CASCADE;


--
-- TOC entry 3923 (class 2606 OID 18328)
-- Name: department_content department_content_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_content
    ADD CONSTRAINT department_content_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3924 (class 2606 OID 18323)
-- Name: department_content department_content_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_content
    ADD CONSTRAINT department_content_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;


--
-- TOC entry 3925 (class 2606 OID 18333)
-- Name: department_content department_content_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_content
    ADD CONSTRAINT department_content_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3926 (class 2606 OID 18363)
-- Name: department_elections department_elections_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_elections
    ADD CONSTRAINT department_elections_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE RESTRICT;


--
-- TOC entry 3927 (class 2606 OID 18353)
-- Name: department_elections department_elections_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_elections
    ADD CONSTRAINT department_elections_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;


--
-- TOC entry 3928 (class 2606 OID 18358)
-- Name: department_elections department_elections_winner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_elections
    ADD CONSTRAINT department_elections_winner_id_fkey FOREIGN KEY (winner_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3920 (class 2606 OID 18295)
-- Name: department_members department_members_appointed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_members
    ADD CONSTRAINT department_members_appointed_by_fkey FOREIGN KEY (appointed_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3921 (class 2606 OID 18285)
-- Name: department_members department_members_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_members
    ADD CONSTRAINT department_members_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;


--
-- TOC entry 3922 (class 2606 OID 18290)
-- Name: department_members department_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_members
    ADD CONSTRAINT department_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3931 (class 2606 OID 18415)
-- Name: department_votes department_votes_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3932 (class 2606 OID 18405)
-- Name: department_votes department_votes_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id) ON DELETE CASCADE;


--
-- TOC entry 3933 (class 2606 OID 18420)
-- Name: department_votes department_votes_election_id_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_election_id_candidate_id_fkey FOREIGN KEY (election_id, candidate_id) REFERENCES public.department_candidates(election_id, candidate_id) ON DELETE RESTRICT;


--
-- TOC entry 3934 (class 2606 OID 18400)
-- Name: department_votes department_votes_election_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_election_id_fkey FOREIGN KEY (election_id) REFERENCES public.department_elections(id) ON DELETE RESTRICT;


--
-- TOC entry 3935 (class 2606 OID 18410)
-- Name: department_votes department_votes_voter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.department_votes
    ADD CONSTRAINT department_votes_voter_id_fkey FOREIGN KEY (voter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3901 (class 2606 OID 17668)
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- TOC entry 3919 (class 2606 OID 18205)
-- Name: team_elections team_elections_winner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_elections
    ADD CONSTRAINT team_elections_winner_id_fkey FOREIGN KEY (winner_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- TOC entry 3905 (class 2606 OID 17818)
-- Name: team_votes team_votes_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_votes
    ADD CONSTRAINT team_votes_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 3906 (class 2606 OID 18212)
-- Name: team_votes team_votes_election_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_votes
    ADD CONSTRAINT team_votes_election_id_fkey FOREIGN KEY (election_id) REFERENCES public.team_elections(id) ON DELETE RESTRICT;


--
-- TOC entry 3907 (class 2606 OID 17813)
-- Name: team_votes team_votes_voter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_votes
    ADD CONSTRAINT team_votes_voter_id_fkey FOREIGN KEY (voter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- TOC entry 4126 (class 3256 OID 18067)
-- Name: comment_reactions Anyone can read comment reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can read comment reactions" ON public.comment_reactions FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4123 (class 3256 OID 18064)
-- Name: comment_replies Anyone can read comment replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can read comment replies" ON public.comment_replies FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4124 (class 3256 OID 18065)
-- Name: comment_replies Authenticated users create own replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users create own replies" ON public.comment_replies FOR INSERT TO authenticated WITH CHECK ((author_id = auth.uid()));


--
-- TOC entry 4125 (class 3256 OID 18066)
-- Name: comment_replies Authors delete own replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authors delete own replies" ON public.comment_replies FOR DELETE TO authenticated USING ((author_id = auth.uid()));


--
-- TOC entry 4111 (class 3256 OID 17749)
-- Name: comments Crear comentarios propios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Crear comentarios propios" ON public.comments FOR INSERT TO authenticated WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.articles
  WHERE ((articles.id = comments.article_id) AND (articles.status = 'published'::text))))));


--
-- TOC entry 4108 (class 3256 OID 17744)
-- Name: articles Crear noticias propias; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Crear noticias propias" ON public.articles FOR INSERT TO authenticated WITH CHECK (((author_id = ( SELECT auth.uid() AS uid)) AND (status = 'pending'::text)));


--
-- TOC entry 4112 (class 3256 OID 17774)
-- Name: profiles Editar mi perfil; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editar mi perfil" ON public.profiles FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));


--
-- TOC entry 4114 (class 3256 OID 17776)
-- Name: articles Editar propias pendientes o propietario; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Editar propias pendientes o propietario" ON public.articles FOR UPDATE TO authenticated USING ((((author_id = auth.uid()) AND (status = 'pending'::text)) OR (auth.uid() = '56eed30d-24de-41e5-af65-093b9512b1f7'::uuid))) WITH CHECK ((((author_id = auth.uid()) AND (status = 'pending'::text)) OR (auth.uid() = '56eed30d-24de-41e5-af65-093b9512b1f7'::uuid)));


--
-- TOC entry 4115 (class 3256 OID 17777)
-- Name: comments Eliminar comentarios propios o propietario; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Eliminar comentarios propios o propietario" ON public.comments FOR DELETE TO authenticated USING (((author_id = auth.uid()) OR (auth.uid() = '56eed30d-24de-41e5-af65-093b9512b1f7'::uuid)));


--
-- TOC entry 4110 (class 3256 OID 17748)
-- Name: comments Leer comentarios de noticias publicadas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Leer comentarios de noticias publicadas" ON public.comments FOR SELECT TO authenticated, anon USING (((EXISTS ( SELECT 1
   FROM public.articles
  WHERE ((articles.id = comments.article_id) AND (articles.status = 'published'::text)))) OR (author_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'admin'::text))))));


--
-- TOC entry 4107 (class 3256 OID 17743)
-- Name: articles Leer noticias publicadas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Leer noticias publicadas" ON public.articles FOR SELECT TO authenticated, anon USING (((status = 'published'::text) OR (author_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'admin'::text))))));


--
-- TOC entry 4106 (class 3256 OID 17741)
-- Name: profiles Perfiles visibles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Perfiles visibles" ON public.profiles FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4113 (class 3256 OID 17775)
-- Name: articles Solo propietario elimina noticias; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Solo propietario elimina noticias" ON public.articles FOR DELETE TO authenticated USING ((auth.uid() = '56eed30d-24de-41e5-af65-093b9512b1f7'::uuid));


--
-- TOC entry 4122 (class 3256 OID 18063)
-- Name: band_join_requests Users create own band requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users create own band requests" ON public.band_join_requests FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND (status = 'pending'::text) AND (NOT (EXISTS ( SELECT 1
   FROM public.band_members bm
  WHERE (bm.user_id = auth.uid())))) AND (EXISTS ( SELECT 1
   FROM public.bands b
  WHERE ((b.id = band_join_requests.band_id) AND (b.is_open = true) AND (( SELECT count(*) AS count
           FROM public.band_members bm
          WHERE (bm.band_id = b.id)) < b.max_members))))));


--
-- TOC entry 4127 (class 3256 OID 18068)
-- Name: comment_reactions Users create own reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users create own reactions" ON public.comment_reactions FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));


--
-- TOC entry 4129 (class 3256 OID 18070)
-- Name: comment_reactions Users delete own reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own reactions" ON public.comment_reactions FOR DELETE TO authenticated USING ((user_id = auth.uid()));


--
-- TOC entry 4121 (class 3256 OID 18062)
-- Name: band_join_requests Users read own or leader band requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own or leader band requests" ON public.band_join_requests FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.bands b
  WHERE ((b.id = band_join_requests.band_id) AND (b.leader_id = auth.uid()))))));


--
-- TOC entry 4128 (class 3256 OID 18069)
-- Name: comment_reactions Users update own reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own reactions" ON public.comment_reactions FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- TOC entry 4105 (class 0 OID 18426)
-- Dependencies: 361
-- Name: article_editorial_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.article_editorial_reviews ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4142 (class 3256 OID 18479)
-- Name: article_editorial_reviews article_editorial_reviews_add; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY article_editorial_reviews_add ON public.article_editorial_reviews FOR INSERT TO authenticated WITH CHECK (((reviewer_id = auth.uid()) AND public.fnafhs_department_role(( SELECT d.id
   FROM public.departments d
  WHERE (d.slug = 'equipo-arte'::text)), ARRAY['art_coordinator'::text, 'editorial_reviewer'::text])));


--
-- TOC entry 4141 (class 3256 OID 18478)
-- Name: article_editorial_reviews article_editorial_reviews_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY article_editorial_reviews_read ON public.article_editorial_reviews FOR SELECT TO authenticated USING ((public.fnafhs_is_admin() OR public.fnafhs_department_role(( SELECT d.id
   FROM public.departments d
  WHERE (d.slug = 'equipo-arte'::text)), ARRAY['art_coordinator'::text, 'editorial_reviewer'::text])));


--
-- TOC entry 4090 (class 0 OID 17673)
-- Dependencies: 339
-- Name: articles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4146 (class 3256 OID 18490)
-- Name: articles articles_editorial_review_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY articles_editorial_review_read ON public.articles FOR SELECT TO authenticated USING (((status = 'pending'::text) AND public.fnafhs_department_role(( SELECT d.id
   FROM public.departments d
  WHERE (d.slug = 'equipo-arte'::text)), ARRAY['art_coordinator'::text, 'editorial_reviewer'::text])));


--
-- TOC entry 4095 (class 0 OID 17892)
-- Dependencies: 344
-- Name: band_join_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.band_join_requests ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4094 (class 0 OID 17853)
-- Dependencies: 343
-- Name: band_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.band_members ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4118 (class 3256 OID 17874)
-- Name: band_members band_members_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY band_members_select ON public.band_members FOR SELECT USING (true);


--
-- TOC entry 4093 (class 0 OID 17829)
-- Dependencies: 342
-- Name: bands; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bands ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4120 (class 3256 OID 17876)
-- Name: bands bands_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY bands_delete ON public.bands FOR DELETE TO authenticated USING ((leader_id = auth.uid()));


--
-- TOC entry 4117 (class 3256 OID 17873)
-- Name: bands bands_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY bands_select ON public.bands FOR SELECT USING (true);


--
-- TOC entry 4119 (class 3256 OID 17875)
-- Name: bands bands_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY bands_update ON public.bands FOR UPDATE TO authenticated USING ((leader_id = auth.uid())) WITH CHECK ((leader_id = auth.uid()));


--
-- TOC entry 4097 (class 0 OID 17947)
-- Dependencies: 346
-- Name: comment_reactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.comment_reactions ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4096 (class 0 OID 17918)
-- Dependencies: 345
-- Name: comment_replies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.comment_replies ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4091 (class 0 OID 17693)
-- Dependencies: 340
-- Name: comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4103 (class 0 OID 18369)
-- Dependencies: 359
-- Name: department_candidates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_candidates ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4144 (class 3256 OID 18484)
-- Name: department_candidates department_candidates_add; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_candidates_add ON public.department_candidates FOR INSERT TO authenticated WITH CHECK (((candidate_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM (public.department_elections e
     JOIN public.department_members m ON ((m.department_id = e.department_id)))
  WHERE ((e.id = department_candidates.election_id) AND (e.status = ANY (ARRAY['pending'::text, 'open'::text])) AND (m.user_id = auth.uid()) AND (m.status = 'active'::text))))));


--
-- TOC entry 4139 (class 3256 OID 18474)
-- Name: department_candidates department_candidates_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_candidates_read ON public.department_candidates FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4101 (class 0 OID 18309)
-- Dependencies: 357
-- Name: department_content; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_content ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4147 (class 3256 OID 18492)
-- Name: department_content department_content_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_content_insert ON public.department_content FOR INSERT TO authenticated WITH CHECK (((author_id = auth.uid()) AND (status = ANY (ARRAY['draft'::text, 'pending'::text])) AND (public.fnafhs_is_admin() OR public.fnafhs_is_department_member(department_id) OR ((content_type = 'proposal'::text) AND (EXISTS ( SELECT 1
   FROM public.departments d
  WHERE ((d.id = department_content.department_id) AND (d.slug = 'consejo-estudiantil'::text))))))));


--
-- TOC entry 4136 (class 3256 OID 18470)
-- Name: department_content department_content_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_content_read ON public.department_content FOR SELECT TO authenticated, anon USING (((status = 'published'::text) OR (author_id = auth.uid()) OR public.fnafhs_is_admin() OR public.fnafhs_is_department_member(department_id) OR public.fnafhs_department_role(department_id, ARRAY['president'::text, 'vice_president'::text])));


--
-- TOC entry 4102 (class 0 OID 18340)
-- Dependencies: 358
-- Name: department_elections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_elections ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4138 (class 3256 OID 18473)
-- Name: department_elections department_elections_create; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_elections_create ON public.department_elections FOR INSERT TO authenticated WITH CHECK (((created_by = auth.uid()) AND (status = 'pending'::text) AND (started_at IS NULL) AND (ends_at IS NULL) AND public.fnafhs_can_manage_department(department_id) AND (EXISTS ( SELECT 1
   FROM public.departments d
  WHERE ((d.id = department_elections.department_id) AND (d.join_mode = 'request'::text))))));


--
-- TOC entry 4137 (class 3256 OID 18472)
-- Name: department_elections department_elections_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_elections_read ON public.department_elections FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4100 (class 0 OID 18270)
-- Dependencies: 356
-- Name: department_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4143 (class 3256 OID 18483)
-- Name: department_members department_members_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_members_read ON public.department_members FOR SELECT TO authenticated, anon USING (((status = 'active'::text) OR (user_id = auth.uid()) OR public.fnafhs_is_admin() OR public.fnafhs_can_manage_department(department_id)));


--
-- TOC entry 4135 (class 3256 OID 18469)
-- Name: department_members department_members_request; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_members_request ON public.department_members FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND (role = 'member'::text) AND (status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM public.departments d
  WHERE ((d.id = department_members.department_id) AND (d.join_mode = 'request'::text))))));


--
-- TOC entry 4104 (class 0 OID 18391)
-- Dependencies: 360
-- Name: department_votes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.department_votes ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4145 (class 3256 OID 18486)
-- Name: department_votes department_votes_cast; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_votes_cast ON public.department_votes FOR INSERT TO authenticated WITH CHECK (((voter_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM ((public.department_elections e
     JOIN public.department_members voter ON (((voter.department_id = e.department_id) AND (voter.user_id = auth.uid()) AND (voter.status = 'active'::text))))
     JOIN public.department_members candidate ON (((candidate.department_id = e.department_id) AND (candidate.user_id = department_votes.candidate_id) AND (candidate.status = 'active'::text))))
  WHERE ((e.id = department_votes.election_id) AND (e.department_id = department_votes.department_id) AND (e.status = 'open'::text) AND ((now() >= e.started_at) AND (now() <= e.ends_at)))))));


--
-- TOC entry 4140 (class 3256 OID 18476)
-- Name: department_votes department_votes_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY department_votes_read ON public.department_votes FOR SELECT TO authenticated USING ((public.fnafhs_is_admin() OR (voter_id = auth.uid()) OR public.fnafhs_can_manage_department(department_id)));


--
-- TOC entry 4099 (class 0 OID 18257)
-- Dependencies: 355
-- Name: departments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4134 (class 3256 OID 18467)
-- Name: departments departments_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY departments_public_read ON public.departments FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4151 (class 3256 OID 18502)
-- Name: department_candidates fnafhs_dept_candidates_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fnafhs_dept_candidates_select ON public.department_candidates FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.department_elections e
  WHERE ((e.id = department_candidates.election_id) AND public.fnafhs_dept_can_view(e.department_id)))));


--
-- TOC entry 4149 (class 3256 OID 18500)
-- Name: department_content fnafhs_dept_content_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fnafhs_dept_content_select ON public.department_content FOR SELECT USING ((public.fnafhs_dept_can_view(department_id) AND ((status = 'published'::text) OR (author_id = auth.uid()) OR public.fnafhs_dept_is_admin() OR public.fnafhs_dept_is_member(department_id))));


--
-- TOC entry 4150 (class 3256 OID 18501)
-- Name: department_elections fnafhs_dept_elections_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fnafhs_dept_elections_select ON public.department_elections FOR SELECT USING (public.fnafhs_dept_can_view(department_id));


--
-- TOC entry 4148 (class 3256 OID 18499)
-- Name: department_members fnafhs_dept_members_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fnafhs_dept_members_select ON public.department_members FOR SELECT USING (((user_id = auth.uid()) OR public.fnafhs_dept_can_view(department_id)));


--
-- TOC entry 4152 (class 3256 OID 18503)
-- Name: department_votes fnafhs_dept_votes_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fnafhs_dept_votes_select ON public.department_votes FOR SELECT USING (public.fnafhs_dept_can_view(department_id));


--
-- TOC entry 4089 (class 0 OID 17656)
-- Dependencies: 338
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4116 (class 3256 OID 17804)
-- Name: profiles profiles_lectura_publica; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_lectura_publica ON public.profiles FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4098 (class 0 OID 18193)
-- Dependencies: 353
-- Name: team_elections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team_elections ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4133 (class 3256 OID 18219)
-- Name: team_elections team_elections_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY team_elections_public_read ON public.team_elections FOR SELECT TO authenticated, anon USING (true);


--
-- TOC entry 4092 (class 0 OID 17805)
-- Dependencies: 341
-- Name: team_votes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team_votes ENABLE ROW LEVEL SECURITY;

--
-- TOC entry 4109 (class 3256 OID 18182)
-- Name: team_votes team_votes_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY team_votes_delete ON public.team_votes FOR DELETE TO authenticated USING ((auth.uid() = voter_id));


--
-- TOC entry 4131 (class 3256 OID 18180)
-- Name: team_votes team_votes_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY team_votes_insert ON public.team_votes FOR INSERT TO authenticated WITH CHECK (((auth.uid() = voter_id) AND (EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = auth.uid()) AND ((p.team = team_votes.team) OR (p.team2 = team_votes.team))))) AND (EXISTS ( SELECT 1
   FROM public.profiles c
  WHERE ((c.id = team_votes.candidate_id) AND ((c.team = team_votes.team) OR (c.team2 = team_votes.team)))))));


--
-- TOC entry 4130 (class 3256 OID 18179)
-- Name: team_votes team_votes_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY team_votes_select ON public.team_votes FOR SELECT USING (true);


--
-- TOC entry 4132 (class 3256 OID 18181)
-- Name: team_votes team_votes_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY team_votes_update ON public.team_votes FOR UPDATE TO authenticated USING ((auth.uid() = voter_id)) WITH CHECK (((auth.uid() = voter_id) AND (EXISTS ( SELECT 1
   FROM public.profiles c
  WHERE ((c.id = team_votes.candidate_id) AND ((c.team = team_votes.team) OR (c.team2 = team_votes.team)))))));


-- Completed on 2026-12-04 21:10:59

--
-- PostgreSQL database dump complete
--

\unrestrict mraTqSGWb3lGWIjmmfnwp8fIbB5MmXRTXW4l43Q57eSPENZHPSXI2yRQHTlheCV

