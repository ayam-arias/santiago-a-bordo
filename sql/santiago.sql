-- =====================================================================
-- Santiago a Bordo by GeoIAN · se suma a la base de Topoblox (no borra nada).
-- Comentarios con aprobación previa, comuna opcional y ranking de sellos.
-- Para publicar un comentario: Table Editor → tb_comentarios → marcar "publicar".
-- =====================================================================
alter table public.tb_comentarios add column if not exists publicar boolean not null default false;

create or replace function public.tb_santiago_opiniones(p_limite int default 30)
returns table (nombre text, mensaje text, fecha date)
language sql stable security definer set search_path = public as $$
  select coalesce(c.nombre, ''), c.mensaje, (c.creado at time zone 'America/Santiago')::date
  from tb_comentarios c where c.publicar and c.tipo = 'santiago'
  order by c.creado desc limit least(greatest(coalesce(p_limite, 30), 1), 100)
$$;

create table if not exists public.tb_santiago (
  jugador_id  uuid primary key references public.tb_jugadores(id) on delete cascade,
  comuna      text check (char_length(comuna) <= 40),
  sellos      int not null default 0 check (sellos between 0 and 1000),
  museos      int not null default 0 check (museos between 0 and 1000),
  noche       int not null default 0 check (noche between 0 and 1000),
  logrado     timestamptz not null default now()   -- cuándo alcanzó su número actual de sellos
);
alter table public.tb_santiago enable row level security;
revoke all on public.tb_santiago from anon, authenticated;

create or replace function public.tb_santiago_publicar(p_token uuid, p_comuna text, p_sellos int, p_museos int, p_noche int)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid := tb_jugador_de(p_token);
begin
  if v_id is null then raise exception 'Sesión expirada; vuelve a ingresar'; end if;
  insert into tb_santiago as s (jugador_id, comuna, sellos, museos, noche)
  values (v_id, nullif(btrim(p_comuna), ''), greatest(0, least(p_sellos, 1000)), greatest(0, least(p_museos, 1000)), greatest(0, least(p_noche, 1000)))
  on conflict (jugador_id) do update set comuna = excluded.comuna, sellos = excluded.sellos, museos = excluded.museos, noche = excluded.noche,
    logrado = case when s.sellos = excluded.sellos then s.logrado else now() end;
end $$;

create or replace function public.tb_santiago_borrar(p_token uuid)
returns void language sql security definer set search_path = public as $$
  delete from tb_santiago where jugador_id = tb_jugador_de(p_token)
$$;

create or replace function public.tb_santiago_ranking(p_limite int default 30)
returns table (puesto bigint, apodo text, sellos int, museos int, noche int)
language sql stable security definer set search_path = public as $$
  select rank() over (order by s.sellos desc, s.logrado), j.apodo, s.sellos, s.museos, s.noche
  from tb_santiago s join tb_jugadores j on j.id = s.jugador_id where s.sellos > 0
  order by 1, j.apodo limit least(greatest(coalesce(p_limite, 30), 1), 100)
$$;

-- por privacidad, una comuna aparece solo cuando participan 3 personas o más
create or replace function public.tb_santiago_comunas()
returns table (comuna text, jugadores bigint, sellos bigint)
language sql stable security definer set search_path = public as $$
  select s.comuna, count(*), sum(s.sellos)::bigint from tb_santiago s where s.comuna is not null
  group by s.comuna having count(*) >= 3 order by 3 desc, 1
$$;

revoke execute on function public.tb_santiago_opiniones(int), public.tb_santiago_publicar(uuid,text,int,int,int),
  public.tb_santiago_borrar(uuid), public.tb_santiago_ranking(int), public.tb_santiago_comunas() from public;
grant execute on function public.tb_santiago_opiniones(int), public.tb_santiago_publicar(uuid,text,int,int,int),
  public.tb_santiago_borrar(uuid), public.tb_santiago_ranking(int), public.tb_santiago_comunas() to anon, authenticated;
