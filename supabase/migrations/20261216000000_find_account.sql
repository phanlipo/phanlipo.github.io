-- Verwaltung in der App (Phase 4, BACKEND-KONZEPT.md): Admins nehmen bestehende Konten über die E-Mail-Adresse auf.
-- accounts enthält keine Adressen (nur Namen); die Adresse steht in auth.users, das die API nicht zeigt.
-- find_account gibt zu einer genau passenden Adresse Konto-ID und Namen – nur dem Betreiber und Admins
-- eines Profils (sie dürfen Mitglieder aufnehmen), allen anderen nichts. Neue Konten legt weiter nur der
-- Betreiber an (Einladung im Dashboard).

create function public.find_account(p_email text) returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.display_name
  from public.accounts a
  join auth.users u on u.id = a.id
  where lower(u.email) = lower(trim(p_email))
    and (public.is_owner()
         or exists (select 1 from public.members m where m.user_id = auth.uid() and m.role = 'admin'))
  limit 1;
$$;

revoke execute on function public.find_account(text) from public, anon;
grant execute on function public.find_account(text) to authenticated;
