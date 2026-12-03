-- Suppression administrative des échanges, réservée au compte principal.
begin;

grant delete on public.assistant_conversations, public.assistant_escalades to authenticated;

drop policy if exists assistant_conversations_suppression on public.assistant_conversations;
create policy assistant_conversations_suppression on public.assistant_conversations
  for delete to authenticated using ((select public.portail_est_principal()));
drop policy if exists assistant_escalades_suppression on public.assistant_escalades;
create policy assistant_escalades_suppression on public.assistant_escalades
  for delete to authenticated using ((select public.portail_est_principal()));

create or replace function public.assistant_supprimer(p_session text, p_message uuid default null)
returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  messages_supprimes integer;
  rappels_supprimes integer := 0;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Suppression réservée au compte principal' using errcode = '42501';
  end if;
  delete from public.assistant_conversations
  where session_id = p_session and (p_message is null or id = p_message);
  get diagnostics messages_supprimes = row_count;
  if p_message is null then
    delete from public.assistant_escalades where session_id = p_session;
    get diagnostics rappels_supprimes = row_count;
  end if;
  return messages_supprimes + rappels_supprimes;
end;
$$;

revoke all on function public.assistant_supprimer(text, uuid) from public, anon, authenticated;
grant execute on function public.assistant_supprimer(text, uuid) to authenticated;

commit;
