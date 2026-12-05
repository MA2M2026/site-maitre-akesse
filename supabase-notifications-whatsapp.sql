begin;

create table if not exists public.notifications_whatsapp_envois (
  reference text primary key,
  modele text not null,
  etat text not null default 'en_cours'
    check (etat in ('en_cours','accepte','refuse','incertain')),
  reponse_id text unique,
  erreur integer,
  cree_le timestamptz not null default now()
);

alter table public.notifications_whatsapp_envois enable row level security;
revoke all on public.notifications_whatsapp_envois from public, anon, authenticated;
grant select, insert, update on public.notifications_whatsapp_envois to service_role;

commit;
