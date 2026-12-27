node sims/orders/batch.ts results/more 6041-6100 A+new/good/k25 A+new/good-G/k25 A+new/swapG/k25 A/good/k25 A/good-G/k25 A+S/good/k25 A+S/good-G/k25
LEN=600 node sims/orders/batch.ts results/ten 6001-6020 A/noorders A+new/noorders B/noorders now/noorders A/good/k25 A+new/good/k25 now/good/k25 A/never A+new/never now/never
mkdir -p results/checks
for v in A B A+new B+new now; do for s in $(seq 1 20); do echo $s $v; done; done | xargs -P 6 -L 1 sh -c 'node sims/orders/checks.ts $0 $1 >> results/checks/$1-$0.txt'
for v in A B A+new B+new now; do for m in spam random; do echo $v $m; done; done | CARDS=0,1,2 xargs -P 6 -L 1 sh -c 'node sims/orders/inside.ts $0 2-4 $1 v > results/checks/inside-$0-$1.txt'
