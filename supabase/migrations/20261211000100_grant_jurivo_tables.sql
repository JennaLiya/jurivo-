-- This project does not auto-grant new tables to the API roles; RLS still limits rows to the owner.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_state to authenticated;
