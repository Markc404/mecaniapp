-- Pruebas del flujo del ADMINISTRADOR (módulo 2C) contra Supabase, SIN COMMIT: todo se deshace.
-- Como todavía no hay una cuenta admin real, DENTRO de la transacción se convierte en admin al
-- mecánico más antiguo (temporalmente) y se prueba con el otro mecánico y el primer cliente.
-- Correr desde la carpeta mecaniapp:
--   npx supabase db query --remote --yes -f supabase/pruebas_admin.sql
-- Resultado esperado: 17 filas con "ok": true.

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated; grant all on sequence r_n_seq to authenticated;

do $t$
declare
  c uuid := (select id from public.profiles where role = 'client' order by created_at limit 1);
  adm uuid := (select id from public.profiles where role = 'mechanic' order by created_at limit 1);
  m uuid := (select id from public.profiles where role = 'mechanic' order by created_at desc limit 1);
  total_mech int; total_req int; total_rat int; n int; v boolean; pct numeric; veh uuid; req uuid; price numeric;
begin
  insert into r (label, ok, detail) values ('hay cliente, admin temporal y mecanico', c is not null and adm is not null and m is not null and adm <> m, '');

  -- Admin temporal (solo dentro de esta transacción) y totales reales para comparar.
  update public.profiles set role = 'admin' where id = adm;
  select count(*) into total_mech from public.profiles where role = 'mechanic';
  select count(*) into total_req from public.service_requests;
  select count(*) into total_rat from public.ratings;

  -- ---------- Un usuario que NO es admin (el cliente) ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  begin
    perform public.admin_set_verified(m, false);
    insert into r (label, ok, detail) values ('cliente NO puede verificar mecanicos', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO puede verificar mecanicos', true, sqlerrm);
  end;

  select count(*) into n from public.platform_settings;
  insert into r (label, ok, detail) values ('cliente NO ve la comision', n = 0, n || ' filas');

  update public.platform_settings set commission_percent = 50;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('cliente NO cambia la comision', n = 0, n || ' filas');

  update public.service_categories set base_price = 1 where id = 'tire';
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('cliente NO cambia precios', n = 0, n || ' filas');

  begin
    update public.profiles set role = 'admin' where id = c;
    insert into r (label, ok, detail) values ('cliente NO puede volverse admin', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('cliente NO puede volverse admin', true, sqlerrm);
  end;

  -- ---------- El administrador ----------
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);

  select count(*) into n from public.profiles p join public.mechanic_details d on d.profile_id = p.id where p.role = 'mechanic';
  insert into r (label, ok, detail) values ('admin ve a todos los mecanicos', n = total_mech, n || ' de ' || total_mech);

  select count(*) into n from public.service_requests;
  insert into r (label, ok, detail) values ('admin ve todas las solicitudes', n = total_req, n || ' de ' || total_req);

  select count(*) into n from public.ratings;
  insert into r (label, ok, detail) values ('admin ve todas las calificaciones', n = total_rat, n || ' de ' || total_rat);

  perform public.admin_set_verified(m, false);
  select is_verified into v from public.mechanic_details where profile_id = m;
  insert into r (label, ok, detail) values ('admin suspende a un mecanico', v = false, v::text);
  perform public.admin_set_verified(m, true);
  select is_verified into v from public.mechanic_details where profile_id = m;
  insert into r (label, ok, detail) values ('admin aprueba a un mecanico', v = true, v::text);

  select commission_percent into pct from public.platform_settings;
  insert into r (label, ok, detail) values ('admin lee la comision', pct is not null, pct::text || '%');

  update public.platform_settings set commission_percent = 15;
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('admin cambia la comision', n = 1, n || ' filas');

  begin
    update public.platform_settings set commission_percent = 150;
    insert into r (label, ok, detail) values ('comision fuera de 0..100 se rechaza', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('comision fuera de 0..100 se rechaza', true, sqlerrm);
  end;

  begin
    insert into public.platform_settings (id, commission_percent) values (true, 20);
    insert into r (label, ok, detail) values ('no se puede crear otra fila de configuracion', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('no se puede crear otra fila de configuracion', true, sqlerrm);
  end;

  update public.service_categories set base_price = 95 where id = 'tire';
  get diagnostics n = row_count;
  insert into r (label, ok, detail) values ('admin cambia el precio de Llanta', n = 1, n || ' filas');

  -- ---------- El precio nuevo se aplica a la siguiente solicitud ----------
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  insert into public.vehicles (owner_id, brand, model, year, color, plate)
  values (c, 'Nissan', 'Sentra', 2012, 'Rojo', 'PRUEBA3') returning id into veh;
  insert into public.service_requests (client_id, category_id, vehicle_id, lat, lng, estimated_price)
  values (c, 'tire', veh, -17.78, -63.18, 0) returning id into req;
  select estimated_price into price from public.service_requests where id = req;
  insert into r (label, ok, detail) values ('solicitud nueva usa el precio nuevo', price = 95, 'Bs ' || price);
end
$t$;

select n, ok, label, detail from r order by n;
