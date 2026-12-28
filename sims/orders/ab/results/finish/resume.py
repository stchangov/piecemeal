"""Run from a scratch copy of ab with trial.patch applied. Maximum six node children."""
import concurrent.futures as cf
import os, json, subprocess, time
from pathlib import Path

out = Path('results/comparison')
out.mkdir(exist_ok=True, parents=True)
jobs = []
versions = ['A', 'B', 'A+new', 'B+new']
new = dict(sharesWalls=True, waitingStaysDown=True, burstsSideways=True)
tune = json.dumps(json.loads(Path('results/players.json').read_text())['k25'])

def add(file, script, *args, **env):
    jobs.append((file.replace('g3R','solo3R'), ['node', 'sims/orders/'+script+'.ts', *map(str,args)], env))

def battle(v, p, n, length=300):
    for start in range(6001,6001+n,5):
        end = min(start+4,6000+n)
        add(f'{length}-{v}-{p}-{start}'.replace('**','any'), 'run', v+'+m5', p, f'{start}-{end}',
            RAW='1', LEN=str(length), TUNE=tune)

for v in versions:
    battle(v, 'noorders', 20, 600)
    if v.startswith('B'):
        for p in ['good','noorders','spam0','spam1','spam2','good-G','swapG']:
            battle(v,p,20)
        battle(v,'good',20,600)
battle('now','noorders',20,600)
battle('A+S','good-G',40)
battle('A+S','swapG',40)

for v in versions+['now']:
    for seed in range(1,21):
        add(f'check-{v}-{seed}', 'checks', seed, v)
    for mode in ['spam','random']:
        for seed in (range(1,21) if mode == "random" and v in ["A+new","B+new","B"] else range(2,5)):
            add(f'inside-{v}-{mode}-{seed}', 'inside', v, f'{seed}-{seed}', mode, 'v', CARDS='0,1,2')

for foe in ['R','R+R','G','A','G3R','G3A','g3R']:
    for shared in [False,True]:
        if not shared and len(foe)>1 and foe!='R+R': continue
        rules = json.dumps(new if shared else {})
        for mine in ['R','A','A+A','R+A','A+R','R+R','G3A+A2' if shared else 'G+A']:
            add(f'pair-{int(shared)}-{foe}-{mine}', 'pair','0,1,2',40,101, RULES=rules, FOES=foe, MINE=mine)
        if foe.startswith(('G','g')):
            add(f'reload-{int(shared)}-{foe}', 'pair','0,1,2',40,101, RULES=rules, FOES=foe+'@', MINE='A')
            add(f'wait-{int(shared)}-{foe}', 'pair','0,1,2',40,101, RULES=rules, FOES=foe, MINE='A@')
            add(f'grenade-{int(shared)}-{foe}', 'pair','0,1,2',40,101, RULES=rules, FOES=foe, MINE='A,R+A', NO_THROW='1')
            add(f'control-{int(shared)}-{foe}', 'pair','0,1,2',40,101, RULES=rules, FOES=foe+'@', MINE='A', NO_THROW='1')

for foe in ['G','G3R']:
    for side in ['A','R','AA','RR','-']:
        for front in ['A','-']:
            if side==front=='-': continue
            for version in (['off','on','half'] if 'A' in side else ['on']):
                add(f'side-{foe}-{side}-{front}-{version}', 'side','101-220',SCENES=f'{side}/{foe}/{front}',VERSIONS=version)

for v in versions:
    for place in ['gun','reload','rifles','rifles+1','few','attack']:
        for plan in ['now','two','moment','stay','RR','AA','RA','GA']:
            add(f'grid-{v}-{place}-{plan}', 'grid',v[0],40,101,RULES=json.dumps(new if '+' in v else {}), PLACES=place, PLANS=plan)

for v in versions:
    for pair in ['AA','RA','GA','RR']:
        for lane in ['c','0','1','2']:
            battle(v,f'plan-two-{lane}-{pair}',20)
    for lane in ['s','c','1']:
        for when in ['now','two','moment','pick']:
            battle(v,f'plan-{when}-{lane}-**',20)
for v in ['A','B']:
    for enemy in ['eR','eG','eA']:
        for when in ['now','two','moment','pick']:
            battle(v+'+'+enemy,f'plan-{when}-c-**',15)

def run(job):
    file, cmd, env = job
    path = out/file
    if path.exists(): return
    data = subprocess.check_output(cmd,env={**os.environ, **env},text=True)
    if 'RAW' in env:
        rows = [json.loads(x) for x in data.splitlines()]
        a,b = map(int,cmd[-1].split('-'))
        assert [r['s'] for r in rows] == list(range(a,b+1))
        for r in rows:
            del r['marks']
            r.update(o='strict' if 'STRICT_PAIR' in env else cmd[2][:-3],p=cmd[3],length=int(env['LEN']))
        data = ''.join(json.dumps(r,separators=(',',':'))+'\n' for r in rows)
    assert data.strip(), cmd
    path.with_suffix('.partial').write_text(data)
    path.with_suffix('.partial').rename(path)

# Strict pair check. A distinct label keeps these cells separate from the main plans.
for pair in ['AA','RA']:
    for lane in ['0','1','2']:
        for seed in range(6001,6041,5):
            add(f'strict-{pair}-{lane}-{seed}', 'run','A+m5',f'plan-two-{lane}-{pair}',f'{seed}-{seed+4}',
                RAW='1',LEN='300',TUNE=tune,STRICT_PAIR='1')

assert len(set(job[0].lower() for job in jobs)) == len(jobs)
with cf.ThreadPoolExecutor(6) as pool:
    for i, job in enumerate(pool.map(run,jobs)):
        if i%20==0: print(time.ctime(), i,len(jobs), jobs[i][0],flush=True)

# Publish a compact set of results, retaining individual battle seeds and verbatim checks.
with (out.parent/'battles.ndjson').open('w') as battles, (out.parent/'fights.ndjson').open('w') as fights, (out.parent/'checks.txt').open('w') as checks:
    for name,cmd,env in jobs:
        data=(out/name).read_text()
        if 'RAW' in env:
            for line in data.splitlines():
                row=json.loads(line)
                keys='length o p s m1 m2 end late outA outB idleMy openMy crowdMy refused wanted allFull over sizeHis attacksHis sent attacks attackMen'.split()
                print(json.dumps({k:row[k] for k in keys},separators=(',',':')),file=battles)
        elif name.startswith(('check-','inside-')):
            print('---',name,file=checks)
            checks.write(data)
        else:
            for line in data.splitlines():
                print(json.dumps(dict(job=name,**json.loads(line)),separators=(',',':')),file=fights)
