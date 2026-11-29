-- MecaniApp: AVISOS PUSH al mecánico cercano (suena y vibra aunque la app esté cerrada).
--
-- Flujo:
--   1. El mecánico toca "Activar avisos": su teléfono entrega una "suscripción" (dirección de push)
--      y la guardamos en push_subscriptions.
--   2. El cliente crea una solicitud -> el trigger notify_nearby_mechanics llama (por internet,
--      con pg_net) a la Edge Function "notify-mechanics", con un secreto compartido guardado en Vault.
--   3. La función pide a la base qué mecánicos avisar (mechanics_to_notify: LA MISMA regla de
--      despacho que RLS) y les envía el push.
-- Si algo del aviso falla, la solicitud se crea igual: el aviso nunca bloquea al cliente.

create extension if not exists pg_net with schema extensions;

-- =====================================================================
-- 1. SUSCRIPCIONES PUSH (una por teléfono/navegador)
-- =====================================================================
create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'), -- dirección única del teléfono
  profile_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null, -- clave pública del teléfono (para cifrar el mensaje)
  auth text not null,   -- secreto de autenticación del teléfono
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "push: cada uno ve las suyas"
  on public.push_subscriptions for select to authenticated
  using (profile_id = auth.uid());

-- Trampa conocida: cada tabla nueva necesita su GRANT. Solo lectura directa; guardar y borrar se
-- hace con las funciones de abajo. anon no recibe nada.
revoke all on public.push_subscriptions from anon, authenticated;
grant select on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;

-- Guardar (o reasignar) la suscripción de ESTE teléfono al usuario actual. Si en el mismo teléfono
-- entra otra cuenta, la suscripción pasa a la cuenta nueva: los avisos siguen a quien está usando el teléfono.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_user_role() is distinct from 'mechanic' then
    raise exception 'Solo los mecánicos reciben avisos de solicitudes';
  end if;
  insert into public.push_subscriptions (endpoint, profile_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set profile_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end
$$;

-- Dejar de recibir avisos en este teléfono (al desactivarlos o al cerrar sesión).
create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and profile_id = auth.uid()
$$;

-- =====================================================================
-- 2. ¿A QUIÉN AVISAR? La MISMA regla de despacho que RLS (conjunción lógica):
--    buscando Y verificado Y disponible Y no suspendido Y con la especialidad Y dentro del radio
--    Y sin otro trabajo en curso Y con avisos activados.
-- =====================================================================
create or replace function public.mechanics_to_notify(p_request uuid)
returns table (endpoint text, p256dh text, auth text, category_name text, distance_km double precision)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, c.name,
         public.distance_km(d.lat, d.lng, r.lat, r.lng)
  from public.service_requests r
  join public.service_categories c on c.id = r.category_id
  join public.mechanic_specialties ms on ms.category_id = r.category_id
  join public.mechanic_details d on d.profile_id = ms.profile_id
  join public.profiles p on p.id = d.profile_id
  join public.push_subscriptions s on s.profile_id = d.profile_id
  where r.id = p_request
    and r.status = 'searching'
    and d.is_verified and d.is_available and not p.is_suspended
    and d.lat is not null and d.lng is not null
    and public.distance_km(d.lat, d.lng, r.lat, r.lng) <= public.search_radius_km()
    and not exists (
      select 1 from public.service_requests a
      where a.mechanic_id = d.profile_id and a.status in ('assigned', 'on_the_way', 'arrived', 'in_service')
    )
$$;

-- =====================================================================
-- 3. TRIGGER: al crear una solicitud, pedir a la Edge Function que avise
-- =====================================================================
create or replace function public.notify_nearby_mechanics()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  webhook_secret text;
begin
  -- El secreto vive en Vault (cifrado), NO en este archivo (el repositorio es público).
  select decrypted_secret into webhook_secret
  from vault.decrypted_secrets where name = 'notify_webhook_secret';
  if webhook_secret is null then
    return new; -- avisos aún no configurados: la solicitud se crea igual
  end if;

  -- pg_net envía la llamada DESPUÉS de confirmar la transacción y sin hacer esperar al cliente.
  perform net.http_post(
    url := 'https://prpumxvdcgnqwycsrftt.supabase.co/functions/v1/notify-mechanics',
    body := jsonb_build_object('request_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  raise warning 'No se pudo programar el aviso push: %', sqlerrm; -- nunca bloquear la solicitud
  return new;
end
$$;

create trigger after_insert_request_notify
  after insert on public.service_requests
  for each row execute function public.notify_nearby_mechanics();

-- =====================================================================
-- 4. PERMISOS DE EJECUCIÓN
-- =====================================================================
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- Esta la usa SOLO el servidor (la Edge Function, como dueño de la base). Ningún usuario puede
-- llamarla: revelaría qué mecánicos están cerca y sus direcciones de push.
revoke execute on function public.mechanics_to_notify(uuid) from public, anon, authenticated;
revoke execute on function public.notify_nearby_mechanics() from public, anon, authenticated;
