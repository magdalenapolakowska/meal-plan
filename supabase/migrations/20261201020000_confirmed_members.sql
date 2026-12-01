-- Only confirmed accounts count as household members. This stops anyone who
-- creates an account with a member's email (without access to that inbox) from
-- getting in, even if public sign-ups were ever switched back on.
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from auth.users u
    join public.members m on m.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

-- Signed-out visitors have no reason to call it.
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;
