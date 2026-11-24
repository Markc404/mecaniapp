-- Convertir una cuenta en ADMINISTRADOR. El rol admin NUNCA se elige al registrarse:
-- se asigna a mano, aquí, con acceso de dueño de la base (la app no puede hacerlo: permisos por columna).
-- Esto SÍ guarda el cambio.
--   1. Registrar la cuenta en la app como Cliente (correo y contraseña).
--   2. Reemplazar CORREO_DEL_ADMIN por ese correo y ejecutar:
--      npx supabase db query --remote --yes -f supabase/demo_hacer_admin.sql
--   3. Cerrar sesión y volver a entrar: la app lleva a /admin.
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = lower('CORREO_DEL_ADMIN'))
  and role = 'client' -- por seguridad: no convierte por error a un mecánico
returning id, full_name, role;
