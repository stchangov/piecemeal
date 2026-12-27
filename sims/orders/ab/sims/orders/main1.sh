# The main table: every version, every player, 40 fresh battles (6001-6040).
c=()
for p in good good/k25 noorders never spam0 spam1 spam2 good-G/k25 swapG/k25 noorders/k25 good-G swapG; do for v in A B now A+new B+new; do c+=($v/$p); done; done
node sims/orders/batch.ts results/main 6001-6040 $c
