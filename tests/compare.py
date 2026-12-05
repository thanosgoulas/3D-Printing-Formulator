import json, math, collections
cases=json.load(open('cases.json')); py=json.load(open('py.json')); ts=json.load(open('ts.json'))
stats=collections.Counter(); bad=[]; inv_fail=[]
def num(x): return isinstance(x,(int,float)) and x is not None
for i,(c,a,b) in enumerate(zip(cases,py,ts)):
    ae='error' in a; be='error' in b
    if b.get('crash'): stats['TS crash']+=1; bad.append((i,'ts crash',b)); continue
    if a.get('error','').startswith('PY-CRASH') or a.get('error')=='ZeroDivisionError':
        stats['py crash']+=1
        # TS must not crash and must give either an error or finite numbers
        if not be and not all(math.isfinite(v) for v in [b['total_mass'],b['total_volume']]): stats['ts nonfinite where py crashed']+=1; bad.append((i,'nonfinite',a,b))
        continue
    if ae and be:
        stats['both error']+=1
        if a['error']!=b['error']: stats['error text differs']+=1; bad.append((i,'errtext',a['error'],b['error']))
        continue
    if ae!=be: stats['one errors']+=1; bad.append((i,'mismatch',a.get('error'),b.get('error'))); continue
    stats['both ok']+=1
    # compare
    worst=0
    for k in ('total_mass','total_volume','theoretical_density'):
        x,y=a.get(k),b.get(k)
        if x is None or y is None:
            if (x is None)!=(y is None) or not (x is None): pass
            continue
        rel=abs(x-y)/max(1e-12,abs(x)); worst=max(worst,rel)
    for r1,r2 in zip(a['rows'],b['rows']):
        for k in ('mass','volume','wt_pct','vol_pct'):
            x,y=r1[k],r2[k]
            if x is None or y is None or not math.isfinite(y): 
                if not (x is None and (y is None or not math.isfinite(y))): stats['nan diff']+=1
                continue
            rel=abs(x-y)/max(1e-9,abs(x)); worst=max(worst,rel)
    if worst>1e-9: stats['numeric diff']+=1; bad.append((i,'num',worst))
    # invariants on TS result
    tw=sum(r['wt_pct'] for r in b['rows']); tv=sum(r['vol_pct'] for r in b['rows'])
    if not (math.isfinite(tw) and abs(tw-100)<1e-6 and abs(tv-100)<1e-6): stats['pct not 100']+=1
    if any((r['mass'] is not None and r['mass']<-1e-9) for r in b['rows']): stats['negative mass']+=1; inv_fail.append(i)
    if c['kind']=='inv':
        hasWtTotal=any(x['rel_mode']=='wt.% of Total Suspension' for x in c['comps'])
        hasVolTotal=any(x['rel_mode']=='vol.% of Total Suspension' for x in c['comps'])
        mode,T=c['target']; got=b['solids_loading_vol'] if mode=='vol.%' else b['solids_loading_wt']
        cross = hasWtTotal if mode=='vol.%' else hasVolTotal
        hasBal=any(x['rel_mode']=='Balance' for x in c['comps'])
        if not cross and abs(got-T)>1e-6: stats['target missed (no cross additive)']+=1; inv_fail.append((i,got,T,hasBal))
print(dict(stats))
print('first problems:', bad[:8])
print('invariant fails:', inv_fail[:8])
