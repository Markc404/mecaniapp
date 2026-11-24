-- MecaniApp: fotos de la avería en Supabase Storage.
--
-- Cómo funciona:
--   1. El cliente sube la foto a la carpeta con SU id:  request-photos/<id del cliente>/<nombre>.jpg
--   2. Crea la solicitud guardando esa RUTA en service_requests.photo_url (no una URL pública).
--   3. Quien puede ver la SOLICITUD puede ver la FOTO: la regla de la foto reutiliza el RLS de
--      service_requests (cliente dueño, mecánicos que la pueden atender, mecánico asignado, admin).
--   4. La app pide un enlace firmado (signed URL) que caduca en 1 hora para mostrarla.

-- ---------------------------------------------------------------------
-- 1. El "bucket" (contenedor de archivos): PRIVADO, máximo 2 MB, solo imágenes.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. Políticas sobre storage.objects (cada archivo es una fila de esa tabla)
-- ---------------------------------------------------------------------
-- Subir: solo dentro de tu propia carpeta. No hay política de UPDATE ni DELETE:
-- nadie puede reemplazar ni borrar una foto ya enviada (es evidencia del servicio).
create policy "fotos: subir solo a mi carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'request-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Ver: las mías, o la foto de una solicitud que yo puedo ver.
-- La subconsulta a service_requests se ejecuta CON el RLS de quien pregunta: no hace falta
-- repetir aquí las reglas de quién ve qué solicitud.
create policy "fotos: ver las mías o las de solicitudes visibles para mí"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'request-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (select 1 from public.service_requests r where r.photo_url = storage.objects.name)
    )
  );

-- ---------------------------------------------------------------------
-- 3. Al crear una solicitud, la foto debe ser del propio cliente.
--    Sin esto, alguien podría escribir la ruta de la foto de OTRO usuario en su solicitud y,
--    por la política de arriba, obtener permiso para verla.
--    (Se reescribe la función completa; lo único nuevo es el bloque marcado.)
-- ---------------------------------------------------------------------
create or replace function public.prepare_new_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.client_id := auth.uid();
  new.status := 'searching';
  new.mechanic_id := null;
  new.completed_at := null;

  if not exists (select 1 from public.vehicles where id = new.vehicle_id and owner_id = auth.uid()) then
    raise exception 'El vehículo no pertenece al usuario';
  end if;

  -- NUEVO: la ruta de la foto tiene que estar dentro de la carpeta del cliente.
  if new.photo_url is not null and new.photo_url not like auth.uid()::text || '/%' then
    raise exception 'La foto no pertenece al usuario';
  end if;

  select base_price into new.estimated_price
  from public.service_categories where id = new.category_id and is_active;
  if new.estimated_price is null then
    raise exception 'Categoría no disponible';
  end if;
  return new;
end
$$;
