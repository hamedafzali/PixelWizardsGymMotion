import json,glob,statistics as st
rows=[json.load(open(f)) for f in sorted(glob.glob('pert/*.json'))]
keys=['overlapPairs','overlapWorstMm','boneFaceCount','boneFaceWorstMm','boneStrictCount','boneStrictWorstMm','volumeOff3','volumeErrMaxPct','selfXPairs','foldFailMuscles','crossedSections','continuityFail','reachMaxMm','reachOver1mm','cpuBuildS']
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(round(p*(len(v)-1))))]
out={}
for var in ['baseline','sections']:
  for b in ['ref','male','female','varied']:
    rs=[r for r in rows if r['variant']==var and r['body']==b and r['seed']>0]
    c=[r for r in rows if r['variant']==var and r['body']==b and r['seed']==0]
    d={'runs':len(rs),'crashedControl':len(c)==0,'control':{k:c[0][k] for k in keys} if c else None}
    for k in keys:
      v=[r[k] for r in rs]; d[k]={'min':min(v),'median':st.median(v),'p90':q(v,0.9),'max':max(v)}
    out[f'{var}/{b}']=d
json.dump({'protocol':'seeds 1-8 perturbed (gap x(1+U(-0.1,0.1)), rounds 16+U{-2..2}, free mid nodes N(0,0.2mm)x(1-hold)); seed 0 control','summary':out,'runs':rows},open('perturbation.json','w'),indent=1)
for k in keys:
  print(k.ljust(18),' | '.join(f"{n.split('/')[0][:4]}/{n.split('/')[1][:3]} ctl {('X' if d['control'] is None else d['control'][k])} med {d[k]['median']} p90 {d[k]['p90']} max {d[k]['max']}" for n,d in out.items()))
