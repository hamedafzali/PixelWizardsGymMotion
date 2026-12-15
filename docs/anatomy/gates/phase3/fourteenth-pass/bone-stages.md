# Bone penetration between attachment rows: first stage and cause (diagnosis, no data changed)

Muscles: latissimus, trapezius, pectoralis major, gluteus maximus and serratus anterior (superior = `serratus-anterior`, intermediate = `#2`, inferior = `#3`). These were checked on the experimental single-chart builder (`base`). Attachment records, landmarks, skeleton, template and thresholds are unchanged, and BONE_LIMIT stays at 0.5 mm.

## 1. The report's bone depth at raw, laid and final (validate/bone.ts, 4 bodies × seeds 0–4)

20 runs
| belly | stage | median mm | worst mm | bone (worst) | runs > 0.5 mm |
|---|---|---|---|---|---|
| gluteus-maximus | final | 5.90 | 9.68 | pelvis (male) | 20/20 |
| gluteus-maximus | laid | 6.54 | 7.99 | pelvis (female) | 20/20 |
| gluteus-maximus | raw | 6.08 | 8.50 | pelvis (female) | 20/20 |
| latissimus-dorsi | final | 9.07 | 12.77 | lumbar (ref) | 20/20 |
| latissimus-dorsi | laid | 12.46 | 12.77 | lumbar (ref) | 20/20 |
| latissimus-dorsi | raw | 12.57 | 12.70 | lumbar (ref) | 20/20 |
| pectoralis-major | final | 4.01 | 4.54 | torso (ref) | 20/20 |
| pectoralis-major | laid | 4.02 | 4.74 | upper (ref) | 20/20 |
| pectoralis-major | raw | 4.14 | 4.66 | upper (ref) | 20/20 |
| serratus inferior | final | 2.65 | 2.73 | scap (varied) | 20/20 |
| serratus inferior | laid | 2.65 | 2.73 | scap (varied) | 20/20 |
| serratus inferior | raw | 2.65 | 2.73 | scap (varied) | 20/20 |
| serratus intermediate | final | 4.59 | 5.04 | scap (varied) | 20/20 |
| serratus intermediate | laid | 4.63 | 4.89 | scap (varied) | 20/20 |
| serratus intermediate | raw | 4.69 | 4.76 | scap (varied) | 20/20 |
| serratus superior | final | 1.38 | 3.52 | scap (female) | 20/20 |
| serratus superior | laid | 1.82 | 3.59 | scap (female) | 20/20 |
| serratus superior | raw | 1.90 | 3.59 | scap (female) | 20/20 |
| trapezius | final | 18.19 | 18.32 | head (ref) | 20/20 |
| trapezius | laid | 18.19 | 18.32 | head (ref) | 20/20 |
| trapezius | raw | 18.19 | 18.32 | head (ref) | 20/20 |

**Every one of these is already at full depth at the raw stage** (the builder's output) on all 20 runs. The pectoralis major's worst point moves from the humerus (raw, laid) to the torso (final); its depth hardly changes. Collide (laid → final) changes them by at most a few mm either way. **The penetrations therefore come from the builder, not from packing.**

## 2. Stage by stage inside the builder (seed 0, 4 bodies)

How this was measured: a scratch preload rebuilds each snapshot's mesh and runs the report's three checks.
- **surface:** each triangle's vertices and middle; the area is the triangle's area.
- **interior:** 8-step columns through the thickness; the area is the mid-surface area of the cell.
- **through:** edges whose two ends are both outside bone; the area is the triangles bordering the edge.

Each hit is tagged with a zone:
- **row:** an attachment row, station 0 or ns, including its end cap;
- **held:** a node pinned beside a row (hold > 0);
- **belly:** everywhere else.

Each cell gives the deepest mm / summed affected area in cm². The areas are upper bounds, because whole triangles are counted.

Caveat: this measure is close to the report's, but not identical. On ref final, it reads the latissimus at 9.3 mm where the report reads 12.8 mm. The stage at which each penetration first appears, and its zone, agree with the report.


## ref

| Muscle | Stage | row mm / cm² | held mm / cm² | belly mm / cm² | deepest (kind, s/j, bone) |
|---|---|---|---|---|---|
| serratus-anterior | chart | 3.9 / 0.7 | 3.0 / 2.4 | 3.9 / 3.9 | surface:row 3.9 @31.7/10.7 scap |
| serratus-anterior | r0 drape0 push | 1.1 / 0.7 | 3.0 / 1.7 | 3.4 / 15.1 | interior:belly 3.4 @24.5/10.5 scap |
| serratus-anterior | r0 final push | 1.0 / 0.6 | 1.0 / 0.1 | 3.5 / 5.0 | interior:belly 3.46 @24.5/9.5 scap |
| serratus-anterior | r1 final push | 1.1 / 0.8 | 1.1 / 0.1 | 3.3 / 2.7 | interior:belly 3.31 @24.5/10.5 scap |
| serratus-anterior | r2 final push | 1.1 / 0.8 | 1.0 / 0.1 | 2.4 / 1.5 | through:belly 2.44 @24.5/12 scap |
| serratus-anterior | r3 final push | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.7 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | last envelope | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.6 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | last push | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.7 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | endBlend | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.7 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | built | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.9 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | laid | 1.0 / 0.8 | 1.0 / 0.1 | 1.8 / 0.9 | through:belly 1.82 @24.5/12 scap |
| serratus-anterior | final | 1.0 / 0.8 | 1.0 / 0.1 | 1.4 / 0.4 | through:belly 1.36 @24.5/12 scap |
| serratus-anterior#2 | chart | 3.0 / 6.6 | 3.0 / 8.9 | 3.0 / 18.1 | surface:row 3 @31.7/8.7 scap |
| serratus-anterior#2 | r0 drape0 push | 4.0 / 10.1 | 3.0 / 9.1 | 3.0 / 32.9 | through:row 4.05 @31.5/6.5 scap |
| serratus-anterior#2 | r0 final push | 3.8 / 7.9 | 2.3 / 0.6 | 4.0 / 205.2 | through:belly 3.99 @22.5/11 scap |
| serratus-anterior#2 | r1 final push | 3.9 / 7.6 | 2.3 / 0.5 | 6.2 / 168.9 | through:belly 6.24 @18.5/8.5 scap |
| serratus-anterior#2 | r2 final push | 4.2 / 7.2 | 2.3 / 0.5 | 6.6 / 125.5 | through:belly 6.64 @16.5/8.5 scap |
| serratus-anterior#2 | r3 final push | 4.0 / 7.4 | 2.3 / 0.5 | 2.6 / 4.2 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | last envelope | 4.0 / 7.3 | 2.3 / 0.5 | 2.6 / 9.1 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | last push | 4.0 / 7.3 | 2.3 / 0.5 | 2.6 / 4.6 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | endBlend | 4.0 / 7.3 | 2.3 / 0.5 | 2.6 / 4.6 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | built | 4.0 / 7.3 | 2.3 / 0.5 | 2.6 / 4.6 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | laid | 4.0 / 7.3 | 2.3 / 0.5 | 2.6 / 4.6 | surface:row 4.03 @31.7/6.7 scap |
| serratus-anterior#2 | final | 4.3 / 7.5 | 2.3 / 0.6 | 2.7 / 6.4 | surface:row 4.31 @31.7/6.7 scap |
| serratus-anterior#3 | chart | 5.1 / 17.4 | 5.5 / 35.1 | 5.5 / 137.3 | surface:held 5.49 @28.7/0.3 scap |
| serratus-anterior#3 | r0 drape0 push | 2.6 / 8.2 | 3.0 / 11.6 | 3.5 / 86.8 | through:belly 3.5 @8/4.5 torso |
| serratus-anterior#3 | r0 final push | 2.6 / 6.0 | 2.6 / 3.1 | 1.2 / 7.1 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | r1 final push | 2.6 / 4.8 | 2.6 / 1.1 | 1.0 / 4.4 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | r2 final push | 2.6 / 4.8 | 2.6 / 1.1 | 1.0 / 5.6 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | r3 final push | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | last envelope | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | last push | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | endBlend | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | built | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | laid | 2.6 / 4.8 | 2.6 / 1.6 | 1.0 / 6.5 | surface:row 2.65 @31.7/11.7 scap |
| serratus-anterior#3 | final | 2.6 / 4.7 | 2.6 / 1.7 | 1.2 / 10.7 | surface:row 2.65 @31.7/11.7 scap |
| latissimus-dorsi | chart | 12.6 / 106.5 | 7.0 / 47.7 | 2.4 / 3.8 | through:row 12.58 @0/7.5 lumbar |
| latissimus-dorsi | r0 drape0 push | 10.9 / 150.9 | 7.4 / 28.7 | 7.6 / 34.4 | interior:row 10.95 @31.5/4.5 upper |
| latissimus-dorsi | r0 final push | 10.0 / 118.3 | 7.3 / 28.3 | 7.2 / 11.2 | through:row 10.02 @31.5/5.5 upper |
| latissimus-dorsi | r1 final push | 9.5 / 127.2 | 4.8 / 19.8 | 6.5 / 10.2 | through:row 9.5 @0/7.5 lumbar |
| latissimus-dorsi | r2 final push | 12.6 / 115.9 | 6.2 / 18.9 | 6.0 / 10.8 | through:row 12.61 @0/7.5 lumbar |
| latissimus-dorsi | r3 final push | 12.1 / 113.4 | 5.6 / 16.4 | 5.7 / 10.3 | through:row 12.08 @0/7.5 lumbar |
| latissimus-dorsi | last envelope | 11.9 / 112.0 | 6.3 / 26.5 | 6.0 / 9.8 | through:row 11.86 @0/7.5 lumbar |
| latissimus-dorsi | last push | 11.9 / 112.9 | 6.0 / 16.3 | 5.7 / 10.2 | through:row 11.86 @0/7.5 lumbar |
| latissimus-dorsi | endBlend | 11.9 / 112.9 | 6.0 / 16.3 | 5.7 / 10.2 | through:row 11.86 @0/7.5 lumbar |
| latissimus-dorsi | built | 9.3 / 113.1 | 5.9 / 16.3 | 5.7 / 10.2 | through:row 9.34 @0/7.5 lumbar |
| latissimus-dorsi | laid | 9.3 / 113.1 | 5.9 / 16.3 | 5.7 / 10.2 | through:row 9.34 @0/7.5 lumbar |
| latissimus-dorsi | final | 9.3 / 115.4 | 6.6 / 16.4 | 5.6 / 11.9 | through:row 9.31 @0/7.5 lumbar |
| pectoralis-major | chart | 6.6 / 25.1 | 6.2 / 25.7 | – | interior:row 6.63 @0.5/1.5 scap |
| pectoralis-major | r0 drape0 push | 2.9 / 46.3 | 4.1 / 177.4 | – | interior:held 4.09 @6.5/5.5 torso |
| pectoralis-major | r0 final push | 3.6 / 47.8 | 4.0 / 166.3 | – | surface:held 4 @6.7/5.7 torso |
| pectoralis-major | r1 final push | 3.5 / 43.3 | 4.1 / 128.4 | – | interior:held 4.13 @4.5/5.5 torso |
| pectoralis-major | r2 final push | 3.4 / 29.3 | 4.0 / 130.9 | – | surface:held 4 @6.7/5.7 torso |
| pectoralis-major | r3 final push | 3.4 / 30.2 | 4.0 / 130.5 | – | surface:held 4 @6.7/5.7 torso |
| pectoralis-major | last envelope | 3.4 / 30.1 | 4.2 / 129.4 | – | interior:held 4.15 @4.5/5.5 torso |
| pectoralis-major | last push | 3.4 / 30.1 | 4.2 / 129.4 | – | interior:held 4.15 @4.5/5.5 torso |
| pectoralis-major | endBlend | 3.4 / 30.1 | 4.2 / 129.4 | – | interior:held 4.15 @4.5/5.5 torso |
| pectoralis-major | built | 3.4 / 23.0 | 4.2 / 129.2 | – | interior:held 4.15 @4.5/5.5 torso |
| pectoralis-major | laid | 3.4 / 23.0 | 4.2 / 129.2 | – | interior:held 4.15 @4.5/5.5 torso |
| pectoralis-major | final | 3.7 / 19.9 | 4.0 / 130.5 | – | surface:held 4 @6.7/5.7 torso |
| gluteus-maximus | chart | 6.2 / 48.2 | 6.3 / 44.4 | – | interior:held 6.35 @1.5/5.5 pelvis |
| gluteus-maximus | r0 drape0 push | 4.3 / 36.1 | 4.5 / 28.8 | – | interior:held 4.48 @1.5/5.5 pelvis |
| gluteus-maximus | r0 final push | 4.3 / 35.1 | 3.3 / 23.0 | – | through:row 4.32 @0/0.5 pelvis |
| gluteus-maximus | r1 final push | 4.7 / 40.9 | 2.8 / 21.8 | 3.9 / 1.4 | through:row 4.67 @0.5/0.5 pelvis |
| gluteus-maximus | r2 final push | 4.6 / 59.1 | 2.2 / 28.1 | 2.2 / 2.3 | through:row 4.56 @0.5/0.5 pelvis |
| gluteus-maximus | r3 final push | 4.5 / 36.6 | 3.3 / 19.8 | 2.2 / 2.2 | through:row 4.46 @0/0.5 pelvis |
| gluteus-maximus | last envelope | 4.4 / 36.7 | 4.5 / 18.7 | 1.4 / 1.9 | surface:held 4.53 @1.3/5.7 pelvis |
| gluteus-maximus | last push | 4.4 / 36.7 | 4.5 / 18.7 | 1.4 / 1.9 | surface:held 4.53 @1.3/5.7 pelvis |
| gluteus-maximus | endBlend | 4.4 / 36.7 | 4.5 / 18.7 | 1.4 / 1.9 | surface:held 4.53 @1.3/5.7 pelvis |
| gluteus-maximus | built | 4.7 / 36.9 | 5.2 / 20.6 | 1.7 / 2.0 | surface:held 5.24 @1.3/5.7 pelvis |
| gluteus-maximus | laid | 4.7 / 36.9 | 5.2 / 20.6 | 1.7 / 2.0 | surface:held 5.24 @1.3/5.7 pelvis |
| gluteus-maximus | final | 4.7 / 37.2 | 5.0 / 22.3 | 1.7 / 1.1 | surface:held 5.01 @1.3/5.7 pelvis |
| trapezius | chart | 18.3 / 120.0 | 12.7 / 51.7 | 6.7 / 64.9 | surface:row 18.32 @0/1.3 head |
| trapezius | r0 drape0 push | 18.5 / 146.4 | 10.4 / 57.0 | 5.1 / 107.5 | surface:row 18.5 @0/1.3 head |
| trapezius | r0 final push | 18.5 / 142.7 | 10.7 / 55.9 | 4.5 / 34.3 | surface:row 18.49 @0/1.3 head |
| trapezius | r1 final push | 18.3 / 123.9 | 10.3 / 55.9 | 3.9 / 31.4 | surface:row 18.33 @0/1.3 head |
| trapezius | r2 final push | 18.3 / 124.6 | 10.2 / 55.8 | 3.3 / 28.5 | surface:row 18.33 @0/1.3 head |
| trapezius | r3 final push | 18.3 / 122.2 | 10.2 / 55.5 | 4.9 / 71.1 | surface:row 18.33 @0/1.3 head |
| trapezius | last envelope | 18.3 / 122.0 | 10.2 / 55.8 | 5.1 / 57.5 | surface:row 18.33 @0/1.3 head |
| trapezius | last push | 18.3 / 122.1 | 10.2 / 55.5 | 5.1 / 57.5 | surface:row 18.33 @0/1.3 head |
| trapezius | endBlend | 18.3 / 122.1 | 10.2 / 55.5 | 5.1 / 57.5 | surface:row 18.33 @0/1.3 head |
| trapezius | built | 18.3 / 129.0 | 10.2 / 59.7 | 5.0 / 57.5 | surface:row 18.32 @0/1.3 head |
| trapezius | laid | 18.3 / 128.9 | 10.2 / 59.7 | 5.0 / 57.5 | surface:row 18.32 @0/1.3 head |
| trapezius | final | 18.3 / 146.0 | 7.6 / 59.0 | 4.7 / 50.9 | surface:row 18.32 @0/1.3 head |

## male

| Muscle | Stage | row mm / cm² | held mm / cm² | belly mm / cm² | deepest (kind, s/j, bone) |
|---|---|---|---|---|---|
| serratus-anterior | chart | 3.9 / 0.7 | 3.2 / 2.5 | 3.9 / 4.6 | surface:row 3.9 @31.7/10.7 scap |
| serratus-anterior | built | 1.0 / 0.7 | 1.0 / 0.1 | 0.6 / 0.1 | surface:row 1.04 @32/6.3 scap |
| serratus-anterior | final | 1.0 / 0.8 | 1.0 / 0.1 | – | surface:row 1.02 @32/5.7 scap |
| serratus-anterior#2 | chart | 2.9 / 6.6 | 3.0 / 9.4 | 3.0 / 21.6 | surface:belly 2.96 @27.7/11.3 scap |
| serratus-anterior#2 | built | 3.9 / 7.2 | 2.3 / 0.5 | 2.5 / 7.8 | surface:row 3.88 @31.7/6.7 scap |
| serratus-anterior#2 | final | 3.7 / 7.0 | 2.3 / 0.5 | 2.5 / 7.0 | surface:row 3.71 @31.7/6.7 scap |
| serratus-anterior#3 | chart | 5.0 / 17.6 | 5.0 / 34.3 | 5.0 / 144.9 | surface:row 4.99 @32/10.7 scap |
| serratus-anterior#3 | built | 2.6 / 4.9 | 2.6 / 1.6 | 1.1 / 7.5 | surface:row 2.64 @31.7/11.7 scap |
| serratus-anterior#3 | final | 2.6 / 4.8 | 2.6 / 1.8 | 1.3 / 11.2 | surface:row 2.64 @31.7/11.7 scap |
| latissimus-dorsi | chart | 10.2 / 110.8 | 7.0 / 47.0 | 2.0 / 2.6 | through:row 10.15 @0/8.5 lumbar |
| latissimus-dorsi | built | 10.0 / 116.1 | 5.6 / 19.4 | 5.8 / 11.0 | through:row 10.03 @0/8.5 lumbar |
| latissimus-dorsi | final | 9.1 / 118.0 | 6.3 / 21.2 | 5.8 / 11.5 | surface:row 9.07 @31.7/11.7 upper |
| pectoralis-major | chart | 6.2 / 28.7 | 6.0 / 25.1 | – | surface:row 6.21 @0/1.3 scap |
| pectoralis-major | built | 3.4 / 24.8 | 4.1 / 126.2 | – | interior:held 4.08 @4.5/5.5 torso |
| pectoralis-major | final | 3.5 / 24.8 | 4.0 / 121.8 | – | surface:held 3.96 @6.7/5.7 torso |
| gluteus-maximus | chart | 6.4 / 46.8 | 6.7 / 43.5 | – | interior:held 6.72 @1.5/5.5 pelvis |
| gluteus-maximus | built | 4.4 / 39.9 | 5.7 / 21.1 | 2.4 / 6.5 | surface:held 5.73 @1.3/5.7 pelvis |
| gluteus-maximus | final | 4.5 / 37.8 | 5.8 / 20.5 | 1.3 / 1.7 | surface:held 5.79 @1.3/5.7 pelvis |
| trapezius | chart | 18.2 / 110.2 | 12.8 / 45.7 | 7.4 / 67.8 | surface:row 18.16 @0/1.3 head |
| trapezius | built | 18.2 / 151.5 | 10.5 / 109.2 | 4.7 / 71.8 | surface:row 18.17 @0/1.3 head |
| trapezius | final | 18.2 / 160.3 | 8.2 / 103.3 | 5.1 / 59.9 | surface:row 18.16 @0/1.3 head |

## female

| Muscle | Stage | row mm / cm² | held mm / cm² | belly mm / cm² | deepest (kind, s/j, bone) |
|---|---|---|---|---|---|
| serratus-anterior | chart | 3.8 / 0.7 | 3.3 / 2.2 | 3.7 / 6.6 | surface:row 3.75 @32/10.7 scap |
| serratus-anterior | built | 1.2 / 0.8 | 1.1 / 0.1 | 3.5 / 2.4 | interior:belly 3.49 @21.5/11.5 scap |
| serratus-anterior | final | 1.1 / 0.8 | 1.1 / 0.1 | 2.9 / 1.9 | through:belly 2.87 @21.5/12 scap |
| serratus-anterior#2 | chart | 2.7 / 5.5 | 2.8 / 11.0 | 2.8 / 30.7 | surface:held 2.75 @31.3/8.7 scap |
| serratus-anterior#2 | built | 4.4 / 4.8 | 2.3 / 0.4 | 2.7 / 0.7 | interior:row 4.37 @31.5/6.5 scap |
| serratus-anterior#2 | final | 4.2 / 4.9 | 2.3 / 0.4 | 2.7 / 0.7 | interior:row 4.22 @31.5/6.5 scap |
| serratus-anterior#3 | chart | 4.7 / 14.1 | 4.5 / 30.5 | 4.0 / 140.5 | surface:row 4.66 @32/10.7 scap |
| serratus-anterior#3 | built | 2.6 / 4.0 | 2.6 / 1.4 | 1.1 / 7.3 | surface:row 2.63 @31.7/11.7 scap |
| serratus-anterior#3 | final | 2.6 / 3.9 | 2.6 / 1.4 | 1.4 / 12.7 | surface:row 2.63 @31.7/11.7 scap |
| latissimus-dorsi | chart | 6.9 / 64.4 | 6.5 / 34.2 | 2.1 / 3.2 | surface:row 6.86 @0/10.7 pelvis |
| latissimus-dorsi | built | 7.9 / 69.3 | 5.4 / 18.5 | 5.0 / 8.1 | surface:row 7.88 @31.7/11.7 upper |
| latissimus-dorsi | final | 8.4 / 72.7 | 5.9 / 19.6 | 5.0 / 7.9 | surface:row 8.37 @31.7/11.7 upper |
| pectoralis-major | chart | 5.8 / 19.8 | 5.6 / 19.6 | – | surface:row 5.83 @0.3/1.3 scap |
| pectoralis-major | built | 3.3 / 17.1 | 3.8 / 97.4 | – | surface:held 3.75 @7.7/5.7 torso |
| pectoralis-major | final | 3.4 / 17.2 | 3.8 / 98.5 | – | surface:held 3.75 @7.7/5.7 torso |
| gluteus-maximus | chart | 5.7 / 40.8 | 5.1 / 37.3 | – | surface:row 5.66 @0/1.7 pelvis |
| gluteus-maximus | built | 4.7 / 52.8 | 8.2 / 32.7 | 3.3 / 6.4 | surface:held 8.23 @1.3/5.7 pelvis |
| gluteus-maximus | final | 5.8 / 52.0 | 9.4 / 27.4 | 1.4 / 5.5 | through:held 9.42 @1/5.5 pelvis |
| trapezius | chart | 17.2 / 100.8 | 8.4 / 61.8 | 5.7 / 62.4 | surface:row 17.22 @0/1.3 head |
| trapezius | built | 17.2 / 127.2 | 7.5 / 81.9 | 3.7 / 27.1 | surface:row 17.23 @0/1.3 head |
| trapezius | final | 17.2 / 135.9 | 7.5 / 59.4 | 3.7 / 18.5 | surface:row 17.22 @0/1.3 head |

## varied

| Muscle | Stage | row mm / cm² | held mm / cm² | belly mm / cm² | deepest (kind, s/j, bone) |
|---|---|---|---|---|---|
| serratus-anterior | chart | 3.8 / 0.8 | 3.3 / 2.4 | 3.8 / 5.0 | surface:row 3.79 @32/10.7 scap |
| serratus-anterior | built | 1.2 / 0.8 | 1.1 / 0.1 | 0.6 / 0.1 | surface:row 1.18 @32/6.3 scap |
| serratus-anterior | final | 1.1 / 0.8 | 1.1 / 0.1 | 0.6 / 0.1 | surface:row 1.13 @32/5.7 scap |
| serratus-anterior#2 | chart | 2.8 / 5.6 | 2.9 / 9.5 | 2.9 / 21.9 | surface:held 2.88 @29.7/8.7 scap |
| serratus-anterior#2 | built | 2.3 / 3.7 | 2.3 / 0.5 | 4.5 / 28.2 | through:belly 4.49 @16.5/4 scap |
| serratus-anterior#2 | final | 2.3 / 3.8 | 2.3 / 0.4 | 4.5 / 26.7 | through:belly 4.55 @30.5/6.5 scap |
| serratus-anterior#3 | chart | 4.9 / 13.6 | 4.8 / 31.7 | 4.3 / 137.4 | surface:row 4.9 @32/10.7 scap |
| serratus-anterior#3 | built | 2.7 / 3.8 | 2.7 / 1.0 | 1.0 / 4.7 | surface:row 2.73 @31.7/11.7 scap |
| serratus-anterior#3 | final | 2.7 / 3.8 | 2.7 / 1.5 | 1.2 / 10.7 | surface:row 2.73 @31.7/11.7 scap |
| latissimus-dorsi | chart | 7.2 / 126.0 | 6.9 / 59.8 | 2.5 / 6.3 | surface:row 7.24 @0/10.7 pelvis |
| latissimus-dorsi | built | 8.5 / 131.5 | 5.8 / 28.4 | 6.4 / 6.9 | surface:row 8.5 @31.7/11.7 upper |
| latissimus-dorsi | final | 8.9 / 131.6 | 6.2 / 28.6 | 6.2 / 5.5 | surface:row 8.94 @31.7/11.7 upper |
| pectoralis-major | chart | 6.3 / 21.7 | 5.7 / 28.1 | – | surface:row 6.32 @0.3/1.3 scap |
| pectoralis-major | built | 3.8 / 23.7 | 4.3 / 75.2 | – | interior:held 4.29 @6.5/4.5 torso |
| pectoralis-major | final | 3.6 / 20.4 | 3.9 / 72.4 | – | surface:held 3.92 @6.7/4.7 torso |
| gluteus-maximus | chart | 6.0 / 45.6 | 5.9 / 41.5 | – | surface:row 5.98 @0/1.7 pelvis |
| gluteus-maximus | built | 4.3 / 34.7 | 4.2 / 17.7 | 3.7 / 7.0 | through:row 4.3 @0/0.5 pelvis |
| gluteus-maximus | final | 4.3 / 35.1 | 3.9 / 17.8 | 4.6 / 36.4 | through:belly 4.57 @11.5/3 pelvis |
| trapezius | chart | 18.2 / 94.2 | 13.2 / 42.4 | 8.1 / 59.3 | surface:row 18.19 @0/1.3 head |
| trapezius | built | 18.2 / 134.3 | 10.7 / 99.4 | 4.3 / 39.8 | surface:row 18.19 @0/1.3 head |
| trapezius | final | 18.2 / 144.9 | 7.5 / 89.1 | 4.5 / 40.1 | surface:row 18.19 @0/1.3 head |

## 3. Row geometry on ref at chart and built: point, chord or face?

For each attachment row, the probe separates three cases:
- **Row node in bone:** the deepest row node (mid-surface) inside bone. The record point itself is in the simplified bone.
- **Row chord through bone:** the straight edge between two adjacent row nodes that are both outside bone crosses a bone.
- **Row-to-station-1 chord through bone:** the edge from the row to the first station crosses a bone.

Every row's half-thickness is 0–0.1 mm, so the faces coincide with the mid-surface. The row's surface direction (normal) contributes nothing.

| Muscle | Row | Stage | Deepest row node mm | Row chord mm (length mm, bone) | Row → station 1 chord mm | Belly nodes in bone |
|---|---|---|---|---|---|---|
| latissimus | origin | chart | 7.05 (lumbar) | 11.86 (46.9, lumbar) | 1.20 | 1 (0.75 mm) |
| latissimus | origin | built | 0.39 | **11.86 (46.9, lumbar)** | 2.82 (pelvis) | 0 |
| latissimus | insertion | chart | 2.72 (humerus) | 0.29 (2.8) | 1.62 | |
| latissimus | insertion | built | 2.72 (humerus) | **5.62 (22.6, humerus)** | **5.84 (humerus)** | |
| trapezius | origin | chart | 7.57 (head) | 3.51 (20.1, torso) | 1.67 | 14 (5.96 mm) |
| trapezius | origin | built | **7.57 (head)** | 3.51 (20.1, torso) | 1.18 | 0 |
| trapezius | insertion | built | 0.88 (scapula) | 3.32 (20.1, scapula) | 0 | |
| pectoralis major | origin | chart | 5.10 (scapula label) | 1.08 (36.2) | 0.61 | 0 |
| pectoralis major | origin | built | 2.84 (torso) | 1.15 (38.1) | 0.39 | 0 |
| gluteus maximus | origin | chart | 5.08 (pelvis) | 0 | 0.24 | 0 |
| gluteus maximus | origin | built | 0.69 | **5.40 (19.2, pelvis)** | **4.46 (pelvis)** | 0 |
| serratus intermediate | insertion | built | 2.31 (scapula) | 2.24 (14.3, scapula) | 2.50 | 0 |
| serratus inferior | insertion | built | 2.65 (scapula) | 0 | 0 | 0 |
| serratus inferior | origin | built | 0.02 | 1.68 (10.7, torso) | 0.01 | 0 |

The report's own `pointsInBone` diagnostic confirms the record points that lie in the simplified bones, on ref:
- trapezius: descending origin, 5.37 / 7.57 / 4.59 mm;
- latissimus: insertion, 2.72 mm; origin, 1.21 mm;
- pectoralis major: abdominal origin, 2.84 mm;
- gluteus maximus: insertions, 3.29 / 3.2 mm;
- serratus: insertions, 1.02–2.65 mm.

## 4. Cause per muscle

| Muscle | Deepest (report, worst of 20) | First stage | Kind | Cause |
|---|---|---|---|---|
| Trapezius | 18.3 mm, head | chart | Row (origin end cap), surface. About 120–160 cm² of row triangles; the belly is 4–5 mm deep and covers about 20–60 cm² | **Interpolation / triangulation of a curved row.** The descending origin points lie up to 7.6 mm inside the simplified skull. The end-cap triangles span the curved occipital row, and their middles lie up to 18 mm inside the head. Present from the chart stage and never changed: the drape pins the row. A line and a cap inside a simplified bone, not a belly through bone. |
| Latissimus, L5 | 12.8 mm, lumbar | chart | Row chord (origin) | **Interpolation: row resolution.** Two adjacent origin-row nodes are 46.9 mm apart, and the straight edge between them crosses the lumbar spine 11.9 mm deep. Both nodes are outside bone. A line inside a bone, not a belly. Collide cannot move a row, so packing neither causes nor fixes it. |
| Latissimus, humerus | 9.1 mm (male final) | r0 drape0 push | Row chord and the row → station 1 edge (insertion) | **Draping and surface direction.** On ref, the insertion row's chord grows from 0.3 mm at chart to 5.6 mm at built, and the edge to station 1 crosses the humerus 5.8 mm deep. This is the arm insertion defect: the end-row exit direction pushes into the humerus, as found in the thirteenth pass. It is kept separate from L5. |
| Pectoralis major | 4.0–4.5 mm, torso | r0 drape0 push | Held belly beside the sternocostal origin, about 75–130 cm² at 3.8–4.3 mm | **Section placement and hold.** The sternocostal sheet near its origin lies inside the simplified rib-cage shape. Its nodes are held (pinned) because they are next to the row, so the drape and collide push-outs cannot lift them. This is **a belly through a simplified bone, over a large area**: the most serious of the five by area. |
| Gluteus maximus | 5.5–9.7 mm, pelvis | chart (row); drape moves the row | Row chord and the edge to station 1 (origin), plus held faces | **Draping.** At chart, the origin row nodes are 5.1 mm inside the pelvis. The drape lifts them to 0.7 mm, but the straight chords between them (19 mm long) and the edges to station 1 still cross the ilium by 4.5–5.4 mm. On female, the held nodes go to 9.4 mm at final. Mostly lines; the belly is 1–5 mm deep over 1–36 cm². |
| Serratus anterior | 2.6–5.0 mm, scapula | chart | Row nodes (insertion) and the intermediate belly | **The record points are inside the simplified scapula**, 2.3–2.65 mm deep. Separately, the intermediate belly is pushed through the scapula during the drape (6.6 mm at r2), recovering to 2.6 mm on ref. On varied, a belly edge still crosses at 4.5 mm over about 27 cm². |

**Summary.**
- Four of the five worst values are lines or caps, at or between attachment record points that lie inside simplified bones: trapezius 18.3, latissimus L5 12.8, gluteus maximus and serratus. These come from interpolation or triangulation, and are fixed from the chart stage onwards.
- Two are bellies through bone:
  - pectoralis major, held near its origin, 4 mm deep over about 100 cm²;
  - the serratus intermediate belly on varied.
- The latissimus humerus case is a draping and direction defect.

None of these is caused by packing, and none is resolved by it.

## 5. What a fix could be, without changing attachment data (not implemented)

1. **Row resolution:** subdivide the attachment rows, keeping the record points, and project each new row node onto the bone surface. That would turn the 47 mm L5 chord and the trapezius cap into surface-following lines. It is an engineering change to section placement and touches no data.
2. **End caps:** triangulate each cap against the bone, or keep a curved row's cap outside the bone, instead of spanning the curve with flat triangles.
3. **Held nodes in bone:** let the held nodes that sit inside bone move outward along the bone gradient while still holding tangentially (pectoralis major, gluteus maximus).
4. **Record points inside simplified bones** (trapezius 7.6, latissimus 2.7, serratus 2.65, gluteus 3.3, pectoralis 2.8 mm):
   - Either the validator distinguishes an enthesis point from a belly, which is Decision A's exception list and would need your ruling; it is not applied.
   - Or the row node is placed on the bone surface nearest the record point. That is a surface-placement rule, with no data change, but the node would sit a few mm from its record.

Each of these needs your approval, and a 4-body × 5-seed matrix, before it could be proposed as a candidate.
