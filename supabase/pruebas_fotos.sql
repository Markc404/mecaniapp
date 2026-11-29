-- Pruebas de las FOTOS (migración 000600) contra Supabase, SIN COMMIT: todo se deshace.
-- Dentro de la transacción: el admin pasa a ser cliente (temporal), el mecánico verificado se pone
-- disponible, y el mecánico sin verificar hace de "persona ajena".
-- Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_fotos.sql
-- Resultado esperado: 12 filas con "ok": true.
-- (El límite de 2 MB y el tipo de archivo los aplica la API de Storage, no SQL: se prueban en la app.)

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'admin' order by created_at limit 1);
  m uuid := (select p.id from public.profiles p join public.mechanic_details d on d.profile_id = p.id
             where d.is_verified order by p.created_at limit 1);
  x uuid := (select p.id from public.profiles p join public.mechanic_details d on d.profile_id = p.id
             where p.id <> (select p2.id from public.profiles p2 join public.mechanic_details d2 on d2.profile_id = p2.id
                            where d2.is_verified order by p2.created_at limit 1)
             order by p.created_at limit 1);
  b record; veh uuid; req uuid; path text; n int;
begin
  insert into r (label, ok, detail) values ('hay usuario, mecanico verificado y persona ajena', c is not null and m is not null and x is not null, '');

  select * into b from storage.buckets where id = 'request-photos';
  insert into r (label, ok, detail) values ('bucket privado, 2 MB, solo imagenes',
    b.public = false and b.file_size_limit = 2097152 and b.allowed_mime_types @> array['image/jpeg'],
    format('public=%s limite=%s', b.public, b.file_size_limit));

  -- Preparación (temporal): c como cliente, m disponible.
  update public.profiles set role = 'client' where id = c;
  update public.mechanic_details set is_verified = false where profile_id = x; -- x = persona ajena: sin verificar (temporal)
  -- Ubicación fija cerca de la solicitud: desde la migración 000700 la base exige estar dentro del radio.
  update public.mechanic_details set is_available = true, lat = -17.7834, lng = -63.1821 where profile_id = m;
  path := c::text || '/prueba-foto.jpg';

  -- ---------- El cliente sube su foto ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  insert into storage.objects (bucket_id, name, owner_id) values ('request-photos', path, c::text);
  insert into r (label, ok, detail) values ('cliente sube foto a SU carpeta', true, path);

  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('request-photos', x::text || '/intruso.jpg', c::text);
    insert into r (label, ok, detail) values ('cliente NO sube a la carpeta de otro', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO sube a la carpeta de otro', true, sqlerrm);
  end;

  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Suzuki', 'Swift', 2018, 'Azul', 'PRUEBA4') returning id into veh;

  begin
    insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price, photo_url)
    values (c, 'tire', veh, -17.785, -63.183, 0, x::text || '/foto-ajena.jpg');
    insert into r (label, ok, detail) values ('NO se puede usar la foto de otro en una solicitud', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('NO se puede usar la foto de otro en una solicitud', true, sqlerrm);
  end;

  insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price, photo_url)
  values (c, 'tire', veh, -17.785, -63.183, 0, path) returning id into req;
  insert into r (label, ok, detail) values ('cliente crea solicitud con su foto', req is not null, '');

  -- Borrar: Supabase prohíbe DELETE directo por SQL (solo por su API), así que se comprueba la regla:
  -- no existe ninguna política de DELETE ni UPDATE en Storage -> RLS lo niega por defecto.
  select count(*) into n from pg_policies where schemaname = 'storage' and cmd in ('DELETE', 'UPDATE', 'ALL');
  insert into r (label, ok, detail) values ('no hay politica que permita borrar fotos', n = 0, n || ' politicas');

  update storage.objects set name = c::text || '/otra.jpg' where name = path;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('cliente NO puede reemplazar la foto', n = 0, n || ' filas');

  -- ---------- Quién ve la foto ----------
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where name = path;
  insert into r (label, ok, detail) values ('mecanico que puede atenderla VE la foto', n = 1, n || ' visibles');

  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where name = path;
  insert into r (label, ok, detail) values ('persona ajena (mecanico sin verificar) NO ve la foto', n = 0, n || ' visibles');

  -- El cliente cancela: la solicitud deja de estar "buscando" y el mecánico ya no la ve, ni su foto.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  update public.service_requests set status = 'cancelled' where id = req;
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where name = path;
  insert into r (label, ok, detail) values ('cancelada: el mecanico ya NO ve la foto', n = 0, n || ' visibles');

  -- El administrador ve todas las solicitudes, y por lo tanto sus fotos.
  execute 'reset role';
  update public.profiles set role = 'admin' where id = c;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  select count(*) into n from storage.objects where name = path;
  insert into r (label, ok, detail) values ('admin VE la foto', n = 1, n || ' visibles');
end
$t$;

select n, ok, label, detail from r order by n;
