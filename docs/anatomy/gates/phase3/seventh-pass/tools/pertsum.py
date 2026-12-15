import json,glob,os,sys,math
D=sys.argv[1]
def pct(xs,p):
    xs=sorted(xs); 
    if not xs: return None
    k=(len(xs)-1)*p; f=math.floor(k); c=math.ceil(k)
    return xs[f]+(xs[c]-xs[f])*(k-f)
M=[("fold","folded muscles"),("selfX","self-intersections"),("twistOver","twist > 45°"),("bone","muscles > 0.5 mm in bone"),("boneWorstMm","worst bone depth, mm"),("volOff3","muscles off volume > 3 %"),("volDev","worst volume deviation"),("cont","continuity failures"),("reachOver1","attachments missed > 1 mm"),("overlapPairs","overlap pairs > 1 mm"),("overlapWorstMm","worst overlap, mm"),("cpuS","CPU s")]
runs={}
for v in ["baseline","sections"]:
    rs=[]
    for f in sorted(glob.glob(f"{D}/*-{v}-*.json")):
        j=json.load(open(f)); c=j["summary"].get("collided",{})
        r={k:c.get(k) for k,_ in M}; r["volDev"]=abs(c.get("volWorst",1)-1) if c else None
        r["overlapPairs"]=j["overlapPairs"]; r["overlapWorstMm"]=j["overlapWorstMm"]; r["cpuS"]=j["cpuS"]
        r["crash"]=j["crash"]; r["id"]=f"{j['body']} s{j['seed']}"
        r["vol"]=[(k,row["collided"]["vol"]) for k,row in j["rows"].items() if "collided" in row and abs(row["collided"]["vol"]-1)>0.03]
        r["reach"]=[(k,row["collided"]["reachMm"]) for k,row in j["rows"].items() if "collided" in row and row["collided"].get("reachMm",0)>1]
        rs.append(r)
    runs[v]=rs
logs=glob.glob(f"{D}/*.log"); missing=[l for l in logs if not os.path.exists(l[:-4]+".json")]
print(f"runs: baseline {len(runs['baseline'])}, candidate {len(runs['sections'])}; logs without results (crash before write): {len(missing)} {missing}")
print("| measure (collided stage, per run) | baseline worst | p90 | median | candidate worst | p90 | median |")
print("|---|---|---|---|---|---|---|")
for k,lab in M:
    row=[lab]
    for v in ["baseline","sections"]:
        xs=[r[k] for r in runs[v] if r[k] is not None]
        row+= [f"{max(xs):.3g}",f"{pct(xs,0.9):.3g}",f"{pct(xs,0.5):.3g}"] if xs else ["–"]*3
    print("| "+" | ".join(row)+" |")
for v in ["baseline","sections"]:
    print(f"\n{v}: crashes {sum(1 for r in runs[v] if r['crash'])}; hard violations:")
    for r in runs[v]:
        if r["crash"] or r["vol"] or r["reach"]: print("  ",r["id"],"crash" if r["crash"] else "", "vol",r["vol"],"reach",r["reach"])
# paired
B={r["id"]:r for r in runs["baseline"]}; S={r["id"]:r for r in runs["sections"]}
print("\npaired (same body, same seed): candidate better / equal / worse")
for k,lab in M[:-1]:
    b=e=w=0
    for i in B:
        if i not in S: continue
        x,y=B[i][k],S[i][k]
        if x is None or y is None: continue
        if y<x: b+=1
        elif y==x: e+=1
        else: w+=1
    print(f"  {lab}: {b} / {e} / {w}")
