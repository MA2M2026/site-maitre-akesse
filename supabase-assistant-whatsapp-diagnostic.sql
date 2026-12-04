begin;
create table if not exists public.assistant_whatsapp_diagnostic (
  etape text primary key check (etape in (
    'pilote_absent', 'compte_filtre', 'numero_filtre', 'hors_pilote',
    'message_non_eligible', 'message_perime', 'message_admis', 'erreur_traitement'
  )),
  dernier_le timestamptz not null
);
alter table public.assistant_whatsapp_diagnostic enable row level security;
revoke all on public.assistant_whatsapp_diagnostic from public, anon, authenticated;
grant select, insert, update on public.assistant_whatsapp_diagnostic to service_role;
commit;
