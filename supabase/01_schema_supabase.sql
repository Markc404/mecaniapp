-- MecaniApp: todo en UNA sola sentencia, porque el editor de Supabase
-- solo permite ejecutar una consulta por vez.
do $mecaniapp_schema$
begin
  -- MecaniApp: esquema inicial (Fase 4)
  -- Se pega completo en Supabase > SQL Editor > New query > Run.

  -- Limpieza: permite volver a ejecutar este archivo desde cero sin errores.
  drop table if exists public.ratings cascade;
  drop table if exists public.service_requests cascade;
  drop table if exists public.vehicles cascade;
  drop table if exists public.mechanic_specialties cascade;
  drop table if exists public.mechanic_details cascade;
  drop table if exists public.service_categories cascade;
  drop table if exists public.profiles cascade;

  -- 1. PERFILES: un perfil por cada usuario de Supabase Auth
  create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text not null check (char_length(full_name) >= 2),
    phone text not null,
    role text not null default 'client' check (role in ('client', 'mechanic', 'admin')),
    created_at timestamptz not null default now()
  );

  -- 2. DATOS DEL MECÁNICO (ampliación del perfil)
  create table public.mechanic_details (
    profile_id uuid primary key references public.profiles (id) on delete cascade,
    is_verified boolean not null default false,
    is_available boolean not null default false,
    lat double precision,
    lng double precision
  );

  -- 2b. ESPECIALIDADES del mecánico (tabla de relación: un mecánico, varias categorías)
  create table public.mechanic_specialties (
    profile_id uuid not null references public.mechanic_details (profile_id) on delete cascade,
    category_id text not null,
    primary key (profile_id, category_id)
  );

  -- 3. VEHÍCULOS del cliente
  create table public.vehicles (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references public.profiles (id) on delete cascade,
    brand text not null,
    model text not null,
    year integer not null check (year between 1980 and 2100),
    color text not null,
    plate text not null,
    created_at timestamptz not null default now()
  );
  create index vehicles_owner_idx on public.vehicles (owner_id);

  -- 4. CATEGORÍAS de servicio (el administrador edita el precio)
  create table public.service_categories (
    id text primary key,
    name text not null,
    description text not null,
    services jsonb not null default '[]'::jsonb,
    base_price numeric(10, 2) not null check (base_price >= 0),
    is_active boolean not null default true
  );

  -- 5. SOLICITUDES (tabla central)
  create table public.service_requests (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles (id),
    mechanic_id uuid references public.profiles (id),
    category_id text not null references public.service_categories (id),
    vehicle_id uuid not null references public.vehicles (id),
    description text not null default '',
    photo_url text,
    lat double precision not null,
    lng double precision not null,
    status text not null default 'searching'
      check (status in ('searching', 'assigned', 'on_the_way', 'arrived', 'in_service', 'completed', 'cancelled')),
    estimated_price numeric(10, 2) not null check (estimated_price >= 0),
    created_at timestamptz not null default now(),
    completed_at timestamptz
  );
  create index requests_status_idx on public.service_requests (status);
  create index requests_mechanic_idx on public.service_requests (mechanic_id);
  create index requests_client_idx on public.service_requests (client_id);

  -- 6. CALIFICACIONES (una por servicio)
  create table public.ratings (
    id uuid primary key default gen_random_uuid(),
    request_id uuid not null unique references public.service_requests (id) on delete cascade,
    score integer not null check (score between 1 and 5),
    comment text not null default '',
    created_at timestamptz not null default now()
  );

  alter table public.mechanic_specialties
    add constraint mechanic_specialties_category_fkey
    foreign key (category_id) references public.service_categories (id) on delete cascade;

  -- Datos iniciales: las 2 categorías del MVP (precios de ejemplo, editables por el admin)
  insert into public.service_categories (id, name, description, services, base_price) values
    ('tire', 'Llanta', 'Tu llanta se pinchó o reventó y no puedes continuar.',
      '["Cambio de llanta", "Reparación de pinchazo"]'::jsonb, 80),
    ('battery', 'Batería', 'Tu vehículo no arranca por batería descargada.',
      '["Auxilio de batería", "Puente de batería"]'::jsonb, 70);

end
$mecaniapp_schema$;
