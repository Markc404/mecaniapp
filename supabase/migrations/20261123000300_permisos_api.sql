-- MecaniApp: permisos de tabla para la Data API (PostgREST).
--
-- Los proyectos nuevos de Supabase ya NO dan permisos automáticos a los roles
-- anon / authenticated sobre las tablas nuevas. Sin estos GRANT, cualquier
-- consulta desde la app devuelve 401 "permission denied for table ...",
-- aunque las políticas RLS estén bien.
--
-- Los GRANT solo abren la puerta; las políticas RLS (02_seguridad) siguen
-- decidiendo QUÉ filas puede ver o tocar cada usuario.
-- "anon" (sin iniciar sesión) no recibe nada: toda la app requiere login.

grant usage on schema public to authenticated, service_role;

-- Lectura: todas las tablas (RLS filtra las filas).
grant select on all tables in schema public to authenticated;

-- Escritura, solo donde existe una política que la permite.
grant insert, update, delete on public.vehicles to authenticated;           -- el dueño gestiona sus vehículos
grant insert, delete on public.mechanic_specialties to authenticated;       -- el mecánico gestiona sus especialidades
grant insert on public.service_requests to authenticated;                   -- el cliente crea solicitudes
grant insert on public.ratings to authenticated;                            -- el cliente califica
grant update on public.service_categories to authenticated;                 -- solo admin (lo controla RLS)
-- profiles, mechanic_details y service_requests ya tienen UPDATE por columna en 02_seguridad.

-- service_role (backend / panel) ignora RLS pero igual necesita permisos de tabla.
grant all on all tables in schema public to service_role;
