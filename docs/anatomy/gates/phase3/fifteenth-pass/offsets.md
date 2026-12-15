# §4 Bone-surface offsets, and the record-depth limitation (prototype, nothing adopted)

Status: **prototype only, with no universal value.** The simplified bones, the Phase 2 data and the attachment records are unchanged.

## Rationale for an offset, and its limits

- **Anatomical:** a muscle attaches at the bone surface, through periosteum and enthesis. Its deep face lies *on* the bone, not inside it. The project's sources give no thickness for this layer, so any offset is **authored**.
- **Geometric:** a straight chord between two points on a convex bone of radius R, spaced s apart, dips below the surface by its sagitta, s²/8R.
  - With the prototype's 2 mm row step, that is 0.05 mm at R = 10 mm and 0.025 mm at R = 20 mm.
  - So an offset only has to be a few hundredths of a millimetre to cover chord sagitta.
  - Anything larger fixes no chord. It only lifts the row off the bone.
- **What an offset cannot do:** the record points are pins. They stay on the record, 0.000 mm on every run, as the attachment check requires. A record point that lies *inside* the simplified bone keeps its node inside, whatever the offset.

## Measured separately: offset from the bone surface, offset from the record

The candidates are 0 (`rows25`), 0.3 mm (`rows25o3`) and 0.6 mm (`rows25o6`). They apply to the densified row points only, never to the record pins. All three use the same bodies, seeds and builder (25 paths, bone-following rows).

| Muscle | Offset | Bone mm, median / p90 / max | Pin off record mm | Attach reach mm | Overlap mm p90 / max | Folds (stations) | |vol−1| % max | selfX median |
|---|---|---|---|---|---|---|---|---|
| trapezius | 0 | 7.55 / 7.57 / 7.57 | 0.000 | 0.000 | 1.27 / 1.91 | 33 | 0.04 | 823 |
| | 0.3 | 7.55 / 7.57 / 7.57 | 0.000 | 0.000 | 1.16 / 1.69 | 33 | 0.10 | 846 |
| | 0.6 | 7.55 / 7.57 / 7.57 | 0.000 | 0.000 | 1.19 / 1.95 | 33 | 0.04 | 864 |
| latissimus | 0 | 12.81 / 13.20 / 13.51 | 0.000 | 0.051 | 1.82 / 3.01 | 9 | 0.02 | 306 |
| | 0.3 | 11.57 / 12.14 / 12.55 | 0.000 | 0.050 | 2.05 / 2.68 | 9 | 0.03 | 106 |
| | 0.6 | 10.80 / 11.60 / 11.70 | 0.000 | 0.051 | 1.81 / 2.49 | 9 | 0.02 | 133 |
| gluteus maximus | 0 | 9.43 / 10.71 / 11.02 | 0.000 | 327.8 (pre-existing) | 1.66 / 1.79 | 20 | 0.08 | 460 |
| | 0.3 | 9.48 / 10.03 / 10.87 | 0.000 | 327.9 | 1.61 / **5.01** | 20 | 0.23 | 499 |
| | 0.6 | 9.61 / 10.13 / 10.65 | 0.000 | 327.9 | 1.26 / 3.37 | 20 | **2.18** | 526 |

Whole body, against base, with a noise floor of about 40 / 40:

| Offset | New fails | Fixed fails |
|---|---|---|
| 0 | 131 | 78 |
| 0.3 | 124 | 60 |
| 0.6 | 98 | 86 |

Body worst overlap reaches 11.96 mm with 0.3, against 8.27 mm with 0. Up to 2 muscles go off volume with 0.3 and 0.6.

Continuity is unchanged in all three. The gluteus maximus fails continuity on 20/20 runs with 25 paths, offset or not; see [rows-and-caps.md](rows-and-caps.md).

**Findings:**
1. The trapezius bone result doesn't move at all. Its worst point is the record point inside the skull shape (below).
2. The latissimus and the gluteus maximus never come within 5 mm of their records' depths, so their bone failures don't come from attachment geometry. The offset slightly reduces the latissimus figure, but it stays worse than base (8.94 mm).
3. The offsets add overlap and volume outliers.
4. **No offset is proposed.**

## Do the simplified bones cause the conflict? Yes, for these record points

On at least one body, **38 record points** lie more than 1.5 mm inside the simplified bone of their own record. 76 lie more than 0.5 mm inside. Those depths are measured on the unchanged Phase 2 template points against the unchanged simplified bones.

A node pinned to such a point can't satisfy both checks at once:

- the attachment check (reach within 1 mm);
- the bone check (no more than 0.5 mm inside bone).

This is **a limitation of the simplified bone geometry, documented rather than worked around.** No record is moved, no bone is changed, and no threshold is loosened. Where a muscle's worst bone point equals its record depth (trapezius, pectoralis major and others), its bone failure is this limitation and nothing else.

| Muscle | Record point | Bone | Kind | ref mm | male mm | female mm | varied mm |
|---|---|---|---|---|---|---|---|
| deltoid | acromial.origin[0].1 | scap | tendon | -0.91 | -1.25 | -2.06 | -1.45 |
| supraspinatus | supraspinatus.origin[0].0 | scap | fleshy | -1.65 | -1.7 | -1.88 | -1.76 |
| supraspinatus | supraspinatus.insertion[0].0 | upper | tendon | -4.92 | -4.7 | -4.41 | -4.48 |
| infraspinatus | infraspinatus.origin[0].2 | scap | fleshy | -1.1 | -1.85 | -2.93 | -2.44 |
| teres-minor | teres-minor.origin[0].0 | scap | fleshy | -1.71 | -1.75 | -1.84 | -1.85 |
| subscapularis | subscapularis.origin[0].1 | scap | fleshy | -4.52 | -4.45 | -4.15 | -4.41 |
| subscapularis | subscapularis.origin[0].3 | scap | fleshy | -1.91 | -1.92 | -1.87 | -1.91 |
| pectoralis-major | sternocostal.origin[1].0 | torso | fleshy | -1.95 | -1.89 | -1.94 | -2.15 |
| pectoralis-major | sternocostal.origin[1].1 | torso | fleshy | -4 | -3.96 | -3.75 | -3.92 |
| pectoralis-major | abdominal.origin[0].1 | torso | aponeurosis | -2.84 | -2.82 | -2.72 | -2.8 |
| subclavius | subclavius.origin[0].0 | torso | tendon | -2.02 | -1.95 | -2.1 | -2.35 |
| serratus-anterior | intermediate.insertion[0].1 | scap | fleshy | -2.31 | -2.32 | -2.25 | -2.3 |
| serratus-anterior | inferior.insertion[0].0 | scap | fleshy | -2.65 | -2.64 | -2.63 | -2.73 |
| serratus-anterior | inferior.insertion[0].1 | scap | fleshy | -2.55 | -2.52 | -2.35 | -2.47 |
| trapezius | descending.origin[0].0 | head | fleshy | -5.37 | -5.4 | -5.52 | -5.43 |
| trapezius | descending.origin[0].1 | head | fleshy | -7.57 | -7.56 | -7.54 | -7.55 |
| trapezius | descending.origin[1].0 | neck | aponeurosis | -4.59 | -4.66 | -4.7 | -5.58 |
| latissimus-dorsi | latissimus-dorsi.insertion[0].0 | upper | tendon | -2.72 | -2.7 | -2.61 | -2.67 |
| levator-scapulae | levator-scapulae.origin[0].1 | neck | tendon | -1.59 | -1.57 | -1.45 | -1.57 |
| biceps-brachii | long-head.insertion[0].0 | fore | tendon | -1.87 | -1.84 | -1.71 | -1.81 |
| triceps-brachii | lateral-head.origin[0].0 | upper | fleshy | -2.63 | -2.57 | -2.44 | -2.52 |
| triceps-brachii | medial-head.origin[0].3 | upper | fleshy | -2.12 | -2.08 | -2.02 | -2.04 |
| gluteus-medius | middle.origin[0].0 | pelvis | fleshy | -4.91 | -4.89 | -4.57 | -4.78 |
| gluteus-minimus | posterior.insertion[0].0 | thigh | tendon | -2.75 | -2.59 | -2.33 | -2.27 |
| tensor-fasciae-latae | tensor-fasciae-latae.origin[0].1 | pelvis | tendon | -4.07 | -4.05 | -3.69 | -3.92 |
| piriformis | piriformis.insertion[0].0 | thigh | tendon | -5.39 | -4.96 | -4.41 | -4.15 |
| short-rotators | superior-gemellus.insertion[0].0 | thigh | tendon | -7.28 | -7.07 | -6.5 | -6.69 |
| short-rotators | obturator-internus.origin[0].0 | pelvis | fleshy | -3.15 | -3.1 | -2.88 | -3.04 |
| short-rotators | obturator-internus.origin[0].2 | pelvis | fleshy | -1.75 | -1.79 | -1.59 | -1.69 |
| short-rotators | inferior-gemellus.origin[0].0 | pelvis | fleshy | -7.43 | -7.37 | -6.92 | -7.23 |
| short-rotators | inferior-gemellus.insertion[0].0 | thigh | tendon | -6.15 | -5.99 | -5.52 | -5.72 |
| short-rotators | quadratus-femoris.origin[0].0 | pelvis | fleshy | -2.05 | -2.09 | -1.85 | -1.97 |
| short-rotators | quadratus-femoris.insertion[0].0 | thigh | fleshy | -1.93 | -1.86 | -1.85 | -1.73 |
| adductor-magnus | adductor.origin[0].2 | pelvis | fleshy | -4.47 | -4.44 | -4.06 | -4.31 |
| adductor-magnus | ischiocondylar.origin[0].0 | pelvis | fleshy | -1.53 | -1.52 | -1.41 | -1.48 |
| biceps-femoris | long-head.origin[0].0 | pelvis | tendon | -4.71 | -4.7 | -4.37 | -4.57 |
| semitendinosus | semitendinosus.origin[0].0 | pelvis | tendon | -5.44 | -5.38 | -5.03 | -5.27 |
| semimembranosus | semimembranosus.origin[0].0 | pelvis | tendon | -7.2 | -7.2 | -6.64 | -6.98 |

Negative values are depths inside the bone. Full listing: [tables/recdepth.txt](tables/recdepth.txt).
