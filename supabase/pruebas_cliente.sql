-- Pruebas del flujo del CLIENTE (modulo 2A) contra Supabase, SIN COMMIT: todo se deshace al terminar.
-- Usa el primer cliente y el ultimo mecanico registrados. Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_cliente.sql
-- Resultado esperado: 11 filas con "ok": true.

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'client' order by created_at limit 1);
  m uuid := (select id from public.profiles where role = 'mechanic' order by created_at desc limit 1);
  veh uuid; req uuid; req2 uuid; n int; p record;
begin
  insert into r (label, ok, detail) values ('hay cliente y mecanico de prueba', c is not null and m is not null, '');

  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into n from public.service_categories;
  insert into r (label, ok, detail) values ('cliente lee categorias', n = 2, n || ' categorias');

  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Toyota', 'Corolla', 2015, 'Blanco', 'PRUEBA1') returning id into veh;
  insert into r (label, ok, detail) values ('cliente guarda vehiculo', veh is not null, '');

  insert into public.service_requests (client_id, category_id, vehicle_id, description, lat, lng, estimated_price, status, mechanic_id)
  values (m, 'tire', veh, 'prueba', -17.78, -63.18, 1, 'completed', m) returning id into req;
  select * into p from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('servidor fija precio, estado y dueno',
    p.estimated_price = (select base_price from public.service_categories where id = 'tire') and p.status = 'searching' and p.client_id = c and p.mechanic_id is null,
    format('precio=%s estado=%s', p.estimated_price, p.status));

  begin
    update public.service_requests set status = 'completed' where id = req;
    insert into r (label, ok, detail) values ('cliente NO puede completar', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO puede completar', true, sqlerrm);
  end;

  update public.service_requests set status = 'cancelled' where id = req;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('cliente cancela', n = 1, n || ' filas');

  -- Simular (como sistema) un servicio completado por el mecanico, para probar calificar
  insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price)
  values (c, 'battery', veh, -17.78, -63.18, 0) returning id into req2;
  execute 'reset role';
  update public.service_requests set status = 'completed', mechanic_id = m, completed_at = now() where id = req2;
  execute 'set local role authenticated';

  select count(*) into n from public.profiles where id = m;
  insert into r (label, ok, detail) values ('cliente ve perfil del mecanico asignado', n = 1, '');

  insert into public.ratings (request_id, score, comment) values (req2, 5, 'Excelente');
  select count(*) into n from public.ratings where request_id = req2;
  insert into r (label, ok, detail) values ('cliente califica servicio completado', n = 1, '');

  begin
    insert into public.ratings (request_id, score, comment) values (req2, 1, 'otra');
    insert into r (label, ok, detail) values ('solo una calificacion por servicio', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('solo una calificacion por servicio', true, sqlerrm);
  end;

  select count(*) into n from public.get_mechanic_rating(m) where total >= 1;
  insert into r (label, ok, detail) values ('promedio del mecanico calculado', n = 1, '');

  -- Otro usuario (el mecanico) no ve el vehiculo de una solicitud cancelada ajena
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('mecanico NO ve solicitud cancelada ajena', n = 0, n || ' visibles');
end
$t$;

select n, ok, label, detail from r order by n;
