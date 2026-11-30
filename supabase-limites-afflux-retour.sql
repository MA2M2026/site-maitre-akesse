-- Retour en arriere de supabase-limites-afflux.sql : remet les limites d avant le 30/11/2026
-- A coller dans Supabase, SQL Editor, puis le bouton orange Run without RLS. Rejouable sans risque.
do $$
declare
  def text;
  rempl constant text[][] := array[
    array[$n$limiter_soumissions_publiques_ip_de('candidature', 300, 20, p_ip)$n$, $a$limiter_soumissions_publiques_ip_de('candidature', 60, 6, p_ip)$a$],
    array[$n$limiter_soumissions_publiques_ip_de('cours_talons', 150, 20, p_ip)$n$, $a$limiter_soumissions_publiques_ip_de('cours_talons', 30, 3, p_ip)$a$],
    array[$n$limiter_soumissions_publiques_ip_de('recruteur', 60, 10, p_ip)$n$, $a$limiter_soumissions_publiques_ip_de('recruteur', 30, 3, p_ip)$a$],
    array[$n$limiter_soumissions_publiques_ip_de('contact', 60, 10, p_ip)$n$, $a$limiter_soumissions_publiques_ip_de('contact', 30, 3, p_ip)$a$]];
  i int;
begin
  def := pg_get_functiondef(to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)'));
  for i in 1 .. array_length(rempl, 1) loop
    def := replace(def, rempl[i][1], rempl[i][2]);
  end loop;
  execute def;
end;
$$;

select case when position($c$('candidature', 60, 6, p_ip)$c$ in pg_get_functiondef(to_regprocedure('formulaire_public_enregistrer(text, jsonb, text)'))) > 0
  then '✅ Afflux : anciennes limites remises'
  else '❌ Afflux : retour absent' end as controle;
