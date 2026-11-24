-- MecaniApp: configuración de la plataforma (módulo 2C).
-- Guarda la COMISIÓN (%) que MecaniApp cobraría sobre cada servicio completado.
-- No hay pagos en el MVP: el panel del administrador la usa solo para un cálculo ESTIMADO.

-- Tabla de UNA sola fila: la clave primaria es un booleano que solo puede valer true,
-- así es imposible insertar una segunda fila de configuración.
create table public.platform_settings (
  id boolean primary key default true check (id),
  commission_percent numeric(5, 2) not null default 10
    check (commission_percent between 0 and 100)
);

insert into public.platform_settings (id, commission_percent) values (true, 10);

alter table public.platform_settings enable row level security;

-- Solo el administrador la lee y la edita (mínimo privilegio: a nadie más le hace falta).
create policy "settings: solo admin lee"
  on public.platform_settings for select to authenticated
  using (public.current_user_role() = 'admin');

create policy "settings: solo admin edita"
  on public.platform_settings for update to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Recordatorio (trampa conocida): cada tabla nueva necesita su propio GRANT.
-- Se concede solo la columna editable; anon no recibe nada.
revoke all on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to authenticated;
grant update (commission_percent) on public.platform_settings to authenticated;
grant all on public.platform_settings to service_role;
