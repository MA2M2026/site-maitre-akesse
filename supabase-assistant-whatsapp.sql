-- Réservation atomique d’un identifiant de message Meta avant toute réponse.
begin;
create table if not exists public.assistant_whatsapp_receptions (
  message_id text primary key,
  etat text not null default 'reserve' check (etat in ('reserve', 'envoye', 'refuse')),
  reponse_id text,
  cree_le timestamptz not null default now()
);
alter table public.assistant_whatsapp_receptions enable row level security;
revoke all on public.assistant_whatsapp_receptions from public, anon, authenticated;
grant select, insert, update, delete on public.assistant_whatsapp_receptions to service_role;
commit;
