-- Shared household rating (1 to 5 stars) and a note for next time.
alter table public.recipes add column if not exists rating smallint check (rating between 1 and 5);
alter table public.recipes add column if not exists rating_note text;
