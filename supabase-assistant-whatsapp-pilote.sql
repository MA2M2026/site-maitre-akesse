begin;
create table if not exists public.assistant_whatsapp_pilote (
  unique_ligne boolean primary key default true check (unique_ligne),
  numero text not null check (numero ~ '^[1-9][0-9]{7,14}$'),
  auteur uuid not null,
  modifie_le timestamptz not null default clock_timestamp()
);
alter table public.assistant_whatsapp_pilote enable row level security;
revoke all on public.assistant_whatsapp_pilote from public, anon, authenticated;
grant select on public.assistant_whatsapp_pilote to service_role;

create or replace function public.assistant_whatsapp_gerer_pilote(p_numero text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare present text;
  numero_normalise text := regexp_replace(btrim(p_numero), '^(00|[+])', '');
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode = '42501';
  end if;
  if p_numero = '' then
    delete from public.assistant_whatsapp_pilote where unique_ligne;
  elsif p_numero is not null then
    if numero_normalise !~ '^[1-9][0-9]{7,14}$' or (numero_normalise like '225%' and numero_normalise !~ '^2250[157][0-9]{8}$') then
      raise exception 'Indiquez un numéro international complet, en chiffres' using errcode = '22023';
    end if;
    insert into public.assistant_whatsapp_pilote (numero,auteur)
    values (numero_normalise,auth.uid())
    on conflict (unique_ligne) do update set numero=excluded.numero,auteur=excluded.auteur,modifie_le=clock_timestamp();
  end if;
  select numero into present from public.assistant_whatsapp_pilote where unique_ligne;
  return coalesce(present,'');
end;
$$;
revoke all on function public.assistant_whatsapp_gerer_pilote(text) from public, anon, authenticated;
grant execute on function public.assistant_whatsapp_gerer_pilote(text) to authenticated;

create or replace function public.assistant_whatsapp_journal_reprise()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or old.pause is distinct from new.pause then
    perform public.journaliser(
      case when new.pause then 'assistant_whatsapp_pause' else 'assistant_whatsapp_reprise' end,
      'assistant_whatsapp', new.session_id, null,
      jsonb_build_object('origine', new.origine, 'pause', new.pause)
    );
  end if;
  return new;
end;
$$;
revoke all on function public.assistant_whatsapp_journal_reprise() from public, anon, authenticated;
drop trigger if exists assistant_whatsapp_journal_reprise on public.assistant_whatsapp_reprises;
create trigger assistant_whatsapp_journal_reprise after insert or update of pause on public.assistant_whatsapp_reprises
for each row execute function public.assistant_whatsapp_journal_reprise();

commit;
