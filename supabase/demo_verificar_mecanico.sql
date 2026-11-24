-- Verificar a mano a un mecánico para probar el módulo 2B (hasta que exista el panel del
-- administrador, módulo 2C, que lo hará con admin_set_verified).
-- Esto SÍ guarda el cambio (no es una prueba con rollback).
--   npx supabase db query --remote --yes -f supabase/demo_verificar_mecanico.sql
-- Para deshacerlo: cambiar "true" por "false" y volver a ejecutar.
update public.mechanic_details
set is_verified = true
where profile_id = (
  select id from public.profiles where role = 'mechanic' and full_name = 'David'
)
returning profile_id, is_verified;
