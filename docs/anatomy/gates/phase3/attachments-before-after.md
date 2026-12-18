# Attachment points: before and after the strict-bone-test fix (option (a))

Status: **applied in the working tree, not committed.** This is part of the Phase 3 gate report; Phase 3 is still NOT PASSED.

## Ruling (2026-12-15, option (a))

- Apply Decision D's reviewed moves.
- Move every other point more than 0.5 mm inside the drawn bone outward along the bone's normal, to 0.1–0.5 mm outside the surface, on all 4 gate bodies.
- Handle the 3 class-2 cases with bone relief in `skeleton.ts`, and the trapezius at the inion with Decision D's projection option.
- Keep the strict 0.5 mm bone test unchanged, and remove each exception as soon as its point clears it.

## What was done

| Method | Points | How |
|---|---|---|
| Decision D move | 15 | The reviewed bone-local position from [decisionD.json](decisionD.json) (`proposedLocal`), used where it leaves every body at least 0.1 mm outside |
| Decision D-73 | 1 | The semitendinosus origin is set to the biceps femoris long head's moved point, the common head |
| Decision D projection | 2 | The trapezius at the inion, D-24 and D-25: projected out of the simplified skull along its normal |
| Outward normal | 55 | Stepped along the finite-difference gradient of the bone field at the worst body, until every body is at least 0.1 mm outside. Includes D-12, D-17 and D-26, whose Decision D position left one body less than 0.1 mm outside |
| Bone relief | 3 | No record change. Two sub-ellipsoids were added to `skeleton.ts`, sized in authored values, at placements from Gray's Anatomy (1918): the intertubercular groove of the humerus (latissimus dorsi insertion, D-31), and the impression on the greater trochanter's medial surface (superior and inferior gemelli insertions, D-58 and D-62) |

**Results:**
- After the change, no attachment point is more than 0.5 mm inside any bone on any gate body. The deepest of the 277 is the gluteus medius middle origin, point 1, at 0.4998 mm (male), and it was never listed.
- Moved points end 0.10–1.85 mm outside; the gemelli relief leaves the inferior gemellus point 2.8–3.0 mm off the bone.
- Some moves are well above the 0.1–0.5 mm target band, because the step had to clear the worst body. These are the 10 mm moves on D-61 and D-75, and the shared 8 mm D-73 move.
- All 76 entries of `ENTHESIS_EXCEPTIONS` are removed. The list, its type and its three tests are kept, so any new point more than 0.5 mm inside must be listed again.
- **Landmarks:** after the reliefs, the depths of the bicipital groove, greater and lesser tubercle, and greater and lesser trochanter landmarks are unchanged.
- **Every rewritten record was checked after compiling:** each one's bone-local point equals its target to within 0.01 mm.

Depths: positive is inside the bone, negative outside; the four values are for the reference, male 1.756 m, female 1.63 m and varied bodies. The "after" depths for the relief rows were measured on the relieved skeleton before any record changed.

## Table (all 76 former exceptions)

| Id | Point | Bone | Cause (before) | Depth before, mm (ref / male / female / varied) | Method | Depth after, mm | Move, mm | Record (before → after) |
|---|---|---|---|---|---|---|---|---|
| D-01 | deltoid.acromial.origin[0].1 | scap | landmark-within-tolerance | 0.91 / 1.25 / 2.06 / 1.45 | outward normal | -1.59 / -1.18 / -0.10 / -0.90 | 2.50 | `lm("acromion")` → `lm("acromion", [0.00238, 0, 0.00079])` |
| D-02 | supraspinatus.supraspinatus.origin[0].0 | scap | placement-shallow | 1.65 / 1.70 / 1.88 / 1.76 | outward normal | -0.61 / -0.51 / -0.11 / -0.38 | 2.27 | `lm("superiorAngle", [0.006, -0.004, 0])` → `lm("superiorAngle", [0.0077, -0.0035, -0.00141])` |
| D-03 | supraspinatus.supraspinatus.insertion[0].0 | upper | placement-deep | 4.92 / 4.70 / 4.41 / 4.48 | Decision D move (D-03) | -0.62 / -0.80 / -0.68 / -0.94 | 5.39 | `lm("greaterTubercle", [-0.006, -0.008, 0.004])` → `lm("greaterTubercle", [-0.001, -0.0099, 0.0047])` |
| D-04 | infraspinatus.infraspinatus.origin[0].2 | scap | placement-deep | 1.10 / 1.85 / 2.93 / 2.44 | outward normal | -0.60 / -0.41 / -0.47 / -0.13 | 6.13 | `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.45, [-0.012, 0, -0.006])` → `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.45, [-0.01636, -0.00409, -0.00737])` |
| D-05 | teres-minor.teres-minor.origin[0].0 | scap | placement-shallow | 1.71 / 1.75 / 1.84 / 1.85 | outward normal | -0.55 / -0.46 / -0.11 / -0.25 | 2.26 | `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.15, [0, 0, -0.006])` → `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.15, [0.00199, -0.00103, -0.00629])` |
| D-06 | teres-minor.teres-minor.origin[0].1 | scap | placement-shallow | 1.18 / 1.23 / 1.34 / 1.25 | outward normal | -0.51 / -0.41 / -0.12 / -0.34 | 1.68 | `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.6, [0, 0, -0.006])` → `btw("infraglenoidTubercle", "scapulaInferiorAngle", 0.6, [0.00143, -0.00007, -0.00689])` |
| D-07 | teres-major.teres-major.origin[0].1 | scap | placement-shallow | 0.85 / 0.90 / 1.00 / 0.92 | outward normal | -0.44 / -0.35 / -0.12 / -0.29 | 1.29 | `btw("scapulaInferiorAngle", "infraglenoidTubercle", 0.3, [0, 0, -0.006])` → `btw("scapulaInferiorAngle", "infraglenoidTubercle", 0.3, [0.00103, 0.00003, -0.00677])` |
| D-08 | teres-major.teres-major.insertion[0].0 | upper | placement-shallow | 1.24 / 1.24 / 1.25 / 1.24 | outward normal | -0.28 / -0.26 / -0.14 / -0.23 | 1.52 | `lm("bicipitalGroove", [-0.009, 0.015, -0.002])` → `lm("bicipitalGroove", [-0.00944, 0.01513, -0.00055])` |
| D-09 | subscapularis.subscapularis.origin[0].1 | scap | placement-deep | 4.52 / 4.45 / 4.15 / 4.41 | Decision D move (D-09) | -0.49 / -0.51 / -0.34 / -0.30 | 5.99 | `lm("scapulaInferiorAngle", [0.004, 0.01, 0.01])` → `lm("scapulaInferiorAngle", [0.0021, 0.0049, 0.0125])` |
| D-10 | subscapularis.subscapularis.origin[0].3 | scap | placement-shallow | 1.91 / 1.92 / 1.87 / 1.91 | outward normal | -0.37 / -0.31 / -0.11 / -0.24 | 2.27 | `pt(0.13, 0.47, -0.05)` → `pt(0.12812, 0.46952, -0.04882)` |
| D-11 | pectoralis-major.sternocostal.origin[0].2 | torso | placement-shallow | 0.18 / -0.25 / 0.43 / 0.85 | outward normal | -0.61 / -0.82 / -0.36 / -0.13 | 1.21 | `pt(0.0033, 0.3226, 0.089)` → `pt(0.00365, 0.3227, 0.09015)` |
| D-12 | pectoralis-major.sternocostal.origin[1].0 | torso | placement-deep | 1.95 / 1.89 / 1.94 / 2.15 | outward (D-12 left < 0.1 mm) | -0.53 / -0.59 / -0.30 / -0.11 | 2.58 | `pt(0.0567, 0.4499, 0.0464)` → `pt(0.05674, 0.45237, 0.04715)` |
| D-13 | pectoralis-major.sternocostal.origin[1].1 | torso | placement-deep | 4.00 / 3.96 / 3.75 / 3.92 | Decision D move (D-13) | -0.47 / -0.47 / -0.35 / -0.35 | 5.49 | `pt(0.068, 0.4114, 0.0502)` → `pt(0.064, 0.4143, 0.0478)` |
| D-14 | pectoralis-major.abdominal.origin[0].0 | torso | placement-shallow | 1.35 / 1.31 / 1.28 / 1.44 | outward normal | -0.34 / -0.38 / -0.26 / -0.14 | 1.73 | `pt(0.03, 0.31, 0.09)` → `pt(0.02993, 0.30863, 0.09105)` |
| D-15 | pectoralis-major.abdominal.origin[0].1 | torso | placement-deep | 2.84 / 2.82 / 2.72 / 2.80 | Decision D move (D-15) | -0.49 / -0.47 / -0.33 / -0.42 | 3.63 | `pt(0.1026, 0.285, 0.0662)` → `pt(0.1029, 0.2846, 0.0698)` |
| D-16 | pectoralis-minor.pectoralis-minor.insertion[0].0 | scap | placement-shallow | 1.09 / 1.13 / 1.18 / 1.14 | outward normal | -0.41 / -0.33 / -0.12 / -0.27 | 1.50 | `lm("coracoid", [-0.006, 0.002, -0.004])` → `lm("coracoid", [-0.00733, 0.00226, -0.00335])` |
| D-17 | subclavius.subclavius.origin[0].0 | torso | placement-deep | 2.02 / 1.95 / 2.10 / 2.35 | outward (D-17 left < 0.1 mm) | -0.46 / -0.49 / -0.17 / -0.12 | 4.31 | `pt(0.0297, 0.4871, 0.0488)` → `pt(0.02984, 0.48526, 0.0527)` |
| D-18 | subclavius.subclavius.insertion[0].1 | scap | placement-shallow | 1.05 / 1.07 / 1.30 / 1.26 | outward normal | -0.55 / -0.51 / -0.13 / -0.23 | 1.60 | `lm("clavicleMid", [0.02, -0.01, -0.008])` → `lm("clavicleMid", [0.02064, -0.01106, -0.00698])` |
| D-19 | serratus-anterior.superior.insertion[0].0 | scap | placement-shallow | 1.02 / 1.02 / 1.15 / 1.13 | outward normal | -0.37 / -0.35 / -0.12 / -0.18 | 1.48 | `lm("superiorAngle", [0.004, -0.004, 0.008])` → `lm("superiorAngle", [0.00395, -0.00331, 0.0093])` |
| D-20 | serratus-anterior.intermediate.insertion[0].0 | scap | placement-shallow | 1.09 / 1.12 / 1.29 / 1.23 | outward normal | -0.50 / -0.44 / -0.12 / -0.29 | 1.86 | `lm("superiorAngle", [0.004, -0.012, 0.008])` → `lm("superiorAngle", [0.00302, -0.01258, 0.00947])` |
| D-21 | serratus-anterior.intermediate.insertion[0].1 | scap | placement-deep | 2.31 / 2.32 / 2.25 / 2.30 | Decision D move (D-21) | -0.46 / -0.37 / -0.12 / -0.30 | 2.88 | `lm("scapularSpineRoot", [0.006, -0.02, 0.008])` → `lm("scapularSpineRoot", [0.0087, -0.0201, 0.007])` |
| D-22 | serratus-anterior.inferior.insertion[0].0 | scap | placement-deep | 2.65 / 2.64 / 2.63 / 2.73 | Decision D move (D-22) | -0.51 / -0.47 / -0.15 / -0.20 | 3.44 | `lm("scapulaInferiorAngle", [0.004, 0.006, 0.008])` → `lm("scapulaInferiorAngle", [0.0059, 0.0034, 0.0092])` |
| D-23 | serratus-anterior.inferior.insertion[0].1 | scap | placement-deep | 2.55 / 2.52 / 2.35 / 2.47 | Decision D move (D-23) | -0.49 / -0.45 / -0.34 / -0.42 | 5.86 | `btw("scapulaInferiorAngle", "scapularSpineRoot", 0.35, [0.004, 0, 0.008])` → `btw("scapulaInferiorAngle", "scapularSpineRoot", 0.35, [0.00799, -0.00415, 0.00691])` |
| D-24 | trapezius.descending.origin[0].0 | head | landmark-beyond-tolerance | 5.37 / 5.40 / 5.52 / 5.43 | Decision D projection (inion) | -0.81 / -0.70 / -0.13 / -0.54 | 6.44 | `lm("inion")` → `lm("inion", [0, -0.00061, -0.00641])` |
| D-25 | trapezius.descending.origin[0].1 | head | landmark-beyond-tolerance | 7.57 / 7.56 / 7.54 / 7.55 | Decision D projection (inion) | -0.81 / -0.70 / -0.13 / -0.54 | 8.74 | `lm("inion", [0.025, -0.002, 0.008])` → `lm("inion", [0.02854, -0.00295, 0.00007])` |
| D-26 | trapezius.descending.origin[1].0 | neck | placement-deep | 4.59 / 4.66 / 4.70 / 5.58 | outward (D-26 left < 0.1 mm) | -1.52 / -1.36 / -0.96 / -0.11 | 7.09 | `pt(0, 0.15, -0.045)` → `pt(0, 0.14334, -0.04745)` |
| D-27 | trapezius.transverse.insertion[0].0 | scap | landmark-within-tolerance | 0.58 / 0.52 / 0.62 / 0.84 | outward normal | -0.48 / -0.54 / -0.35 / -0.14 | 1.06 | `lm("acromion", [-0.012, 0.004, -0.008])` → `lm("acromion", [-0.01191, 0.00504, -0.00818])` |
| D-28 | trapezius.transverse.insertion[0].1 | scap | placement-shallow | 0.88 / 0.87 / 0.93 / 1.03 | outward normal | -0.37 / -0.37 / -0.18 / -0.14 | 1.26 | `pt(0.14, 0.494, -0.093)` → `pt(0.13925, 0.49479, -0.09237)` |
| D-29 | latissimus-dorsi.latissimus-dorsi.origin[1].0 | lumbar | placement-shallow | 0.39 / 0.34 / 0.39 / 0.55 | outward normal | -0.31 / -0.35 / -0.25 / -0.11 | 0.70 | `pt(0, 0.2, -0.097)` → `pt(0, 0.20036, -0.0976)` |
| D-30 | latissimus-dorsi.latissimus-dorsi.origin[1].2 | lumbar | placement-shallow | -0.02 / -0.20 / 0.08 / 0.66 | outward normal | -0.90 / -1.08 / -0.71 / -0.13 | 0.89 | `pt(0, 0.079, -0.0811)` → `pt(0, 0.07812, -0.08105)` |
| D-31 | latissimus-dorsi.latissimus-dorsi.insertion[0].0 | upper | placement-deep | 2.72 / 2.70 / 2.61 / 2.67 | bone relief (skeleton.ts) | -0.75 / -0.56 / -0.52 / -0.39 | 0.00 | unchanged |
| D-32 | rhomboids.major.insertion[0].1 | scap | placement-shallow | 0.80 / 0.85 / 1.03 / 0.91 | outward normal | -0.51 / -0.42 / -0.13 / -0.33 | 1.31 | `lm("scapulaInferiorAngle", [-0.004, 0.004, 0])` → `lm("scapulaInferiorAngle", [-0.00484, 0.00376, -0.00097])` |
| D-33 | levator-scapulae.levator-scapulae.origin[0].0 | neck | placement-shallow | -0.20 / -0.09 / 0.33 / 0.58 | outward normal | -0.93 / -0.80 / -0.33 / -0.11 | 1.02 | `pt(0.025, 0.15, -0.02)` → `pt(0.02566, 0.14927, -0.02029)` |
| D-34 | levator-scapulae.levator-scapulae.origin[0].1 | neck | placement-shallow | 1.59 / 1.57 / 1.45 / 1.57 | outward normal | -0.23 / -0.22 / -0.16 / -0.12 | 1.86 | `pt(0.025, 0.1, -0.025)` → `pt(0.02521, 0.10131, -0.0237)` |
| D-35 | erector-spinae.longissimus.origin[1].0 | lumbar | placement-shallow | 0.64 / 0.63 / 0.59 / 0.65 | outward normal | -0.16 / -0.17 / -0.14 / -0.12 | 0.80 | `pt(0.03, 0.2, -0.067)` → `pt(0.02984, 0.2003, -0.06773)` |
| D-36 | erector-spinae.spinalis.origin[0].0 | lumbar | placement-shallow | 0.39 / 0.34 / 0.39 / 0.55 | outward normal | -0.31 / -0.35 / -0.25 / -0.11 | 0.70 | `pt(0, 0.2, -0.097)` → `pt(0, 0.20036, -0.0976)` |
| D-37 | multifidus.lumbar.origin[1].1 | lumbar | placement-shallow | 0.90 / 0.89 / 0.95 / 0.97 | outward normal | -0.28 / -0.28 / -0.12 / -0.16 | 2.47 | `pt(0.02, 0.2, -0.065)` → `pt(0.02099, 0.20111, -0.06697)` |
| D-38 | multifidus.lumbar.insertion[0].1 | lumbar | placement-shallow | 0.39 / 0.34 / 0.39 / 0.55 | outward normal | -0.31 / -0.35 / -0.25 / -0.11 | 0.70 | `pt(0, 0.2, -0.097)` → `pt(0, 0.20036, -0.0976)` |
| D-39 | biceps-brachii.long-head.origin[0].0 | scap | landmark-within-tolerance | 0.01 / -0.26 / 0.20 / 1.09 | outward normal | -1.25 / -1.48 / -0.85 / -0.14 | 1.31 | `lm("supraglenoidTubercle")` → `lm("supraglenoidTubercle", [0.00051, 0.00119, 0.00021])` |
| D-40 | biceps-brachii.long-head.insertion[0].0 | fore | placement-shallow | 1.87 / 1.84 / 1.71 / 1.81 | outward normal | -0.15 / -0.15 / -0.14 / -0.15 | 2.02 | `lm("radialTuberosity", [0, 0.004, -0.002])` → `lm("radialTuberosity", [-0.00132, 0.00392, -0.00047])` |
| D-41 | triceps-brachii.lateral-head.origin[0].0 | upper | placement-deep | 2.63 / 2.57 / 2.44 / 2.52 | Decision D move (D-41) | -0.53 / -0.55 / -0.46 / -0.55 | 3.17 | `pt(0.006, 0.03, -0.012)` → `pt(0.0063, 0.0306, -0.0151)` |
| D-42 | triceps-brachii.medial-head.origin[0].3 | upper | placement-deep | 2.12 / 2.08 / 2.02 / 2.04 | Decision D move (D-42) | -0.48 / -0.49 / -0.36 / -0.48 | 2.77 | `pt(-0.025, 0.24, -0.008)` → `pt(-0.0267, 0.2394, -0.0101)` |
| D-43 | gluteus-maximus.superior.origin[0].1 | pelvis | landmark-within-tolerance | 0.58 / 0.59 / 0.52 / 0.56 | outward normal | -0.15 / -0.14 / -0.15 / -0.15 | 0.74 | `lm("psis", [0.006, 0.006, 0])` → `lm("psis", [0.00616, 0.00599, -0.00072])` |
| D-44 | gluteus-maximus.middle.origin[0].1 | pelvis | placement-shallow | 0.69 / 0.79 / 0.59 / 0.65 | outward normal | -0.26 / -0.14 / -0.27 / -0.26 | 1.00 | `pt(0.02, 0.03, -0.078)` → `pt(0.02023, 0.03045, -0.07886)` |
| D-45 | gluteus-medius.anterior.origin[0].2 | pelvis | placement-shallow | 0.64 / 0.70 / 0.48 / 0.58 | outward normal | -0.21 / -0.13 / -0.32 / -0.26 | 0.85 | `pt(0.137, 0.07, 0.02)` → `pt(0.13779, 0.06969, 0.01993)` |
| D-46 | gluteus-medius.middle.origin[0].0 | pelvis | placement-deep | 4.91 / 4.89 / 4.57 / 4.78 | Decision D move (D-46) | -0.48 / -0.32 / -0.53 / -0.50 | 5.94 | `lm("iliacCrest", [0, -0.01, 0])` → `lm("iliacCrest", [0.0056, -0.009, -0.0017])` |
| D-47 | gluteus-minimus.anterior.origin[0].0 | pelvis | placement-shallow | 0.62 / 0.67 / 0.48 / 0.56 | outward normal | -0.20 / -0.13 / -0.30 / -0.24 | 0.82 | `pt(0.124, 0.04, 0.02)` → `pt(0.12472, 0.03962, 0.0199)` |
| D-48 | gluteus-minimus.anterior.origin[0].1 | pelvis | placement-shallow | 0.84 / 0.96 / 0.56 / 0.73 | outward normal | -0.29 / -0.13 / -0.50 / -0.37 | 1.11 | `pt(0.111, 0.01, 0.02)` → `pt(0.112, 0.00952, 0.01998)` |
| D-49 | gluteus-minimus.middle.origin[0].0 | pelvis | placement-shallow | 0.67 / 0.70 / 0.56 / 0.62 | outward normal | -0.18 / -0.13 / -0.24 / -0.20 | 0.85 | `pt(0.115, 0.04, -0.02)` → `pt(0.11572, 0.03965, -0.02027)` |
| D-50 | gluteus-minimus.middle.insertion[0].0 | thigh | placement-shallow | 1.26 / 1.12 / 0.97 / 0.85 | outward normal | -0.11 / -0.23 / -0.29 / -0.49 | 1.36 | `lm("greaterTrochanter", [-0.01, -0.006, 0.014])` → `lm("greaterTrochanter", [-0.00928, -0.00651, 0.01504])` |
| D-51 | gluteus-minimus.posterior.origin[0].0 | pelvis | placement-shallow | 0.59 / 0.61 / 0.50 / 0.55 | outward normal | -0.17 / -0.14 / -0.21 / -0.19 | 0.76 | `pt(0.092, 0.04, -0.06)` → `pt(0.09257, 0.03971, -0.06042)` |
| D-52 | gluteus-minimus.posterior.origin[0].1 | pelvis | placement-shallow | 0.52 / 0.62 / 0.32 / 0.44 | outward normal | -0.25 / -0.13 / -0.40 / -0.31 | 0.77 | `pt(0.08, 0.01, -0.06)` → `pt(0.08063, 0.00976, -0.06038)` |
| D-53 | gluteus-minimus.posterior.insertion[0].0 | thigh | placement-deep | 2.75 / 2.59 / 2.33 / 2.27 | Decision D move (D-53) | -0.49 / -0.62 / -0.66 / -0.89 | 3.22 | `lm("greaterTrochanter", [-0.01, -0.006, 0.012])` → `lm("greaterTrochanter", [-0.0081, -0.0072, 0.0143])` |
| D-54 | tensor-fasciae-latae.tensor-fasciae-latae.origin[0].0 | pelvis | landmark-within-tolerance | 1.07 / 1.20 / 0.92 / 1.01 | outward normal | -0.32 / -0.15 / -0.38 / -0.34 | 1.40 | `lm("asis", [0.004, 0, -0.004])` → `lm("asis", [0.00527, 0.0001, -0.00341])` |
| D-55 | tensor-fasciae-latae.tensor-fasciae-latae.origin[0].1 | pelvis | landmark-within-tolerance | 4.07 / 4.05 / 3.69 / 3.92 | outward normal | -0.25 / -0.15 / -0.39 / -0.31 | 4.32 | `btw("asis", "iliacCrest", 0.3, [0.004, 0, 0])` → `btw("asis", "iliacCrest", 0.3, [0.00798, -0.00167, 0.00006])` |
| D-56 | piriformis.piriformis.origin[0].1 | pelvis | placement-shallow | 0.57 / 0.73 / 0.61 / 0.59 | outward normal | -0.28 / -0.11 / -0.16 / -0.23 | 1.02 | `pt(0.02, 0, -0.073)` → `pt(0.02034, -0.0004, -0.07212)` |
| D-57 | piriformis.piriformis.insertion[0].0 | thigh | placement-deep | 5.39 / 4.96 / 4.41 / 4.15 | Decision D move (D-57) | -0.68 / -1.07 / -1.21 / -1.85 | 5.87 | `lm("greaterTrochanter", [-0.012, -0.012, -0.004])` → `lm("greaterTrochanter", [-0.0085, -0.0164, -0.0057])` |
| D-58 | short-rotators.superior-gemellus.insertion[0].0 | thigh | placement-deep | 7.28 / 7.07 / 6.50 / 6.69 | bone relief (skeleton.ts) | -0.64 / -0.60 / -0.54 / -0.53 | 0.00 | unchanged |
| D-59 | short-rotators.obturator-internus.origin[0].0 | pelvis | placement-deep | 3.15 / 3.10 / 2.88 / 3.04 | Decision D move (D-59) | -0.54 / -0.48 / -0.57 / -0.55 | 4.00 | `pt(0.05, -0.03, 0.011)` → `pt(0.0466, -0.0319, 0.0101)` |
| D-60 | short-rotators.obturator-internus.origin[0].2 | pelvis | placement-shallow | 1.75 / 1.79 / 1.59 / 1.69 | outward normal | -0.24 / -0.14 / -0.24 / -0.24 | 2.25 | `pt(0.06, -0.07, -0.01)` → `pt(0.05818, -0.06896, -0.01083)` |
| D-61 | short-rotators.inferior-gemellus.origin[0].0 | pelvis | placement-deep | 7.43 / 7.37 / 6.92 / 7.23 | Decision D move (D-61) | -0.48 / -0.34 / -0.40 / -0.45 | 10.12 | `lm("ischialTuberosity", [0, 0.02, 0.005])` → `lm("ischialTuberosity", [-0.005, 0.0271, 0.0102])` |
| D-62 | short-rotators.inferior-gemellus.insertion[0].0 | thigh | placement-deep | 6.15 / 5.99 / 5.52 / 5.72 | bone relief (skeleton.ts) | -3.04 / -3.00 / -2.78 / -2.93 | 0.00 | unchanged |
| D-63 | short-rotators.quadratus-femoris.origin[0].0 | pelvis | landmark-within-tolerance | 2.05 / 2.09 / 1.85 / 1.97 | outward normal | -0.19 / -0.11 / -0.20 / -0.19 | 2.24 | `lm("ischialTuberosity", [0.012, 0.01, 0.01])` → `lm("ischialTuberosity", [0.01317, 0.00913, 0.0117])` |
| D-64 | short-rotators.quadratus-femoris.insertion[0].0 | thigh | placement-shallow | 1.93 / 1.86 / 1.85 / 1.73 | outward normal | -0.24 / -0.28 / -0.14 / -0.38 | 2.39 | `pt(0.045, 0.035, -0.024)` → `pt(0.04439, 0.03578, -0.02617)` |
| D-65 | vastus-intermedius.vastus-intermedius.origin[0].0 | thigh | placement-shallow | 1.37 / 1.35 / 1.25 / 1.32 | outward normal | -0.15 / -0.15 / -0.14 / -0.16 | 1.52 | `pt(0.041, 0.08, 0.012)` → `pt(0.04102, 0.07982, 0.01351)` |
| D-66 | vastus-intermedius.vastus-intermedius.origin[0].2 | thigh | placement-shallow | 1.13 / 1.12 / 1.05 / 1.10 | outward normal | -0.15 / -0.15 / -0.12 / -0.14 | 1.28 | `pt(0.03, 0.28, 0.006)` → `pt(0.03128, 0.28008, 0.006)` |
| D-67 | sartorius.sartorius.origin[0].0 | pelvis | landmark-within-tolerance | 0.70 / 0.73 / 0.73 / 0.71 | outward normal | -0.24 / -0.19 / -0.14 / -0.20 | 0.95 | `lm("asis", [0, -0.004, 0])` → `lm("asis", [0.00037, -0.00432, 0.00082])` |
| D-68 | sartorius.sartorius.insertion[0].0 | shin | placement-shallow | 0.65 / 0.76 / 0.99 / 0.73 | outward normal | -0.56 / -0.43 / -0.11 / -0.44 | 1.33 | `lm("pesAnserinus", [0, -0.006, 0])` → `lm("pesAnserinus", [-0.00099, -0.00585, 0.00088])` |
| D-69 | adductor-magnus.adductor.origin[0].2 | pelvis | landmark-within-tolerance | 4.47 / 4.44 / 4.06 / 4.31 | outward normal | -0.20 / -0.12 / -0.31 / -0.25 | 4.62 | `lm("ischialTuberosity", [-0.006, 0.004, 0.02])` → `lm("ischialTuberosity", [-0.00245, 0.00338, 0.02289])` |
| D-70 | adductor-magnus.ischiocondylar.origin[0].0 | pelvis | landmark-within-tolerance | 1.53 / 1.52 / 1.41 / 1.48 | outward normal | -0.13 / -0.11 / -0.10 / -0.12 | 1.68 | `lm("ischialTuberosity", [0, -0.004, 0])` → `lm("ischialTuberosity", [-0.00043, -0.00537, -0.00087])` |
| D-71 | pectineus.pectineus.origin[0].0 | pelvis | placement-shallow | 0.54 / 0.55 / 0.48 / 0.52 | outward normal | -0.15 / -0.14 / -0.16 / -0.16 | 0.70 | `lm("pubicTubercle", [0.004, 0.006, -0.006])` → `lm("pubicTubercle", [0.00421, 0.00653, -0.0056])` |
| D-72 | biceps-femoris.long-head.origin[0].0 | pelvis | landmark-within-tolerance | 4.71 / 4.70 / 4.37 / 4.57 | outward normal | -0.21 / -0.15 / -0.13 / -0.18 | 5.65 | `lm("ischialTuberosity", [0.004, 0.006, -0.004])` → `lm("ischialTuberosity", [0.00616, 0.00218, -0.00756])` |
| D-73 | semitendinosus.semitendinosus.origin[0].0 | pelvis | placement-deep | 5.44 / 5.38 / 5.03 / 5.27 | Decision D-73: common head with biceps LH | -0.21 / -0.15 / -0.13 / -0.18 | 8.08 | `lm("ischialTuberosity", [0, 0.006, -0.004])` → `lm("ischialTuberosity", [0.00616, 0.00218, -0.00756])` |
| D-74 | semitendinosus.semitendinosus.insertion[0].0 | shin | placement-shallow | 1.27 / 1.43 / 1.50 / 1.22 | outward normal | -0.50 / -0.31 / -0.10 / -0.49 | 1.90 | `lm("pesAnserinus", [0, 0.006, -0.004])` → `lm("pesAnserinus", [-0.00162, 0.00631, -0.00306])` |
| D-75 | semimembranosus.semimembranosus.origin[0].0 | pelvis | placement-deep | 7.20 / 7.20 / 6.64 / 6.98 | Decision D move (D-75) | -0.48 / -0.30 / -0.50 / -0.49 | 9.80 | `lm("ischialTuberosity", [0.006, 0.012, 0])` → `lm("ischialTuberosity", [0.0135, 0.0093, -0.0057])` |
| D-76 | semimembranosus.semimembranosus.insertion[0].0 | shin | placement-shallow | 0.49 / 0.68 / 0.73 / 0.42 | outward normal | -0.47 / -0.26 / -0.13 / -0.51 | 1.13 | `pt(-0.03, 0.025, -0.022)` → `pt(-0.03062, 0.02562, -0.02271)` |

## Addendum: after F1/F2 (one point)

With F1/F2, the shoulder moves 0.1 mm at bind, and the drawn clavicle moves with it. That took one point over the 0.5 mm line that it had previously cleared by 0.02 mm. It was moved with the same outward-normal method under the same ruling. After the move, a re-measure of all 277 points on the 4 gate bodies finds none more than 0.5 mm inside.

| Point | Bone | Depth before F1/F2, mm | Depth after F1/F2, mm | Method | Depth after move, mm | Move, mm | Record (before → after) |
|---|---|---|---|---|---|---|---|
| pectoralis-major.clavicular.origin[0].0 | scap | 0.48 / 0.19 / 0.15 / 0.39 | 0.54 / 0.24 / 0.19 / 0.44 | outward normal | -0.14 / -0.42 / -0.39 / -0.17 | 0.69 | `pt(0.035, 0.5, 0.052)` → `pt(0.03484, 0.50053, 0.0524)` |

## Round 5 (2026-12-17): cervicale moved; teres major not moved

Ruling: move the teres major, trapezius and rhomboid minor points that put mesh in bone to 0.1–0.5 mm outside, as authored data. The strict 0.5 mm test is unchanged.

Depths are in mm: positive is inside the bone, negative is outside. The four values are for the reference, male 1.756 m, female 1.63 m and varied bodies.

| Point | Bone | Cause | Depth before | Method | Depth after | Move, mm | Record (before → after) |
|---|---|---|---|---|---|---|---|
| trapezius.descending.origin[1].2 | neck (C7) | mesh end node is this point | 0.50 / 0.49 / 0.46 / 0.48 | outward normal | -0.15 / -0.15 / -0.14 / -0.14 | 0.65 | `lm("cervicale")` → `lm("cervicale", [0, 0, -0.00065])` |
| rhomboids.minor.origin[0].0 | neck (C7) | same point | 0.50 / 0.49 / 0.46 / 0.48 | outward normal | -0.15 / -0.15 / -0.14 / -0.14 | 0.65 | same |

**Mesh-vertex depth, as measured by the subagent with both moves applied:**
- trapezius: 0.51 / 0.50 / 0.47 / 0.49 → 0.05 / 0.04 / 0.05 / 0.19.
- rhomboid minor: 0.50 / 0.49 / 0.46 / 0.48 → 0.02 / 0.00 / 0.05 / 0.03.

**Teres major: not moved.**
- No attachment point causes the defect. All 5 points are already outside the bone or less than 0.4 mm inside.
- The deep vertices are interior nodes at stations 3–4, 5–24 mm from any point. Their depth responds erratically to the origin points: moving origin[0].2 by 5.5 mm gives 1.54 mm, by 7.5 mm gives 1.84 mm on its own, and by 10 mm gives 0.36 mm but breaks the 8 mm attachment test.
- The only combination that clears all 4 bodies is 7.5 mm plus 1 mm. That is far outside the 0.1–0.5 mm band and fitted to an erratic response, so it was rejected.
- This is a builder defect: the pinned interior nodes settle into the scapula. It goes to the builder redesign.

**Verification, cervicale move only:**
- Suite: 1013 tests, 42 failures, identical to the baseline (none new, none fixed).
- ev.mjs (pairs / sum / worst): ref 44 / 123.3 / 6.87; male 34 / 74.5 / 6.54 (was 4.62); female 38 / 96.7 / 4.99; varied 39 / 92.4 / 5.42.
- No inversions, and volumes are within tolerance.
- The male worst rose at erector spinae iliocostalis × longissimus. Neither moved muscle touches that pair; it is the solver's known order sensitivity.
