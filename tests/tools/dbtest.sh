export PGHOST=/tmp PGPORT=5455 PGUSER=postgres
pgrep -u postgres postgres >/dev/null || su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgd2 -o '-p 5455 -k /tmp' -l /tmp/pgd2/log start" >/dev/null
sleep 1; psql -qc "drop database if exists t31" -c "create database t31"
cd /home/claude/breath-app/supabase
psql -d t31 -q -v ON_ERROR_STOP=1 -f ../tests/tools/stub_local.sql 2>&1 | grep ERROR
for i in 1 2; do psql -d t31 -q -v ON_ERROR_STOP=1 -f schema.sql 2>&1 | grep -v NOTICE | head -8; done
psql -d t31 -q -v ON_ERROR_STOP=1 -f test/social.sql 2>&1 | grep "OK\|ERROR\|LINE" | head
