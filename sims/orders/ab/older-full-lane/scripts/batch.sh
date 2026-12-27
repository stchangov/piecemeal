#!/bin/zsh
# batch.sh <file> <first> <last> <options, comma> <players, comma>: one battle per process, 5 at once, added to the file.
cd "$(dirname $0)/../.."
export RAW=1
for o in ${(s:,:)4}; do for p in ${(s:,:)5}; do for s in $(seq $2 $3); do echo "$o $p $s-$s"; done; done; done | xargs -P 5 -L 1 node sims/orders/one.mjs >> $1
