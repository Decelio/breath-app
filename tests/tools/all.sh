cd /home/claude/breath-app; export PYTHONPATH=/tmp/pwpatch
for t in static voice routes coach soil planner fusion trend garden path health sapling; do node tests/$t.test.js >/tmp/r-$t.txt 2>&1; echo "$t $?"; done
for t in e2e_store e2e_social e2e_cloud e2e e2e_groups e2e_follow e2e_account e2e_plan e2e_trips e2e_coffee e2e_iphone; do timeout 1500 python3 -W ignore tests/$t.py >/tmp/r-$t.txt 2>&1; echo "$t $?"; done
echo ALLDONE
