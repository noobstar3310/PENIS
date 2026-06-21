-- PENIS schema — run in Supabase SQL Editor.

-- Enums
create type category as enum ('savings', 'fixed', 'food', 'wants', 'other');
create type cycle_status as enum ('active', 'closed');
create type expense_source as enum ('web', 'telegram');

-- settings: one row per user
create table settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'RM',
  default_salary numeric not null default 3900,
  default_savings_alloc numeric not null default 2000,
  default_fixed_alloc numeric not null default 930,
  default_free_alloc numeric not null default 970,
  telegram_chat_id text,
  alert_thresholds int[] not null default '{75,90}',
  daily_report_hour int not null default 21
);

-- cycles: one budget period; at most one active per user
create table cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  salary_amount numeric not null,
  savings_alloc numeric not null,
  fixed_alloc numeric not null,
  free_alloc numeric not null,
  status cycle_status not null default 'active',
  alerts_fired int[] not null default '{}'
);
create unique index one_active_cycle_per_user
  on cycles (user_id) where status = 'active';

-- expenses
create table expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_id uuid not null references cycles (id) on delete cascade,
  amount numeric not null check (amount > 0),
  category category not null,
  note text,
  source expense_source not null default 'web',
  created_at timestamptz not null default now()
);
create index expenses_cycle_idx on expenses (cycle_id);

-- Row-Level Security
alter table settings enable row level security;
alter table cycles enable row level security;
alter table expenses enable row level security;

create policy "own settings" on settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own cycles" on cycles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own expenses" on expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Seed a settings row whenever a new auth user is created
create function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.settings (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
