# Latissimus packing: why `enS` raises final self-intersections (diagnosis, nothing adopted)

Bodies: ref, male, female and varied, each at seeds 0–4 (20 runs per variant), all on identical inputs.
- `base` is the experimental single-chart builder.
- `enS` is `endNearest` plus the shortened exit, applied to the latissimus only.
- Each alternative is a scratch-only patch to collide, for the latissimus only. None is a candidate.

## 1. Where the extra self-intersections come from (ref, seed 0, per collide step)

- At the raw and laid stages, the latissimus has 0 self-intersections under `enS`. After collide it has 24, against 13 in `base`.
- Almost all of the increase happens in collide's **move** step: the push-out from neighbours, smoothed, ×0.7 damping. The **thin** step added a few twice (round 5: 16→20; round 8: 28→32). Refit, the volume rescale and settle never change the count.
- Both runs keep round 12. It is chosen because it has the least global overlap among the held rounds. By round 12, `enS` was already at 24; its minimum over the held rounds was 8. So the kept-round selection is not the cause, and the post-thin step changes nothing.
- Every hit, in `base` and in `enS`, is a top face crossing the bottom face at the same station. That is a **thickness inversion** (4 triangle pairs per cell), not a fold of the belly.
- The extra `enS` hits are in the 1 mm tendon end zones: station 31 (paths 2, 3 and 7), and station 1 (path 7).
  - There, the final thickness is 0.3 mm in `enS`, against 0.7 mm in `base`.
  - `enS`'s last station steps are 11–13 mm, against `base`'s compressed last row of 5.1 mm.
  - In round 0, `enS`'s end touches new neighbours: coracobrachialis (29 vertices), teres major and biceps long head. `base` touches the triceps instead.
- Over the 20 `enS` runs:
  - the final hits are 20–49, nearly all of them inversions, with 12–33 in the insertion zone;
  - the minimum end thickness is 0.02–0.1 mm;
  - only the male runs have 8–9 other crossings, which are in the belly.

## 2. Local or propagated

- `freeze` stops the latissimus moving in collide, while its neighbours still move. The latissimus then ends as laid: 0 / 4 / 11 self-intersections.
- `onlyLat` lets only the latissimus move, with all its neighbours frozen. It is **invalid as run through the full pipeline**: global overlap stays at 16.8 mm, no round is ever "held", and collide restores round 0. The final result is therefore the laid state.
- So I traced `onlyLat` per round instead, before the restore. These are the latissimus self-intersections after each round's settle:

| Run | r0 | r1 | r2 | r3 | r4 | r5 | r6 | r7 | r8 | r9 | r10 | r11 | r12 | r13 | r14 | r15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `enS`, ref-0, neighbours move | 0 | 4 | 4 | 8 | 8 | 20 | 16 | 24 | 32 | 32 | 24 | 24 | 28 | 24 | 32 | 28 |
| `enS` `onlyLat`, ref-0, neighbours frozen | 0 | 8 | 8 | 16 | 20 | 28 | 28 | 24 | 33 | 29 | 28 | 29 | 33 | 33 | 33 | 29 |
| `enS` `onlyLat`, male-0, neighbours frozen | 22 | 24 | 34 | 38 | 38 | 42 | 52 | 58 | 62 | 66 | 58 | 58 | 56 | 56 | 56 | 60 |
| `base`, ref-0, neighbours move | 6 | 6 | 10 | 9 | 9 | 13 | 13 | 13 | 17 | 13 | 13 | 13 | 13 | 17 | 17 | 17 |

**Conclusion:** the inversions are **local**. With every neighbour frozen, the latissimus's own moves produce as many inversions as with its neighbours moving, or more. Neighbour motion does not propagate them.

The mechanism is collide's per-node push-out in the tendon end zone. Opposite faces of a 0.3–1 mm-thick end receive pushes from different neighbours (coracobrachialis, teres major, biceps long head), and those pushes cross the faces over. Because `enS`'s end stations are longer (11–13 mm), each one meets more of these neighbours than `base`'s compressed end does.

## 3. Deterministic alternatives (median / p90 / worst over 20 runs)

- In the "new fails" column, the reference is `base:-` for the `base` variants and `enS:-` for the `enS` variants.
- In the "final selfX worse than ref" column, the reference is the same run's reference.
- The variants:
  - `noThin`: the latissimus is never thinned in collide.
  - `rowRigid`: in the tendon zones (thickness < 1.5 mm), each station moves as a rigid row.
  - `endFix`: the tendon zones do not move.
  - `freeze` and `onlyLat`: see §2.

| variant | runs | raw selfX | laid selfX | final selfX | of which top/bottom inversions | in the end zones | other crossings | fold st. | crossed | inverted | bone mm | worst on humerus | attach mm | lat overlap mm | |vol−1| % | new fails vs ref (all muscles) | other muscles' selfX | body worst overlap mm | muscles off volume | final selfX worse than ref |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 20 | 2 / 7 / 11 | 3 / 8 / 8 | 21 / 26 / 31 | 17 / 24 / 27 | 13 / 20 / 23 | 0 / 8 / 18 | 8 / 10 / 11 | 1 / 3 / 4 | 0 / 0 / 0 | 8.9 / 12.8 / 12.8 | 15/20 | 0.05 / 0.05 / 0.05 | 1.22 / 3.04 / 3.43 | 0.01 / 0.02 / 0.03 | 0 / 0 / 0 (vs base:-) | 74584 / 77651 / 81078 | 5.47 / 6.75 / 7.55 | 0 / 0 / 1 | 0/20 |
| enS:- | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 29 / 40 / 49 | 29 / 38 / 41 | 29 / 34 / 36 | 0 / 8 / 9 | 5 / 6 / 8 | 0 / 1 / 1 | 0 / 0 / 0 | 8.0 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 0.00 / 3.00 / 3.49 | 0.00 / 0.01 / 0.02 | 2 / 4 / 5 (vs base:-) | 74600 / 77419 / 77958 | 5.82 / 6.75 / 7.55 | 0 / 0 / 1 | 17/20 |
| base:noThin | 20 | 2 / 7 / 11 | 3 / 8 / 8 | 14 / 23 / 29 | 9 / 19 / 23 | 7 / 17 / 19 | 1 / 11 / 17 | 8 / 10 / 11 | 1 / 2 / 4 | 0 / 0 / 0 | 8.9 / 12.8 / 12.8 | 15/20 | 0.05 / 0.05 / 0.05 | 1.32 / 3.43 / 3.81 | 0.00 / 0.00 / 0.01 | 1 / 4 / 5 (vs base:-) | 74535 / 77442 / 77985 | 5.66 / 6.75 / 7.55 | 0 / 0 / 1 | 3/20 |
| base:rowRigid | 20 | 2 / 7 / 11 | 3 / 8 / 8 | 9 / 18 / 33 | 8 / 11 / 15 | 2 / 9 / 11 | 1 / 8 / 23 | 8 / 9 / 10 | 1 / 3 / 4 | 0 / 0 / 0 | 8.7 / 12.8 / 12.8 | 14/20 | 0.05 / 0.05 / 0.05 | 1.64 / 3.82 / 4.85 | 0.01 / 0.01 / 0.02 | 1 / 4 / 6 (vs base:-) | 73421 / 77972 / 79892 | 5.47 / 6.75 / 7.55 | 0 / 0 / 1 | 2/20 |
| base:endFix | 20 | 2 / 7 / 11 | 3 / 8 / 8 | 10 / 21 / 28 | 8 / 13 / 17 | 2 / 6 / 11 | 1 / 11 / 23 | 8 / 9 / 10 | 2 / 4 / 4 | 0 / 0 / 0 | 8.6 / 12.8 / 12.8 | 10/20 | 0.05 / 0.05 / 0.05 | 2.21 / 3.81 / 3.90 | 0.01 / 0.01 / 0.02 | 2 / 4 / 5 (vs base:-) | 74933 / 78168 / 78939 | 5.34 / 6.75 / 7.55 | 0 / 0 / 1 | 4/20 |
| enS:noThin | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 16 / 26 / 36 | 16 / 25 / 27 | 16 / 18 / 21 | 0 / 3 / 9 | 4 / 5 / 6 | 0 / 1 / 2 | 0 / 0 / 0 | 8.0 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 1.39 / 3.13 / 3.63 | 0.00 / 0.01 / 0.01 | 1 / 4 / 5 (vs enS:-) | 71491 / 77431 / 77881 | 5.66 / 6.86 / 7.55 | 0 / 0 / 1 | 0/20 |
| enS:rowRigid | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 13 / 27 / 41 | 13 / 19 / 32 | 10 / 15 / 25 | 0 / 9 / 9 | 3 / 6 / 6 | 0 / 1 / 1 | 0 / 0 / 0 | 8.0 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 1.46 / 3.24 / 3.79 | 0.00 / 0.01 / 0.01 | 2 / 5 / 7 (vs enS:-) | 73566 / 77468 / 78270 | 5.66 / 6.75 / 7.55 | 0 / 0 / 1 | 0/20 |
| enS:endFix | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 11 / 27 / 34 | 11 / 19 / 28 | 9 / 15 / 24 | 0 / 6 / 9 | 4 / 6 / 7 | 1 / 2 / 2 | 0 / 0 / 0 | 8.2 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 2.22 / 3.48 / 3.61 | 0.00 / 0.01 / 0.01 | 3 / 5 / 6 (vs enS:-) | 72407 / 77995 / 79838 | 5.71 / 6.75 / 7.55 | 0 / 0 / 1 | 0/20 |
| enS:freeze | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 0 / 4 / 11 | 0 / 4 / 5 | 0 / 0 / 1 | 0 / 0 / 6 | 0 / 1 / 2 | 0 / 0 / 1 | 0 / 0 / 0 | 8.2 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 2.86 / 4.70 / 5.89 | 0.08 / 0.19 / 0.35 | 2 / 4 / 10 (vs enS:-) | 75274 / 77815 / 79010 | 5.67 / 6.75 / 7.55 | 0 / 0 / 1 | 0/20 |
| enS:onlyLat | 20 | 0 / 4 / 11 | 0 / 4 / 11 | 0 / 4 / 11 | 0 / 4 / 5 | 0 / 0 / 1 | 0 / 0 / 6 | 0 / 1 / 2 | 0 / 0 / 1 | 0 / 0 / 0 | 8.2 / 12.8 / 12.8 | 0/20 | 0.05 / 0.05 / 0.05 | 10.02 / 10.80 / 11.09 | 0.08 / 0.19 / 0.35 | 31 / 35 / 38 (vs enS:-) | 37167 / 38445 / 39631 | 16.28 / 17.01 / 17.05 | 3 / 5 / 7 | 0/20 |

**Reading:**
- Every alternative lowers the latissimus's own final self-intersections. `noThin`, `rowRigid` and `endFix` roughly halve them.
- **Every one of them also adds new failing checks elsewhere in the body**: a median of 1–3 per run, and a worst of 5–10. The latissimus's own overlap also rises: its median goes from 1.22 to 1.32–2.21 mm on `base`, and from 0.00 to 1.39–2.86 mm on `enS`.
- Even the best `enS` variant is no better than plain `base`:
  - `enS:noThin` reaches 16 / 26 / 36 against `base`'s 21 / 26 / 31, which is worse in the worst case;
  - `enS:rowRigid` reaches 13 / 27 / 41.
- None improves the complete pipeline without hard regressions, so none is adopted. `endNearest` and `enS` stay experimental.
- The bone and attachment columns are the same for every variant. Packing does not touch the L5 12.8 mm penetration or the attachment rows. Those defects are separate, and are covered in [bone-stages.md](bone-stages.md).
- `enS`'s gain on the humerus holds: its worst bone point is on the humerus in 0 of 20 runs (`base`: 15 of 20). This is the separate arm insertion defect, and packing does not mask it.

Scripts (scratch only, not in the repository): the per-step trace preload, the alternatives preload, the 8-way matrix runner and the summariser.
