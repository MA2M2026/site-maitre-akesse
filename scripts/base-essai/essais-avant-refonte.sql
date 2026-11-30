-- Avant la refonte Agence et Academy (essai du 30/11/2026)
-- La refonte range dans Agency Roster et formation initiale les mannequins inscrites AVANT le 26/11/2026.
-- Dans cette base d essai, la mannequin d essai est creee le jour ou l essai tourne : depuis le 26/11 elle n etait
-- donc plus rangee, et l essai echouait sans que le site soit en cause. On la date comme une inscrite d avant la refonte.
update agence_mannequins set cree_le = timestamptz '2026-11-20 10:00:00+00'
where id = '00000000-0000-0000-0000-0000000000d1';
