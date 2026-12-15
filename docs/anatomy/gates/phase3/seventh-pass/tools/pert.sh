#!/bin/sh
# 4 bodies x seeds 1..8 x 2 builders, N at a time
cd "$(dirname "$0")"
jobs=""
for s in 1 2 3 4 5 6 7 8; do for b in ref male female varied; do for v in baseline sections; do echo "$b $v $s"; done; done; done | xargs -P 8 -n 3 sh -c 'node stages.mjs ../wt7/dist $0 $1 pert/$0-$1-$2.json $2 > pert/$0-$1-$2.log 2>&1'
echo done
