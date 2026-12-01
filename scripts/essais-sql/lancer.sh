#!/bin/bash
# Essais des fichiers SQL de paiement sur une base PostgreSQL LOCALE et jetable (30/11/2026) : rien ne touche la
# vraie base Supabase. Le socle (socle-paiements.sql) est une copie simplifiée de la base de MA2M, avec les VRAIS
# garde-fous, reçus automatiques et état des mensualités ; on y colle supabase-paiements-en-ligne.sql, deux fois
# (« peut être recollé sans risque »), puis on joue les scénarios (double clic, avis falsifié, montant modifié…).
#   bash scripts/essais-sql/lancer.sh        (PostgreSQL 16 installé : /usr/lib/postgresql/16/bin)
set -e
cd "$(dirname "$0")"
PG=/usr/lib/postgresql/16/bin; DOSSIER=/var/tmp/ma2m-essais-sql; PORT=55439
rm -rf "$DOSSIER"; mkdir -p "$DOSSIER"; chown postgres "$DOSSIER" 2>/dev/null || true
su postgres -c "$PG/initdb -D $DOSSIER/data -A trust >/dev/null && $PG/pg_ctl -D $DOSSIER/data -o '-p $PORT -k /tmp' -l $DOSSIER/log start >/dev/null"
trap 'su postgres -c "$PG/pg_ctl -D $DOSSIER/data stop -m fast >/dev/null"' EXIT
sleep 2
P="psql -h /tmp -p $PORT -U postgres -X -q -v ON_ERROR_STOP=1"
$P -c "create database essai" >/dev/null
$P -d essai -f socle-paiements.sql >/dev/null
$P -d essai -f ../../supabase-paiements-en-ligne.sql 2>&1 | grep -v NOTICE || true
$P -d essai -f ../../supabase-paiements-en-ligne.sql 2>&1 | grep -v NOTICE || true
$P -d essai -f essai-paiements-en-ligne.sql 2>&1 | grep -E "^(OK|ÉCHEC|BILAN|psql|ERROR)" | tee "$DOSSIER/resultat.txt"
! grep -qE "^(ÉCHEC|psql|ERROR)" "$DOSSIER/resultat.txt"
