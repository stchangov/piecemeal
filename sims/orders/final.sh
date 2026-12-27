#!/bin/zsh
# final.sh: the final before and after battles on seeds nobody tuned on. About 25 minutes with JOBS=5.
# Then: node sims/orders/table.ts sims/orders/final-new2.jsonl sims/orders/final-now.jsonl
cd "$(dirname $0)/../.."
export HZ=60 JOBS=${JOBS:-5}
sims/orders/panel.sh sims/orders/final-new2.jsonl 5 8 ${FIRST:-2001} good,noorders,never,randgood,random,logic,spam1,spam0,spam2,good-R,good-A,good-G,onlyR,onlyA,onlyG,swapA,swapG best+m5
[ -n "$NEWONLY" ] || NOEND=1 sims/orders/panel.sh sims/orders/final-now.jsonl 4 5 1001 good,noorders,never,random,logic,spam1,spam0,good-R,good-A,good-G now+m5
