"""Run from sims/orders/ab. Counts and paired lead comparisons using show.ts conventions."""
from pathlib import Path
from collections import defaultdict
import statistics as stats
import sys,json,math
F = Path('results/finish')
cells = defaultdict(dict)
def collect(r,seconds,version):
    key = (seconds,version,r['p'])
    assert r['s'] not in cells[key],key
    r['lead'] = max(0,r['m1'])-max(0,r['m2'])
    cells[key][r['s']] = r
def read(f):
    for x in f.read_text().splitlines(): yield json.loads(x)
for folder in [Path('results/main'),Path('results/more'),F]:
    for f in folder.glob('*.jsonl'):
        for r in read(f):
            duration = 600 if f.name.endswith('6020.jsonl') else 300
            if r.get('t')!='k25' and not r['p'].startswith(('never','spam')): r['p']+='-default'
            collect(r,duration,r['o']+('-old' if r['o'].startswith('B') else ''))
for r in read(F/'battles.ndjson'):
    collect(r,r['length'],r['o'])

def ci(a):
    return f'{stats.mean(a):.1f}±{1.96*stats.stdev(a)/math.sqrt(len(a)):.1f}'
def delta(a,b):
    x,y = cells[a],cells[b]
    return ci([x[i]['lead']-y[i]['lead'] for i in x.keys()&y.keys()])
print('seconds version plan n W/L/undecided/standoff(counts) lead±95% breakthroughs +/- idle exposed crowd refused% full% over% enemy size orders attacks')
for k,group in sorted(cells.items()):
    t,v,p=k
    rows=list(group.values())
    n=len(rows)
    leads=[x['lead'] for x in rows]
    wins=sum(x>=25 for x in leads)
    losses=sum(x<=-25 for x in leads)
    stand=sum(abs(x['lead'])<25 and x['end']>=t-1 and x['late']<=1 for x in rows)
    def m(key): return stats.mean(x[key] for x in rows)
    vals=[m('outA'),m('outB'),m('idleMy'),m('openMy')+m('idleMy'),m('crowdMy'),100*m('refused')/m('wanted'),100*m('allFull'),100*m('over')/6,m('sizeHis')/max(.01,m('attacksHis')),m('sent'),m('attacks')]
    print(*k,n,f'{wins}/{losses}/{n-wins-losses}/{stand}',ci(leads),*(f'{a:.1f}' for a in vals))
for k in sorted(cells):
    t,v,p=k
    if t!=300: continue
    if p=='good': others=['good-G','swapG','noorders']
    elif p.startswith('plan-two') and p.endswith('AA'): others=[p[:-2]+q for q in ['RA','GA','RR']]
    elif p.startswith('plan-pick'): others=[p.replace('pick',q) for q in ['now','two','moment']]
    else: continue
    for other in others:
        if (t,v,other) in cells:
            print('lead difference',v,p,'minus',other,delta(k,(t,v,other)))
