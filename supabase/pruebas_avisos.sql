-- Pruebas de los AVISOS PUSH (migración 000800) contra Supabase, SIN COMMIT: todo se deshace.
-- Comprueba a QUIÉN avisa la base (misma regla de despacho que RLS) y quién puede guardar suscripciones.
-- Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_avisos.sql
-- Resultado esperado: 13 filas con "ok": true.
-- (En una transacción que se deshace, pg_net NO llega a enviar nada: ningún teléfono suena.)

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'client' order by created_at limit 1);
  a uuid := (select id from public.profiles where role = 'mechanic' order by created_at limit 1);
  b uuid := (select id from public.profiles where role = 'mechanic' order by created_at desc limit 1);
  veh uuid; req uuid; other uuid; n int;
begin
  insert into r (label, ok, detail) values ('hay cliente y 2 mecanicos', c is not null and a is not null and b is not null and a <> b, '');

  -- Preparación (como sistema): a y b verificados, disponibles, cerca, con Llanta; sin trabajos activos.
  update public.mechanic_details set is_verified = true, is_available = true, lat = -17.7834, lng = -63.1821
  where profile_id in (a, b);
  update public.service_requests set mechanic_id = null where mechanic_id in (a, b);
  update public.profiles set is_suspended = false where id in (a, b, c);

  -- ---------- Guardar suscripciones ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.save_push_subscription('https://push.prueba/a', 'clave-a', 'auth-a');
  select count(*) into n from public.push_subscriptions where profile_id = a;
  insert into r (label, ok, detail) values ('mecanico guarda su suscripcion', n = 1, n || ' filas');

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.save_push_subscription('https://push.prueba/b', 'clave-b', 'auth-b');
  select count(*) into n from public.push_subscriptions;
  insert into r (label, ok, detail) values ('mecanico ve SOLO sus suscripciones', n = 1, n || ' visibles');

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin
    perform public.save_push_subscription('https://push.prueba/c', 'clave-c', 'auth-c');
    insert into r (label, ok, detail) values ('cliente NO guarda suscripciones', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO guarda suscripciones', true, sqlerrm);
  end;

  begin
    insert into public.push_subscriptions values ('https://push.prueba/x', c, 'x', 'x');
    insert into r (label, ok, detail) values ('nadie inserta directo en la tabla', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('nadie inserta directo en la tabla', true, sqlerrm);
  end;

  -- ---------- El cliente pide auxilio ----------
  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Nissan', 'March', 2019, 'Rojo', 'PRUEBA7') returning id into veh;
  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'tire', veh, 'prueba avisos', -17.785, -63.183, 0) returning id into req;

  begin
    perform public.mechanics_to_notify(req);
    insert into r (label, ok, detail) values ('cliente NO puede ver a quien se avisa', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO puede ver a quien se avisa', true, sqlerrm);
  end;

  -- ---------- ¿A quién avisa la base? (como servidor) ----------
  execute 'reset role';
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('avisa a los 2 mecanicos cercanos', n = 2, n || ' avisos');

  update public.mechanic_details set lat = -17.70, lng = -63.18 where profile_id = b; -- b a ~9 km
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('NO avisa al que esta a 9 km', n = 1, n || ' avisos');
  update public.mechanic_details set lat = -17.7834, lng = -63.1821 where profile_id = b;

  update public.mechanic_details set is_available = false where profile_id = b;
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('NO avisa al que no esta disponible', n = 1, n || ' avisos');
  update public.mechanic_details set is_available = true where profile_id = b;

  delete from public.mechanic_specialties where profile_id = b and category_id = 'tire';
  select count(*) into n from public.mechanic_specialties where profile_id = b and category_id = 'tire';
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('NO avisa al que no tiene la especialidad', n = 1, n || ' avisos');
  insert into public.mechanic_specialties (profile_id, category_id) values (b, 'tire');

  update public.profiles set is_suspended = true where id = b;
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('NO avisa al suspendido', n = 1, n || ' avisos');
  update public.profiles set is_suspended = false where id = b;

  -- b ya tiene un trabajo en curso (otra solicitud): no se le avisa
  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price)
  values (c, 'tire', veh, 'prueba avisos 2', -17.785, -63.183, 0) returning id into other;
  update public.service_requests set status = 'assigned', mechanic_id = b where id = other;
  select count(*) into n from public.mechanics_to_notify(req);
  insert into r (label, ok, detail) values ('NO avisa al que tiene un trabajo en curso', n = 1, n || ' avisos');

  -- ---------- Desactivar ----------
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.delete_push_subscription('https://push.prueba/a');
  execute 'reset role';
  select count(*) into n from public.push_subscriptions where profile_id = a;
  insert into r (label, ok, detail) values ('mecanico desactiva sus avisos', n = 0, n || ' filas');
end
$t$;

select n, ok, label, detail from r order by n;
