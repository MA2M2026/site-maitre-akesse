begin;

create table if not exists public.assistant_propositions (
  id bigint generated always as identity primary key,
  texte text not null check (char_length(texte) between 1 and 1000),
  source_message uuid references public.assistant_conversations(id) on delete set null,
  statut text not null default 'a_relire' check (statut in ('a_relire','validee','ecartee')),
  auteur uuid not null,
  valide_par uuid,
  cree_le timestamptz not null default clock_timestamp(),
  decision_le timestamptz,
  consigne_id bigint references public.assistant_whatsapp_consignes(id) on delete set null
);
alter table public.assistant_propositions enable row level security;
revoke all on public.assistant_propositions from public,anon,authenticated;

create or replace function public.assistant_administrer_apprentissage(
  p_action text default 'lire', p_texte text default null, p_id bigint default null, p_message uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare proposition public.assistant_propositions%rowtype; consigne bigint;
begin
  if public.portail_est_principal() is not true then
    raise exception 'Action réservée au compte principal' using errcode='42501';
  end if;
  if p_action='proposer' then
    if p_texte is null or char_length(btrim(p_texte)) not between 1 and 1000 then
      raise exception 'Rédigez une proposition de 1 à 1000 caractères' using errcode='22023';
    end if;
    insert into public.assistant_propositions(texte,source_message,auteur)
    values(btrim(p_texte),p_message,auth.uid());
  elsif p_action in ('valider','ecarter') then
    select * into proposition from public.assistant_propositions where id=p_id and statut='a_relire' for update;
    if not found then raise exception 'Proposition déjà traitée ou indisponible' using errcode='22023'; end if;
    if p_action='valider' then
      if p_texte is null or char_length(btrim(p_texte)) not between 1 and 1000 then
        raise exception 'Rédigez la consigne finale' using errcode='22023';
      end if;
      insert into public.assistant_whatsapp_consignes(texte,auteur)
      values(btrim(p_texte),auth.uid()) returning id into consigne;
    end if;
    update public.assistant_propositions
    set statut=case when p_action='valider' then 'validee' else 'ecartee' end,
      valide_par=auth.uid(),decision_le=clock_timestamp(),consigne_id=consigne where id=p_id;
  elsif p_action='retirer' then
    update public.assistant_whatsapp_consignes set active=false where id=p_id;
  elsif p_action<>'lire' then
    raise exception 'Action inconnue' using errcode='22023';
  end if;
  return jsonb_build_object(
    'propositions',coalesce((select jsonb_agg(to_jsonb(p) order by id desc) from (
      select id,texte from public.assistant_propositions where statut='a_relire' order by id desc limit 25
    ) p),'[]'::jsonb),
    'consignes',coalesce((select jsonb_agg(to_jsonb(c) order by id desc) from (
      select id,texte from public.assistant_whatsapp_consignes where active order by id desc limit 20
    ) c),'[]'::jsonb));
end;
$$;
revoke all on function public.assistant_administrer_apprentissage(text,text,bigint,uuid) from public,anon,authenticated;
grant execute on function public.assistant_administrer_apprentissage(text,text,bigint,uuid) to authenticated;

commit;
