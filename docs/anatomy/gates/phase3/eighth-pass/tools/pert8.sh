#!/bin/sh
# Eighth pass: 4 bodies x seeds 0..8 x {baseline, sheet}, 8 at a time.
cd "$(dirname "$0")"
for s in 0 1 2 3 4 5 6 7 8; do for b in ref male female varied; do for v in baseline sheet; do echo "$b $v $s"; done; done; done | xargs -P 8 -n 3 sh -c 'node stages.mjs ../wt7/dist $0 $1 pert8/$0-$1-$2.json $2 > pert8/$0-$1-$2.log 2>&1'
echo done
