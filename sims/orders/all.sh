#!/bin/zsh
# sims/orders/all.sh [first] [last] [option]: checks.ts for many seeds, 6 at once.
cd "$(dirname $0)/../.."
seq ${1:-1} ${2:-20} | xargs -P 6 -I{} node sims/orders/checks.ts {} ${3:-now} | sort -n
