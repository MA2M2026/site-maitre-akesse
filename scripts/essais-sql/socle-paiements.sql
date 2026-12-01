-- Socle simulé (copie simplifiée de la base Supabase de MA2M) pour essayer supabase-paiements-en-ligne.sql en local.
-- Les fonctions de paiement existantes (garde-fous, reçu automatique, état d'une mensualité) sont les VRAIES.
\set ON_ERROR_STOP on
create extension if not exists pgcrypto;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
-- comme Supabase : toute nouvelle table est ouverte d'office à anon, authenticated et service_role (la RLS et les revoke décident)
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('essai.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('essai.role', true), ''), current_user::text) $$;
grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;

create function est_ecriture_serveur() returns boolean language sql stable as $$ select coalesce(auth.role(), '') not in ('anon', 'authenticated') $$;
grant execute on function est_ecriture_serveur() to anon, authenticated, service_role;
create function portail_peut(p_module text) returns boolean language sql stable as $$ select coalesce(current_setting('essai.module', true), '') = p_module $$;
create function portail_est_principal() returns boolean language sql stable as $$ select current_setting('essai.principal', true) = '1' $$;
create function portail_exiger_auth_recente() returns void language sql as $$ select $$;
create table journal_audit (id serial, quoi text);
create function audit_ecriture() returns trigger language plpgsql security definer as $$ begin insert into journal_audit (quoi) values (TG_TABLE_NAME || ' ' || TG_OP); return null; end $$;
create function mois_conge(d date) returns boolean language sql immutable as $$ select extract(month from d) in (12, 1, 2) $$;
create function reprise_date() returns date language sql stable as $$ select date '2027-03-01' $$;
create function mensualite_credit(p_mannequin uuid, p_mois date) returns boolean language sql stable as $$ select false $$;
create function mensualite_a_conge_paye(p_mannequin uuid) returns boolean language sql stable as $$ select false $$;

create table agence_mannequins (
  id uuid primary key default gen_random_uuid(), full_name text, telephone text, email text, user_id uuid references auth.users(id),
  date_entree date, cree_le timestamptz default now(), statut text default 'actif', mensualite int not null default 10000
);
create function formation_fin(p uuid) returns date language sql stable as $$ select (date_entree + interval '24 months')::date from agence_mannequins where id = p $$;

-- vraie table et vrai garde-fou (supabase-administration.sql + supabase-moyens-paiement.sql)
create table paiements_mannequins (
  id uuid primary key default gen_random_uuid(), mannequin_id uuid not null references agence_mannequins(id),
  objet text not null check (objet in ('inscription', 'mensualite')), mois date, montant int check (montant is null or montant > 0),
  mode text not null check (mode in ('wave', 'orange_money', 'mtn_money', 'moov_money', 'carte', 'virement', 'especes', 'avant_systeme')),
  statut text not null default 'declare' check (statut in ('declare', 'valide', 'refuse')), motif text,
  declare_le timestamptz not null default now(), valide_le timestamptz, valide_par uuid, cree_par uuid,
  check (objet <> 'mensualite' or mois is not null)
);
create or replace function registre_garde_fous()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if est_ecriture_serveur() then return NEW; end if;
  if TG_OP = 'UPDATE' and coalesce(current_setting('ma2m.decision', true), '') <> '1' then
    if OLD.statut = 'valide' and not portail_est_principal() then raise exception 'Un paiement validé ne se modifie plus.'; end if;
    if not portail_est_principal() then raise exception 'Un paiement se valide ou se refuse avec les boutons « Valider » et « Refuser ».'; end if;
  end if;
  if NEW.statut = 'valide' and (TG_OP = 'INSERT' or OLD.statut <> 'valide') then NEW.valide_le := now(); NEW.valide_par := auth.uid(); end if;
  if TG_OP = 'INSERT' then NEW.cree_par := auth.uid(); end if;
  return NEW;
end;
$$;
create trigger paiements_garde_fous before insert or update on paiements_mannequins for each row execute function registre_garde_fous();
-- vrais reçus (supabase-bloc2-complements.sql + recu_creer / recu_automatique de la base)
create table recus_compteur (annee int primary key, dernier int not null default 0);
create table recus_paiements (id uuid primary key default gen_random_uuid(), numero text not null unique, annee int not null, rang int not null,
  paiement_id uuid not null unique references paiements_mannequins(id), emis_le timestamptz not null default now(), emis_par uuid, unique (annee, rang));
create or replace function recu_creer(p_paiement uuid) returns recus_paiements language plpgsql security definer set search_path = public as $$
declare r recus_paiements; a int := extract(year from now() at time zone 'Africa/Abidjan')::int; n int;
begin
  select * into r from recus_paiements where paiement_id = p_paiement; if found then return r; end if;
  insert into recus_compteur (annee, dernier) values (a, 0) on conflict (annee) do nothing;
  update recus_compteur set dernier = dernier + 1 where annee = a returning dernier into n;
  insert into recus_paiements (numero, annee, rang, paiement_id, emis_par) values ('REC-' || a || '-' || lpad(n::text, 5, '0'), a, n, p_paiement, auth.uid()) returning * into r;
  return r;
end; $$;
create or replace function recu_automatique() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if NEW.statut = 'valide' and NEW.montant is not null and NEW.mode <> 'avant_systeme' and (TG_OP = 'INSERT' or OLD.statut is distinct from 'valide') then perform recu_creer(NEW.id); end if;
  return NEW;
end; $$;
create trigger recu_automatique after insert or update of statut on paiements_mannequins for each row execute function recu_automatique();
-- message de l'application (simulé) : on note seulement qu'il part
create table messages_app (id serial, paiement uuid, statut text);
create function app_auto_paiement() returns trigger language plpgsql security definer as $$
begin if new.statut = old.statut or new.statut not in ('valide', 'refuse') then return new; end if; insert into messages_app (paiement, statut) values (new.id, new.statut); return new; end $$;
create trigger app_auto_paiement after update of statut on paiements_mannequins for each row execute function app_auto_paiement();

-- vrai état d'une mensualité (supabase-reprise-mars.sql)
create or replace function mensualite_etat_regle(p_mannequin uuid, p_mois date, p_fin date, p_conge_paye boolean)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from paiements_mannequins where mannequin_id = p_mannequin and objet = 'mensualite' and mois = p_mois and statut = 'valide') then 'paye'
    when exists (select 1 from paiements_mannequins where mannequin_id = p_mannequin and objet = 'mensualite' and mois = p_mois and statut = 'declare') then 'attente'
    when mois_conge(p_mois) then 'conge'
    when p_mois < reprise_date() then 'rodage'
    when p_mois > p_fin then 'termine'
    when p_conge_paye and mensualite_credit(p_mannequin, p_mois) then 'paye'
    when p_mois > date_trunc('month', now())::date then 'a_venir'
    when p_mois < date_trunc('month', now())::date or extract(day from now()) > 5 then 'non_paye'
    else 'a_payer' end;
$$;

-- vraie table des moyens (supabase-moyens-paiement.sql)
create table moyens_paiement (
  code text primary key check (code in ('wave', 'orange_money', 'mtn_money', 'moov_money', 'carte', 'virement')),
  nom text not null, actif boolean not null default false, numero text, titulaire text, lien text, rib text, consignes text,
  ordre int not null default 0, maj_le timestamptz not null default now(), maj_par uuid
);
insert into moyens_paiement (code, nom, actif, ordre) values ('wave', 'Wave', true, 1), ('orange_money', 'Orange Money', false, 2),
  ('mtn_money', 'MTN Money', false, 3), ('moov_money', 'Moov Money', false, 4), ('carte', 'Carte bancaire (Visa)', false, 5), ('virement', 'Virement bancaire', false, 6);
alter table moyens_paiement enable row level security;
create function moyens_paiement_garde_fous() returns trigger language plpgsql as $$ begin return NEW; end $$;  -- remplacée par le fichier essayé
create trigger moyens_paiement_garde_fous before update on moyens_paiement for each row execute function moyens_paiement_garde_fous();
grant select on agence_mannequins, paiements_mannequins, moyens_paiement to authenticated;
