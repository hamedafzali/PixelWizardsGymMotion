# F1/F2: knee and elbow on the ISB joint centres, before and after

Status: **applied in the working tree (uncommitted).** Phase 3 remains NOT PASSED.

## What changed

The rig's knee and elbow were rigging points, not anatomical centres. They now sit on the ISB centres: the midpoints of the femoral and humeral epicondyles, which are the `kneeCentre` and `elbowCentre` landmarks.

**Segment lengths** (`src/body.ts`, REFERENCE, metres). These are the plan's approved values. Each pair sums to the old total, so stature, leg length and arm length are unchanged.

| Segment | Before | After |
|---|---|---|
| thigh | 0.44 | 0.4125 |
| shin | 0.43 | 0.4575 |
| upper arm | 0.29 | 0.274 |
| forearm | 0.30 | 0.316 |

**Bone content frames** (`src/frames.ts`):
- Every limb shape, landmark and record stays byte-identical in its own bone coordinates.
- `boneFrames` now returns each limb's joint frame composed with a fixed rigid content transform: a slide along the bone, then a tilt about the proximal or distal joint. The tilt is about 1.25°.
- The transform puts the content's ISB centre on the segment axis at the new joint. The four centres are measured at the old bind, in content coordinates (`JOINT_CONTENT`):
  - knee in thigh (−0.0015, 0.4125, −0.009);
  - knee in shin (−0.0015, −0.02418, −0.01589);
  - elbow in upper arm (−0.0055, 0.274, −0.005);
  - elbow in forearm (−0.0055, −0.01601, 0.00498).
- The hand keeps the untilted forearm joint frame.
- Because `toLocal` still returns content coordinates, the skin thresholds (hem, wrist 0.225) are unchanged.

## Joint against ISB centre, at bind (left side; the right is identical)

| Body | Knee before | Knee after | Elbow before | Elbow after |
|---|---|---|---|---|
| reference | 28.97 mm | 0.10 mm | 17.64 mm | 0.10 mm |
| height 1.55 | 25.23 | 0.09 | 15.36 | 0.09 |
| height 1.95 | 31.74 | 0.11 | 19.33 | 0.11 |
| shoulders 1.2 | 28.97 | 0.10 | 17.64 | 0.10 |

The ankle (8.0 mm from `ankleCentre`) and the grip are outside F1/F2 and unchanged.

**Distal residuals.** These are on the reference body, in the distal segment's content.
- **Forearm:** 0.2 mm.
- **Shin:** 2.9 mm. The approved shin length, 0.4575, is 2.9 mm longer than the content's distance from the ISB knee to the ankle (0.4545). So at bind the tibia sits about 3 mm further from the femur than in the template.
- **Option for you:** shin 0.4545 (and thigh 0.4155, to keep the leg length) removes the residual. It needs your ruling, because it departs from the approved plan values.

**New test:** [test/joint-centres.test.mjs](../../../../test/joint-centres.test.mjs), 10 tests.
- Joint to centre ≤ 0.5 mm, on 4 bodies × 2 sides.
- Shin residual ≤ 3.0 mm and forearm residual ≤ 0.5 mm, on the reference body.
- It fails on the old build.

## Bind pose diff

- **Joints moved:** knee 27.7 mm and elbow 16.8 mm. Hip, ankle, hand and toe 0.0; shoulder 0.1 mm.
- **Landmarks:** 86 of 226 moved more than 0.5 mm.
- **Knee region, 10–13 mm:** the patella, femoral epicondyles, `kneeCentre`, adductor tubercle, tibial plateau points (tibiale laterale and mediale), fibular head, Gerdy's tubercle, tibial tuberosity and pes anserinus.
  - **Why:** the bind knee bend re-solves with the new thigh and shin lengths. The shapes did not change in their bones.
- **Mid-thigh, about 6 mm:** linea aspera and mid-thigh.
- **Elbow region, 4.7–5.6 mm:** the olecranon, epicondyles, `elbowCentre`, radiale and the radial and ulnar tuberosities.
- **Smaller moves:**
  - deltoid tuberosity and mid-acromion-radiale, 2.4–2.5 mm;
  - lesser trochanter, 2.1 mm;
  - styloids and wrist centre, 1.3–1.5 mm;
  - metacarpal heads, greater tubercle and bicipital groove, 0.6–0.7 mm.

## Contact sites

The `sites.ts` mixes that were fixed fractions of the old segments are now derived from the content joints, so each site stays at the same anatomical place.

| Site | Before | After |
|---|---|---|
| shin site | mix 0.8 | `(0.8·ankle + (BODY.shin − ankle)) / BODY.shin` |
| thigh site | mix 0.75 | `0.75·knee / BODY.thigh` |
| arm site | mix 0.7 | `0.7·elbow / BODY.upperArm` |

The knee sites stay at the joint, which is now the epicondyles.

**KNEE_FLOOR (0.06), re-checked and kept.** Tibial tuberosity skin height in the cable crunch:

| Measurement | t0 | t0.5 |
|---|---|---|
| before | 0.0416 | 0.0465 |
| after | 0.0364 | 0.0466 |

A value of 0.066 would match t0 but not t0.5.

## Device poses (`src/device.ts`)

The literal pivots and hands encoded the old joints. Each one is re-derived with the ISB offset measured on the old fit.

| Device | Before → after |
|---|---|
| leg extension and seated curl lever pivot | [0.34, 0.59, 0.44] → [0.34, 0.5815, 0.4124] |
| lying leg curl pivot | [0.32, 0.786, −0.457] → [0.32, 0.7979, −0.4306] |
| pushdown | pivot [0.22, 1.144, 0.065] → [0.22, 1.1593, 0.0602]; hands [0.22, 1.196, 0.361] → [0.22, 1.214, 0.3715] |
| cable curl | pivot [0.22, 1.158, 0.07] → [0.22, 1.1709, 0.058]; hands [0.22, 0.865, 0.132] → [0.22, 0.8619, 0.1235] |

Arm-pad devices follow automatically.

**Authored re-tunes.** The geometric re-derivation above was not enough on its own. With it, the suites showed new failures on device.test, three.test and the fitted bodies in fit.test. Each fix below is commented in the source as an authored F1/F2 re-tune, with the measurement that motivated it. No threshold or test was changed.

| Device | Before → after | What failed, and the result |
|---|---|---|
| bench press bottom | [0.4, 0.68, −0.36] → [0.4, 0.6998, −0.3628] | The deeper elbow took the shoulder to its −60° extension limit, and the upper back rolled 8.6 mm off the pad. The bottom is now 2 cm shorter along the path. |
| incline bench bottom | [0.38, 0.86, −0.25] → [0.38, 0.8786, −0.2428] | Same mechanism. |
| Smith bench bottom | y 0.69 → 0.72 | Hands-off-chest passes from 2.5 to 3.5 cm; this is the middle of that band. |
| chest press handles (lever) | z 0.021 → 0.06 | With the ISB elbow, fitted arms started outside the shoulder's range. Handles now start 6 cm in front of the seat back's plane (2.1 cm before), so fitted arms start inside it. |
| incline press handles | [0.3, 0.9, −0.1] → [0.3, 0.92, −0.0654] (lever −0.098 → −0.0634) | Fitted bodies were up to 11.9° past the shoulder limit. Handles moved 4 cm out along the back's normal; worst now 0.38°. |
| machine curl range | [0, 95] → [0, 87] | The trunk-clearance swing (`clearArm`) drifted the elbow 47 mm off the pad axis (19 mm before). Now 16 mm; the curl ends at 116°. |
| leg extension range | [14, 94] → [14, 92] | The knee reads 2.3° straighter at the same lever angle, so the old end fell short of reach. |
| seated leg curl | whole machine raised 4 cm (`liftDevice`) | The longer shin put the 1.95 m body's heel on the floor (the ankle was 85 mm up; 122 mm before). Raising the machine restores that clearance. |
| hip adductor range | [20, −9] → [19, −10] | Measured to the ISB knee centre, the thighs read 1° wider at every lever angle. |
| leg press feet (posture seed) | [0.15, 0.955, 0.382] → [0.15, 0.92, 0.36] | The fitter's local minimum depends on the seed. Every test body now fits within 1 mm, and the bottom knee is 92° (93° before). |
| preacher (arm-pad wide stand) | offset 0.12 → 0.14 | The chest pressed 55 mm into the pad (47 mm before; 50 mm allowed). |
| dip machine handles | [0.27, 0.74, −0.04] → [0.27, 0.71, 0.03] | The old top was out of reach with the back on the pad. Fitted bodies reclined to −38° and slid up to 14 cm sideways mid-return; the hand went 14.6 mm into the hip on the male 1.78 m fit. Now every test body stays on the pad (torso −12°) and symmetric. Slip 0.043 → 0.001 and jolt 2.15 → 0.08 on the male 1.78 m fit. Stable from z +0.05 to +0.08. |
| lying leg curl thigh pads | fixed at 0.728 → adjustable (nominal 0.735) | No fixed height suits every body. At 0.728–0.731 the 1.55 m body's knee sits 4–10 mm off the lever axis (test < 2 mm). From 0.734 up, the pads over-constrain the thighs, and the reference and 1.95 m bodies slide 4–9 cm sideways in the deep curl; the female 1.8 m fit's knees came within 8 cm (collide 0.022). Adjusted pads put every knee within 0.3 mm of the axis, with lateral drift ≤ 7 mm. **Caveat:** the pads settle between 3 mm below and 8 mm above nominal, and the drawn station's hip pad does not follow them. |

**Finding for review: the solver lets symmetric fits slide sideways.** The solver resists lateral pelvis drift only through its seed term, 0.02 per metre. So when a symmetric device is infeasible by a millimetre or two, the least-squares optimum buys back those millimetres with a lateral slide of several centimetres. The pre-F1/F2 build showed the same effect, smaller: 2 cm on the dip machine for the male 1.78 m fit. Both cases above are fixed by making the device feasible. A systemic guard (a symmetry term for mirror-symmetric devices) would shift the whole audit baseline. It is not part of F1/F2.

**Other solver fix:** `hipFlexion` (`src/rig.ts`) now reads a thigh folded past straight up the pelvis as > 180° rather than wrapping to −180°, matching `shoulderFlex` in audit.ts.

Largest fitted changes that remain (geometric re-derivation, before the authored re-tunes):

| Device | Change |
|---|---|
| dip machine | torso 7.8° |
| triceps machine | part tilt 5.5° |
| lying leg curl | torso 3.1° |
| cable curl | torso 2.1° |
| leg press | torso 1.0° |
| machine curl | tilt 0.8° |
| pushdown | torso 0.5° |
| preacher curl | tilt 0.4° |

Every other device changes by its thigh length only (27.5 mm).

**Leg press.** With the old seed, the fitter put the feet 7 cm higher on the plate and narrowed the stance from ±0.124 m to ±0.059 m, with the bottom knee at 80°. The re-tuned seed restores the old placement on every test body: bottom knee 92° (93° before).

## Patterns (`src/patterns.ts`)

Each changed literal is commented in the source as an authored re-tune for the ISB centres.

| Pattern | Before | After | Why |
|---|---|---|---|
| kneeling base and cable crunch pelvis | literal 0.52 and 0.06 + √(0.46² − z²) | `KNEE_FLOOR + BODY.thigh + 0.02`, and the same in the root | the old literals lifted the knee above the contact band; cable crunch balance had gone 0.099 → 0.59 |
| bench dip bottom pelvis y | 0.22 | 0.26 | shoulders 7.5° further past their limit |
| burpee squat spine | 35 | 42 | hip flexion 7.8° past its limit; raising the pelvis instead lost the floor reach (reach 0.013 and jolt 2.1) |
| burpee jump hands, forward | 0.04 | 0.06 | shoulder flexion 3.6° past its limit at mid-rise |
| rower catch | −0.18 | −0.26 | hip flexion 4.7° past its limit at the catch |
| thruster rack, forward | 0.13 | 0.15 | fitted bodies' elbows hit their 150° flexion limit before the hands came in (19 mm short on the drive); reach now ≤ 0.0069 |

## Audit, 114 exercises (`test/audit-baseline.json` re-recorded)

Recorded after the final device re-tunes (dip machine handles, lying curl pads). Before is the committed baseline at ab2d5c8.

Notice levels: joints 3°, reach 0.01, balance 0.03, slip 0.01, collide 0.005, jolt 0.6.

89 cells changed: 49 better, 40 worse. No cell crossed its notice level in either direction. The largest moves, measured as a fraction of the notice level:

| Exercise | Metric | Before | After |
|---|---|---|---|
| cable crunch | balance | 0.0988 | 0.0717 |
| bench dip | slip | 0.0468 | 0.0438 |
| bench dip | joints | 28.35 | 27.61 |
| elliptical | joints | 0.50 | 0 |
| rower | joints | 2.45 | 2.08 |
| front squat | balance | 0.0009 | 0.0076 |
| preacher curl | slip | 0.0034 | 0.0053 |
| chin-up | reach | 0.0009 | 0.0028 |
| smith squat | balance | 0.0137 | 0.0174 |
| T-bar row | jolt | 0.080 | 0.132 |
| burpee | jolt | 0.6098 | 0.6100 |

- **Already over notice before, and still over:**
  - bench dip reach, joints and slip; all three improved or held;
  - cable crunch balance, improved;
  - burpee slip, improved;
  - burpee jolt, which rose by 0.0002.
- **Every other worsened cell** stays under its notice level, the largest at a quarter of it (front squat balance).
- **The devices re-tuned here:**
  - dip machine jolt 0.0246 → 0.0218;
  - lying curl jolt 0.0695 → 0.0740;
  - incline press jolt 0.0452 → 0.0373;
  - bench jolt 0.0361 → 0.0349;
  - thruster jolt 0.385 → 0.372;
  - leg press jolt 0.0196 → 0.0186.
- **Collide and floor** are unchanged at the cell level: worst collide is 0.0001 m on the side plank, and floor is 0 everywhere.

**Upright row note:** at mid-pull, `shoulderFlex` is now NaN where it was 92.5°. That is the defined behaviour: NaN when the arm is out to the side, below 0.6 in the sagittal plane. The 16.8 mm elbow move crossed that cut-off. The audit's joint metric for the upright row is unchanged.

## Large per-frame moves, explained

These are the largest moves over 114 exercises × 4 frames:
- **Rower, about 80–96 mm:** the catch re-tune moves the pelvis 8 cm.
- **Leg press, about 93 mm:** the fitter's new foot placement.
- **Everywhere else:** a few millimetres to a few centimetres, from rotation about the new centres.

## Test suite, after F1/F2

Full suite: 1005 tests, 958 pass, 47 fail. After F15, before F1/F2: 995 tests, 949 pass, 46 fail. The 10 added tests are `test/joint-centres.test.mjs`, and all of them pass.

Against the F15 run:
- **Fixed:** varied body, "no cross-section is inverted".
- **New failures (2):** "every muscle holds its volume to 3% of its target", in the muscle-architecture and muscle-foundation suites. Both are the sartorius on the reference body, at 0.938 of its target.
- **Every other failure** is the same test as at F15. These are the muscle-layer gate failures handed to Pass 16.

Device, three, skeleton, fit and joint-centre suites: 324 of 324 pass.

## Muscle layer: what F1/F2 changed (handed to Pass 16)

The thigh packing segment runs from the hip joint to the knee joint (`segmentsOf`, `src/anatomy/muscle/pack.ts`). With the knee on the ISB centre, the reference thigh is 27.5 mm shorter (0.44 → 0.4125 m in `src/body.ts`), and the knee end sits deeper in the femoral condyles. The thigh muscles are packed into a slightly different tube, and the hip/thigh collide pass no longer settles.

Reference body, strict metrics, F15 → F1/F2:

| Metric | F15 | F1/F2 |
|---|---|---|
| Overlap pairs > 1 mm, all | 208 (sum 492.7 mm, worst 6.1) | 273 (sum 744.5 mm, worst 7.4) |
| Overlap pairs, hip and thigh | 191 (450.6 mm) | 253 (685.8 mm) |
| Overlap pairs, trunk | 6 (21.7 mm) | 12 (35.9 mm) |
| Overlap pairs, arm and shoulder | 11 (20.4 mm) | 8 (22.8 mm) |
| Strict bone depth, muscles over 0.5 mm | 23 (worst 3.4 mm) | 28 (worst 5.3 mm) |
| Non-strict bone depth | 8 (worst 3.4 mm) | 11 (worst 2.3 mm) |
| Thickness, worst row | 41.9 | 29.9 |

**Sartorius volume, cause.** In the collide pass (`src/anatomy/muscle/collide.ts`), no round now holds every volume within 2.5 %: the semimembranosus and inferior gemellus oscillate between rounds. So the pass keeps the least-overlap round over all 16. That is round 13, with the sartorius at 0.938 and a deepest overlap of 6.78 mm. Before F1/F2, the pass converged: round 16 held every volume, with a deepest overlap of 4.77 mm.

**Tried and rejected:** a shrink-only collide variant. It worsened bone depths (semimembranosus 0.5 → 3.5 mm, longissimus 2.7 mm) and re-broke the inverted cross-section. It is not in `src`.

Pass 16 takes this on: its thickness-aware collide must restore convergence and the sartorius volume without those regressions.
