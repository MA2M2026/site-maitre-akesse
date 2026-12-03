-- Administration : lecture des échanges réservée à l’espace Site et au compte principal.
-- Les écritures continuent à passer par la fonction serveur.
begin;

alter table public.assistant_conversations enable row level security;
alter table public.assistant_escalades enable row level security;
revoke all on public.assistant_conversations, public.assistant_escalades from public, anon, authenticated;
grant select on public.assistant_conversations, public.assistant_escalades to authenticated;
grant insert, select on public.assistant_conversations, public.assistant_escalades to service_role;

drop policy if exists assistant_conversations_site on public.assistant_conversations;
create policy assistant_conversations_site on public.assistant_conversations
  for select to authenticated using ((select public.portail_peut('site')));
drop policy if exists assistant_escalades_site on public.assistant_escalades;
create policy assistant_escalades_site on public.assistant_escalades
  for select to authenticated using ((select public.portail_peut('site')));

create index if not exists assistant_conversations_session_date
  on public.assistant_conversations (session_id, cree_le, id);
create index if not exists assistant_escalades_session_date
  on public.assistant_escalades (session_id, cree_le desc, id desc);

create or replace function public.assistant_sessions(p_offset integer default 0)
returns table(session_id text, derniere_activite timestamptz, messages bigint, contact_client text)
language sql stable security invoker set search_path = '' as $$
  with activite as (
    select m.session_id, m.cree_le, 1 as message from public.assistant_conversations m
    union all
    select e.session_id, e.cree_le, 0 from public.assistant_escalades e
  ), sessions as (
    select a.session_id, max(a.cree_le) as date, sum(a.message) as messages
    from activite a group by a.session_id
    order by date desc, a.session_id
    limit 25 offset greatest(coalesce(p_offset, 0), 0)
  )
  select s.session_id, s.date, s.messages, c.contact_client
  from sessions s
  left join lateral (
    select e.contact_client
    from public.assistant_escalades e
    where e.session_id = s.session_id and nullif(e.contact_client, '') is not null
    order by e.cree_le desc, e.id desc limit 1
  ) c on true
  order by s.date desc, s.session_id;
$$;
revoke all on function public.assistant_sessions(integer) from public, anon, authenticated;
grant execute on function public.assistant_sessions(integer) to authenticated;

commit;
