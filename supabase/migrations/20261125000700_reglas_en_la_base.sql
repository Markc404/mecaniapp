-- MecaniApp: reglas que antes solo controlaba la pantalla pasan a la BASE DE DATOS (revisión de fases 5 a 8).
--
--   1. Radio de búsqueda (5 km, configurable por el admin): RLS ya no muestra al mecánico solicitudes lejanas.
--   2. Un trabajo a la vez: el mecánico no puede aceptar otro hasta terminar el que tiene.
--   3. Descripción de la avería: máximo 500 caracteres.
--   4. Perfil profesional del mecánico: experiencia, zona y presentación (para que el admin verifique).
--   5. Suspensión de usuarios: el admin puede suspender a un cliente o mecánico abusivo.

-- =====================================================================
-- 1. RADIO DE BÚSQUEDA
-- =====================================================================
-- El radio se guarda en la configuración de la plataforma (una sola fila), no en el código:
-- así el administrador puede cambiarlo sin reprogramar nada.
alter table public.platform_settings
  add column search_radius_km numeric(4, 1) not null default 5
    check (search_radius_km > 0 and search_radius_km <= 50);

grant update (search_radius_km) on public.platform_settings to authenticated; -- RLS: solo admin

-- Cualquier usuario con sesión puede LEER el radio (lo necesita la pantalla del mecánico para sus textos).
create or replace function public.search_radius_km()
returns numeric language sql stable security definer set search_path = public as $$
  select search_radius_km from public.platform_settings where id
$$;

-- Fórmula de Haversine (la misma de src/utils/distance.ts): distancia en línea recta en km.
-- least(1, ...) evita un error de redondeo que haría fallar asin() con valores apenas mayores que 1.
create or replace function public.distance_km(lat1 double precision, lng1 double precision,
                                              lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )))
$$;

-- ¿Esta solicitud está dentro de MI radio? (yo = el mecánico que consulta).
-- Si el mecánico no marcó su ubicación, devuelve false: sin ubicación no hay solicitudes cercanas.
create or replace function public.request_in_my_radius(req_lat double precision, req_lng double precision)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select public.distance_km(d.lat, d.lng, req_lat, req_lng) <= public.search_radius_km()
    from public.mechanic_details d
    where d.profile_id = auth.uid() and d.lat is not null and d.lng is not null
  ), false)
$$;

-- La regla de despacho completa ahora vive en RLS (conjunción lógica):
-- buscando Y verificado Y disponible Y no suspendido Y con la especialidad Y dentro del radio.
drop policy "requests: mecánico ve las suyas y las que buscan mecánico de su especialidad"
  on public.service_requests;

create policy "requests: mecánico ve las suyas y las que buscan mecánico cerca y de su especialidad"
  on public.service_requests for select to authenticated
  using (
    mechanic_id = auth.uid()
    or (
      status = 'searching'
      and public.is_active_mechanic()
      and public.mechanic_has_specialty(category_id)
      and public.request_in_my_radius(lat, lng)
    )
  );

-- =====================================================================
-- 2. UN TRABAJO A LA VEZ
-- =====================================================================
-- Índice único PARCIAL: como máximo UNA fila activa por mecánico. Aunque llegaran dos "aceptar"
-- al mismo milisegundo, la base rechaza el segundo (es atómico, no depende del orden).
create unique index service_requests_un_trabajo_activo_por_mecanico
  on public.service_requests (mechanic_id)
  where status in ('assigned', 'on_the_way', 'arrived', 'in_service');

-- =====================================================================
-- 3. DESCRIPCIÓN: máximo 500 caracteres
-- =====================================================================
alter table public.service_requests
  add constraint service_requests_descripcion_max_500 check (char_length(description) <= 500);

-- =====================================================================
-- 4. PERFIL PROFESIONAL DEL MECÁNICO
-- =====================================================================
-- Datos que el admin revisa antes de verificar. No se pide el CI: es un dato sensible y
-- la contraparte (el cliente) puede leer esta tabla; la verificación de identidad queda como mejora futura.
alter table public.mechanic_details
  add column experience_years integer check (experience_years between 0 and 60),
  add column work_zone text check (char_length(work_zone) between 2 and 80),
  add column about text check (char_length(about) <= 300);

-- El mecánico puede editar SOLO estas columnas nuevas (más is_available, lat y lng que ya tenía).
-- is_verified sigue sin permiso: nadie se auto-verifica.
grant update (experience_years, work_zone, about) on public.mechanic_details to authenticated;

-- =====================================================================
-- 5. SUSPENSIÓN DE USUARIOS
-- =====================================================================
alter table public.profiles add column is_suspended boolean not null default false;
-- No se concede UPDATE de is_suspended: el usuario no puede quitarse la suspensión.

-- Mecánico "activo" = verificado Y disponible Y NO suspendido.
create or replace function public.is_active_mechanic()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mechanic_details d
    join public.profiles p on p.id = d.profile_id
    where d.profile_id = auth.uid() and d.is_verified and d.is_available and not p.is_suspended
  )
$$;

-- Solo el admin suspende o reactiva. Nunca a otro admin ni a sí mismo.
create or replace function public.admin_set_suspended(target uuid, suspended boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_user_role() is distinct from 'admin' then
    raise exception 'Solo el administrador puede suspender usuarios';
  end if;
  if target = auth.uid() then
    raise exception 'No puedes suspender tu propia cuenta';
  end if;
  update public.profiles set is_suspended = suspended where id = target and role <> 'admin';
  if not found then
    raise exception 'Usuario no encontrado o es administrador';
  end if;
end
$$;

-- =====================================================================
-- 6. FUNCIONES ACTUALIZADAS (se reescriben completas; lo nuevo va marcado)
-- =====================================================================
create or replace function public.prepare_new_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- NUEVO: una cuenta suspendida no puede pedir asistencia.
  if exists (select 1 from public.profiles where id = auth.uid() and is_suspended) then
    raise exception 'Tu cuenta está suspendida. Comunícate con MecaniApp.';
  end if;

  new.client_id := auth.uid();
  new.status := 'searching';
  new.mechanic_id := null;
  new.completed_at := null;

  if not exists (select 1 from public.vehicles where id = new.vehicle_id and owner_id = auth.uid()) then
    raise exception 'El vehículo no pertenece al usuario';
  end if;

  if new.photo_url is not null and new.photo_url not like auth.uid()::text || '/%' then
    raise exception 'La foto no pertenece al usuario';
  end if;

  select base_price into new.estimated_price
  from public.service_categories where id = new.category_id and is_active;
  if new.estimated_price is null then
    raise exception 'Categoría no disponible';
  end if;
  return new;
end
$$;

create or replace function public.accept_request(request uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  updated integer;
begin
  -- NUEVO: mensaje claro si la cuenta está suspendida.
  if exists (select 1 from public.profiles where id = auth.uid() and is_suspended) then
    raise exception 'Tu cuenta está suspendida. Comunícate con MecaniApp.';
  end if;

  if not public.is_active_mechanic() then
    raise exception 'Debes estar verificado y disponible para aceptar solicitudes';
  end if;

  -- NUEVO: un trabajo a la vez (mensaje claro; el índice único es la garantía final).
  if exists (
    select 1 from public.service_requests
    where mechanic_id = auth.uid() and status in ('assigned', 'on_the_way', 'arrived', 'in_service')
  ) then
    raise exception 'Ya tienes un trabajo en curso. Termínalo antes de aceptar otro.';
  end if;

  -- "El primero en aceptar gana" (UPDATE atómico). NUEVO: también exige estar dentro del radio.
  update public.service_requests r
  set status = 'assigned', mechanic_id = auth.uid()
  where r.id = request
    and r.status = 'searching'
    and public.mechanic_has_specialty(r.category_id)
    and public.request_in_my_radius(r.lat, r.lng);

  get diagnostics updated = row_count;
  return updated = 1;
exception
  when unique_violation then -- dos "aceptar" simultáneos del mismo mecánico: el índice frena el segundo
    raise exception 'Ya tienes un trabajo en curso. Termínalo antes de aceptar otro.';
end
$$;

-- =====================================================================
-- 7. PERMISOS DE EJECUCIÓN (anon nunca; solo usuarios con sesión)
-- =====================================================================
revoke execute on function public.search_radius_km() from public, anon;
revoke execute on function public.request_in_my_radius(double precision, double precision) from public, anon;
revoke execute on function public.admin_set_suspended(uuid, boolean) from public, anon;
grant execute on function public.search_radius_km() to authenticated;
grant execute on function public.request_in_my_radius(double precision, double precision) to authenticated;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;
