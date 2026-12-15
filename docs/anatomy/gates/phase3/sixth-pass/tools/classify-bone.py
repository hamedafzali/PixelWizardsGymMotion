import json,sys
out={}
def sev(d): return 'tolerance' if d<=0.5 else 'minor' if d<=2 else 'moderate' if d<=5 else 'severe'
for b in ['ref','male','female','varied']:
  fin=json.load(open(f'bonestrict-{b}.json')); bl={r['muscle']:r for r in json.load(open(f'bonestrict-built-{b}.json'))}
  rows=[]
  for r in fin:
    ks=[(k,r[k]) for k in ('surface','interior','through') if r[k]]
    if not ks: continue
    k,w=max(ks,key=lambda x:x[1]['depth']); d=w['depth']; s=float(w['station']); ns=r['ns']
    where='end' if (s<=3 or s>=ns-3) else 'mid-belly'
    kind='pass-through' if r['through'] and r['through']['depth']>=max(r['surface']['depth'] if r['surface'] else 0,0.5) and (not r['surface'] or r['surface']['depth']<=0.5) else ('interior-only' if r['faceCheck']<=0.5 else 'surface')
    bb=bl.get(r['muscle']); bd=max([bb[k]['depth'] for k in ('surface','interior','through') if bb and bb[k]] or [0])
    origin='built' if bd>0.5 and bd>=0.5*d else 'after-build (pack/settle/collide)'
    rows.append(dict(muscle=r['muscle'],depth=d,worstKind=k,bone=w['bone'],station=s,path=w['path'],where=where,kind=kind,severity=sev(d),faceCheck=r['faceCheck'],builtDepth=round(bd,2),origin=origin,surface=r['surface'] and r['surface']['depth'],interior=r['interior'] and r['interior']['depth'],through=r['through'] and r['through']['depth']))
  rows.sort(key=lambda x:-x['depth']); out[b]=rows
  from collections import Counter as C
  print(b,len(rows),dict(C(x['severity'] for x in rows)),dict(C(x['where'] for x in rows)),dict(C(x['kind'] for x in rows)),dict(C(x['origin'] for x in rows)))
json.dump(out,open('bonestrict-classified.json','w'),indent=1)
for x in out['ref'][:60]: print(f"{x['muscle'][:38]:38} {x['depth']:6.2f} {x['worstKind']:8} {x['bone']:10} s{x['station']:5.1f} {x['where']:9} {x['kind']:13} {x['severity']:9} face {x['faceCheck']:5} built {x['builtDepth']}")
