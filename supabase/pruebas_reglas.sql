-- Pruebas de la migración 000700 (reglas que pasaron de la pantalla a la base), SIN COMMIT: todo se deshace.
-- Usa el primer cliente (c), el mecánico verificado (a), el otro mecánico (b, se verifica dentro de la
-- transacción) y el administrador (adm).
-- Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_reglas.sql
-- Resultado esperado: 26 filas con "ok": true.

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'client' order by created_at limit 1);
  a uuid := (select p.id from public.profiles p join public.mechanic_details d on d.profile_id = p.id
             where d.is_verified order by p.created_at limit 1);
  b uuid := (select p.id from public.profiles p join public.mechanic_details d on d.profile_id = p.id
             where p.id <> (select p2.id from public.profiles p2 join public.mechanic_details d2 on d2.profile_id = p2.id
                            where d2.is_verified order by p2.created_at limit 1)
             order by p.created_at limit 1);
  adm uuid := (select id from public.profiles where role = 'admin' order by created_at limit 1);
  veh uuid; req uuid; req2 uuid; req3 uuid; n int; won boolean; km numeric;
begin
  insert into r (label, ok, detail) values ('hay cliente, 2 mecanicos y admin', c is not null and a is not null and b is not null and adm is not null, '');

  insert into r (label, ok, detail) values ('radio por defecto = 5 km', public.search_radius_km() = 5, public.search_radius_km()::text);

  km := round(public.distance_km(-17.7834, -63.1821, -17.70, -63.18)::numeric, 2);
  insert into r (label, ok, detail) values ('Haversine: centro -> 9.3 km al norte', km between 9.2 and 9.4, km || ' km');

  -- Preparación (como sistema): a y b verificados y disponibles; a en el centro, b a ~9 km.
  update public.mechanic_details set is_verified = true, is_available = true, lat = -17.7834, lng = -63.1821 where profile_id = a;
  update public.mechanic_details set is_verified = true, is_available = true, lat = -17.70, lng = -63.18 where profile_id = b;

  -- ---------- El cliente pide ayuda en el centro ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Toyota', 'Yaris', 2016, 'Gris', 'PRUEBA5') returning id into veh;

  begin
    insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
    values (c, 'tire', veh, repeat('x', 501), -17.785, -63.183, 0);
    insert into r (label, ok, detail) values ('descripcion de 501 caracteres se rechaza', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('descripcion de 501 caracteres se rechaza', true, sqlerrm);
  end;

  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'tire', veh, 'prueba reglas', -17.785, -63.183, 0) returning id into req;
  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'tire', veh, 'prueba reglas 2', -17.786, -63.184, 0) returning id into req2;

  -- ---------- Radio de 5 km en la base ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('mecanico a 0.2 km VE la solicitud', n = 1, n || ' visibles');

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('mecanico a 9 km NO la ve (antes la veia)', n = 0, n || ' visibles');

  select public.accept_request(req) into won;
  insert into r (label, ok, detail) values ('mecanico a 9 km NO puede aceptarla', won = false, coalesce(won::text, 'null'));

  update public.mechanic_details set lat = null, lng = null where profile_id = b;
  select count(*) into n from public.service_requests where status = 'searching' and description like 'prueba reglas%';
  insert into r (label, ok, detail) values ('mecanico sin ubicacion NO ve solicitudes', n = 0, n || ' visibles');
  update public.mechanic_details set lat = -17.70, lng = -63.18 where profile_id = b;

  -- ---------- Un trabajo a la vez ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select public.accept_request(req) into won;
  insert into r (label, ok, detail) values ('mecanico acepta su primer trabajo', won, coalesce(won::text, 'null'));

  begin
    perform public.accept_request(req2);
    insert into r (label, ok, detail) values ('NO puede aceptar un 2do trabajo en curso', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('NO puede aceptar un 2do trabajo en curso', true, sqlerrm);
  end;

  execute 'reset role';
  begin
    update public.service_requests set status = 'assigned', mechanic_id = a where id = req2;
    insert into r (label, ok, detail) values ('indice unico: ni el sistema asigna 2 activos', false, 'se permitio');
  exception when unique_violation then
    insert into r (label, ok, detail) values ('indice unico: ni el sistema asigna 2 activos', true, sqlerrm);
  end;
  execute 'set local role authenticated';

  perform public.advance_request(req, 'on_the_way');
  perform public.advance_request(req, 'arrived');
  perform public.advance_request(req, 'in_service');
  perform public.advance_request(req, 'completed');
  select public.accept_request(req2) into won;
  insert into r (label, ok, detail) values ('al terminar, YA puede aceptar otro', won, coalesce(won::text, 'null'));

  -- ---------- El radio lo cambia solo el admin ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  update public.platform_settings set search_radius_km = 50;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('cliente NO cambia el radio', n = 0, n || ' filas');

  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'battery', veh, 'prueba reglas 3', -17.785, -63.183, 0) returning id into req3;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  update public.platform_settings set search_radius_km = 15;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('admin sube el radio a 15 km', n = 1, n || ' filas');

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req3;
  insert into r (label, ok, detail) values ('con 15 km, el mecanico a 9 km YA la ve', n = 1, n || ' visibles');

  -- ---------- Perfil profesional y especialidades ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  update public.mechanic_details set experience_years = 5, work_zone = 'Plan 3000', about = 'Llantas y baterias'
  where profile_id = a;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('mecanico guarda su perfil profesional', n = 1, n || ' filas');

  update public.mechanic_details set work_zone = 'Intruso' where profile_id = b;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('NO edita el perfil de otro mecanico', n = 0, n || ' filas');

  begin
    update public.mechanic_details set experience_years = 99 where profile_id = a;
    insert into r (label, ok, detail) values ('experiencia de 99 anos se rechaza', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('experiencia de 99 anos se rechaza', true, sqlerrm);
  end;

  delete from public.mechanic_specialties where profile_id = a and category_id = 'battery';
  insert into public.mechanic_specialties (profile_id, category_id) values (a, 'battery');
  select count(*) into n from public.mechanic_specialties where profile_id = a;
  insert into r (label, ok, detail) values ('mecanico quita y agrega sus especialidades', n = 2, n || ' especialidades');

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin
    insert into public.mechanic_specialties (profile_id, category_id) values (c, 'tire');
    insert into r (label, ok, detail) values ('cliente NO se agrega especialidades', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO se agrega especialidades', true, sqlerrm);
  end;

  -- ---------- Suspensión ----------
  begin
    perform public.admin_set_suspended(b, true);
    insert into r (label, ok, detail) values ('cliente NO puede suspender', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO puede suspender', true, sqlerrm);
  end;

  begin
    update public.profiles set is_suspended = false where id = c;
    insert into r (label, ok, detail) values ('nadie se quita la suspension solo', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('nadie se quita la suspension solo', true, sqlerrm);
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin
    perform public.admin_set_suspended(adm, true);
    insert into r (label, ok, detail) values ('admin NO se suspende a si mismo', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('admin NO se suspende a si mismo', true, sqlerrm);
  end;
  perform public.admin_set_suspended(c, true);
  perform public.admin_set_suspended(b, true);

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin
    insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price)
    values (c, 'tire', veh, -17.785, -63.183, 0);
    insert into r (label, ok, detail) values ('cliente suspendido NO puede pedir ayuda', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente suspendido NO puede pedir ayuda', true, sqlerrm);
  end;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req3;
  insert into r (label, ok, detail) values ('mecanico suspendido NO ve solicitudes', n = 0, n || ' visibles');
  begin
    perform public.accept_request(req3);
    insert into r (label, ok, detail) values ('mecanico suspendido NO puede aceptar', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('mecanico suspendido NO puede aceptar', true, sqlerrm);
  end;
end
$t$;

select n, ok, label, detail from r order by n;
