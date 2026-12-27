#!/bin/zsh
# finals.sh: the final battles, seeds 3001 to 3040, into results/final2.jsonl. Before each group it waits until no battles from elsewhere run, so there are never more than 6 at once.
cd "$(dirname $0)/../.."
free() { until ! pgrep -f "sims/orders/(run|tune|checks|all)" > /dev/null; do sleep 5; done }
F=results/final2.jsonl
for p in good noorders never spam1 good-G random spam0; do for o in now B+stay B C; do free; sims/orders/batch.sh $F 3001 3040 $o+m5 $p; echo "$(date +%T) $o $p"; done; done
free; sims/orders/batch.sh $F 3001 3040 C+stay+m5 good,noorders
export LEN=480; for o in now B+stay B; do free; sims/orders/batch.sh results/final-8min.jsonl 3001 3020 $o+m5 good; done
echo all done
