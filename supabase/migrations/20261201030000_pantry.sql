-- Things the household always has at home (fridge or pantry). Matching ingredients
-- are left off the shopping list.
create table if not exists public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  text text not null check (length(trim(text)) > 0),
  created_at timestamptz not null default now()
);

alter table public.pantry_items enable row level security;
create policy "members manage pantry" on public.pantry_items
  for all using (public.is_member()) with check (public.is_member());

grant select, insert, update, delete on public.pantry_items to authenticated;

alter publication supabase_realtime add table public.pantry_items;
