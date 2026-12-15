import json,sys
D=sys.argv[1]
keys=["fold","selfX","crossed","inverted","twistOver","backward","bone","boneWorstMm","volOff3","volWorst","cont","fibreWorst","reachOver1","reachWorstMm"]
for b in ["ref","male","female","varied"]:
    B=json.load(open(f"{D}/{b}-baseline.json")); S=json.load(open(f"{D}/{b}-sections.json"))
    print(f"\n## {b}  cpu {B['cpuS']} / {S['cpuS']}  overlap pairs {B['overlapPairs']} / {S['overlapPairs']} worst {B['overlapWorstMm']} / {S['overlapWorstMm']}  crash {B['crash']} / {S['crash']}")
    print("stage | "+" | ".join(keys))
    for st in ["raw","built","laid","collided"]:
        if st not in B['summary']: continue
        print(st+" | "+" | ".join(f"{B['summary'][st].get(k,'')}→{S['summary'][st].get(k,'')}" for k in keys))
    # per muscle raw & collided
    better=[];worse=[];clean=[]
    for m in B['rows']:
        rb,rs=B['rows'][m],S['rows'][m]
        for st in ["raw","collided"]:
            a,c=rb[st],rs[st]
            sa=(a['fold'],a['selfX']); sc=(c['fold'],c['selfX'])
            if st=="raw" and not c['fold']: clean.append(m)
            if st=="collided":
                w=[]
                if c['selfX']>a['selfX']: w.append(f"selfX {a['selfX']}→{c['selfX']}")
                if c['boneMm']>a['boneMm']+0.5: w.append(f"bone {a['boneMm']}→{c['boneMm']}")
                if abs(c['vol']-1)>0.03 and abs(a['vol']-1)<=0.03: w.append(f"vol {c['vol']}")
                if c['reachMm']>1 and a['reachMm']<=1: w.append(f"reach {c['reachMm']}")
                if w: worse.append(m+" "+", ".join(w))
    print("raw fold-free (sections):",len(clean),clean)
    print("collided regressions vs baseline:",len(worse))
    for w in worse: print("  ",w)
