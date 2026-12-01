-- Meal planner schema. One shared household: everyone listed in public.members
-- sees and edits the same recipes, plan and shopping list.

create table public.members (
  email text primary key check (email = lower(email)),
  display_name text
);

-- True when the signed-in user's email is in members.
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where email = lower(auth.jwt() ->> 'email'));
$$;

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_url text,
  image_url text,
  servings int not null default 4 check (servings > 0),
  ingredients text[] not null default '{}',
  instructions text[] not null default '{}',
  total_time_minutes int,
  created_at timestamptz not null default now()
);

create table public.planned_meals (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  servings int not null default 2 check (servings > 0),
  created_at timestamptz not null default now()
);
create index planned_meals_date_idx on public.planned_meals(date);

create table public.extra_items (
  id uuid primary key default gen_random_uuid(),
  week text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table public.checked_items (
  week text not null,
  key text not null,
  primary key (week, key)
);

alter table public.members enable row level security;
alter table public.recipes enable row level security;
alter table public.planned_meals enable row level security;
alter table public.extra_items enable row level security;
alter table public.checked_items enable row level security;

create policy "members can see members" on public.members for select using (public.is_member());
create policy "members manage recipes" on public.recipes for all using (public.is_member()) with check (public.is_member());
create policy "members manage plan" on public.planned_meals for all using (public.is_member()) with check (public.is_member());
create policy "members manage extras" on public.extra_items for all using (public.is_member()) with check (public.is_member());
create policy "members manage checks" on public.checked_items for all using (public.is_member()) with check (public.is_member());

-- Live updates so you both see changes without reloading.
alter publication supabase_realtime add table public.recipes, public.planned_meals, public.extra_items, public.checked_items;
