#!/bin/bash
# usage: round4.sh N ids...  answers round N from a-N.json then writes questions-(N+1).txt
N=$1; shift
for p in "$@"; do d=validation/runs/$p/n6
 [ -f $d/a-$N.json ] || { echo "$p skip"; continue; }
 node validation/harness.mjs answer $p n6 $d/a-$N.json > $d/answer-out-$N.txt 2>&1; ex=$?
 node validation/harness.mjs questions $p n6 > $d/questions-$((N+1)).txt 2>&1
 echo "$p exit=$ex rej=$(grep -c '^rejected' $d/answer-out-$N.txt) noeff=$(grep -c 'no_effect' $d/answer-out-$N.txt) $(grep -m1 '"open"' $d/questions-$((N+1)).txt) ids: $(grep -E '^ *"id"' $d/questions-$((N+1)).txt | tr -d ' "' | tr '\n' ' ' | cut -c1-250)"
done
