-- Pruebas del flujo del MECÁNICO (módulo 2B) contra Supabase, SIN COMMIT: todo se deshace al terminar.
-- Usa el primer cliente y los dos mecánicos más recientes (A y B). Dentro de la transacción los
-- verifica "como administrador"; al terminar vuelven a quedar como estaban.
-- Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_mecanico.sql
-- Resultado esperado: 19 filas con "ok": true.

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'client' order by created_at limit 1);
  a uuid := (select id from public.profiles where role = 'mechanic' order by created_at desc limit 1);
  b uuid := (select id from public.profiles where role = 'mechanic' order by created_at desc offset 1 limit 1);
  veh uuid; req uuid; req2 uuid; n int; won boolean; st text; done_at timestamptz;
begin
  insert into r (label, ok, detail) values ('hay 1 cliente y 2 mecanicos de prueba', c is not null and a is not null and b is not null, '');

  -- ---------- El mecánico y sus propios datos ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  begin
    update public.mechanic_details set is_verified = true where profile_id = a;
    insert into r (label, ok, detail) values ('mecanico NO puede auto-verificarse', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('mecanico NO puede auto-verificarse', true, sqlerrm);
  end;

  update public.mechanic_details set is_available = true, lat = -17.7834, lng = -63.1821 where profile_id = a;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('mecanico cambia disponibilidad y ubicacion', n = 1, n || ' filas');

  update public.mechanic_details set is_available = true where profile_id = b;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('mecanico NO edita datos de otro mecanico', n = 0, n || ' filas');

  -- El administrador (aquí, el sistema) verifica a los dos y deja a B disponible.
  execute 'reset role';
  update public.mechanic_details set is_verified = true where profile_id in (a, b);
  -- Aislar la prueba del historial REAL: si estos mecánicos ya atendieron antes a este cliente, la base
  -- (correctamente) les deja ver sus datos. Dentro de la transacción se "olvida" ese historial; se deshace al final.
  update public.service_requests set mechanic_id = null where client_id = c and mechanic_id in (a, b);
  update public.mechanic_details set is_available = true, lat = -17.79, lng = -63.19 where profile_id = b;

  -- ---------- El cliente crea una solicitud ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Toyota', 'Corolla', 2015, 'Blanco', 'PRUEBA2') returning id into veh;
  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'tire', veh, 'prueba mecanico', -17.785, -63.183, 0) returning id into req;

  -- ---------- Antes de aceptar ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req and status = 'searching';
  insert into r (label, ok, detail) values ('mecanico verificado y disponible VE la solicitud', n = 1, n || ' visibles');

  select count(*) into n from public.vehicles where id = veh;
  insert into r (label, ok, detail) values ('mecanico ve el vehiculo de esa solicitud', n = 1, '');

  select count(*) into n from public.profiles where id = c;
  insert into r (label, ok, detail) values ('mecanico NO ve datos del cliente antes de aceptar', n = 0, n || ' visibles');

  update public.mechanic_details set is_available = false where profile_id = a;
  select count(*) into n from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('mecanico NO disponible NO la ve', n = 0, n || ' visibles');
  update public.mechanic_details set is_available = true where profile_id = a;

  -- ---------- Aceptar: el primero gana ----------
  select public.accept_request(req) into won;
  insert into r (label, ok, detail) values ('mecanico A acepta', won, coalesce(won::text, 'null'));

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select public.accept_request(req) into won;
  insert into r (label, ok, detail) values ('mecanico B llega tarde: false', won = false, coalesce(won::text, 'null'));

  select count(*) into n from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('B ya no ve la solicitud tomada', n = 0, n || ' visibles');

  begin
    perform public.advance_request(req, 'on_the_way');
    insert into r (label, ok, detail) values ('B NO puede avanzar una solicitud ajena', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('B NO puede avanzar una solicitud ajena', true, sqlerrm);
  end;

  -- ---------- Después de aceptar (mecánico A) ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.profiles where id = c;
  insert into r (label, ok, detail) values ('A ve nombre y celular del cliente', n = 1, '');

  begin
    perform public.advance_request(req, 'completed');
    insert into r (label, ok, detail) values ('A NO puede saltar de asignado a completado', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('A NO puede saltar de asignado a completado', true, sqlerrm);
  end;

  update public.service_requests set status = 'completed' where id = req;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('A NO puede cambiar el estado con UPDATE directo', n = 0, n || ' filas');

  perform public.advance_request(req, 'on_the_way');
  perform public.advance_request(req, 'arrived');
  perform public.advance_request(req, 'in_service');
  perform public.advance_request(req, 'completed');
  select status, completed_at into st, done_at from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('A avanza en orden hasta completado', st = 'completed' and done_at is not null, st);

  -- ---------- Calificación ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.ratings (request_id, score, comment) values (req, 4, 'Buen servicio');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.ratings rt
    join public.service_requests s on s.id = rt.request_id where s.mechanic_id = a;
  insert into r (label, ok, detail) values ('A ve la calificacion de su servicio', n >= 1, n || ' calificaciones');

  -- ---------- Mecánico suspendido ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price)
  values (c, 'battery', veh, -17.785, -63.183, 0) returning id into req2;
  execute 'reset role';
  update public.mechanic_details set is_verified = false where profile_id = b;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req2;
  insert into r (label, ok, detail) values ('mecanico NO verificado NO ve solicitudes', n = 0, n || ' visibles');
  begin
    select public.accept_request(req2) into won;
    insert into r (label, ok, detail) values ('mecanico NO verificado NO puede aceptar', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('mecanico NO verificado NO puede aceptar', true, sqlerrm);
  end;
end
$t$;

select n, ok, label, detail from r order by n;
