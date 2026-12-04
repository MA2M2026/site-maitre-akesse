begin;

-- La pause déclenchée depuis le téléphone expire après 10 minutes.
-- La pause posée par l’administration reste réservée à une reprise manuelle.
create or replace view public.assistant_whatsapp_reprise_active
with (security_invoker = true) as
select session_id, modifie_le,
  pause and (origine = 'administration' or modifie_le + make_interval(mins => g.minutes) > clock_timestamp()) as pause,
  case when pause and origine = 'whatsapp_business'
    then modifie_le + make_interval(mins => g.minutes) end as expire_le
from public.assistant_whatsapp_reprises cross join public.assistant_whatsapp_reglage g;

revoke all on public.assistant_whatsapp_reprise_active from public, anon, authenticated;
grant select on public.assistant_whatsapp_reprise_active to service_role;
grant select (minutes) on public.assistant_whatsapp_reglage to service_role;

create or replace function public.assistant_whatsapp_reprise(p_session text, p_pause boolean default null)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare resultat boolean;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  if p_session is null or p_session !~ '^wa_[a-f0-9]{64}$'
     or not exists (select 1 from public.assistant_conversations where session_id = p_session) then
    raise exception 'Discussion WhatsApp introuvable' using errcode = '22023';
  end if;
  if p_pause is not null then
    insert into public.assistant_whatsapp_reprises (session_id,pause,modifie_par,origine)
    values (p_session,p_pause,auth.uid(),'administration')
    on conflict (session_id) do update set pause=excluded.pause, modifie_le=clock_timestamp(),
      modifie_par=excluded.modifie_par, origine=excluded.origine;
  end if;
  select pause into resultat from public.assistant_whatsapp_reprise_active where session_id=p_session;
  return coalesce(resultat,false);
end;
$$;
revoke all on function public.assistant_whatsapp_reprise(text, boolean) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_reprise(text, boolean) to authenticated;

create or replace function public.assistant_whatsapp_echo(p_session text, p_message text, p_texte text, p_date timestamptz)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assistant_whatsapp_receptions(message_id)
  values (p_message) on conflict do nothing;
  if not found then return; end if;

  insert into public.assistant_whatsapp_reprises(session_id,pause,modifie_le,origine)
  values (p_session,true,p_date,'whatsapp_business')
  on conflict (session_id) do update set pause=true, modifie_le=excluded.modifie_le,
     modifie_par=null, origine=excluded.origine
  where assistant_whatsapp_reprises.modifie_le <= excluded.modifie_le
    and not (assistant_whatsapp_reprises.pause and assistant_whatsapp_reprises.origine = 'administration');

  if p_texte is not null and btrim(p_texte) <> '' then
    insert into public.assistant_conversations(session_id,role,contenu,cree_le,origine)
    values(p_session,'model',left(p_texte,8000),p_date,'equipe_whatsapp');
  end if;
end;
$$;
revoke all on function public.assistant_whatsapp_echo(text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_echo(text, text, text, timestamptz) to service_role;


commit;
