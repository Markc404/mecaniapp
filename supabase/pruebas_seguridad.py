import sys, pathlib, os
sys.path.insert(0, '/tmp')
from runner import raw, as_user
BASE = pathlib.Path(os.path.expanduser('~/mnt/mecaniapp/supabase'))

for label, sql in [('reset', "drop schema if exists public cascade; create schema public; drop schema if exists auth cascade;"),
                   ('stubs', pathlib.Path('/tmp/stubs.sql').read_text()),
                   ('01_schema.sql', (BASE/'01_schema.sql').read_text(encoding='utf-8')),
                   ('02_security.sql', (BASE/'02_security.sql').read_text(encoding='utf-8'))]:
    good, out = raw(sql)
    print(('[OK] ' if good else '[FALLA] ') + label + ('' if good else '\n' + out[-800:]))
    if not good: sys.exit(1)

ok=fail=0
def check(label, uid, q, must_fail=False, expect=None):
    global ok, fail
    good, out = as_user(uid, q) if uid else raw(q)  # sin uid = consulta administrativa directa
    if must_fail:
        if good: print(f'  FALLA {label} -> se permitio'); fail+=1
        else: print(f'  ok   {label} [{out.splitlines()[-1][:70] if out else ""}]'); ok+=1
        return
    if not good:
        print(f'  FALLA {label} -> {out[-200:]}'); fail+=1; return
    if expect is not None and expect not in out:
        print(f'  FALLA {label} -> esperaba "{expect}", obtuve "{out[-120:]}"'); fail+=1; return
    print(f'  ok   {label}'); ok+=1

C='11111111-1111-1111-1111-111111111111'; M='22222222-2222-2222-2222-222222222222'
M2='33333333-3333-3333-3333-333333333333'; A='44444444-4444-4444-4444-444444444444'
O='55555555-5555-5555-5555-555555555555'
VEH='66666666-6666-6666-6666-666666666666'; VEH_O='6a666666-6666-6666-6666-666666666666'
R1='77777777-7777-7777-7777-777777777777'; R2='88888888-8888-8888-8888-888888888888'

print('== Registro (trigger) ==')
good, out = raw(f"""insert into auth.users (id,email,raw_user_meta_data) values
 ('{C}','c@x.com','{{"full_name":"Cliente Uno","phone":"70011111","role":"client"}}'),
 ('{M}','m@x.com','{{"full_name":"Mecanico Uno","phone":"70022222","role":"mechanic"}}'),
 ('{M2}','m2@x.com','{{"full_name":"Mecanico Dos","phone":"70033333","role":"mechanic"}}'),
 ('{A}','a@x.com','{{"full_name":"Admin","phone":"70044444","role":"admin"}}'),
 ('{O}','o@x.com','{{"full_name":"Otro","phone":"70055555","role":"client"}}');""")
print('  registro auth.users:', 'OK' if good else out[-300:])
check('perfiles creados', None, "select count(*)||' perfiles' from public.profiles;", expect='5 perfiles')
check('rol admin NO se elige al registrarse', None, f"select role from public.profiles where id='{A}';", expect='client')
raw(f"update public.profiles set role='admin' where id='{A}';")
check('mechanic_details solo mecanicos', None, "select count(*)||' det' from public.mechanic_details;", expect='2 det')
check('especialidades asignadas', None, "select count(*)||' esp' from public.mechanic_specialties;", expect='4 esp')

print('== Escalada de privilegios ==')
check('cliente NO se hace admin', C, f"update public.profiles set role='admin' where id='{C}';", must_fail=True)
check('mecanico NO se auto-verifica', M, f"update public.mechanic_details set is_verified=true where profile_id='{M}';", must_fail=True)
check('mecanico NO usa funcion de admin', M, f"select public.admin_set_verified('{M}', true);", must_fail=True)
check('cliente NO cambia precios', C, "update public.service_categories set base_price=1 where id='tire';", expect='UPDATE 0')

print('== Solicitud ==')
check('cliente registra vehiculo', C, f"insert into public.vehicles (id,owner_id,brand,model,year,color,plate) values ('{VEH}','{C}','Toyota','Corolla',2015,'Blanco','1234ABC');", expect='INSERT')
as_user(O, f"insert into public.vehicles (id,owner_id,brand,model,year,color,plate) values ('{VEH_O}','{O}','Suzuki','Alto',2012,'Rojo','9999XYZ');")
check('servidor fija precio/estado/dueño', C,
      f"insert into public.service_requests (id,client_id,category_id,vehicle_id,lat,lng,estimated_price,status) values ('{R1}','{O}','tire','{VEH}',-17.78,-63.18,1,'completed');"
      f"select 'precio='||estimated_price::int||' estado='||status||' mio='||(client_id='{C}') from public.service_requests where id='{R1}';",
      expect='precio=80 estado=searching mio=true')
check('no se pide con vehiculo ajeno', O, f"insert into public.service_requests (client_id,category_id,vehicle_id,lat,lng,estimated_price) values ('{O}','tire','{VEH}',-17.78,-63.18,0);", must_fail=True)
check('otro cliente no ve', O, "select count(*)||' visibles' from public.service_requests;", expect='0 visibles')
check('admin ve todas', A, "select count(*)||' visibles' from public.service_requests;", expect='1 visibles')

print('== Despacho ==')
check('sin verificar no ve', M, "select count(*)||' visibles' from public.service_requests;", expect='0 visibles')
check('sin verificar no acepta', M, f"select public.accept_request('{R1}');", must_fail=True)
as_user(A, f"select public.admin_set_verified('{M}', true); select public.admin_set_verified('{M2}', true);")
check('verificado pero no disponible', M, "select count(*)||' visibles' from public.service_requests;", expect='0 visibles')
as_user(M, f"update public.mechanic_details set is_available=true where profile_id='{M}';")
as_user(M2, f"update public.mechanic_details set is_available=true where profile_id='{M2}';")
check('verificado y disponible ve', M, "select count(*)||' visibles' from public.service_requests;", expect='1 visibles')
raw(f"delete from public.mechanic_specialties where profile_id='{M}' and category_id='tire';")
check('sin especialidad no ve', M, "select count(*)||' visibles' from public.service_requests;", expect='0 visibles')
raw(f"insert into public.mechanic_specialties values ('{M}','tire');")

print('== Primero en aceptar gana ==')
check('primero acepta', M, f"select 'acepto='||public.accept_request('{R1}');", expect='acepto=true')
check('segundo llega tarde', M2, f"select 'acepto='||public.accept_request('{R1}');", expect='acepto=false')

print('== Maquina de estados ==')
check('salto prohibido', M, f"select public.advance_request('{R1}','completed');", must_fail=True)
check('ajeno no avanza', M2, f"select public.advance_request('{R1}','on_the_way');", must_fail=True)
check('avance en orden', M, f"select public.advance_request('{R1}','on_the_way');select public.advance_request('{R1}','arrived');select public.advance_request('{R1}','in_service');select public.advance_request('{R1}','completed');select 'estado='||status||' fin='||(completed_at is not null) from public.service_requests where id='{R1}';", expect='estado=completed fin=true')

print('== Calificaciones ==')
check('cliente califica', C, f"insert into public.ratings (request_id,score,comment) values ('{R1}',5,'Excelente');", expect='INSERT')
check('ajeno no califica', O, f"insert into public.ratings (request_id,score,comment) values ('{R1}',1,'falso');", must_fail=True)
check('una sola por servicio', C, f"insert into public.ratings (request_id,score,comment) values ('{R1}',3,'otra');", must_fail=True)
check('promedio publico', C, f"select 'prom='||average from public.get_mechanic_rating('{M}');", expect='prom=5.0')
check('mecanico ve su calificacion', M, "select count(*)||' cal' from public.ratings;", expect='1 cal')
check('tercero no ve', O, "select count(*)||' cal' from public.ratings;", expect='0 cal')

print('== Cancelacion ==')
as_user(C, f"insert into public.service_requests (id,client_id,category_id,vehicle_id,lat,lng,estimated_price) values ('{R2}','{C}','battery','{VEH}',-17.78,-63.18,0);")
check('cliente cancela', C, f"update public.service_requests set status='cancelled' where id='{R2}'; select 'estado='||status from public.service_requests where id='{R2}';", expect='estado=cancelled')
check('cliente no se auto-completa', C, f"update public.service_requests set status='completed' where id='{R2}';", expect='UPDATE 0')

print(f'\nRESULTADO: {ok} pasaron, {fail} fallaron')
sys.exit(1 if fail else 0)
