-- MecaniApp: todo en UNA sola sentencia, porque el editor de Supabase
-- solo permite ejecutar una consulta por vez.
do $mecaniapp_security$
begin
  -- MecaniApp: seguridad (Fase 4)
  -- Ejecutar DESPUÉS de 01_schema.sql, en Supabase > SQL Editor.

  -- =====================================================================
  -- 1. FUNCIONES AUXILIARES (security definer = se ejecutan sin RLS,
  --    así evitamos que las reglas se llamen entre sí en bucle)
  -- =====================================================================
  create or replace function public.current_user_role()
  returns text language sql stable security definer set search_path = public as $fn1$
    select role from public.profiles where id = auth.uid()
  $fn1$;

  create or replace function public.is_active_mechanic()
  returns boolean language sql stable security definer set search_path = public as $fn2$
    select exists (
      select 1 from public.mechanic_details
      where profile_id = auth.uid() and is_verified and is_available
    )
  $fn2$;

  create or replace function public.mechanic_has_specialty(category text)
  returns boolean language sql stable security definer set search_path = public as $fn3$
    select exists (
      select 1 from public.mechanic_specialties
      where profile_id = auth.uid() and category_id = category
    )
  $fn3$;

  -- ¿El usuario actual tiene (o tuvo) una solicitud con esa otra persona?
  create or replace function public.has_request_with(other uuid)
  returns boolean language sql stable security definer set search_path = public as $fn4$
    select exists (
      select 1 from public.service_requests
      where (client_id = auth.uid() and mechanic_id = other)
         or (mechanic_id = auth.uid() and client_id = other)
    )
  $fn4$;

  -- =====================================================================
  -- 2. CREAR EL PERFIL AUTOMÁTICAMENTE AL REGISTRARSE
  --    El rol "admin" NUNCA se puede elegir al registrarse.
  -- =====================================================================
  create or replace function public.handle_new_user()
  returns trigger language plpgsql security definer set search_path = public as $fn5$
  declare
    chosen_role text;
  begin
    chosen_role := case when new.raw_user_meta_data ->> 'role' = 'mechanic' then 'mechanic' else 'client' end;

    insert into public.profiles (id, full_name, phone, role)
    values (
      new.id,
      coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Usuario'),
      coalesce(new.raw_user_meta_data ->> 'phone', ''),
      chosen_role
    );

    if chosen_role = 'mechanic' then
      insert into public.mechanic_details (profile_id) values (new.id);
      insert into public.mechanic_specialties (profile_id, category_id)
      select new.id, id from public.service_categories where is_active;
    end if;
    return new;
  end
  $fn5$;

  drop trigger if exists on_auth_user_created on auth.users;
  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

  -- =====================================================================
  -- 3. ACTIVAR RLS (Row Level Security) EN TODAS LAS TABLAS
  -- =====================================================================
  alter table public.profiles enable row level security;
  alter table public.mechanic_details enable row level security;
  alter table public.mechanic_specialties enable row level security;
  alter table public.vehicles enable row level security;
  alter table public.service_categories enable row level security;
  alter table public.service_requests enable row level security;
  alter table public.ratings enable row level security;

  -- Permisos por columna: nadie puede cambiarse el rol ni verificarse a sí mismo.
  revoke update on public.profiles from authenticated, anon;
  grant update (full_name, phone) on public.profiles to authenticated;

  revoke update on public.mechanic_details from authenticated, anon;
  grant update (is_available, lat, lng) on public.mechanic_details to authenticated;

  -- El cliente solo puede tocar el estado de su solicitud (para cancelar).
  revoke update on public.service_requests from authenticated, anon;
  grant update (status) on public.service_requests to authenticated;

  -- =====================================================================
  -- 4. POLÍTICAS (quién puede leer y escribir qué)
  -- =====================================================================
  -- profiles
  create policy "profiles: ver el propio, admin o la contraparte de una solicitud"
    on public.profiles for select to authenticated
    using (id = auth.uid() or public.current_user_role() = 'admin' or public.has_request_with(id));

  create policy "profiles: editar el propio"
    on public.profiles for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());

  -- mechanic_details
  create policy "mechanic_details: ver el propio, admin o contraparte"
    on public.mechanic_details for select to authenticated
    using (profile_id = auth.uid() or public.current_user_role() = 'admin' or public.has_request_with(profile_id));

  create policy "mechanic_details: editar el propio"
    on public.mechanic_details for update to authenticated
    using (profile_id = auth.uid()) with check (profile_id = auth.uid());

  -- mechanic_specialties
  create policy "specialties: ver las propias, admin o contraparte"
    on public.mechanic_specialties for select to authenticated
    using (profile_id = auth.uid() or public.current_user_role() = 'admin' or public.has_request_with(profile_id));

  create policy "specialties: el mecánico gestiona las suyas"
    on public.mechanic_specialties for all to authenticated
    using (profile_id = auth.uid()) with check (profile_id = auth.uid());

  -- vehicles
  create policy "vehicles: el dueño gestiona los suyos"
    on public.vehicles for all to authenticated
    using (owner_id = auth.uid()) with check (owner_id = auth.uid());

  create policy "vehicles: ver los de solicitudes visibles para mí, o admin"
    on public.vehicles for select to authenticated
    using (
      public.current_user_role() = 'admin'
      or exists (select 1 from public.service_requests r where r.vehicle_id = vehicles.id)
    );

  -- service_categories
  create policy "categories: todos los usuarios las ven"
    on public.service_categories for select to authenticated using (true);

  create policy "categories: solo admin edita"
    on public.service_categories for update to authenticated
    using (public.current_user_role() = 'admin') with check (public.current_user_role() = 'admin');

  -- service_requests
  create policy "requests: el cliente ve las suyas"
    on public.service_requests for select to authenticated
    using (client_id = auth.uid());

  create policy "requests: admin ve todas"
    on public.service_requests for select to authenticated
    using (public.current_user_role() = 'admin');

  create policy "requests: mecánico ve las suyas y las que buscan mecánico de su especialidad"
    on public.service_requests for select to authenticated
    using (
      mechanic_id = auth.uid()
      or (status = 'searching' and public.is_active_mechanic() and public.mechanic_has_specialty(category_id))
    );

  create policy "requests: el cliente crea las suyas"
    on public.service_requests for insert to authenticated
    with check (client_id = auth.uid());

  create policy "requests: el cliente solo puede cancelar"
    on public.service_requests for update to authenticated
    using (client_id = auth.uid() and status in ('searching', 'assigned'))
    with check (client_id = auth.uid() and status = 'cancelled');

  -- ratings
  create policy "ratings: el cliente califica un servicio completado suyo"
    on public.ratings for insert to authenticated
    with check (exists (
      select 1 from public.service_requests r
      where r.id = request_id and r.client_id = auth.uid() and r.status = 'completed'
    ));

  create policy "ratings: ver las de mis servicios, o admin"
    on public.ratings for select to authenticated
    using (
      public.current_user_role() = 'admin'
      or exists (
        select 1 from public.service_requests r
        where r.id = ratings.request_id and (r.client_id = auth.uid() or r.mechanic_id = auth.uid())
      )
    );

  -- =====================================================================
  -- 5. REGLAS DE NEGOCIO EN LA BASE DE DATOS
  -- =====================================================================
  -- Al crear una solicitud: el servidor fija cliente, estado y PRECIO.
  -- Así nadie puede enviar un precio inventado desde el navegador.
  create or replace function public.prepare_new_request()
  returns trigger language plpgsql security definer set search_path = public as $fn6$
  begin
    new.client_id := auth.uid();
    new.status := 'searching';
    new.mechanic_id := null;
    new.completed_at := null;

    if not exists (select 1 from public.vehicles where id = new.vehicle_id and owner_id = auth.uid()) then
      raise exception 'El vehículo no pertenece al usuario';
    end if;

    select base_price into new.estimated_price
    from public.service_categories where id = new.category_id and is_active;
    if new.estimated_price is null then
      raise exception 'Categoría no disponible';
    end if;
    return new;
  end
  $fn6$;

  create trigger before_insert_request
    before insert on public.service_requests
    for each row execute function public.prepare_new_request();

  -- "El primero en aceptar gana": el UPDATE es atómico; si otro mecánico ya la tomó,
  -- la condición status = 'searching' ya no se cumple y devuelve false.
  create or replace function public.accept_request(request uuid)
  returns boolean language plpgsql security definer set search_path = public as $fn7$
  declare
    updated integer;
  begin
    if not public.is_active_mechanic() then
      raise exception 'Debes estar verificado y disponible para aceptar solicitudes';
    end if;

    update public.service_requests r
    set status = 'assigned', mechanic_id = auth.uid()
    where r.id = request
      and r.status = 'searching'
      and public.mechanic_has_specialty(r.category_id);

    get diagnostics updated = row_count;
    return updated = 1;
  end
  $fn7$;

  -- El mecánico avanza el estado, pero solo en el orden permitido y solo en sus solicitudes.
  create or replace function public.advance_request(request uuid, new_status text)
  returns void language plpgsql security definer set search_path = public as $fn8$
  declare
    current_status text;
  begin
    select status into current_status
    from public.service_requests
    where id = request and mechanic_id = auth.uid()
    for update;

    if current_status is null then
      raise exception 'Solicitud no encontrada';
    end if;

    if not (
      (current_status = 'assigned' and new_status = 'on_the_way') or
      (current_status = 'on_the_way' and new_status = 'arrived') or
      (current_status = 'arrived' and new_status = 'in_service') or
      (current_status = 'in_service' and new_status = 'completed')
    ) then
      raise exception 'Cambio de estado no permitido: % a %', current_status, new_status;
    end if;

    update public.service_requests
    set status = new_status,
        completed_at = case when new_status = 'completed' then now() else completed_at end
    where id = request;
  end
  $fn8$;

  -- Solo el administrador verifica o suspende mecánicos.
  create or replace function public.admin_set_verified(mechanic uuid, verified boolean)
  returns void language plpgsql security definer set search_path = public as $fn9$
  begin
    if public.current_user_role() <> 'admin' then
      raise exception 'Solo el administrador puede verificar mecánicos';
    end if;
    update public.mechanic_details set is_verified = verified where profile_id = mechanic;
  end
  $fn9$;

  -- Promedio público de un mecánico (el cliente lo ve en la tarjeta del mecánico asignado).
  create or replace function public.get_mechanic_rating(mechanic uuid)
  returns table (average numeric, total bigint)
  language sql stable security definer set search_path = public as $fn10$
    select round(avg(rt.score)::numeric, 1), count(*)
    from public.ratings rt
    join public.service_requests r on r.id = rt.request_id
    where r.mechanic_id = mechanic
  $fn10$;

  revoke execute on function public.accept_request(uuid) from public, anon;
  revoke execute on function public.advance_request(uuid, text) from public, anon;
  revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
  revoke execute on function public.get_mechanic_rating(uuid) from public, anon;
  grant execute on function public.accept_request(uuid) to authenticated;
  grant execute on function public.advance_request(uuid, text) to authenticated;
  grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;
  grant execute on function public.get_mechanic_rating(uuid) to authenticated;

  -- =====================================================================
  -- 6. TIEMPO REAL: avisar al instante cuando cambia una solicitud
  -- =====================================================================
    begin
      alter publication supabase_realtime add table public.service_requests;
    exception
      when duplicate_object then null; -- ya estaba agregada
      when others then raise notice 'No se pudo activar tiempo real: %', sqlerrm;
    end;

end
$mecaniapp_security$;
