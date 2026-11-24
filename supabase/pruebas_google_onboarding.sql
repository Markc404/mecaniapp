-- Pruebas de "Iniciar con Google + Completa tu perfil" (migración 000400).
-- Se ejecutan contra Supabase DENTRO DE UNA TRANSACCIÓN QUE NUNCA SE CONFIRMA (no hay COMMIT):
-- al cerrarse la conexión, todo se deshace. No deja usuarios ni datos de prueba.
--
-- Cómo correrlas (desde la carpeta mecaniapp):
--   npx supabase db query --remote --yes -f supabase/pruebas_google_onboarding.sql
-- Resultado esperado: 10 filas, todas con "ok": true.

begin;
create temp table r (n serial, label text, ok boolean, detail text);
grant all on r to authenticated;
grant all on sequence r_n_seq to authenticated;

do $t$
declare
  e uuid := gen_random_uuid();
  g uuid := gen_random_uuid();
  p record;
  n int;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (e, 'prueba-correo-' || e || '@example.com', 'authenticated', 'authenticated',
     '{"full_name":"Prueba Correo","phone":"70011111","role":"mechanic"}'),
    (g, 'prueba-google-' || g || '@example.com', 'authenticated', 'authenticated',
     '{"name":"Prueba Google","email":"x@example.com"}');

  select * into p from public.profiles where id = e;
  insert into r (label, ok, detail) values ('correo: perfil completo y mecanico',
    p.onboarded and p.role = 'mechanic' and exists (select 1 from public.mechanic_details where profile_id = e),
    format('onboarded=%s role=%s', p.onboarded, p.role));

  select * into p from public.profiles where id = g;
  insert into r (label, ok, detail) values ('google: perfil pendiente, cliente, nombre de Google',
    not p.onboarded and p.role = 'client' and p.full_name = 'Prueba Google' and p.phone = '',
    format('onboarded=%s role=%s name=%s', p.onboarded, p.role, p.full_name));

  insert into r (label, ok, detail) values ('anon NO ejecuta complete_profile',
    not has_function_privilege('anon', 'public.complete_profile(text,text)', 'execute'), '');
  insert into r (label, ok, detail) values ('authenticated NO edita onboarded directo',
    not has_column_privilege('authenticated', 'public.profiles', 'onboarded', 'update'), '');

  -- Actuar como el usuario de Google
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  begin
    update public.profiles set role = 'mechanic' where id = g;
    insert into r (label, ok, detail) values ('UPDATE directo de rol bloqueado', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('UPDATE directo de rol bloqueado', true, sqlerrm);
  end;

  begin
    perform public.complete_profile('admin', '70000000');
    insert into r (label, ok, detail) values ('NO puede elegir admin', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('NO puede elegir admin', true, sqlerrm);
  end;

  begin
    perform public.complete_profile('mechanic', '123');
    insert into r (label, ok, detail) values ('celular invalido rechazado', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('celular invalido rechazado', true, sqlerrm);
  end;

  perform public.complete_profile('mechanic', '70012345');
  select count(*) into n from public.mechanic_specialties where profile_id = g;
  select * into p from public.profiles where id = g;
  insert into r (label, ok, detail) values ('completa como mecanico',
    p.onboarded and p.role = 'mechanic' and p.phone = '70012345' and n = 2,
    format('onboarded=%s role=%s especialidades=%s', p.onboarded, p.role, n));

  begin
    perform public.complete_profile('client', '70012345');
    insert into r (label, ok, detail) values ('solo una vez', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('solo una vez', true, sqlerrm);
  end;

  -- Usuario de correo (ya completo) no puede usar la funcion
  perform set_config('request.jwt.claims', json_build_object('sub', e, 'role', 'authenticated')::text, true);
  begin
    perform public.complete_profile('client', '70012345');
    insert into r (label, ok, detail) values ('usuario de correo no la usa', false, 'se permitio');
  exception when others then
    insert into r (label, ok, detail) values ('usuario de correo no la usa', true, sqlerrm);
  end;
end
$t$;

select n, ok, label, detail from r order by n;
