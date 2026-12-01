#!/bin/bash
# usage: doround.sh N  (answers round N from a-N.json then writes questions-(N+1).txt)
N=$1
for r in v1/n2 v2/n2 v3/n2 v4/n2 v5/n2 v6/n2 v7/n2 v8/n2 v9/n2 v10/n2 v11/n2 v2/n3 v3/n3 v6/n3; do
 p=${r%/*}; n=${r#*/}; d=validation/runs/$p/$n
 [ -f $d/a-$N.json ] || { echo "$r skip"; continue; }
 node validation/harness.mjs answer $p $n $d/a-$N.json > $d/answer-out-$N.txt 2>&1; ex=$?
 node validation/harness.mjs questions $p $n > $d/questions-$((N+1)).txt 2>&1
 echo "$r exit=$ex applied=$(grep -c 'applied' $d/answer-out-$N.txt) noeff=$(grep -c 'no_effect' $d/answer-out-$N.txt) rej=$(grep -c 'rejected' $d/answer-out-$N.txt) crash=$(grep -cE 'TypeError|ReferenceError|    at ' $d/answer-out-$N.txt) open_next=$(grep -m1 '"open"' $d/questions-$((N+1)).txt)"
done
