-- Leftovers: a planned meal can point to the meal it was cooked with.
-- Leftover meals add nothing to the shopping list; the original meal is cooked bigger.
alter table public.planned_meals
  add column if not exists leftover_of uuid references public.planned_meals(id) on delete cascade;
