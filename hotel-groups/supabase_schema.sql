-- ══════════════════════════════════════════════════════
-- GroupDesk — Supabase Database Setup
-- Run this entire file in: Supabase > SQL Editor > New query
-- ══════════════════════════════════════════════════════

-- 1. PROFILES (one per agent / user)
create table if not exists profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text not null,
  email text,
  created_at timestamptz default now()
);
alter table profiles enable row level security;
create policy "Agents can read all profiles" on profiles for select using (auth.role() = 'authenticated');
create policy "Agent can update own profile" on profiles for update using (auth.uid() = id);
create policy "Agent can insert own profile" on profiles for insert with check (auth.uid() = id);

-- 2. HOTELS
create table if not exists hotels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);
alter table hotels enable row level security;
create policy "Authenticated users can read hotels" on hotels for select using (auth.role() = 'authenticated');
create policy "Authenticated users can insert hotels" on hotels for insert with check (auth.role() = 'authenticated');
create policy "Authenticated users can delete hotels" on hotels for delete using (auth.role() = 'authenticated');

-- 3. REQUESTS
create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  hotel text,
  group_name text,
  country text,
  checkin date,
  checkout date,
  nights integer default 0,
  pax integer default 0,
  foc integer default 0,
  rooms jsonb,
  meal text,
  group_type text,
  status text default 'Pending',
  agent text,
  flexible text default 'no',
  payment text,
  cancellation text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table requests enable row level security;
create policy "All agents can read requests" on requests for select using (auth.role() = 'authenticated');
create policy "All agents can insert requests" on requests for insert with check (auth.role() = 'authenticated');
create policy "All agents can update requests" on requests for update using (auth.role() = 'authenticated');
create policy "All agents can delete requests" on requests for delete using (auth.role() = 'authenticated');

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;
create trigger requests_updated_at before update on requests
  for each row execute function update_updated_at();

-- 4. PRICELISTS
create table if not exists pricelists (
  id uuid primary key default gen_random_uuid(),
  hotel text not null,
  room_type text not null,
  date_from date,
  date_to date,
  meal text default 'BB',
  price numeric(10,2) not null,
  created_at timestamptz default now()
);
alter table pricelists enable row level security;
create policy "All agents can read pricelists" on pricelists for select using (auth.role() = 'authenticated');
create policy "All agents can insert pricelists" on pricelists for insert with check (auth.role() = 'authenticated');
create policy "All agents can delete pricelists" on pricelists for delete using (auth.role() = 'authenticated');

-- 5. SETTINGS (key-value store for signatures etc.)
create table if not exists settings (
  key text primary key,
  value text,
  updated_at timestamptz default now()
);
alter table settings enable row level security;
create policy "All agents can read settings" on settings for select using (auth.role() = 'authenticated');
create policy "All agents can upsert settings" on settings for insert with check (auth.role() = 'authenticated');
create policy "All agents can update settings" on settings for update using (auth.role() = 'authenticated');

-- ══════════════════════════════════════════════════════
-- Done! Your database is ready.
-- ══════════════════════════════════════════════════════
