-- Favourite recipes: shown first and picked more often by "Surprise me".
alter table public.recipes add column if not exists favorite boolean not null default false;
