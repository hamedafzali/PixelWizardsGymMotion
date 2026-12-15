# Eighth pass: the sheet bellies, per stage and body, baseline against sheet (seed 0), and over seeds 1..8.
# python3 -I sum8.py <dir>
import json, sys, os, glob
D = sys.argv[1]
SHEET = ["trapezius/trapezius", "pectoralis-major/pectoralis-major", "gluteus-maximus/gluteus-maximus", "serratus-anterior/superior", "serratus-anterior/intermediate", "serratus-anterior/inferior", "latissimus-dorsi/latissimus-dorsi"]
ST = ["raw", "packed", "collided"]
def load(b, v, s):
    p = os.path.join(D, f"{b}-{v}-{s}.json")
    return json.load(open(p)) if os.path.exists(p) else None
def cell(r):
    if not r: return "-"
    return f"X{r['selfX']} cr{r['crossed']} bk{r['backward']} tw{r['twist']:.0f} v{r['vol']:.3f} b{r['boneMm']:.1f}" + (f" r{r['reachMm']:.1f}" if 'reachMm' in r else "")
print("## seed 0, per stage, per sheet belly: baseline | sheet\n")
for b in ["ref", "varied", "male", "female"]:
    B, S = load(b, "baseline", 0), load(b, "sheet", 0)
    if not B or not S: print(b, "missing"); continue
    print(f"### {b} (cpu baseline {B['cpuS']} s, sheet {S['cpuS']} s; overlap pairs {B['overlapPairs']} | {S['overlapPairs']}, worst {B['overlapWorstMm']} | {S['overlapWorstMm']} mm; crash {B['crash']} | {S['crash']})")
    print("| belly | stage | baseline | sheet | fold-free (sheet) |\n|---|---|---|---|---|")
    for m in SHEET:
        for st in ST:
            rb, rs = B['rows'].get(m, {}).get(st), S['rows'].get(m, {}).get(st)
            print(f"| {m} | {st} | {cell(rb)} | {cell(rs)} | {'yes' if rs and not rs['fold'] else 'no'} |")
    # other muscles unchanged?
    diff = [m for m in B['rows'] if m not in SHEET and json.dumps(B['rows'][m].get('raw')) != json.dumps(S['rows'][m].get('raw'))]
    diffc = [m for m in B['rows'] if m not in SHEET and json.dumps(B['rows'][m].get('collided')) != json.dumps(S['rows'][m].get('collided'))]
    print(f"\nnon-sheet muscles: raw rows differ {len(diff)}; collided rows differ {len(diffc)} (collide sees the sheets)\n")
    print("stage summary (all 57):", "baseline", json.dumps({k: {x: B['summary'][k][x] for x in ('fold', 'selfX', 'bone', 'boneWorstMm', 'volOff3')} for k in ('raw', 'collided')}), "\n  sheet   ", json.dumps({k: {x: S['summary'][k][x] for x in ('fold', 'selfX', 'bone', 'boneWorstMm', 'volOff3')} for k in ('raw', 'collided')}), "\n")
print("## seeds 1..8: per sheet belly, collided stage, worst and p90 over 4 bodies x 8 seeds (baseline | sheet)\n")
print("| belly | metric | baseline worst | baseline p90 | sheet worst | sheet p90 |\n|---|---|---|---|---|---|")
def q(xs, p):
    xs = sorted(xs); return xs[min(len(xs) - 1, int(round(p * (len(xs) - 1))))] if xs else float('nan')
runs = {v: [load(b, v, s) for b in ["ref", "varied", "male", "female"] for s in range(1, 9)] for v in ["baseline", "sheet"]}
for v in runs: runs[v] = [r for r in runs[v] if r]
for m in SHEET:
    for st in ["raw", "collided"]:
        for key, f in [("selfX", lambda r: r['selfX']), ("crossed", lambda r: r['crossed']), ("boneMm", lambda r: r['boneMm']), ("|vol-1|", lambda r: abs(r['vol'] - 1)), ("folded", lambda r: 1 if r['fold'] else 0)]:
            vals = {v: [f(r['rows'][m][st]) for r in runs[v] if m in r['rows'] and st in r['rows'][m]] for v in runs}
            if not vals['sheet']: continue
            fm = lambda x: f"{x:.3f}" if isinstance(x, float) else str(x)
            print(f"| {m} | {st} {key} | {fm(max(vals['baseline']))} | {fm(q(vals['baseline'], .9))} | {fm(max(vals['sheet']))} | {fm(q(vals['sheet'], .9))} |")
print("\nruns:", {v: len(runs[v]) for v in runs}, "crashes:", {v: sum(1 for r in runs[v] if r['crash']) for v in runs})
print("all-muscle volume off >3% at collided, per run (baseline | sheet):", [r['summary']['collided']['volOff3'] for r in runs['baseline']], "|", [r['summary']['collided']['volOff3'] for r in runs['sheet']])
