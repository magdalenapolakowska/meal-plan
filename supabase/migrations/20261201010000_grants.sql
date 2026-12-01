-- Newer Supabase projects no longer give the signed-in role access to new tables
-- automatically, so grant it explicitly. Row level security policies in the init
-- migration still limit everything to household members.
grant usage on schema public to authenticated;
grant select on public.members to authenticated;
grant select, insert, update, delete on public.recipes, public.planned_meals, public.extra_items, public.checked_items to authenticated;
grant execute on function public.is_member() to authenticated;
