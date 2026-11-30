-- Afflux de candidatures (30/11/2026, simulation de 400 envois dans la meme minute)
-- Avec les limites actuelles, 60 candidatures par minute pour tout le site et 6 par adresse internet,
-- plus de la moitie des personnes voyaient une erreur lors d un gros afflux, par exemple un jour de casting
-- ou toute la salle partage le meme Wi-Fi.
-- Ce script releve seulement ces chiffres dans formulaire_public_enregistrer, rien d autre ne change :
--   candidatures (casting, representation, Academy) : 60 par minute vers 300, et 6 par adresse vers 20
--   cours de talons : 30 par minute vers 150, et 3 par adresse vers 20
--   demandes des marques et messages Contact : 30 par minute vers 60, et 3 par adresse vers 10
-- La protection contre les robots reste en place (jeton Cloudflare, limites par minute).
-- A coller dans Supabase, SQL Editor, puis le bouton orange Run without RLS. Rejouable sans risque.
-- Retour en arriere : supabase-limites-afflux-retour.sql
do $$
declare
  def text;
  rempl constant text[][] := array[
    array[$a$limiter_soumissions_publiques_ip_de('candidature', 60, 6, p_ip)$a$, $n$limiter_soumissions_publiques_ip_de('candidature', 300, 20, p_ip)$n$],
    array[$a$limiter_soumissions_publiques_ip_de('cours_talons', 30, 3, p_ip)$a$, $n$limiter_soumissions_publiques_ip_de('cours_talons', 150, 20, p_ip)$n$],
    array[$a$limiter_soumissions_publiques_ip_de('recruteur', 30, 3, p_ip)$a$, $n$limiter_soumissions_publiques_ip_de('recruteur', 60, 10, p_ip)$n$],
    array[$a$limiter_soumissions_publiques_ip_de('contact', 30, 3, p_ip)$a$, $n$limiter_soumissions_publiques_ip_de('contact', 60, 10, p_ip)$n$]];
  i int;
begin
  if to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)') is null then
    raise exception 'Afflux : formulaire_public_enregistrer absente, rien n''est change';
  end if;
  def := pg_get_functiondef(to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)'));
  for i in 1 .. array_length(rempl, 1) loop
    if position(rempl[i][2] in def) > 0 then
      raise notice 'Afflux : deja fait pour %', rempl[i][2];
    elsif position(rempl[i][1] in def) > 0 then
      def := replace(def, rempl[i][1], rempl[i][2]);
    else
      raise exception 'Afflux : limite inattendue (%), rien n''est change, a relire', rempl[i][1];
    end if;
  end loop;
  execute def;
end;
$$;

-- Controle
select case when position($c$('candidature', 300, 20, p_ip)$c$ in pg_get_functiondef(to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)'))) > 0
         and position($c$('cours_talons', 150, 20, p_ip)$c$ in pg_get_functiondef(to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)'))) > 0
  then '✅ Afflux : nouvelles limites en place'
  else '❌ Afflux : changement absent' end as controle;
