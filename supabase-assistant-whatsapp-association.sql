begin;

alter table public.assistant_whatsapp_pilote
  add column if not exists identifiant_meta text
    check (identifiant_meta ~ '^[1-9][0-9]{7,14}$');

create or replace function public.assistant_whatsapp_reinitialiser_association()
returns trigger
language plpgsql set search_path = '' as $$
begin
  new.identifiant_meta := null;
  return new;
end;
$$;
revoke all on function public.assistant_whatsapp_reinitialiser_association() from public, anon, authenticated;
drop trigger if exists assistant_whatsapp_reinitialiser_association on public.assistant_whatsapp_pilote;
create trigger assistant_whatsapp_reinitialiser_association
before update of numero, auteur, modifie_le on public.assistant_whatsapp_pilote
for each row execute function public.assistant_whatsapp_reinitialiser_association();

commit;
