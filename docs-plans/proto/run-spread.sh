#!/bin/bash
# runs the 2x2 grid x seeds, 4 at a time; results in proto/out/spread.jsonl
cd "$(dirname "$0")/../../deploy"
OUT=../docs-plans/proto/out/spread.jsonl; : > $OUT
jobs=()
for s in 1 2 3; do for d in today wide; do for p in smart naive; do jobs+=("$d $p $s"); done; done; done
i=0
for j in "${jobs[@]}"; do
  NODE_PATH="$PWD/node_modules" node ../docs-plans/proto/dh-spread-sim.js $j 6 12 2>/dev/null | grep '^{' >> $OUT &
  i=$((i+1)); if (( i % 4 == 0 )); then wait; fi
done
wait; echo DONE >> ../docs-plans/proto/out/spread.done
