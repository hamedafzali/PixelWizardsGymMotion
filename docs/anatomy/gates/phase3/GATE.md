# Phase 3 gate: correcting the anatomical foundation (2026-11-16)

This gate covers the corrective pass asked for in "Phase 3 — Correct the Anatomical Foundation Before Continuing" (§1–§10). It is not the Phase 3 completion gate: the muscle architecture stays on hold until you have reviewed this.

**Status: PASSED by your ruling of 2026-12-18; Phase 4 approved to start, with open items carried forward.** The star-section work is merged into the branch, uncommitted, and star sections are still opt-in. The items the 2026-12-17 criteria still record as open are listed in the next section. 42 suite failures remain, all pre-existing. F29 is met on both muscle paths.

## Phase 3 gate: your ruling of 2026-12-18, and the merge

**Your rulings (2026-12-18):**

1. The 18 collide rounds for star sections are accepted as a compute-budget limit. The source comment now says the constant is tuned, capped to stay within the F29 +20 % CPU budget.
2. The 82.0 mm limit applies to the unperturbed male body, the same way as every other +10 % overlap limit. Phase 3 is not held up on perturbed male seeds.
3. With that, the fifth round's male-gap change "passes the full Phase 3 bar", and Phase 3 is recorded as passed.

**Merged into the branch (uncommitted).** The star-section work is now in the repository's `src`, identical to the round's copy:

- `src/anatomy/muscle/star.ts` (new);
- changes to `collide.ts`, `fascicles.ts`, `mesh.ts`, `obstacles.ts` and `pack.ts` in `src/anatomy/muscle/`;
- changes to `src/anatomy/index.ts` and `src/anatomy/validate/folds.ts`.

What the merged code contains:

- star sections (opt-in);
- the thigh divider and a three-member hip divider (adductor brevis, pectineus, adductor longus);
- the star collision step, with the collide fallback, the keep slack, the ring mend and 18 rounds;
- the sheet and hip-crossing muscles kept on the old sections.

No test file changed.

**Star sections stay opt-in** (`sections: "star"`). The default output is bit-identical to before the merge. Making star sections the default is not part of this ruling.

**Checks on the merged tree.** The checks ran on a fresh copy of the repository, never in the repository itself.

| Check | Switch off | Switch on |
|---|---|---|
| Overlap totals, ref / male / female / varied (mm) | 123.3 / 74.5 / 96.7 / 92.4 | 97.1 / **77.7** / 81.1 / 81.9 |
| +10 % limits | — | 135.6 / 82.0 / 106.4 / 101.6, all met |
| Inverted sections | 0 | 0, and 0 on seeds 1–8 (ref and varied) |
| Volume misses | 0 | 0, and 0 on seeds |
| Attachment / pin failures | 0 / 0 | 0 / 0 |
| Bone over / bellies | 51,058 / 364 | 46,726 / 358 |
| Fold-free (of 228) | 23.5 | 135.5 |
| Suite | 1013 tests, 971 pass, 42 fail: exactly the 42 baseline failures | the same |
| Both budget tests, run alone | pass (28/28) | pass (28/28) |
| Default-off hash | unchanged (`a090945b…`) | — |
| CPU, timed alone | — | +14.3 % (37.7 s → 43.1 s) |

**Carried forward into Phase 4 as open (your ruling of 2026-12-18: Phase 4 starts, and these items do not block it).** They are not closed, and they stay listed here until they are:

- the 42 suite failures (folds, self-intersection, twist, steps backwards, continuity, the §4.5 overlap and bone tests, VL/GM thickness);
- per-muscle folds and continuity on the bellies still built by the baseline builder;
- the M9 inventory (57 muscles per side against about 120);
- pennation and fibre-length comparisons;
- the §11.5 motion checks;
- your sign-off on a clean sheet;

**Also in force:**

- `sections: "star"` stays opt-in. The library default does not change yet.
- **Separate public-release blocker:** the Rajagopal-derived numbers (F15/F23). Local commits 0142c45 and d7a085c, and the merge checkpoint after them, need their history rewritten before any push.
- `package.json` (your F23 edit) stays uncommitted. The merge checkpoint commit therefore does not contain it. On its own, that commit fails the package test "contains the anatomy's assets and notices (F23)". With the working tree's `package.json` it gives the verified 42 baseline failures.

## Where Phase 3 stands against its sign-off criteria (2026-12-17)

The criteria are DESIGN.md §12 ("§11.1–11.5 for muscles; the audit's M1–M9 closed on the sheets") and the Phase 3 row of [AUDIT.md](../../AUDIT.md) ("no gaps or overlaps above 2 mm inside a compartment; fibre directions match the records"). The sheets were re-rendered on 2026-12-17 with `scripts/anatomy/shots.mjs --phase phase3` into [demo/](demo/), at round 3 + F29.

**The 42 suite failures understate the gap.** Each per-body test lumps together many muscles. The demo's validation panel (reference body, final stage, [demo/01-page.jpg](demo/01-page.jpg)) counts per muscle:

| Check | Bellies failing (of 114) |
|---|---|
| folds | 109 |
| continuity | 112 |
| bone | 88 |
| overlap | 64 (89 pairs above 1 mm) |
| attachment | 2 |
| volume | 0 |
| missing | 0 |
| **pass every check** | **0** |

Only 14 of the 114 bellies come from the sheet builder (trapezius, latissimus dorsi, pectoralis major, gluteus maximus and serratus anterior). The other 100 still come from the baseline builder, which the panel marks incomplete.

| Criterion | State | Blocking? |
|---|---|---|
| §11.1 geometric (closed, no inversions, no self-intersection, symmetry) | Inversions are 0 on all bodies. Self-intersections and folds fail on every body: the folded, self-intersect, twist and steps-backwards tests, 4 bodies each. | Yes |
| §11.2 anthropometric | Skeleton and landmarks pass (Phase 2, plus F6/F7/F16/F27). Muscle girths against ANSUR are not tested yet. | Yes, for muscles |
| §11.3 anatomical: attachments and sources | Pass. | No |
| §11.3: volume shares | Pass. F15 data is Miller 2024 + Ward 2009, release-blocked. | No (release-blocked) |
| §11.3: layer and compartment | Pass. | No |
| §11.3: §4.5 collision, ≤ 2 mm inside a compartment | Fail. The worst overlap is 6.24–6.98 mm. The §4.5 overlap test fails on 5 bodies and bone-in-muscle on 13 tests. | Yes |
| §11.3: continuity | Fail on all 4 bodies. | Yes |
| §11.3: VL/GM thickness | Above mean + 2 SD on 4 bodies. | Yes |
| §11.3: pennation ±3°, fibre length ±10 %, BodyParts3D distances, cross-section composition | No comparison exists yet. Only the record values are tested. | Yes |
| §11.4 visual: M1 flat ribbons, M3 pennation | Open. The baseline-builder tubes are still round tubes with no pennation. | Yes |
| §11.4 visual: M2 gaps, M4 folds, M6 knee blocks, M7 tendons | Open. On sheets 04/05 the thighs are lumpy and crumpled. On sheet 02 the gluteus maximus has a spike and the serratus anterior barely shows. | Yes |
| §11.4 visual: M5, M8 | Open. Not yet shown on a sheet. | Yes |
| §11.4 visual: M9 inventory | 57 muscles per side, against about 120 in the inventory. | Yes |
| §11.4 visual: your sign-off | Not requested. The sheets are not ready. | Yes |
| §11.5 biomechanical | The measures exist (`validate/motion.ts`: moment arm, volume change, strain). Muscles are built at the rest pose only, so there is no moment-arm comparison against OpenSim and no ±3 % volume check over a joint's range. | Yes |
| F29 budget | Met on both paths: 146,540 vertices on the library path and 142,925 on the demo path. | No |
| Sensitivity (18 stations) | base vs `enS`: 2 new and 3 fixed failing muscles, sum 5. That compares with 19 at 32 stations on the round-3 tree. No regression. | No |
| Release | Rajagopal-derived numbers (F15/F23) are blocked from push. Local commits 0142c45 and d7a085c need rewriting before any push. | For release |

Other gaps the gate does not test:
- The demo's layers view still draws the old primitive muscles (`layerOf("muscles")`). The Phase 3 builder appears only in the experimental view. Switching the layers view over belongs to Phase 7 integration.
- The builder dropdown labels in the demo are stale ("eleventh-pass", "twelfth-pass candidate").

**What closing Phase 3 takes.** Fixing the 42 tests alone won't close the gate. These also have to happen:
1. Move the remaining 100 bellies onto a builder that passes folds and continuity per muscle.
2. Bring the inventory up to M9.
3. Add pennation and fibre-length comparisons.
4. Add the §11.5 motion checks.
5. Get your sign-off on a clean sheet.

That is a body of work, not a cleanup. Phase 4 should not start until the decision below is made (see "Decisions for you" in round 4).

## Round 5: your rulings of 2026-12-17, in progress

- **Phase 3 is finished by redesigning the muscle builder and the compartment packing solver.** The gate is not narrowed, and Phase 4 does not start with Phase 3 open. The work goes group by group, highest impact first (shoulder, chest and back; thigh and hamstrings). Per-belly pass rates must move clearly above 0/114 before the rest are migrated.
- **The `clearBone` candidate is not merged.** Bone clearance moves into the redesigned builder.
- **teres major, trapezius and rhomboid minor attachment points** move out of the bone, to 0.1–0.5 mm outside on all 4 bodies. These are authored data changes, logged in a before/after table. The strict 0.5 mm test stays unchanged.
- **Subagents running:**
  1. the attachment moves;
  2. a prototype of the clean builder on the medial and posterior thigh (adductors, gracilis, pectineus, hamstrings). It is opt-in by record id, and every other muscle stays bit-identical.

### Thigh segment, end to end: where the damage happens (diagnosis; no change made)

The lead's hypothesis was that the plane packing is clean and the passes after it (settle, collide) do the damage. **It was wrong.**

Measured on 16 thigh bellies × 2 sides × 4 bodies, inside the packed range [0.2, 0.9] / outside it:

| Stage | Crossing pairs | Crossed sections | Bone vertices > 0.5 mm (worst in range) | Overlap incidences > 1 mm (worst in range) |
|---|---|---|---|---|
| raw | 16,745 / 14,662 | 590 / 82 | 24 / 3 (1.05 mm) | 803 / 231 (24.9 mm) |
| after packing | 24,012 / 17,845 | 330 / 86 | 365 / 3 (8.81 mm) | 625 / 211 (19.0 mm) |
| final | 81,802 / 80,075 | 960 / 341 | 10 / 6 (5.75 mm) | 334 / 87 (6.87 mm) |

- **The plane solver itself is sound.** Cells reach their target areas (plane sums 1.0000, minimum 0.996), and the cell outlines do not overlap in-plane.
- **The damage is in turning cells into meshes:**
  - non-convex cells are read back as 13 chords;
  - flat, wide and pinned stations are only partly rewritten;
  - stations 12–20 mm apart are blended between 5 mm planes;
  - the bone is modelled as an equal-area disc, so cells enter real bone;
  - the fade bands at the range ends pile up crossings.
- Freezing the packed output would freeze these defects. The per-belly pass count was 0/128.

**Next (running):** an opt-in `cohesive` switch for the thigh. It works in steps and stops at the first failed check:
1. an exact read-back, where each station ring is the cell outline (possible in the existing mid/normal/half representation by pairing outline points);
2. a plane solver that uses the real bone cross-section;
3. the range frozen against settle and collide, with the ends regularised.

### Thigh, second attempt: exact slice outlines (step 1 of 3); fails the merge bar, not merged

This adds an opt-in `cohesive` switch for the thigh, default off. With it off the output is bit-identical (field hash on 4 bodies; the same 42 failures). With it on, each mesh station is rebuilt from the exact cell outline, and the packed nodes are frozen against settle and collide.

Inside the packed range, at the packed stage, over 128 belly-sides:

| Measure | Raw | Packed, today | Packed, exact outlines |
|---|---|---|---|
| Crossing pairs | 16,745 | 24,012 | 2,943 |
| Overlap incidences > 1 mm | 803 | 625 | 357 |
| Worst overlap | 24.9 mm | 19.0 mm | 19.1 mm |
| Bone vertices > 0.5 mm | 24 | 365 | 50 |

Against the merge bar (lead-verified):

- **Thigh bellies passing every check: 0/128 → 0/128.**
  - folds 128 → 128
  - continuity 128 → 124
  - bone 101 → 106
  - overlap 117 → 79
  - new failures: attachment 24, volume 3
- **Suite: 42 → 54 failures.** None of the 42 is fixed. The 12 new failures are:
  - closed/layout (4)
  - the 3 % volume test (1)
  - inverted cross-sections (4 bodies)
  - 3 vastus origins
- **Overlap per body, pairs / sum / worst:**

| Body | Off | On |
|---|---|---|
| ref | 44 / 123.3 / 6.87 | 23 / 50.7 / 6.00 |
| male | 34 / 74.5 / 6.54 | 34 / 88.9 / 6.49 (sum +19 %, over the +10 % bar) |
| female | 38 / 96.7 / 4.99 | 25 / 59.7 / 6.31 |
| varied | 39 / 92.4 / 5.42 | 24 / 60.1 / 10.39 |

- Inversions appear on every body: vastus medialis obliquus, adductor brevis, adductor longus and pectineus.

Why overlap remains:

- Muscles that cross the planes (adductor brevis, pectineus, vastus medialis obliquus) have no cells, so they overlap their neighbours' cells.
- Each muscle times its stations from its own centroid, so neighbouring muscles sample the planes at different positions.
- Deep pins inside the range were dropped, which breaks attachments.
- The ends of the range invert.
- Denser stations did not help: core vertices over 1 mm went 209 at 18 stations, 228 at 36 and 202 at 72.

Steps 2 and 3 (real femur section; frozen range with a blended end) were not started. The patch is kept outside the repository.

### Thigh, third attempt: cells for crossing muscles, one shared set of planes; fails the merge bar, not merged

This builds on the second attempt, still opt-in and bit-identical when off (the same 42 failures when off).

- **Kept:**
  - Muscles that cut a plane without owning a cell now block that space as obstacles.
  - All muscles sample one shared set of planes.
- **Tried and reverted:** holding deep attachment pins as cell constraints. Overlap got clearly worse.
- **Not started:** blending the range ends.

Lead-verified, with the switch on:

- **Thigh bellies passing every check: 0/128.**
  - folds 128
  - bone 105
  - continuity 124
  - overlap 78
  - attachment 25
  - volume 5
- **Suite: 57 failures**, plus one timing flake under load. None of the 42 is fixed. The 15 new failures are:
  - layout/closed (5)
  - volume (2)
  - inverted cross-sections (4 bodies)
  - origins of the biceps femoris short head, vastus intermedius, vastus lateralis and vastus medialis longus
- **Overlap sum within +10 % on every body: met.** Pairs / sum / worst:
  - ref 70.7 / 10.96
  - male 70.1 / 6.58
  - female 63.3 / 8.61
  - varied 59.4 / 9.35
  - The worst depth is higher than baseline on three bodies.
- **Bone vertices in range: 4**, down from 365 under today's packing.
- **Still failing:**
  - inversions (vastus medialis obliquus 4, adductor brevis 3)
  - adductor brevis volume (0.18 male, 0.85 female)

**Lead's reading.** The per-belly pass is all-or-nothing over the whole belly, and the fold check fails a belly on a single self-crossing anywhere. Three changes confined to the packed range improved what they touched, but none moved a belly to a full pass. The next step is a diagnosis of where and at which stage the fold failures arise, across all bellies, before any further packing work.

### Where the fold failures come from (diagnosis on the baseline; no change made)

Measured on the 4 gate bodies, one side, 57 bellies each, 228 pooled. The stage tables are in the lead's scratch report.

- **The muscles are already folded as first built, before packing.**
  - At the first-built stage, 214 of 228 bellies fail folds.
  - 212 self-intersect.
  - 196 have sections that cross themselves.
  - None has an inverted section.
  - Twist and backward steps never fail on their own.
- **The folds are in the middle of the belly, not at its ends.**
  - 82 % of crossing pairs involve a triangle in the core of the belly.
  - 90 % are between neighbouring rings.
  - Cleaning the first and last 1–3 stations would clear at most 8 of 221 bellies.
- **Collide doubles the crossings, but does not start them.** Self-intersection pairs at each stage:

| Stage | Pairs |
|---|---|
| first built | 82,323 |
| after packing | +5,758 |
| after settle | +209 |
| after the remaining muscles are laid in | 0 |
| after collide | +87,927 |
| final | 176,217 |

- **The worst bellies:**
  - the hip short rotators (obturator internus and inferior gemellus) already have 1,200–2,400 crossing pairs before collide;
  - collide takes adductor brevis from about 150 pairs to about 2,900.
- **By region, at the final stage:**
  - thigh 64/64 bellies fail; hip 44/44; back 38/40; arm 32/32; chest 22/24; shoulder 21/24;
  - the thigh and hip together hold 78 % of all crossing pairs.

**Consequence.** The fault lies in how each muscle's sections are first built, so packing work on a single region cannot clear folds. The next prototype (running) rebuilds every belly's sections so that by construction they cannot cross. Each section is drawn as a star shape around its own centre, in a plane square to a smoothed muscle line, with neighbouring planes kept from intersecting inside the muscle, and each belly keeps its target volume. It is measured first on the muscles as first built; only if that passes is it run through the whole pipeline. If collide then folds the sections again, collide is the next redesign.

### Star-shaped sections at the first-built stage: first attempt; the volume bar is not met, not merged

This is an opt-in `sections: "star"` switch. With it off, the output is bit-identical.

When on, it rebuilds every belly's rings:
- each ring is a star shape around its centroid, in a plane square to a smoothed muscle line;
- where neighbouring planes would meet, the radii are shrunk;
- each belly is rescaled to its target volume;
- attachment pins are kept exactly.

Measured at the first-built stage, before settle and packing: 4 bodies, one side, 228 bellies.

| | Today | Star, every pin kept | Star, pins ignored (for comparison only) |
|---|---|---|---|
| Bellies passing every fold check | 22 | 71 | 151 |
| Self-intersection pairs | 76,972 | 10,324 | 1,371 |
| Bellies with a crossed section | 194 | 55 | 0 |
| Twist over 45° | 76 | 27 | 23 |
| Backward steps | 67 | 105 | 13 |
| Volume off by more than 3 % | 1 | 9 | 9 |
| Attachment failures | 0 | 0 | — |

The earlier fold diagnosis counted 214 failing at this stage because it mixed in later stages for bellies that are not packed. The true count before settle is 206 of 228 failing, so 22 pass today.

Findings:

- **The construction works.** Ignoring pins, crossed sections fall to 0 of 228.
- **Pins are the main conflict.** Bellies passing every fold check by which pins are kept:

| Pins kept | Bellies passing |
|---|---|
| none | 151 |
| deep pins only | 110 |
| end pins only | 97 |
| all | 71 |

- **End rings that hold attachment pins sit at an angle to the muscle line.** This causes the backward steps at the ends.
- **Deep pins break the order of the ring in 57 rings.**
- **Volume falls short on bent bellies.** Shrinking radii where the planes would meet costs too much volume: gluteus minimus is at 0.75–0.80 of its target and vastus medialis obliquus at 0.85–0.92.

The full pipeline and the suite were not run, because the first-built stage did not meet its bar.

**Next (running), with the fold test unchanged.** No end stations are excluded:

- bend the line near each end so it runs square to the attachment ring;
- space each pinned ring's rays so the pins fall on rays in order;
- use bisector planes on bent lines in place of shrinking radii, then restore volume;
- triangulate the caps as fans, if the fixed-layout tests allow it.

### Star-shaped sections, second attempt: 118/228 fold-free at the first-built stage; three volumes miss, not merged

The fold test and its thresholds are unchanged. Measured on the 4 bodies, one side, 228 bellies, with one script throughout. On that script the first attempt scores 74, not 71.

Each change is cumulative on the one before it:

| Change | Bellies passing every fold check |
|---|---|
| Rays start at the outline's mean | 77 |
| Line bent square to the attachment ring at each end | 108 |
| Bisector planes on bends (volume restored on all but 1) | 93 |
| Rays through the deep pins, with anchor rays | 100 |
| Limit on how far the across direction turns per station | 109 |
| Undulation carried along the belly | 109 |
| Rings recentred | **118** |

Three variants were tried and reverted because they broke an attachment or a volume, even though some passed more bellies.

**Lead-verified against the bar** (more than 71 fold-free, 0 attachment failures, every volume within 3 %):

- **Fold-free bellies:** 118 of 228 (22 today). Met.
- **Attachment failures:** 0, and pin distance 0. Met.
- **Every volume within 3 %:** **not met.** Three bellies miss:
  - male vastus lateralis at 0.969. This one misses identically today.
  - male gluteus minimus at 0.965.
  - female teres major at 1.043.
- With the switch off, the output is bit-identical.

The 110 bellies that still fail break down as:

- self-intersection: 102
- crossed sections: 32
- twist: 23
- backward steps: 50

Most of the failures sit beside rings that hold deep pins: 74 of the 108 bellies with deep pins fail, against 36 of the 120 without. Caps account for a small share of the crossing pairs.

**Next (running).** Close out the volume misses without losing fold-free bellies. Only if that holds, run the whole pipeline and the suite. If collide folds the sections again, stop there; collide is the next redesign.

### Star-shaped sections, third attempt: the first-built bar met; the pipeline folds the sections again; not merged

**Volume close-out.** The star rescale had been aiming at the volume the builder left, not at the target. It now aims at the target when the builder misses it by more than 3 %. The stop tolerance of 0.5 % is authored; at 0.2 % and at 1 % one marginal belly (male iliacus) flips.

| Belly | Before | After |
|---|---|---|
| male vastus lateralis | 0.969 | 1.000 |
| male gluteus minimus | 0.965 | 0.999 |
| female teres major | 1.043 | 1.000 |

**The first-built bar, lead-verified.** Met on every item:

- 118 of 228 bellies fold-free
- every volume within 3 % (worst 1.9 %)
- 0 attachment failures
- pin distance 0
- bit-identical with the switch off

**Whole pipeline with the switch on**, 228 bellies, side 0. Today's figures are in brackets:

| Stage | Fold-free bellies | Self-intersection pairs |
|---|---|---|
| first built | 118 [22] | 13,293 [76,972] |
| after the builder's own settle | 4 [14] | 64,146 [82,323] |
| after packing | — | 66,518 [88,081] |
| laid | 4 [13] | 67,352 [88,290] |
| final, after collide | 0 [7] | 202,589 [176,217] |

What happens to the star rings:

- **The builder's own settle undoes them first**, before packing and before collide:
  - it adds 50,853 crossing pairs;
  - fold-free bellies fall from 118 to 4.
- **Collide then adds 135,237 pairs**, against 87,927 today.
- **Overlap pairs per body rise 40–90 %.** Sums with the switch on:
  - ref 160.4
  - male 164.8
  - female 170.1
  - varied 195.8
- **Inversions** appear on the male deltoid and on vastus medialis longus.

Following the stop rule, the per-belly report and the suite were not run.

**Consequence.** Rebuilding collide alone would not be enough. The builder's settle also has to keep the sections it is given.

**Next (running).** Settle and then collide work only on each ring's radii, along its own rays, when the star switch is on:

- each ring keeps its line point, its frame and its plane;
- each ring stays star-shaped by construction;
- volume is restored on the free radii;
- the inversion guard and per-pair damping keep their present rulings.

Settle is measured first. Collide follows only if settle keeps the fold-free bellies.

### Star-shaped sections, fourth attempt: settle keeps them; the settle bar is not met (bone); not merged

With the star switch on, settle now works only on each ring's 24 radii, along fixed rays:

- the end and pinned nodes are frozen;
- ring centres move rigidly within their own plane, by up to 0.3 of the mean radius;
- each ray moves by at most ±50 %;
- volume is restored on the radii that settle did not move.

With the switch off, the output is bit-identical.

Lead-verified, 228 bellies, side 0. Today's figures are in brackets:

| Stage | Fold-free | Crossing pairs | Bellies failing bone | Bone vertices over | Volume > 3 % | Attachment failures |
|---|---|---|---|---|---|---|
| first built | 118 [22] | 13,595 [76,972] | 222 [201] | 53,543 [29,469] | 0 [1] | 0 |
| after the builder's settle | 98 [14] | 15,008 [82,323] | 188 [186] | 42,233 [26,317] | 0 [10] | 0 |
| after packing | 45 [14] | 29,773 [88,081] | 215 [192] | 44,003 [27,420] | 10 [26] | 0 |
| final, after collide (today's) | 0 [7] | 194,485 [176,217] | 188 [185] | 26,827 [25,501] | 70 [0] | 40 [0] |

Against the bar for settle:

- **Fold-free after settle: 98.** The bar was at least 100, so this is not met. Tuning runs gave 91–100, and the differences are single bellies flipping, so 100 was not counted.
- **Bone no worse than today: not met.** The cause sits upstream of settle:
  - the star construction itself puts muscle deeper into bone than today's builder, with a mean depth of 4.96 mm against 3.93;
  - deltoid and adductor magnus go 12–17 mm into bone, against 5–7 mm;
  - settle cannot move a ring whose centre sits against the bone.
- **Volume and attachments: met.**

Two more findings:

- **Packing is the next stage to break the sections.** It takes fold-free bellies from 98 to 45.
- **The tolerance remains tuned.** The 0.5 % volume stop tolerance is still a tuned value (see the third attempt).

**Next (running).**

- Fold bone clearance into the star construction, as you ruled. Ring centres are kept out of bone, each ray is capped at its clear distance, and volume is restored on the free rays.
- Stop thin, tapering bellies folding between neighbouring rings during settle.

The bar is:

- bone no worse than today, both when first built and after settle;
- at least 100 bellies fold-free after settle;
- volumes and attachments unchanged.

Packing and collide follow only after that.

### Star-shaped sections, fifth attempt: bone clearance inside the builder; first-built and settle bars met; not merged

Two changes, both on the opt-in star path. With the switch off the output is bit-identical (lead re-hashed).

1. **Bone clearance in the star construction.** As you ruled, it sits inside the builder:
   - ring centres move rigidly within their plane, away from bone only;
   - each free ray goes to its clear radius, with a build margin of 0.4 mm (tuned);
   - volume is restored to the target on the unlimited rays.
   - Clearing against the muscles already built pushed rings into bone, so this clears against bone only.
2. **Rules that keep settle from folding thin bellies:**
   - a radius is not taken below the in-plane offset of neighbouring centres;
   - centre moves ramp up over 3 stations from the end rings;
   - settle no longer moves centres.

Lead-verified, 228 bellies, side 0. Today's figures are in brackets:

| Stage | Fold-free | Bellies failing bone | Bone vertices over | Mean depth (mm) | Volume > 3 % | Attachment failures |
|---|---|---|---|---|---|---|
| first built | 115 [22] | 194 [201] | 26,832 [29,469] | 3.33 [3.93] | 0 [1] | 0 |
| after the builder's settle | 104 [14] | 162 [186] | 26,076 [26,317] | 3.24 [3.81] | 0 [10] | 0 |
| after packing (not yet changed) | 49 [14] | 205 [192] | 28,523 [27,420] | 4.01 | 11 [26] | 0 |
| final, after today's collide | 0 [7] | 188 [185] | 24,134 [25,501] | — | 71 [0] | 46 [0] |

**Both bars are met, at the first-built stage and after settle:**

- bone no worse than today on all three measures;
- at least 110 fold-free when first built (115), and at least 100 after settle (104);
- volumes within 3 %;
- 0 attachment failures and pin distance 0.

Caveats:

- **The values are tuned.** The margin, ramp and shift values were fitted on these same 228 bellies, and results move by ±1–2 bellies.
- **New inversions.** Four bellies now show an inverted section when first built; there were none before this change.
- **Not yet run.** The suite has not been run on this path.

**Next (running).** Make packing keep the star rings:

- the plane solver's cells are used only as targets for each ring's centre and radii;
- radii are capped by the bone and by the neighbouring-ring rule;
- the range ends are blended.

Collide comes after that.

### Star-shaped sections, sixth attempt: packing keeps the rings; the packing bar is not met (overlap); not merged

With the star switch on, packing uses the plane solver's cells only as targets:

- ring centres move toward their cell centroid, by up to 0.5 of the mean radius;
- ray radii are set to the cell boundary, then capped by the bone and by the neighbouring-ring rule;
- volume is restored;
- the range ends are blended over a width of 0.1;
- rings that have no cell are left as built.

With the switch off the output is bit-identical (lead re-hashed).

Lead-verified, 228 bellies, side 0. Today's figures are in brackets:

| Stage | Fold-free | Bellies failing bone | Volume > 3 % | Attachment failures | Passing every check except overlap |
|---|---|---|---|---|---|
| after the builder's settle | 103 [14] | 162 [186] | 1 | 0 | 29 |
| after packing | 100 [14] | 162 [192] | 1 [26] | 0 | 26 |
| final, after today's collide | 79 [7] | 168 [185] | 19 [0] | 11 [0] | 20 [2] |

The "passing every check except overlap" column comes from the stage-capture report, which does not compute overlap. It is **not** the gate's per-belly pass.

The 20 bellies that pass at the final stage:

- subclavius, brachialis and coracobrachialis (3 bodies each)
- triceps long head (2)
- quadratus femoris (2)
- adductor magnus ischiocondylar part (3)
- vastus medialis longus (3)
- biceps femoris short head (1)

Against the bar after packing:

- **Met:**
  - fold-free 100 (the bar was at least 95);
  - bone better than today;
  - 0 attachment failures;
  - no new inversions.
- **Not met: volume.** One belly is off by more than 3 %: female trapezius at 0.969. It already misses after settle.
- **Not met: overlap inside the packed range,** which is worse than today's packing.
  - Thigh: 352 incidences over 1 mm with a worst depth of 29.7 mm, against 315 and 18.5 mm today.
  - Arm: 58 incidences with a worst depth of 12.9 mm, against 53 and 7.4 mm.
  - The cause: some bellies are built 50–100 mm from their cells, and a centre move large enough to reach the cell folds the sections. Cells notched by bone are only about 70 % fillable by a star ring.

**Lead's reading.** Even with today's collide, which does not know about star rings, fold-free bellies at the final stage rise from 7 to 79. Overlap has to be resolved in collide in any case, so the next step is a collide that keeps the star rings.

**Next (running).** It resolves overlaps by changing only ray radii and bounded centre moves, and it keeps per-pair damping, the L1m volume hold and the inversion guard.

It is judged at the final stage:

- at least 95 fold-free;
- overlap within +10 % of today on every body (ev);
- volumes within 3 %;
- 0 attachment failures;
- bone no worse than today;
- the full per-belly report including overlap;
- the suite run with the switch on and with it off.

### Fifth parallel round from the three-member divider with both fixes: the male gap and the seed spread (male under 82.0 unperturbed only; not merged)

Base: the fourth round's three-member combination ("base"), with totals 97.9 / 86.7 / 92.3 / 87.0. Two agents worked in parallel on separate copies. The lead then combined their changes, ran extra seeds checks, and timed CPU alone on a quiet machine.

- **Male gap (sa49).**
  - The male body's largest pairs are iliocostalis × longissimus (8.2 mm), adductor magnus × the ischiocondylar part (7.4), gluteus maximus × semimembranosus (5.8) and multifidus × longissimus (5.3).
  - Collide is still converging when it stops. The male total is 86.7 at 16 rounds, 77.7 at 18, 76.0 at 20, 73.1 at 24 and 53.6 at 32.
  - The iliocostalis × longissimus pair stalls near 8.4 mm from round 10. The volume hold hands volume back to rays in contact, and longissimus ends with fin-like rays of 85–183 mm.
  - Capping ray growth made male worse (143 and 110), so it was rejected.
  - Change: `STAR_ROUNDS = 18` collide rounds when any field is a star section. The star-off path keeps 16 rounds and stays bit-identical.
  - **This constant is tuned:** it was chosen from the round counts above as the most the CPU bar leaves room for. Its source comment says "authored" and would need correcting before any merge.
- **Seed spread (sa50).** Diagnosis only; no change was kept.
  - The harness draws 14–18 collide rounds per seed, and the total is still falling 7–10 % per round when collide stops. Most of the ref spread is the round count.
  - Most of the varied spikes come from rounds that are not kept. Inferior gemellus and obturator internus swing between 0.83 and 1.09 of their volume, because the volume hold's final settle moves the volume after the rescale. A later, better round therefore cannot be kept. Varied seed 7 kept round 10 (165.9) when its last round would have scored 115.8.
  - Attempt 1 repeats the rescale and settle up to three times while the volume is more than half the hold margin off (star only). It cut the varied spread from 63.4 to 33.4, but raised the unperturbed totals to 107.9 / 90.2 / 91.8 / 91.6. Not kept.
  - Attempt 2, at the full margin, inverted obturator internus on male. Not kept.

Seeds checks added by the lead:

- **The 18-round default never reaches the seeds run.** The harness passes its own round count, so sa49's seeds equal the base's to the decimal. The lead re-ran the seeds with the harness's draw centred on 18 rounds instead of 16 (18 ± 2).
- **The harness only perturbs ref and varied.** The lead added the male body (sex male, stature 1.756, as in the evaluation script) in a copy of the harness.

| Copy | Totals | Seeds 1–8, ref: mean, spread | Seeds 1–8, varied: mean, spread | Seeds 1–8, male: mean, range | Bone over / bellies | Fold-free | CPU, alone |
|---|---|---|---|---|---|---|---|
| Base, 16 ± 2 rounds | 97.9 / 86.7 / 92.3 / 87.0 | 128.8, 78.8 | 127.1, 63.4 | 132.8, 105.7–165.1 | 46,560 / 358 | 134.5 | +13.8 % |
| sa49, 18 ± 2 rounds | 97.1 / **77.7** / 81.1 / 81.9 | 118.4, 60.7 | 110.3, 46.6 | 124.5, 103.6–155.6 | 46,726 / 358 | 135.5 | +14.3 % |
| Lead: sa49 + attempt 1, 18 ± 2 rounds | 89.9 / 82.6 / 80.3 / 83.2 | 115.6, 62.9 | 102.8, 40.1 | not run | 46,951 / 360 | 134.5 | +14.7 % |
| Two-member path, for comparison (16 ± 2) | 93.7 / 99.6 / 90.3 / 86.3 | 126.7, 55.0 | 102.7, 30.1 | not run | 48,949 / 348 | 138.0 | +10.6 % |

Other checks:

- **All copies:**
  - 0 inversions and 0 volume misses, unperturbed and on every seed, male seeds included;
  - 0 attachment and pin failures;
  - default-off hash unchanged;
  - suite failures exactly the 42 baseline failures, plus at most the "builds within budget" flake, which passes alone (28/28 off and on for sa49).
- **Brevis × pectineus:** at most 5.68 mm on any seed.
- **The male target is met only unperturbed.** sa49's male total is 77.7 mm. Under perturbation, every male seed is above 82.0, even at 18 rounds (103.6–155.6). The perturbation adds overlap on every body, so the seeds totals are not directly comparable with the unperturbed limit. The star-off path has not been run under the same seeds.

Nothing from this round is merged into the repository.

### Fourth parallel round from the two-member divider: the varied seed-5 spike, the three-member divider's inversion, and the bone rise; the lead combined all three (two combinations meet the bar, not merged)

Bases: the third round's two-member divider with the collide fallback ("two-member base"), and its three-member counterpart ("three-member base"). Three agents worked in parallel on separate copies. The lead then built and checked the combinations, and timed CPU alone on a quiet machine. Overlap totals are in mm, summed over pairs, for ref / male / female / varied. The male target is 82.0.

Causes found:

- **The varied seed-5 spike (sa42).** On seed 5, collide's deepest overlap stalls on one stuck pair, gluteus maximus × vastus lateralis, while the summed overlap keeps falling. Round 10 was kept because its deepest overlap was 0.4 mm lower than round 18's, but it carried 174.6 mm of overlap against 99.7.
  - Fix, star sections only: a later round that holds every volume replaces the kept one if its deepest overlap is within `KEEP_SLACK` = 0.5 mm of the least any held round reached.
  - `KEEP_SLACK` is authored as half the bone threshold. It was not tuned.
- **The three-member divider's inversion (sa43).** Gluteus maximus station 15 on ref seed 6 is first inverted at the laid stage. The cause is the harness's perturbation: it re-fits the normals of a star ring from the mid-surface. The ring is at the muscle's nearly degenerate tapering end. Collide could never undo the inversion, because its guards only reject new ones.
  - Fix, star only: a star field's flipped inner rings are blended from their nearest sound neighbours before round 0. The blend is kept only if fewer rings are turned over.
  - It never triggers unperturbed.
- **The bone rise (sa44).** Nearly all of the rise from the second round's combination to the two-member base is pectineus: +4,954 points. Pectineus goes from about 50 to 745–931 points per side on male, female and varied.
  - Mechanism: the hip pass's packing planes treat bone as a disc, which near the femoral neck and pubis it is not. Without adductor longus in the pass, pectineus ring centres end 2–4.5 mm inside bone at t 0.06–0.14.
  - Fix: a ring centre the packing shift moved to within the margin of bone is pushed back out along the bone's normal.
  - It only partly recovers the rise.
- **The collide fallback** triggered in none of the instrumented runs: the second round's combination, both bases, four bodies unperturbed, and seeds 1–8.

| Copy | Change | Totals | Seeds 1–8, ref: mean, spread | Seeds 1–8, varied: mean, spread | Inversions (seeds) | Bone over / bellies | Fold-free | CPU, alone | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| Two-member base | — | 103.9 / 104.9 / 97.1 / 98.8 | 131.3, 33.4 | 115.1, 79.6 | 0 | 50,206 / 351 | 135.5 | +10.0 % | bar met |
| Three-member base | — | 97.9 / 86.7 / 92.3 / 87.0 | 130.9, 78.8 | 127.7, 63.4 | 1 | 46,551 / 358 | 134.5 | +10.5 % | fails |
| sa42 | keep slack | 96.2 / 104.9 / 97.1 / 86.2 | 127.3, 42.5 | 105.3, 29.8 | 0 | 50,249 / 351 | 134.5 | +11.4 % | bar met |
| sa43 | ring mend (three-member) | 97.9 / 86.7 / 92.3 / 87.0 | 130.3, 78.8 | 127.7, 63.4 | 0 | 46,551 / 358 | 134.5 | +11.3 % | bar met |
| sa44 | bone push | 93.7 / 99.6 / 90.3 / 86.3 | 128.4, 54.8 | 105.6, 30.3 | 0 | 48,942 / 348 | 138.0 | +10.1 % | bar met; bone only partly recovered |
| Lead: all three, three-member | | 98.3 / **116.4** / 83.5 / 95.9 | 124.8, 73.2 | 119.6, 44.6 | 0 | 46,486 / 356 | 137.0 | not timed | rejected. Checked alone, the bone push raises male from 86.7 to 116.4 on this divider |
| Lead: all three, two-member | | 93.7 / 99.6 / 90.3 / 86.3 | 126.7, 55.0 | **102.7, 30.1** | 0 | 48,949 / 348 | 138.0 | +10.6 % | bar met |
| Lead: slack + mend, three-member | | 97.9 / **86.7** / 92.3 / 87.0 | 128.8, 78.8 | 127.1, 63.4 | 0 | 46,560 / 358 | 134.5 | +13.8 % | bar met; seeds spread wide |

Other checks:

- **Every copy:**
  - 0 inversions and 0 volume misses, unperturbed and on every seed;
  - 0 attachment and pin failures;
  - bone no worse than off (off: 51,058 / 364);
  - the default-off hash unchanged.
- **The lead's combinations:** suite failures are exactly the 42 baseline failures, with the flag off and on. The agents' suite runs, made under parallel load, also showed the two budget tests, which pass when run alone.
- **Brevis × pectineus:** no seed is worse than the base range of 3.0–6.0 mm. With the two-member divider, a few varied seeds fall to about 1.5 mm.
- **The male gap is not closed.** The best male total is 86.7 mm (three-member divider, 4.7 over the target), but that path's seed spreads are about double. The two-member path with all three fixes has the tightest seeds and the lowest bone of the two-member runs, with male at 99.6.

Nothing from this round is merged into the repository.

### Third parallel round from the combined code: hip divider again, adductor magnus slot, collide fallback; the lead combined the divider and the fallback (one combination meets the bar, not merged)

Base: the second round's combination (the hip-crossing and deltoid changes). Three agents worked in parallel on separate copies. The lead then built two combinations, verified every number, and timed CPU alone on a quiet machine. Overlap totals are in mm, summed over pairs, for ref / male / female / varied. The off totals are 123.3 / 74.5 / 96.7 / 92.4. The male target is 82.0.

| Copy | Change | Totals | Seeds 1–8, ref: mean, spread | Seeds 1–8, varied: mean, spread | Inversions (seeds) | Bone over / bellies | CPU, alone | Verdict |
|---|---|---|---|---|---|---|---|---|
| Base | — | 108.3 / 107.2 / 101.5 / 97.3 | 148.8, 108.4 | 113.5, 25.4 | 0 | 45,237 / 349 | +9.6 % | bar met |
| Magnus slot (sa38) | the earlier thigh-shape slot fix | 120.6 / 127.6 / 138.6 / 105.5 | 146.7, 172.1 | 139.0, 38.9 | 0 | 45,224 / 346 | +8.7 % | worse on every body; not kept |
| Collide fallback (sa39) | keeps the best valid round when round 0 would be kept | the same as the base | the same as the base | the same as the base | 0 | the same as the base | +9.3 % | bar met; the reproduction falls from 826.4 to 184.4; it never triggers on the base |
| Divider, three members, + fallback (lead) | hip divider over brevis, pectineus, longus | 97.9 / **86.7** / 92.3 / 87.0 | 130.9, 78.8 | 127.7, 63.4 | **1** (ref seed 6: gluteus maximus, 1 section) | 46,551 / 358 | +10.5 % | fails: an inversion under perturbation; male 4.7 over the target |
| Divider, two members, + fallback (lead) | hip divider over brevis, pectineus | 103.9 / 104.9 / 97.1 / 98.8 | 131.3, 33.4 | 115.1, 79.6 | 0 | 50,206 / 351 | +10.0 % | bar met; male over the target; varied seed 5 is 174.6 |

Other checks:

- **Both combinations:**
  - 0 inversions and 0 volume misses unperturbed;
  - 0 attachment and pin failures;
  - fold-free 134.5 (three members) and 135.5 (two members), both ≥ 95;
  - bone no worse than off (off: 51,058 / 364);
  - default-off output bit-identical (hash checked);
  - suite failures exactly the 42 baseline failures, with the flag off and on;
  - both budget tests pass when run alone.
- **Brevis × pectineus, deepest per seed:** about halved by the divider. On the base it was 7.5–11.2 mm. With the divider it is 3.0–6.0 mm on both bodies.
- **The fallback in the combinations:** it never triggered. The three-member combination's results equal the divider agent's own results to the decimal, perturbed seeds included.
- **Harness order, checked:** the divider agent's seeds harness ran the hip pass before the thigh divider, but the library runs it after. Re-run in library order, the results are identical to the decimal. The hip pass and the thigh divider work on separate stretches of the thigh (the hip range fades out where the divider fades in), so the order does not matter. The earlier seeds results stand.

Nothing from this round is merged into the repository.

### Second parallel round: hip-crossing muscles, a hip-region divider, and small fixes; the lead combined the hip and deltoid changes (bar met, not merged)

Following your ruling of 2026-12-18, three tasks ran in parallel on separate scratch copies. Each started from the base: the eleventh attempt plus the tendon-end fix. The lead checked each result and timed CPU with nothing else running, switch off against on for the same code. All copies leave the switch-off output unchanged (the same hash as today's code). Run alone, both budget tests pass on every copy.

**Hip-crossing muscles on today's sections (bar met).**
- iliopsoas (so psoas and iliacus together), the short rotators (the gemelli, obturator internus and quadratus femoris), piriformis and gluteus minimus now keep today's sections with the switch on. The ids are muscle record ids, because one record is built as one field.
- Leaving iliopsoas on star sections was clearly worse, so it moves with the others.
- Overlap by body (reference / male / female / varied):
  - totals 109.4 / 108.0 / 108.0 / 100.4 mm, against the base's 122.7 / 123.4 / 135.9 / 130.4;
  - the rest group fell by 19.5 / 15.4 / 25.9 / 25.3 mm.
- Fold-free sections: 137, down from 162, because more muscles use today's sections. Bone points: 45,774. Bellies touching bone: 349.
- No inversions, no volume misses, no attachment or pin failures. Both suites equal the 42 baseline failures.
- CPU: +9.5 % and +8.9 %.
- Seeds 1–8 (mean / minimum / maximum, spread, mm):
  - reference: 152.1 / 107.5 / 222.1, spread 114.6 (base 187.0, spread 116.3);
  - varied: 119.6 / 109.0 / 131.7, spread 22.7 (base 172.7, spread 155.2).

**Hip-region divider for adductor brevis and pectineus (bar not met, not kept).**
- A second packing pass over the top of the thigh (t 0.02–0.32), for brevis and pectineus only.
- Brevis × pectineus dropped in every seed: reference from 6.2–10.8 mm to 3.5–5.5; varied from 7.1–11.0 to 1.4–6.2. Seeds 1–8 became much steadier: spread 52.2 mm on reference, 38.3 on varied.
- Not met:
  - the unperturbed totals rose on reference, male and varied (132.7 / 133.7 / 148.3 mm);
  - so did the thigh (packed) group;
  - brevis × longus rose in 4 of the 8 reference seeds;
  - bone points rose to 50,222, still within the switch-off limit but worse than the base.
- Adding longus, magnus or gracilis made results unstable. One run reached an overlap sum of 826 mm, because the collision step falls back to the laid state when no round keeps every volume.
- CPU: +14.8 % and +14.2 %.

**Piriformis and obturator internus ends, and deltoid (partly met).**
- Piriformis/obturator internus: the obturator internus end ring, which is fixed at its attachment, lay 2.5–4.6 mm inside piriformis's flared section. An authored, tuned weight on the push from a fixed end ring (8×) cut this to 2.5 / 3.0 / 0 / 0 mm.
- Deltoid on today's sections: removed its pairs with triceps and infraspinatus from the top 15 on every body.
- Combined: the reference total rose by 1.0 mm, and the rest group got worse on reference and male, so the targets were not met.
- Once the hip-crossing muscles keep today's sections, the end-ring weight no longer applies to this pair.

**Hip-crossing muscles plus deltoid, combined by the lead (bar met).**
- The hip-crossing change plus deltoid on today's sections. The end-ring weight and the hip divider are left out.
- Overlap totals: 108.3 / 107.2 / 101.5 / 97.3 mm.
- Group split (thigh / back / rest):
  - reference 71.2 / 16.3 / 20.8;
  - male 65.6 / 15.9 / 25.8;
  - female 71.2 / 9.9 / 20.3;
  - varied 53.7 / 12.0 / 31.5.
- Fold-free sections: 136.5. Bone points: 45,237. Bellies touching bone: 349.
- No inversions, no volume misses, no attachment or pin failures. Both suites equal the 42 baseline failures.
- CPU, timed alone: 37.6 → 41.2 s and 38.0 → 41.2 s, +9.6 % and +8.4 %.
- Seeds 1–8:
  - reference: 148.8 / 106.1 / 214.5, spread 108.4;
  - varied: 113.5 / 101.5 / 126.9, spread 25.4.
  - No inversions and no volume misses in all 16 runs.
- Against the switch off (123.3 / 74.5 / 96.7 / 92.4 mm), the totals are now lower on reference, and within 5 mm on female and varied. Male is still 33 mm higher. Nearly all of what remains is in the adductor region: the top reference pairs are adductor magnus × gracilis 9.3 mm, brevis × pectineus 8.8, and adductor magnus's two parts against each other 8.0.

The 25 mm site limit is unchanged. Nothing goes into the repository.

### Three parallel attempts from the eleventh attempt's code: thigh shape, tendon ends, and a diagnosis of the remaining pairs (none merged)

You asked for three independent tasks to run side by side on separate scratch copies. Each started from the eleventh attempt's code, and the lead checked each one. The switch-off output is unchanged in both copies with code changes (the same hash as today's code).

**Tendon ends (bar met, not merged).**
- Cause: a star field's settle step made its end rows flush with the bone, but the collision rounds and the final thinning then moved them again.
- Fix: the collision step now makes the end rows flush once more as its last action. The change is in `collide.ts` and `fascicles.ts`.
- Result: the four "tendon ends lie flush" tests now pass and no other test is newly failing. Switch off: the same 42 failures. Switch on: 42, down from 46.
- Run alone, "builds within budget" passes. It had only failed while the three agents were sharing the CPU.
- Unchanged against the eleventh attempt: no inversions, volumes within ±3 %, no attachment or pin failures. Overlap is essentially the same (reference 122.7 mm against 122.6).
- Fold-free sections: 162. Bone points: 46,227.
- CPU, timed by the lead with nothing else running, switch off against on for the same code: 38.1 → 42.0 s and 37.7 → 42.0 s. That is +10.2 % and +11.4 %, within the +20 % limit.

**Thigh shape and stability (bar not met, not merged).**
- Cause: the thigh divider estimated a muscle's area in the plane as its volume divided by how far its centre line runs along the bone. A muscle that fans out at a slant, such as adductor magnus, covers more of the bone than its line runs along, so its cell came out too large. On the reference body at t = 0.30: 97.5 cm² against about 79 cm².
- Fix (star fields only): each slab's area now uses the stretch of bone that slab actually covers. This adds one constant, `FACE_SHARE = 0.5`, which is authored and tuned.
- What improved:
  - Reference body, seeds 1–8: the spread of the total halved (57.9 mm against 116.3), and the mean improved (170.8 against 187.0).
  - Varied body: the spread fell to 94.7 mm (from 155.2).
  - All 16 perturbed runs: no inversions and no volume misses.
  - Fold-free sections: 167. Bone points: 46,272. Bellies touching bone: 344.
  - The suite matches the eleventh attempt in both states.
  - CPU, lead-timed: +11.2 % and +12.2 %.
- Not met:
  - The varied body's mean total got worse: 181.9 mm against 172.7.
  - Adductor brevis, pectineus and the vastus medialis obliquus still do not have their own space. Brevis × pectineus overlaps by 8.1–8.9 mm. Both muscles sit mostly above the start of the divider's range (t = 0.2). Pectineus has none of its volume inside the range, and brevis only 6–11 of its 145 cm³. Starting the range at 0.15 or 0.1 made the result unstable (a 465 mm outlier and an extra inversion), so that change was rejected.
- What remains of the run-to-run variation comes from hip muscles outside the divider: iliacus against the short rotators and gluteals, and gluteus maximus against the long head of biceps femoris.

**Remaining pairs outside the thigh and back (read-only diagnosis).**
- Which pairs these are: any pair with a hip or shoulder member. Adductor pairs are counted in the thigh (packed) group, because membership follows the compartment.
- Extra overlap with the switch on, against off, by body (reference / male / female / varied): 30.0 / 30.5 / 37.1 / 49.0 mm. By cause:
  - Star build where the muscles cross the hip (iliacus, obturator internus, gemelli, piriformis, gluteus minimus): 11.7 / 17.8 / 11.5 / 23.0.
  - Knock-on effects of the collision step: 9.5 / 3.7 / 13.8 / 9.8.
  - Gluteus maximus against the hamstrings and vastus: 5.0 / 9.3 / 4.4 / 6.5.
  - Piriformis against obturator internus, where their end rings meet at the greater trochanter: 6.2 / 3.9 / 0 / 3.0.
  - Deltoid against triceps and infraspinatus: 1.9 / −1.2 / 7.4 / 4.0.
  - Thigh divider: 0 / 1.8 / 4.4 / 8.3.
  - Back sheets against star muscles: 0.
- How classes were assigned: by the diagnosis agent's own rules, inferred from where and when each pair appears. The lead spot-checked them.

**Not changed:** the 25 mm site limit stays as it is, because the thigh's run-to-run variation is only partly resolved. Nothing goes into the repository: the whole star chain is still on scratch copies.

### Star-shaped sections, eleventh attempt: the four back sheets keep today's sections (bar met, not merged)

Your ruling of 2026-12-18: keep trapezius, latissimus dorsi, rhomboids and serratus anterior on today's sections with the switch on, keep star sections for the rest, and check the 25 mm thigh site limit on perturbed runs. Starts from the tenth attempt's code (verified identical). Scratch only; the default-off output is unchanged (hash checked).

What changed: one authored list of the four sheet muscles in fascicles.ts. Those fields never become star fields, so every later star-only step treats them as with the switch off. Collisions between star and non-star muscles were already handled.

Final result, switch on (lead-verified):

| Body | Pairs / sum (mm) | Tenth attempt | Baseline | +10 % limit |
|---|---|---|---|---|
| Reference | 36 / 122.6 | 47 / 149.7 | 44 / 123.3 | 135.6 |
| Male | 36 / 123.4 | 50 / 159.5 | 34 / 74.5 | 82.0 |
| Female | 43 / 135.9 | 59 / 173.1 | 38 / 96.7 | 106.4 |
| Varied | 43 / 130.4 | 55 / 177.2 | 39 / 92.4 | 101.6 |

Where it is (sum in mm, switch on against off): packed limbs 64.9/102.7, 65.2/57.2, 73.1/79.2, 58.3/79.1; back and trunk 16.3/9.2, 16.9/6.5, 10.5/2.3, 12.3/2.5; rest 41.4/11.4, 41.3/10.8, 52.2/15.1, 59.8/10.8.

Bar items:
- No inverted sections on all eight body sides.
- Fold-free 162 of 228 (the tenth attempt had 171).
- Volumes within 3 % in the evaluator, the full run and the perturbed runs.
- Attachments 0; pins 0.
- Bone points 46,253 against 51,058 off. Bone bellies 347 against 364.
- Processing time against the same code switched off: evaluator +12.0 % (41.9 s against 37.4 s), full run +8.4 % (82.7 s against 76.3 s).

All met. The overlap total is within the +10 % limit on the reference body only.

Suite: off, the same 42 failures. On, 46. Spinalis winding and serratus anterior ×4 are fixed. Tendon ends flush ×4 still fail: star end rings of subscapularis, gluteus medius, obturator internus and psoas sit 0.1–1.0 mm deeper than their end nodes. No new failures.

Thigh site limit on perturbed runs (the suite's perturbation, seeds 1–8, reference and varied bodies, switch on; total overlap sum mean / min / max in mm; no inversions and no volume misses in any of the 48 runs):

| Limit | Reference | Varied |
|---|---|---|
| 15 mm | 168.5 / 140.7 / 253.6 | 165.3 / 144.8 / 203.2 |
| 25 mm | 187.0 / 137.6 / 253.9 | 172.7 / 120.1 / 275.3 |
| 40 mm | 165.3 / 127.4 / 183.9 | 157.8 / 127.2 / 218.3 |

Unperturbed at 40 mm (lead run): reference 49 / 156.1, male 55 / 187.5, female 42 / 121.4, varied 47 / 129.3. This is worse than 25 mm on the reference and male bodies, better on female, and about even on varied.

No limit value is stable. A 0.2 mm jitter moves the reference total between about 128 and 254 mm whichever limit is used. The limit is left at 25 mm.

Not merged.

### Star-shaped sections, tenth attempt: the thigh divider keeps each muscle near where it is built (bar met on this run, not merged)

Your ruling of 2026-12-18: rework the thigh space divider around adductor magnus, starting from the ninth attempt's code (verified identical). Processing time and bone points were added to the bar. Scratch only; the default-off output is unchanged (hash checked).

Diagnosis (reference body, t = 0.30):
- Adductor magnus is given about 97 cm² because its built sections are that large (40–80 cm² per station, peaking at 125 cm²), not because of the divider.
- The divider then moved its neighbours' assigned spots to about 126–128 mm from the femur (semimembranosus, semitendinosus, biceps femoris long head), against built positions 9–40 mm out.
- Adductor brevis, pectineus and vastus medialis obliquus have almost no volume in the packed range and get no space.

What changed (authored constants):
- **Site leash:** each star muscle's assigned spot stays within 25 mm of where it is built. Authored; 15 mm and 40 mm were each tried once and were worse overall. Neighbours now sit 25–70 mm out and none lies outside the limb.
- **Final thinning:** an over-large star muscle is now thinned to its volume by bisection on the remeasured volume, not by one linear scale. Star sections are not linear in thickness, so the single scale had overshot.
- **Speed:** the ray-clearance memo is kept across collide rounds, and collide shares the builder's bone-distance cache. Output is identical with and without these.

Correction: the seed-7 volume failure with the switch on was trapezius at 0.891, not adductor magnus. The test's title still names adductor magnus from the earlier baseline failure, and the eighth and ninth attempts were reported from that title. Every collide step on trapezius was refused by the inversion guard, and the old final scale then overshot. The bisection fixes it.

Final result, switch on (lead-verified):

| Body | Pairs / sum (mm) | Ninth attempt | Baseline |
|---|---|---|---|
| Reference | 47 / 149.7 | 58 / 188.5 | 44 / 123.3 |
| Male | 50 / 159.5 | 59 / 190.5 | 34 / 74.5 |
| Female | 59 / 173.1 | 68 / 207.5 | 38 / 96.7 |
| Varied | 55 / 177.2 | 64 / 205.0 | 39 / 92.4 |

Where it is (sum in mm, switch on against off): packed limbs 64.6/102.7, 64.9/57.2, 73.0/79.2, 56.6/79.1; back and trunk 44.0/9.2, 53.5/6.5, 47.9/2.3, 62.2/2.5; rest 41.2/11.4, 41.0/10.8, 52.2/15.1, 58.4/10.8.

Bar items:
- No inverted sections on any of the eight body sides.
- Fold-free 171 of 228.
- Volumes within 3 % in the evaluator, the full run and the perturbation harness.
- Attachments 0; pins 0.
- Bone points 49,401 against 51,058 off. Bone bellies 347 against 364 off.
- Processing time against the same code switched off: evaluator +15.9 % (43.7 s against 37.7 s), full run +14.6 % (84.7 s against 73.9 s).
- Suite: off, the same 42 failures. On, 51: the seed-7 failure is gone, and nine remain over the off list (closed mesh, serratus anterior ×4, tendon ends ×4).

All met on this run. Not met: the overlap totals are still 1.2–2.1 times the +10 % limit. The back is unchanged and left open.

Caveats:
- The 25 mm leash was chosen from three values with large swings between them (female packed sum 106 at 15 mm, 73 at 25 mm, 60 at 40 mm), so the packed result may be a favourable draw.
- Adductor magnus's oversized build and the three muscles without space are unchanged.

Not merged.

### Star-shaped sections, ninth attempt: a collision step that moves both muscles (partly met, not merged)

Your ruling of 2026-12-17: rebuild the star collision step ahead of the thigh divider. It started from the eighth attempt's code, verified identical. Scratch only; the default-off output is unchanged (hash checked).

What changed (authored constants):
- A step that would flip a section is retried with the flipping stations and their neighbours held, up to two tries, then falls back to a smaller share.
- Each muscle in an overlapping pair takes its share of the push weighted by how free its rays are, so a pinned or held muscle gives way less.
- Cheaper ray clearance (skips rays whose neighbourhood barely moved, and rings clear of obstacles), a stop for the build's centre shift, and a faster obstacle lookup with identical values.
- Letting pinned and end rings move within a bound was tried and made the reference body worse (202.7–209.3 mm against 188.5), so it is not kept.

Final result, switch on (lead-verified):

| Body | Pairs / sum (mm) | Eighth attempt | Baseline |
|---|---|---|---|
| Reference | 58 / 188.5 | 60 / 213.2 | 44 / 123.3 |
| Male | 59 / 190.5 | 64 / 219.0 | 34 / 74.5 |
| Female | 68 / 207.5 | 55 / 194.5 | 38 / 96.7 |
| Varied | 64 / 205.0 | 60 / 195.3 | 39 / 92.4 |

Where it is (sum in mm, switch on against off): packed limbs 105.1/102.7, 85.3/57.2, 107.6/79.2, 78.5/79.1; back and trunk 43.5/9.2, 62.0/6.5, 53.3/2.3, 64.1/2.5; rest 39.9/11.4, 43.2/10.8, 46.5/15.1, 62.5/10.8.

- Met: no inverted sections, on both sides of all bodies. Fold-free 169 of 228. Volumes within 3 % in the evaluator and full run. Attachments 0, pins 0. Bone bellies 341 against 364 off.
- Not met:
  - Bone points 51,977 against 51,058 off (+1.8 %).
  - The varied body's seed-7 test still fails with the switch on. (Corrected in the tenth attempt: the muscle out of range is trapezius at 0.891, not adductor magnus; the test's title still names the muscle from the earlier, baseline failure.)
  - Moving pinned and end rings was not delivered.
  - Processing time is over by a small margin, see below.
  - The overlap totals are still 1.5–2.2 times the +10 % limit.
- Processing time (CPU, evaluator, run alone):
  - Switch on is +21.6 to +21.9 % over the same code with the switch off. The faster obstacle lookup speeds up the off path too.
  - Against today's unchanged code it is +10.9 % (47.9 s against 43.2 s).
  - The full run is +19.7 %.
- Suite: off, the same 42 failures. On, the same 52 as the eighth attempt.

Not merged.

### Back and trunk layering step (stopped, nothing kept, not merged)

Your ruling of 2026-12-17: lay the back and trunk muscles in depth order, judged at the final result under the same limits. Scratch only; the default-off output is unchanged (hash checked).

Where the back overlap comes from (sum in mm, switch off against on, lead-verified from the stage data):

| Body | First build | Laid | Final |
|---|---|---|---|
| Reference | 77.6 against 161.0 | 78.9 against 146.0 | 9.2 against 68.3 |
| Male | 73.2 against 151.2 | 69.1 against 138.4 | 6.5 against 75.9 |
| Female | 71.2 against 175.2 | 70.9 against 157.9 | 2.3 against 60.0 |
| Varied | 68.7 against 155.4 | 68.7 against 134.1 | 2.5 against 66.9 |

- The star build about doubles the back overlap before anything is laid.
- Laying changes little in either mode.
- With the switch off, collide closes it almost entirely by moving mesh points freely. With it on, collide moves radii and bounded centres only, and leaves 60–76 mm.

Tried and dropped:
- Clearing the build against deeper muscles as well as bones. Final back fell to 42.7 / 60.9 / 59.5 / 63.0, but totals stayed at or above the eighth attempt (53/185.2, 65/206.1, 61/194.3, 68/229.4) and the varied body got worse. This change is not limited to the back.
- A depth-ordered laying pass for the back (authored order, radial moves under the inversion guard). It cut laid back overlap on the reference body from 146 to 114, but final back was 72.7–73.0 against 68.3, and the rest got worse.

What blocks it: the deepest remaining pairs (longissimus and iliocostalis inside trapezius, about 10 mm each) sit at the deeper muscles' end rings. The iliocostalis pins sit on rib edges, and the latissimus dorsi origin is pinned over multifidus and erector spinae. Moving only the shallower muscle radially can't clear them, and larger trapezius and latissimus moves were refused because they inverted a section.

Not merged.

### Star-shaped sections, eighth attempt: packing re-aimed at the final overlap (not met, not merged)

Sent back to packing under your ruling that overlap is held at the final result. Scratch only; the switch is off by default and the default-off output is byte-identical (hash checked).

What changed (all authored constants in the scratch star code): the packing shift and ray caps were effectively lifted (0.5 to 10), and the builder's bone-clearance centre shift now backs off (shares 1, 0.5, 0.25, 0) to the largest share that adds no inverted section.

Why "build the stars through the packing cells" was not done: the plane solver itself places small thigh muscles outside the limb. Adductor magnus gets a cell of about 97 cm² that pushes semimembranosus, semitendinosus and adductor longus cell sites about 126 mm from the femur axis, against built rings about 20 mm out. Adductor brevis, pectineus and part of vastus medialis have almost no volume inside the packed range and get no cell. An elliptical-reach variant cut packed overlap but inverted adductor magnus at final; it was dropped.

Final result, switch on (lead-verified):

| Body | Pairs / sum (mm) | Earlier attempt | Baseline | Worst (mm) |
|---|---|---|---|---|
| Reference | 60 / 213.2 | 66 / 205.3 | 44 / 123.3 | 10.66 |
| Male | 64 / 219.0 | 74 / 229.1 | 34 / 74.5 | 8.33 |
| Female | 55 / 194.5 | 66 / 187.5 | 38 / 96.7 | 10.55 |
| Varied | 60 / 195.3 | 68 / 206.9 | 39 / 92.4 | 6.93 |

- Overlap bar (+10 % per body): missed by 1.6 to 2.9 times.
- Inverted sections: none on any body (the trapezius inversion is fixed; it came from the builder's bone-clearance shift).
- Fold-free 172 of 228 (23 off). Volumes all within 3 % in the main runs; attachments 0; pins 0; bone 173 bellies / 25,074 points against 185 / 25,501 off.
- Bellies passing every check including overlap: 5 of 114 against 2 off.

Where the overlap is (final, switch on against off, sum in mm):

| Body | Packed limb pairs | Back and trunk pairs | Rest |
|---|---|---|---|
| Reference | 102.1 against 102.7 | 68.3 against 9.2 | 42.8 against 11.4 |
| Male | 88.6 against 57.2 | 75.9 against 6.5 | 54.5 against 10.8 |
| Female | 106.2 against 79.2 | 60.0 against 2.3 | 28.2 against 15.1 |
| Varied | 81.8 against 79.1 | 66.9 against 2.5 | 46.7 against 10.8 |

The back group (trapezius, erector spinae, multifidus, latissimus dorsi, quadratus lumborum, serratus anterior, rhomboids and their gluteus maximus pairs) goes from 2–9 mm to 60–76 mm with the switch on, which alone breaks the bar. Packed limb overlap is back to baseline on two bodies.

Suite: off, the same 42 failures. On, 52 failures: 10 new, 0 fixed (the earlier attempt had 14 new).
- Fixed: inverted cross-section ×4; builds within budget.
- Still failing: closed, consistently wound mesh (erector spinae spinalis wound inward); serratus anterior settled no more folded than raw ×4; tendon ends lie flush ×4 (star settle and collide move radii only, so end rings are not flushed).
- New: varied body seed 7, a volume miss at 0.891. (Corrected in the tenth attempt: the muscle is trapezius, not adductor magnus as first reported from the test's title, and the packing caps were not the cause.)

Processing time (CPU, run alone): +99 % on the full run (164.5 s against 82.5 s), +92 to +96 % on the evaluator. The F29 limit is 20 %. Most of the cost is the star collide (about 7 s per body per side), then bone clearance in the build.

Not merged.

### Your ruling of 2026-12-17: overlap is held at the final result

- **Where overlap is judged.** The overlap requirement is judged at the final result, not after packing. Packing's in-range overlap miss (thigh worst 29.7 mm against 18.5 mm today) is passed on to the collide rebuild.
- **If collide cannot meet the overlap bar.** The packing step goes back for a targeted overlap pass. The bar is overlap within +10 % of today on every body at the final stage.
- **The trapezius volume miss.** The female trapezius volume miss (0.969 after packing) must end within 3 % at the final stage.

### Star-shaped sections, seventh attempt: a collide that keeps the rings; the overlap bar is not met; not merged

With the star switch on, collide changes only ray radii and makes bounded in-plane centre moves. It keeps:

- per-pair damping (0.7);
- the L1m volume hold;
- the inversion guard;
- pinned rings fixed.

With the switch off the output is bit-identical (lead re-hashed; the off suite gives the same 42 failures).

Lead-verified at the final stage. Today's figures are in brackets:

| Criterion | Result | Verdict |
|---|---|---|
| Overlap, pairs / sum / worst (ev) | ref 66 / 205.3 / 7.49 (44 / 123.3 / 6.87); male 74 / 229.1 / 7.63 (34 / 74.5 / 6.54); female 66 / 187.5 / 7.66 (38 / 96.7 / 4.99); varied 68 / 206.9 / 6.24 (39 / 92.4 / 5.42) | **fails**: 1.5–3× today, against a +10 % bar |
| Fold-free | 181 of 228 [7] | met (bar 95) |
| Volume within 3 % | all bellies, both sides | met |
| Female trapezius volume | 0.987 after packing, 0.999 final | met (your ruling) |
| Attachment failures | 0 | met |
| Bone | within today's figures | met |
| Inversions | 1 per body (trapezius) | **fails** |
| Bellies passing every check, including overlap, of 114 per body | ref 3, male 4, female 1, varied 3 [2 / 1 / 0 / 0] | **fails**; overlap is the main failing check |
| CPU, 4 bodies | +70 % against the switch off | **over the F29 20 % budget** |
| Suite with the switch on | 0 of the 42 fixed; 14 new | **fails** |

The 14 new suite failures are:

- builds within budget
- closed, fixed layout
- no cross-section inverted (×4)
- serratus anterior "settled no more folded than raw" (×4)
- tendon ends lie flush (×4)

The worst overlaps are mostly the adductor part of adductor magnus engulfing its neighbours:

- biceps femoris long head 13.1 mm
- semitendinosus 10.5 mm
- adductor brevis 9.2 mm
- adductor longus 8.7 mm
- semimembranosus 8.6 mm

Back pairs follow: trapezius × iliocostalis 9.0 mm, and latissimus dorsi × multifidus and longissimus. Overlap was already higher than today before collide (laid-stage sum about 970 against 636), and no collide setting brought it under about 160 per body.

**Next, per your ruling.** Packing goes back for a targeted overlap pass, which is running. The plane solution is fed into the star construction for packed muscles:

- each packed muscle's line runs through its cell centroids;
- its radii come from the cell boundaries;
- muscles without cells become obstacles or get their own cells.

This removes the post-hoc moves of 50–100 mm and the engulfment. It is judged at the final stage against the same bar.

### Continuity restated per length (your option B, applied)

**What changed.** The per-station bound ("no area jump between stations over 25 % of the largest section") is replaced by a bound on how fast the section changes per length along the muscle.

The measure is the change of the section's equivalent radius √(A/π) per length of the centroid line: `taper`, in m/m. 1 means a centimetre of radius per centimetre along, a surface at 45° to the muscle's line. This is the area change per centimetre, expressed through the radius. On a raw area or area-share scale, the same bound would be loose for big muscles or tight for short ones.

**The bound: `TAPER_LIMIT = 1`, AUTHORED** (validate/muscles.ts, with the reasoning in its comment): a section that widens faster than the muscle runs is a step, not a taper.
- As for the bend, pairs of stations both under 2 % of the largest section (a tendon's very end) are left out.
- The pinch (70 %) and bend (30° per station) bounds are unchanged. The bend is still per station, so it still depends on the station spacing, but your ruling did not cover it.
- `areaJump` is still reported, but no longer fails a muscle.
- Changed: the continuity test in `muscle-foundation.test.mjs`, the demo panel's check (`validate/report.ts`) and its label in `examples/anatomy.html`.

**Tight enough?** On the round-4 tree (4 bodies, 228 belly cases), the median taper is 0.61 and the 70th percentile 1.04. The worst are the known crumpled bellies:
- adductor magnus 4.9–5.2;
- gluteus minimus 3.2–4.5;
- trapezius 2.2–2.8 (its pinch);
- adductor brevis 2.4–2.7.

**Suite:** 1013 tests, 42 fail, the same 42. The 4 continuity tests still fail; only their names changed.

**Which failures were artefacts of the station count:**

| | Belly cases failing continuity (of 228) |
|---|---|
| Old rule | 224 |
| New rule | 155 |
| Failed only on the 25 % per-station jump, now passing | 69 |
| Still failing | 155: pinches 65, bend > 30° 119, taper > 1 72 (a case can fail on more than one) |

Per body, continuity passes on ref 18/57, male 19/57, female 17/57 and varied 19/57 bellies. It was 1/57 or fewer before. The rest are real geometry defects.

### Attachment moves: cervicale merged; teres major went to the builder redesign

See [attachments-before-after.md](attachments-before-after.md), "Round 5". The cervicale point (trapezius and rhomboid minor) moved 0.65 mm. It is now 0.14–0.15 mm outside the bone on all 4 bodies, and the mesh vertex depth there is 0.00–0.19 mm.

- **Suite:** unchanged at 42 failures.
- **Overlap:** the male body's worst overlap rose from 4.62 to 6.54 mm, at the erector spinae pair. This comes from the solver's order sensitivity, not from contact with the moved muscles.

Teres major was not moved. The only fix was a 7.5 mm move fitted to an erratic response, and the cause is the builder settling interior nodes into bone.

### Clean-builder prototype (medial and posterior thigh): did not move the pass count; not merged

This builder is opt-in (`builder: "clean"`, 8 record ids). With the option off, every field is bit-identical. There are 80 belly-sides over the 4 bodies.

| Stage | Builder | Crossing pairs | Crossed sections | Twist > 45° | Backward steps | Continuity fails | Bone worst mm / bellies > 0.5 | Volume off > 3 % |
|---|---|---|---|---|---|---|---|---|
| raw | baseline | 14,966 | 247 | 48 | 134 | 80 | 7.76 / 80 | 0 |
| raw | clean | 2,767 | 22 | 7 | 47 | 80 | 4.88 / 17 | 44 |
| final | baseline | 110,637 | 875 | 54 | 323 | 80 | 13.07 / 77 | 0 |
| final | clean | 107,005 | 796 | 18 | 271 | 80 | 14.20 / 63 | 33 |

**Pass every check:** 0/80 before and 0/80 after.

**Whole-body overlap (pairs / sum / worst):**

| Body | Baseline | Clean |
|---|---|---|
| ref | 44 / 123.6 / 6.87 | 71 / 257.7 / 8.78 |
| male | 34 / 71.0 / 4.62 | 57 / 194.3 / 7.10 |
| female | 38 / 97.2 / 4.99 | 67 / 195.3 / 6.82 |
| varied | 39 / 92.5 / 5.42 | 59 / 208.0 / 7.88 |

CPU was 1.9× baseline. The suite showed no real new failures and none fixed.

The one allowed collide change (re-cleaning after each round) raised the overlap sum by 29–113 %, so it was rejected.

**What it shows:**
1. The builder alone cannot fix this. Pack and collide undo the clean raw shape: 2,767 crossing pairs at raw become 107,005 at final. The redesign has to put packing and collision inside the same parametrisation.
2. The curvature cap and the 3 % volume target cannot both hold on these records. Biceps heads, semimembranosus and adductor brevis reach only 16–73 % of target.
3. **Continuity fails 80/80 even at raw on the smoothed builder.** The area jump per station is 0.40–0.71, against the 0.25 bound. The bound is authored (§0.57): "no area jump between stations over 25 % of the largest section". It is set per station, so it depends on the station count, and it counts the tendon-to-belly ramp at the musculotendinous junction. At 32 stations, 52–54 muscles per run failed it; at 18 stations, 56. You ruled option B on 2026-12-17 (next section).

## Round 4: the 42 failures diagnosed; nothing merged (2026-12-17)

Three subagents each worked in their own copy of the round-3 + F29 tree, with R4-FAILS (42) as the baseline. **No source change was merged. The tree is still at round 3 + F29: 1013 tests, 971 pass, 42 fail.**

### Bone (13 failures): partial fix, held as a candidate

**Diagnosis.** The vertex tests (strict, Decision A, architecture) fail on 22 muscle-body cases. Most are 1–4 mid-belly vertices, 0.5–3.2 mm deep. Decision A matches strict exactly, so no enthesis exception applies. The boneCrossing test (surface, interior and edges) is a different scale: 46–49 muscles per body, up to 16 mm.

**Mechanism.**
- `settle` runs once, and the repin/normal update after it pulls faces back into bone, especially on concave bones (obturator internus, iliacus, adductor brevis).
- Its inversion guard falls back to no push.
- Nodes held to an attachment cannot move.

**Candidate.** `clearBone`, at the end of `collide`, re-settles each muscle up to 6 times and keeps the clearest state. It then thins deep interior nodes with the existing `flushHalf`, skipping pinned and end nodes. The result is kept only if the muscle is no deeper and volume stays within 2.5 %. Constants are authored. The 0.5 mm limit is unchanged.
- Offenders fall from 22 to 11. Obturator internus, inferior gemellus, psoas, adductor magnus, adductor brevis and rectus femoris are cleared.
- **None of the 13 tests passes.** There are no new failures, inversions stay at 0 and volumes are OK.
- Overlap is slightly worse: pairs 45/34/39/40 against 44/34/38/39, and sum +1.6 mm on ref, +1.7 on female and +1.3 on varied. Worst overlap is unchanged.
- **Not merged.** It fixes no test and costs a little overlap. It is held for your decision.

**What remains is mostly data, not the builder.**
- **teres major (all 4 bodies):** its pinned nodes' mid-surface lies 1.6–2.8 mm inside the scapula, which points to the attachment points.
- **trapezius (ref, male) and rhomboid minor (ref):** the attachment point itself sits 0.50–0.51 mm inside bone.
- **Not yet diagnosed:** iliacus (ref, male, varied) and longissimus (varied, pinned node 0.62 mm).
- **varied semimembranosus:** the fix was refused by the volume guard.

### Section shape (20) and VL/GM thickness (4): systemic, no fix

**Diagnosis.** Almost every belly fails one of the five shape checks on every body, and continuity fails for every belly. The 4×6 tests are the union of failures spread over the whole set. Only infraspinatus, rhomboid major, pectoralis minor and quadratus lumborum are nearly clean.

**Mechanism.**
1. **The raw builder output is already folded** (obturator internus 1668 crossing pairs and 13 crossed sections; gluteus maximus 1105 and 17; TFL 1507 and 14). Edge paths wander 10–40 mm sideways between stations about 25 mm apart. A half thickness of 6–9 mm offset from a mid-surface that curves more tightly than that crosses itself. At tendon ends, paths converge to a few-mm cluster with no consistent order.
2. **collide makes many muscles worse** (pectineus 1 → 642 crossing pairs, adductor brevis 198 → 2148, semimembranosus 158 → 1681), because its only shape guard is on inversion.

**Tried and rejected:** extending collide's guard to also reject crossed sections, backward steps and twist above 45°. It kept the shapes at their laid state, but overlap roughly quadrupled (ref 89 pairs, sum 476 mm, worst 17.8 mm) and CPU rose to 118 s. It cleared no test, because the raw folds remain.

**Conclusion:** the fix is a builder design change. Either the thickness is limited by the mid-surface's across-curvature, or the paths are smoothed across before offsetting. Both interact with the 3 % volume targets and with the pinned attachments. This is not a tweak. VL/GM thickness was not reached.

### Overlap above 1 mm (5): slow convergence in crowded compartments, no fix

**Diagnosis.** The deep pairs are almost all in the medial thigh and the hamstrings: adductor magnus parts against vastus medialis, adductor longus and brevis; and semimembranosus against its neighbours, 3.7–6.9 mm. The erector spinae columns reach 3.5–5.4 mm. The deepest points are mid-belly, not at pins. Only the adductor magnus × adductor brevis contact at the shared pubic origin is anatomically shared space.

**Mechanism.** Overlap is still falling at round 16. At 32 rounds every body improves, but the worst stays at 3.7–6.6 mm with 30–39 pairs above 1 mm. With the volume hold switched off (diagnostic only) the sum halves, but the worst is still 3.3–8.2 mm. These compartments do not have room for the target volumes at the current attachments.

**Tried and rejected:** adaptive extra rounds (up to +16 while still improving).
- The suite was unchanged and no test was fixed.
- The matrix: total failures 181 → 180, body self-intersections up (median 44,776 → 48,169), and enS new/fixed 2/3 → 3/2.
- It costs collide time for nothing that counts.

### Sensitivity at 18 stations

From the matrix, 4 runs each:
- base vs `enS`: 2 new and 3 fixed failing muscles, sum 5. That compares with 19 at 32 stations on the round-3 tree and 24 on the round-3 base.
- Base failing-muscle median is 181 per run: bone 44, overlap 23, folds 55, continuity 56.
- Body worst overlap: 6.24 / 6.28 / 6.98 mm.

**No regression from F29.**

### Decisions for you

1. **How to finish Phase 3.** The 42 failures and the sheet criteria point to the same two root causes: the baseline builder (100 of 114 bellies, folded at the raw stage) and crowded compartments under the volume targets. Closing them is a redesign of the builder and the solver, not a cleanup. The other options are to narrow the gate, or to start Phase 4 with Phase 3 open, which goes against the standing rule.
2. **The `clearBone` candidate:** merge (halves the bone offenders, fixes no test, about +1.5 mm overlap sum) or keep on hold.
3. **teres major, trapezius and rhomboid minor attachment points inside bone (0.5–2.8 mm):** move the points out of the bone (an authored data change, recorded per point), or keep them and treat it as a known limit of the simplified bones.

## Round 3: local volume hold, obturator internus, F29 plan (2026-12-15)

Everything here is uncommitted. Nothing is pushed. Each change was made by a subagent in its own copy of the round-3 base, then merged into the working tree and re-checked by the lead.

**Suite on the merged tree:** 1013 tests, 971 pass, 42 fail. The failures are the earlier 43 minus "fitted male 1.756 m: no cross-section is inverted". No test that passed before now fails.

### Local volume hold, tighter "free" rule (L1m): adopted
- **Change:** collide gives back squeezed-out volume to "free" nodes first. It is in [collide.ts](../../../../src/anatomy/muscle/collide.ts).
  - A node is not free if it was pushed itself in this round (the raw push, before smoothing), or if any of its 8 grid neighbours was.
  - Any remainder the free nodes cannot take, within the same 0.9–1.1 bound, goes over the whole muscle as before.
  - There are no new constants and no per-muscle cases. The sa1c inversion guard is kept.
- **The no-margin form (L1t) was rejected.** It raised the reference overlap sum from 111.9 to 129.8 mm and the worst overlap from 6.36 to 8.28 mm.

### Obturator internus section-14 inversion: fixed in the builder
- **Cause:** the wrap pulls 7 of its 13 paths onto one spot of the lesser sciatic notch, for stations 11–15. There they advance only 0–0.7 mm per two stations, so the cross(ds, du) normal is noise and the ring winds backwards. The ring frame and the waypoint order were ruled out.
- **Change:** in `normalAt` in [fascicles.ts](../../../../src/anatomy/muscle/fascicles.ts), at interior stations, a path whose step is under 0.8 mm and under 30 % of its station's mean step uses the station's mean direction instead.
  - It is one rule for every muscle and body.
  - **Both limits are authored and were picked empirically** from the variants that broke other checks: 40 %, 0.75 mm, 0.6 mm and 0.9 mm. This is the same chaotic sensitivity as before, and it is disclosed rather than hidden.
- **Result:** inverted sections are 0 on all four bodies, both in the raw build and after settle. The female body's raw section-16 inversion is gone too.
- **Costs:** the obturator internus's overlap with the inferior gemellus deepens on every body: ref 1.5 → 2.7, male 2.2 → 4.1, female 1.2 → 1.7, varied 2.6 → 3.4 mm. Its bone depth on the varied body goes from 0.95 to 2.89 mm. The muscle stays heavily folded, with crossed sections 5–29 and a 136° twist on the female body.

### Overlap and sensitivity, all measured with the same scripts
Reading the table:
- **Pairs / sum / worst:** the number of muscle pairs overlapping by more than 1 mm, the total overlap, and the worst single overlap.
- **TM:** the teres major's worst overlap.
- **Matrix new + fixed:** sheet builder, enS against base, over 4 runs. Lower means less chaotic.

| | Base (round 3) | L1m only | OI fix only | **Both (merged)** |
|---|---|---|---|---|
| ref pairs / sum / worst / TM | 45 / 111.9 / 6.36 / 0.30 | 38 / 93.8 / 6.02 / 0.27 | 42 / 121.6 / 7.22 / 0.46 | **49 / 117.6 / 5.63 / 1.27** |
| male sum / worst | 94.2 / 7.00 | 98.8 / 5.18 | 104.8 / 5.27 | **94.0 / 5.88** |
| female sum / worst | 115.0 / 7.23 | 102.3 / 8.49 | 107.7 / 6.04 | **145.4 / 7.56** |
| varied sum / worst | 146.3 / 7.44 | 102.2 / 6.57 | 277.0 / 11.48 | **122.1 / 7.55** |
| sum over 4 bodies | 467.4 | 397.1 | 611.1 | **479.1** |
| inverted sections | 1 (male OI) | 1 (male OI) | 0 | **0** |
| matrix new + fixed | 12 + 12 | 5 + 15 | 9 + 12 | **7 + 12** |

- **Why both were kept:**
  - The OI fix is a correctness fix: the normals were noise.
  - On its own, though, it raises the overlap badly on the varied body.
  - L1m applied on top of the OI fix satisfies your keep rule against that tree. The 4-body sum drops from 611 to 479 mm, the varied worst from 11.48 to 7.55 mm, and the matrix from 21 to 19. It adds no new failures or inversions.
- **Against the pre-round base:** the merged tree is about level on overlap (479 against 467 mm), lower in sensitivity (19 against 24), and has no inversions.
- **Two regressions:**
  - The reference teres major goes to 1.27 mm.
  - The female overlap sum goes to 145.4 mm.
- **The matrix is not comparable with earlier rounds.** These runs use a copy of `diag.mjs` restored by the subagent. On the same code they read 12 / 12, where sa4 read 5 / 15 last round, so they are compared only with each other.
- **CPU:** the 4-body field build takes 68.2 s on the merged tree, against 68.5 s on the base.

### F29: applied (your ruling of 2026-12-17)
Your rulings:
- Apply the plan as proposed, and don't build a skin-reduction tool.
- The 150k budget covers all visible layers drawn together, on both the library muscle path and the demo muscle path.

- **What changed:**
  - `ALONG` goes from 32 to 18 in [fascicles.ts](../../../../src/anatomy/muscle/fascicles.ts).
  - In [anatomy.html](../../../../examples/anatomy.html), the demo sets the skeleton step to 0.006 and the skin step to 0.008. The library's `envelopeOf` default stays at 0.005.
- **An extra change the plan missed:** the demo does not draw the `musclesOf` tubes. It meshes `layerOf("muscles")` parts with `meshField` at 0.005, and that path alone drew 214,430 vertices.
  - Within the skeleton and skin steps you approved, the only setting that fits is a demo muscle step of 0.010.
  - Measured steps were 0.006: 149,894; 0.007: 108,200; 0.008: 81,236; 0.009: 63,218 (total 157.5k, over); 0.010: 50,250. These are authored to the budget, not sourced.
  - **Cost:** no part vanishes, but thin muscles lose surface area against the 0.005 mesh. Masseter keeps 0.52 of its area, coracobrachialis 0.63, sternocleidomastoid 0.63, sartorius 0.64 and rhomboids 0.68. The bulky muscles keep 0.98 or more.
- **Vertices, all layers drawn:**

  | Path | Skeleton | Muscles | Skin | Total |
  |---|---|---|---|---|
  | library (`musclesOf` tubes, reference body) | 52,313 | 52,212 | 42,015 | **146,540** |
  | demo as drawn (bench, all layers, curl) | 51,794 | 49,116 | 42,015 | **142,925** |
  | demo, largest view or exercise in the bench | | | | **145,265** |
  | before (demo as drawn, `p3-after`) | 217,973 | 214,430 | 111,936 | 544,339 |

- **Suite (quiet machine):** 1013 tests, 971 pass, 42 fail. It is the same set as round 3, and both wall-clock tests pass.
- **Desktop benchmark** (`p3-f29` against `p3-after`):

  | | Build cold | Build cached | Frame CPU | Frame GPU | Triangles | fps |
  |---|---|---|---|---|---|---|
  | `p3-after` | 7,640 ms | 122 ms | 0.70 ms | 4.99 ms | 1,090,116 | 60 |
  | `p3-f29` | 3,061 ms | 104 ms | 0.69 ms | 2.07 ms | 290,132 | 60 |

  Draw calls stay at 122. The only row flagged is an overlay at 0.00 ms.
- **Short-rotator guardrail:** at 18 stations every short rotator is within 1 % of its target on all four bodies (0.994–1.008), so no station floor or cap was needed. The 0.79–2.37× in the plan compared the mesh against the old 32-station shape, not against the target.
- **Collide at 18 stations** (the round-3 script):

  | Body | Pairs / sum / worst | Teres major |
  |---|---|---|
  | ref | 44 / 123.6 / 6.87 | 0.20 |
  | male | 34 / 71.0 / 4.62 | 1.20 |
  | female | 38 / 97.2 / 4.99 | 0.21 |
  | varied | 39 / 92.5 / 5.42 | 0.15 |

  - The 4-body sum is 384.3 mm, against 479.1 mm at 32 stations.
  - There are no inverted sections and every volume is held.
  - The 4-body field build takes 41.8 s of CPU, against 68.2 s.
  - The teres major worst moves from the reference body (1.27 mm) to the male body (1.20 mm).
  - The female overlap sum falls from 145.4 to 97.2 mm.
  - The sensitivity matrix was not rerun at 18 stations.

#### The plan as proposed (kept for the record)
Error is the mean / max distance from the coarse mesh to the current one.

| Layer | Now | Proposed | Vertices | Error (mean / max) |
|---|---|---|---|---|
| skeleton (demo `meshField` h) | 0.003 → 219,735 | 0.006 | 52,313 | 0.10 / 3.5 mm |
| muscles (`ALONG` stations) | 32 → 90,516 | 18 | 52,212 | median volume ratio 1.000 |
| skin (demo `envelopeOf` h) | 0.005 → 111,936 | 0.008 | 42,015 | 1.6 / 15.5 mm |
| **total** | **422,187** | | **146,540** (measured end to end) | |

- **Skeleton:** the bone-depth tests use the analytic bone field, not the render mesh, so coarsening the demo skeleton cannot move them.
- **Skin at h = 0.008 is the main compromise.** Its max error comes from thin features. A fallback is to decimate the 0.005 skin to about 36k vertices (0.08 / 2.5 mm), but no decimator exists in src yet.
- **`ALONG` = 18:**
  - It gave no new real failure in a run under load, and it fixed the male inversion test.
  - The short rotators' volumes change 0.79–2.37×, and the pectoralis major's about 1.14×.
  - It needs a quiet-machine full suite. 16 stations broke the varied body's adductor magnus volume check.
- **Open question:** the F29 count uses `musclesOf` tubes, but the demo worker meshes muscles through `meshField` at h = 0.005. Which one does the budget mean?

## F6, F7, F16, F27 and collide (2026-12-15, later)

Everything in this section is uncommitted in the working tree. Nothing is pushed. Each change was made by a subagent in an isolated copy, and checked by the lead against the baseline failure list before it was merged.

**Suite on the merged tree:** 1013 tests, 970 pass, 43 fail. Before this round it was 1005 / 958 / 47.
- No test that passed before now fails.
- Fixed: "every muscle holds its volume to 3% of its target" (×2), "fitted female 1.63 m: no cross-section is inverted" and "reference bodyOf({}): no cross-section is inverted".
- 8 new tests: C7 height (3), the knee landmarks (2), the femur shaft against Visible Human (2) and the Visible Human registration (1).
- The two wall-clock tests ("builds within budget", "meshes within budget") failed in some runs under load. They pass when run alone.

### F7: C7 and the upper spine (applied, your option 1)
- **Target:** ANSUR II (`ansur2`), cervicale − suprasternale 78.7 mm (male) and 66.0 mm (female).
- **What changed:**
  - C7 is raised 15 mm. The C6–C3 levels are re-spaced.
  - T1–T3 are lifted 12, 8 and 4 mm. The heads of ribs 1–3 move with their vertebrae, and the anterior ends stay put.
  - The C7 spinous tip now sits 2 mm below its vertebral body, instead of 12 mm.
  - A trapezius nuchal point moved 18.7 mm onto the line from the occiput to cervicale.
- **Result:** cervicale − suprasternale and z-score, before → after:

  | Body | Before | After | z before | z after |
  |---|---|---|---|---|
  | male | 44.5 mm | 69.1 mm | −3.09 | −0.90 |
  | female | 41.5 mm | 64.7 mm | −2.18 | 0.01 |
  | varied | 41.4 mm | 64.5 mm | −2.96 | −0.57 |

  No other landmark z-score moves by more than 0.05.
- **Cervical compression, accepted as an interim estimate:**
  - Vertebral body height drops from 11.6 to 9.0 mm, disc height from 3.2 to 2.8 mm, and the level pitch from 16 to 12.5 mm.
  - These values came from fitting ANSUR II with the head fixed. Your ruling (2026-12-15): accept it as an estimate citing ANSUR II, and stop searching for a vertebral geometry source.
  - `CERVICAL_LEVELS` in skeleton.ts is labelled ESTIMATED.
  - Male is still 9.6 mm short of the ANSUR mean, inside ±1 SD.

### F6: patella and tibial plateau (applied)
- **What changed:**
  - The femoral condyles and the tibial head, menisci and fibular head are raised 12.5 mm. The patella is lowered 33 mm.
  - The trochlear groove blend `k` goes from 0.003 to 0.008, an authored value. This keeps the vastus-intermedius sampled distance error at 0.59 mm.
  - The knee centre and segment lengths are unchanged.
- **Result:** ANSUR II gives mid-patella − tibiale of 20.2 mm (male) and 11.2 mm (female).

  | Body | Mid-patella − tibiale | z mid-patella, before → after |
  |---|---|---|
  | male | 63.8 → 17.9 mm | 2.88 → −0.01 |
  | female | 60.1 → 16.8 mm | 3.59 → 0.56 |
  | varied | 65.9 → 18.4 mm | 5.54 → 0.68 |

- **A guard was needed:** the fitted thigh/shin split changes by about 1 cm. That inverted sections in `settle` (obturator internus) and in collide (TFL). `settle` in [fascicles.ts](../../../../src/anatomy/muscle/fascicles.ts) now backs off its push (¾, ½, ¼, 0) rather than invert a section.

### F16: rib front, lumbar transverse processes, supraspinous fossa (applied, authored sizes)
- **Costal cartilage, ribs 2–7:** the radius goes to 6.5 mm. Front rays hitting bone go from 32/96 to 41/96. No published dimension was found.
- **Lumbar transverse processes:**
  - The base radius goes to 6.5 mm and the L5 tip moves out to x = 0.041.
  - Maximum bone x at L1–L5 goes from .029/.041/.048/.041/.041 to .033/.042/.049/.042/.045 m.
  - Bonczar et al. 2024 (doi:10.1007/s00276-024-03509-4) gives tip-to-tip widths of 68–86 mm, so the bone was already wide enough.
  - The QL and psoas attachments sit near x ≈ 2 cm because of their own authored data. That is not a bone problem.
- **Supraspinous fossa:** now a 6 mm hollow, about 5.4 mm deep at the probe, where it was convex before. No published depth was found.
- **Attachments re-snapped to the new surfaces:** seven points, each 0.8–2.1 mm, with comments in chest.ts, back.ts and shoulder.ts:
  - pectoralis major ×4;
  - erector spinae ×1;
  - multifidus ×1;
  - subscapularis ×1.

### F27: femur shaft against Visible Human Male (applied)
- **Source:** "Final 3D STL Models" from the DU Center for Orthopaedic Biomechanics (Sci Data 2023, doi:10.56902/COB.vh.2022.2, CC BY 4.0).
  - It is kept outside the repository, used for reference only, and never shipped.
  - It is registered as `vh-lower-limb-du` in [sources.ts](../../../../src/anatomy/reference/sources.ts).
- **Finding:** our mid-shaft sat 11 mm too lateral and 5 mm too posterior.
  - Visible Human right and left agree within 1.5 mm medial-laterally.
  - Anterior-posteriorly the two sides differ by about 8 mm. The smaller, right-side value was used.
  - This contradicts the Phase 2 note that the femur "sits medial and anterior".
- **Applied:**
  - The shaft chain moves medially 8 / 11.4 / 10.7 / ~4 mm and forward 1 / 3.5 / 6.7 / 3 mm. The reference body now matches Visible Human right within about 1 mm at f = 0.2–0.7.
  - The hip centre, knee centre and segment lengths are unchanged.
- **Flags:**
  - **Attachments moved with the shaft:** vastus intermedius, vastus lateralis, vastus medialis, pectineus and gluteus maximus points moved with the shaft by its own shift of 8–11 mm. That is more than the 5 mm re-snap allowance, but it is a rigid follow rather than a re-snap. The `lineAspera` landmark was re-snapped.
  - **One chosen sub-millimetre value:** the last chain point's x (0.002) was chosen from three variants within 0.6 mm of each other, because the other two tripped a "tendon ends lie flush" check on the varied body. That is chaotic sensitivity, and it is noted here rather than hidden.
- **Femur ends, deferred by your ruling (2026-12-15):**
  - Proximally (f ≤ 0.15, neck and trochanter) we are 20–25 mm more medial than Visible Human. Distally (f ≥ 0.8) the AP position differs by 11–16 mm.
  - Both ends are left as they are, so the hip and knee centres and the segment lengths stay put.
  - Revisit only if a later joint or skin-fit check needs it.

### Collide: inversion guard merged (your option c); local volume hold not adopted
- **Merged:** collide undoes any muscle's step that would add an inverted section, and still holds the volume. There is no decay and no change to which round is kept.
  - Before the merge, on the reference body side 0, >1 mm pairs went from 60 to 49, the overlap sum from 154.5 to 123.7 mm, the worst overlap from 6.84 to 6.36 mm and the teres major worst from 0.22 to 0.07 mm.
  - On the merged tree (sa4) these read 50 / 114.8 / 5.84 / 0.46 mm.
- **Sensitivity:**
  - **Collide guard alone, before the merge:** enS against base gave 18 new / 11 fixed, against 7 / 7 without the guard. Per the diagnosis, it is driven by the whole-muscle volume hold re-thickening a muscle by up to 10 % per round. The pairs that oscillate are the semimembranosus, biceps femoris, semitendinosus, adductor magnus and sartorius cluster. Semimembranosus and inferior gemellus never touch.
  - **Merged tree (sa4):** the same comparison gives 5 / 15.
- **Local volume hold, not adopted:** neither variant met the keep rule (lower sensitivity than sa4, no new failures, no rise in the reference overlap sum or worst).

  | | sa4 | L1 (re-thicken free nodes first) | L2 (L1 + growth cap 3 × gap) |
  |---|---|---|---|
  | ref pairs / sum / worst | 50 / 114.8 / 5.84 | 46 / 119.5 / 5.51 | 43 / 113.1 / 5.07 |
  | male / female / varied sum (mm) | 153.3 / 132.0 / 82.8 | 145.9 / 97.3 / 76.9 | 103.8 / 126.3 / 80.3 |
  | matrix new / fixed | 5 / 15 | 10 / 11 | 19 / 7 |
  | suite fails | 45 (timing) | 44 | 45 (timing) |

  - L1 is the better lead: it tightens the "free node" test, and today the uniform residual does most of the work. The patches are kept in scratch.
- **Inverted sections on the merged tree:**
  - the male body's obturator internus, section 14 (already inverted in the raw build);
  - none on the reference, female or varied bodies.

### F29: vertices and desktop timing (measured on the merged tree)
- **Vertices:** 422,187 at demo resolutions (skeleton 219,735, muscles 90,516, skin 111,936), against a 150k budget. **Not met.** Before the round it was 419,146.
- **CPU:** the muscle build takes 34.9 s, against 31.9 s before (+9 %, with the machine under load).
- **Desktop benchmark** (`p3-after` against `p3-before`; the build is under 1 % slower):

  | | Build cold | Build cached | Frame CPU (all layers, curl) | Frame GPU |
  |---|---|---|---|---|
  | `p3-before` | 7,409 ms | 119 ms | 0.74 ms | 5.07 ms |
  | `p3-after` | 7,640 ms | 122 ms | 0.70 ms | 4.99 ms |

  - Frame rate is 60 fps, with 122 draw calls and 1,090,116 triangles.
  - The only rows flagged above +20 % are overlays at 0.00 ms.
  - An earlier run taken while subagents were running showed +26 % cold and +109 % cached. That was load, and this clean rerun replaces it.

## Sixteenth pass and F-item work (2026-12-15)

Everything in this section is uncommitted in the working tree. Nothing is pushed.

**Production field hash:** `b16b0176…abcf4c8` (57 fields).

### F15: applied
- **New source:** the hip and thigh numbers now come from Miller et al. 2024 (doi:10.1152/japplphysiol.00009.2023, CC-BY 4.0; male volumes), paired with Ward 2009 Table 3 for fibre length and pennation.
- **Rajagopal:**
  - No Rajagopal number remains in the records or the code. Its registry entry and its `blocked` flag are kept, with their tests.
  - `NOTICE.md` lists miller2024 and ward2009 and drops Rajagopal.
- **Shares that are estimated or pending:**
  - The split of a whole-muscle volume into its parts is labelled estimated or derived.
  - The adductor longus and adductor brevis shares are estimated and PENDING.
  - The gluteus minimus and TFL fibre lengths, and all piriformis values, are PENDING.
- **Suite:** 995 tests / 949 pass / 46 fail.
- **Strict bone failures** (reference / female / male / varied): 8 / 6 / 1 / 8, against 9 / 4 / 2 / 7 before.

### F1/F2: applied and baseline-diffed
Details: [f1-f2-joint-centres.md](f1-f2-joint-centres.md).
- **Joint centres:** the knee and elbow sit at their ISB centres. Segment lengths:
  - thigh 0.4125 m and shin 0.4575 m;
  - upper arm 0.274 m and forearm 0.316 m.
- **Re-tunes:** devices and motion patterns were re-tuned for the new lengths.
- **`audit-baseline.json`:** re-recorded. 89 cells changed, 49 better and 40 worse; none crossed the notice level.
- **Suite:** 1005 / 958 pass / 47 fail. Against F15:
  - fixed: the varied body's inverted section;
  - new: 2 sartorius volume tests at 0.938, left side, default builder. The cause is that collide no longer converges: semimembranosus and inferior gemellus oscillate.
- **Solver finding, documented and not fixed:** `solveBody` has no symmetry term. A symmetric device that is a few millimetres infeasible slides the body centimetres sideways.

### F20: resolved (misattributed)
- **The 29 mm was not the skeleton.** It was the hm08 template map's line miss before E35.
- **Skeleton, re-measured after F1/F2:** the inferior-angle landmark lies 0.14 / 0.09 / 0.29 / 0.42 mm from the drawn scapula (reference / male / female / varied).
- **hm08:** its miss is 6.3 mm after E35 (Phase 2, F35).
- **Register:** the Phase 2 register entry is marked resolved.

### Sixteenth pass: nothing adopted
Details and tables: [sixteenth-pass/pass16-results.md](sixteenth-pass/pass16-results.md).
- **Noise floor after F1/F2** (enS vs base, 20 runs): 46 new / 58 fixed. It was 39 / 42 in the F15 era.
- **Thickness-aware collide (tA, vH, tAvH):**
  - Each churns 73–100 new failures against the floor's 46, without moving the total.
  - Male teres major's overlap failures go from 1 of 5 runs to 2–3.
  - They do fix the sartorius volume on the default builder (0.996–1.007), but not at an acceptable cost.
- **Bone-following rows (rows13):**
  - Whole body: 94 new / 86 fixed failures.
  - Trapezius: its worst bone crossing goes from 4.72 mm (scapula) to 14.23 mm (head). The crossing is already in the raw builder output.
  - Ruled out as causes, because their results are bit-identical: the projection reach (rows13b) and the centroid order (rows13c).
  - Gluteus maximus is worse too.
- **Infraspinatus:** within noise in every variant.
- **Open:** the 2 sartorius volume failures stay as real failures. The next collide candidate should target the semimembranosus / inferior gemellus non-convergence.

### Still open for this gate
- F6, F7, F16 and F27 were applied later the same day (section above). What remains open from them:
  - nothing for the gate. The cervical compression is accepted as an estimate, and the femur ends are deferred; both rulings are recorded above.
- **F29:** met on 2026-12-17. The library path draws 146,540 vertices and the demo path 142,925 (145,265 at most in any view). The cost is the thin-muscle surface in the demo (above).
- **Collide:** L1m was adopted in round 3. The reference teres major (1.27 mm) and the female overlap sum went up.
- **Male obturator internus:** fixed in round 3. It stays folded, and its inferior gemellus overlap is deeper.
- **42 suite failures** remain, all pre-existing.
- **Release blockers:** F15 (licence and history) and F23.
- **Solver symmetry (F11b):** recorded in the Phase 2 register under Phase 7, with the F10/F11 device refit ([phase2 GATE.md](../phase2/GATE.md), §7).
- **Push hygiene:** local commits `0142c45` and `d7a085c` contain Rajagopal numbers; they must be squashed or rewritten before any push ([phase2 GATE.md](../phase2/GATE.md), §8).

## Fifteenth pass summary (2026-11-23)

**Previous status line: Awaiting your review of the fifteenth pass (§0.105–§0.111, below).** All work is isolated prototypes; nothing is adopted. Production, the Phase 2 data and the demo default are unchanged.
- **Thin tendon ends (§0.106):**
  - **Source:** about 57 % of the final tendon-end crossings already exist before collide, so they come from the builders. Collide adds the other 43 %, through its move step (the faces are pushed separately, and `smoothed` keeps a node's own push) and through refit (normals taken from a kinked mid-surface).
  - **Prototypes:** thinAvg and thinBoth cut the crossings by 7–9 %, but each adds about twice as many new failures as it fixes, mostly overlap, so they are rejected. thinNormals is neutral. keepEnds (H1) is rejected.
- **Rows and caps (§0.107):**
  - Any finer row removes the trapezius's 18 mm chord, leaving 7.55 mm. That is exactly the depth of its skull record point.
  - Bone-following rows with 13 paths also improve the gluteus maximus tail (bone p90 9.6 → 6.6 mm; continuity failures 8 → 2 of 20). But they make the latissimus worse.
  - Nothing is adopted.
- **Pectoralis major (§0.108):** at builder output, its only nodes in bone are 4–5 anchors, each at its own record point's depth (up to 4.0 mm). The pecOut prototype therefore changes no metric on any of the 20 runs. The fourteenth pass's "held belly" reading is corrected.
- **Offsets (§0.109):**
  - 0.3 and 0.6 mm offsets don't fix the record-depth failures, and they add overlap and volume outliers. No offset is proposed.
  - **Limitation, documented:** 38 record points lie more than 1.5 mm inside their simplified bone, so a node on them can't pass both the attachment check and the bone check.
- **Trapezius gap (§0.110):** a parameterised proposal, t·spine length, with t = 0.1 / 0.2 / 0.3 each run 20 times. All three are within noise across the whole body, and the effect depends on the body. No fraction is recommended, and nothing is applied.
- **Production:** bit-identical, `ebb47154…cd3ce9` (57 files).
- **Repository:** nothing committed or pushed (HEAD 0142c45). No source change; `package.json` not touched.
- **Tests:** 995 / 945 pass / 48 fail / 2 todo, the same counts as the fourteenth pass. The adductor magnus tests still fail, as intended. F15 and F23 remain release blockers.

## 0⁗⁗⁗′. Fifteenth pass: "Fourteenth-pass gate decisions and next instructions" (2026-11-23)

### 0.105 Your rulings, and how the pass was run

The gate stays NOT PASSED. Everything below is a prototype in a scratch copy of the tree; the production builder is untouched.

**Matrix:** 13 variants × 20 runs (4 bodies × 5 seeds), final stage, CPU-timed. The `base` hashes reproduce earlier passes (ref-0 `1a628b78…`, female-3 `d896ebe9…`).

**Noise floor:** `enS` against `base` gives about 40 new and 40 fixed muscle × check failures over 20 runs, from overlap churn alone. Per-check frequencies are compared, not single runs.

**Data:** the full tables are in [fifteenth-pass/tables/](fifteenth-pass/tables/).

### 0.106 Thin tendon ends

Details: [fifteenth-pass/thin-ends.md](fifteenth-pass/thin-ends.md).

**Classes:** self-intersections are classed as cap, tendon end, end row, thin belly and belly, so belly crossings are counted apart from end-cap and tendon-end ones.

**Where they arise:** collide's move step and refit (mechanism traced per sub-step on ref-0).

Medians over 20 runs:

| | tendonEnd | belly | New / fixed fails | Verdict |
|---|---|---|---|---|
| laid (before collide) | 14 700 | 21 457 | | |
| base | 25 576 | 46 044 | — | |
| thinAvg | 23 357 | 45 862 | 92 / 52 | rejected: adds overlap failures |
| thinNormals | 25 255 | 45 673 | 62 / 77 | no effect |
| thinBoth | 23 691 | 45 580 | 124 / 61 | rejected: adds overlap failures |

**Not tried:** pushes that know the muscle's thickness, or a minimum tendon thickness. The second would be an authoring question for you.

### 0.107 Attachment rows and end caps

Details: [fifteenth-pass/rows-and-caps.md](fifteenth-pass/rows-and-caps.md). Screenshots: [fifteenth-pass/08-rows.jpg](fifteenth-pass/08-rows.jpg).

**Construction:** rows are densified between the record points and projected onto the bone. The record points and pins don't move: 0.000 mm off on every run. Nothing is straightened.

| Muscle | base bone mm | Best variant | Its bone mm | Deepest record point mm | Cost |
|---|---|---|---|---|---|
| trapezius | 18.16 | nu25, rows13 or rows25 | 7.55 | 7.57 | none for the trapezius |
| latissimus | 8.94 | none (nu25 9.83) | — | 2.72 | selfX up (21 → 52–306) |
| gluteus maximus | 5.83 (p90 9.57) | rows13 | 6.00 (p90 6.57) | 0.69 | rows25 / nu25: continuity fails 20/20 |

Whole body, new / fixed failures against base:

| Variant | New | Fixed |
|---|---|---|
| rows13 | 95 | 77 |
| nu25 | 82 | 78 |
| rows25 | 131 | 78 |

**Not run:** rows13 for the trapezius and the gluteus maximus only. That would be a follow-up if you want it.

### 0.108 Pectoralis major

Details: [fifteenth-pass/pectoralis.md](fifteenth-pass/pectoralis.md).

**Anchors, held nodes and free nodes, told apart:**
- Only anchors lie deeper than 0.5 mm in bone, each at its record point's depth: sternocostal.origin[1].1 at 3.75–4.00 mm, abdominal.origin[0].1 at 2.72–2.84 mm, and two more.
- No held or free node is deeper than 0.5 mm.

**pecOut:** moves only nodes that are not anchors and are partly held. A move is reverted if it doesn't bring the face out. The geometry hash differs, but every metric on all 20 runs is identical (0 new / 0 fixed).

**Correction:** the fourteenth pass's "held belly about 4 mm deep over about 100 cm²" is superseded.

### 0.109 Bone-surface offsets and the record-depth limitation

Details: [fifteenth-pass/offsets.md](fifteenth-pass/offsets.md).

**Rationale:**
- A chord's sagitta at a 2 mm row step is 0.025–0.05 mm.
- The thickness of the enthesis isn't sourced.
- An offset can't lift a record pin.

**Results with 25 paths and bone-following rows**, offsets measured from the bone and from the record separately:

| Offset | Trapezius bone mm | Latissimus bone mm | Pins off record mm | New / fixed fails | Body worst overlap max mm |
|---|---|---|---|---|---|
| 0 | 7.55 | 12.81 | 0.000 | 131 / 78 | 8.27 |
| 0.3 mm | 7.55 | 11.57 | 0.000 | 124 / 60 | 11.96 |
| 0.6 mm | 7.55 | 10.80 | 0.000 | 98 / 86 | 8.72 |

**Limitation:**
- 38 record points (76 more than 0.5 mm deep) lie inside their own simplified bone, by up to 7.6 mm: trapezius, semimembranosus, gemelli and others.
- A node pinned on one of them can't pass both the attachment check and the bone check.
- They are listed, not worked around. Bones, records and thresholds are unchanged.

### 0.110 Trapezius gap proposal (not applied)

Details: [fifteenth-pass/trapezius-gap-proposal.md](fifteenth-pass/trapezius-gap-proposal.md). Screenshots: [fifteenth-pass/09-trapgap.jpg](fifteenth-pass/09-trapgap.jpg).

**Parameter:** t = width of the bare smooth triangle ÷ spine length. It is authored and unvalidated: Gray's gives no width.

| t | Bare width mm (4 bodies) | Extension mm | New / fixed fails | Body selfX median |
|---|---|---|---|---|
| base | — | — | — | 74 610 |
| 0.1 | 15.6–17.7 | 48–56 | 33 / 27 | 74 404 |
| 0.2 | 31–35 | 33–38 | 43 / 28 | 74 402 |
| 0.3 | 47–53 | 17–20 | 32 / 33 | 74 445 |

- All three are within noise. Attachment, pins and volume hold.
- The effect on the trapezius depends on the body: on the varied body, 0.1 and 0.2 remove the cap chord; on ref, 0.1 doubles selfX.
- No value is recommended. Choosing one needs a source or your ruling.

### 0.111 Deferred items, demo, repository, tests, and decisions for you

- **Deferred:** per-part trapezius and the warp floor (§6), unchanged.
- **Demo:** the experimental builder is the default and labelled.
  - The prototypes are reachable only in the scratch copy, through `?ov=<json>`. The scratch page's label names the override.
  - Screenshots were taken from that copy, on its own server, not on port 4180.
  - The repo's `ENTRY=/examples/anatomy.html npm run demo` is unchanged.
- **Production:** bit-identical (`ebb47154…cd3ce9`, 57 files).
- **Repository:** HEAD 0142c45; nothing committed or pushed; `package.json` untouched.
- **Release blockers:** F15 (Rajagopal data) and F23 (packaging) remain.
- **Tests:** 995 / 945 pass / 48 fail / 2 todo, the same counts as the fourteenth pass. The adductor magnus tests still fail, as intended. F15 and F23 remain release blockers.

**Decisions for you:**
1. **Thin ends:** may I prototype pushes that know the muscle's thickness (one push per node, applied to both faces)? Or would you rather rule on a minimum tendon thickness (authored)?
2. **Rows:** should rows13 be tried for the trapezius and the gluteus maximus only, leaving the latissimus out?
3. **Record-depth limitation:** for the 38 record points, which do you want? (a) accept a documented bone exception per record point, keeping the strict threshold everywhere else; (b) wait for better bone geometry; (c) something else. Nothing changes until you rule.
4. **Trapezius gap:** do you have a source for the width of the smooth triangle, or will you rule on an authored t? Until then, the gap stays a documented defect.

## 0⁗⁗⁗. Fourteenth pass: "Thirteenth-pass gate decisions and next instructions" (2026-11-20)

### 0.99 Your rulings, and what was done

| § | Ruling | Done this pass |
|---|---|---|
| 1 | Latissimus: find why `enS` raises final self-intersections; which packing operations, local or propagated; deterministic alternatives on identical bodies and seeds. Keep the arm insertion and L5 separate, and don't hide either with packing. | Done (§0.100, [fourteenth-pass/latissimus-packing.md](fourteenth-pass/latissimus-packing.md)). Nothing adopted. |
| 2 | Trapezius gap: no extension. Restate the proposal as source, inference, engineering and body variation. | Done (§0.102, [fourteenth-pass/trapezius-gap-proposal.md](fourteenth-pass/trapezius-gap-proposal.md)). No attachment change. |
| 3 | Bone between attachment rows for 5 muscles: first stage, cause, line versus belly, depth and area. No exceptions; no relaxed threshold. | Done (§0.101, [fourteenth-pass/bone-stages.md](fourteenth-pass/bone-stages.md)). No data changed. |
| 4 | Warp floor deferred. | Unchanged; still a serious structural defect. |
| 5 | Trapezius: keep the one chart; per-part set aside. | Unchanged. |
| 6 | Validation and repository. | Unchanged (§0.103). |

All work this pass is diagnostic and lives only in scratch copies: trace hooks in collide, a snapshot hook in the builder, and scratch-only latissimus alternatives. The repository's `src`, `test`, `dist`, attachment data and `package.json` are as they were at the end of the thirteenth pass.

### 0.100 Latissimus: why `enS` raises final self-intersections

- **Which step:** at the raw and laid stages, the latissimus has 0 self-intersections under `enS` (ref, seed 0). It reaches 24 after collide; `base` reaches 13. The increase happens in collide's **move** step: the per-pair push-out, smoothed, ×0.7 damping. The thin step adds a few in two rounds. Refit, the volume rescale and settle never change the count.
- **Not selection:** both runs keep round 12, by global overlap. The post-thin step changes nothing.
- **What they are:** every hit, in `base` and in `enS`, is a top face crossing the bottom face at the same station. That is a thickness inversion, not a fold.
  - The extra `enS` hits sit in the 1 mm tendon end zones, where the final thickness is 0.3 mm (`base`: 0.7 mm).
  - Over the 20 runs, the insertion zone has 12–33 such hits.
  - Only male has 8–9 other crossings, which are in the belly.
- **Local, not propagated:**
  - With the latissimus frozen in collide, it ends as laid.
  - With only the latissimus moving and every neighbour frozen, it reaches 29–33 (ref) and 56–66 (male) per round, against 24–32 when the neighbours move.
  - The cause is opposite pushes onto the two faces of a thin, long-stepped end (11–13 mm stations under `enS`, against 5.1 mm in `base`). In round 0, those pushes come from coracobrachialis, teres major and biceps long head.
  - Run through the whole pipeline, the frozen-neighbour run is invalid: no round is ever held, so collide restores round 0. The per-round trace is the valid evidence.
- **Alternatives (20 runs each; full table in [fourteenth-pass/latissimus-packing.md](fourteenth-pass/latissimus-packing.md)).** Final latissimus self-intersections, median / p90 / worst:

  | Variant | Self-intersections | New failing checks (median / worst) |
  |---|---|---|
  | `base` | 21 / 26 / 31 | — |
  | `enS` | 29 / 40 / 49 | 2 / 5 |
  | `base` no-thin | 14 / 23 / 29 | 1 / 5 |
  | `base` rigid end rows | 9 / 18 / 33 | 1 / 6 |
  | `base` fixed ends | 10 / 21 / 28 | 2 / 5 |
  | `enS` no-thin | 16 / 26 / 36 | 1 / 5 |
  | `enS` rigid end rows | 13 / 27 / 41 | 2 / 7 |
  | `enS` fixed ends | 11 / 27 / 34 | 3 / 6 |

  - Bone (8–9 mm median, 12.8 mm worst) and attachment accuracy (0.05 mm) are identical in every variant.
  - The latissimus's own overlap rises in every variant.
  - None improves the whole pipeline without hard regressions, so none is adopted.
- **Kept separate:**
  - L5 12.8 mm is untouched by packing; see §0.101.
  - The humerus defect is a draping and direction defect. `enS` keeps the worst bone point off the humerus in 20 of 20 runs (`base`: 15 of 20 on the humerus).

### 0.101 Bone between attachment rows: first stage and cause

Full tables are in [fourteenth-pass/bone-stages.md](fourteenth-pass/bone-stages.md). Each value is the report's depth over 4 bodies × seeds 0–4 at raw, laid and final, plus a stage-by-stage trace inside the builder at seed 0 with each hit's zone and area. In the table, "Row" means an attachment row or its end cap, "Held" means a pinned node beside a row, and "Belly" means everywhere else.

| Muscle | Worst | First stage | What is in bone | Cause |
|---|---|---|---|---|
| Trapezius | 18.3 mm, head | chart | **Row:** origin end cap, about 120–160 cm² of cap triangles. **Belly:** 4–5 mm deep | Interpolation and triangulation: flat cap triangles span the curved occipital row, whose record points are already up to 7.6 mm inside the simplified skull. |
| Latissimus, L5 | 12.8 mm, lumbar | chart | **Row:** a chord between two origin nodes 46.9 mm apart, both outside bone | Interpolation: row resolution. A line, not a belly. |
| Latissimus, humerus | 9.1 mm | first drape round | **Row:** insertion chord and the edge to station 1 | Draping and end direction (the arm insertion defect). |
| Gluteus maximus | 9.7 mm, pelvis | chart | **Row** chords, and the edge to station 1; **held** nodes on female | Draping: the row nodes are lifted from 5.1 to 0.7 mm, but the 19 mm chords between them still cross the ilium. |
| Pectoralis major | 4.5 mm, torso | first drape round | **Held** belly beside the sternocostal origin, about 75–130 cm² | Section placement and hold: pinned nodes inside the rib-cage shape cannot be pushed out. **A belly through a simplified bone.** |
| Serratus anterior | 5.0 mm, scapula | chart | **Row:** insertion nodes, 2.3–2.65 mm. **Belly:** intermediate, on varied | The record points are inside the simplified scapula. Separately, the drape pushes the belly through, and it recovers only partly. |

- **Packing:** none of these is caused or resolved by packing; all are at full depth at raw.
- **Fixes sketched** (none applied, all touch geometry construction and no data):
  - subdivide rows and project the new nodes onto bone;
  - make end caps follow the bone;
  - let held nodes inside bone move outward;
  - place row nodes on the nearest bone surface.

  Treating enthesis points separately in the validator would be Decision A territory and needs your ruling.

### 0.102 Trapezius gap: the proposal restated (nothing applied)

See [fourteenth-pass/trapezius-gap-proposal.md](fourteenth-pass/trapezius-gap-proposal.md).
- **Source (Gray's 1918):**
  - the middle fibres insert on the superior lip of the spine;
  - the ascending aponeurosis glides over a smooth triangle to a tubercle at its apex.

  The source gives no medial end for the lip insertion and no width for the triangle.
- **Inferred:**
  - the lip insertion runs medially to the triangle;
  - the triangle is narrow;
  - the template's medial end is therefore short.
- **Engineering choice:**
  - the extent (the earlier 70 % was authored);
  - its parametrisation;
  - the number of points;
  - projection onto bone;
  - or bridging the gap in the builder instead of in the data.
- **Body variation:** the gap is 41.1–41.5 % of the spine length on all four bodies (63.9–73.6 mm). A fixed-mm rule would vary with the body; a fractional rule would still be authored.

The gap stays documented as unresolved.

### 0.103 Deferred items, demo, repository, tests

- **Deferred:** per-part trapezius and the warp floor are not iterated. The warp floor stays recorded as a serious structural defect. Earlier results and tables are preserved.
- **Demo:** the experimental builder stays the demo default, labelled. The user's server is untouched.
- **Production:** bit-identical, `ebb47154…cd3ce9`.
- **Repository:** HEAD is 0142c45. Nothing is committed, pushed or published, and nothing is merged. `package.json` holds only your edit.
- **Tests** (scratch tree, `node --test "test/*.test.mjs"`): 995 tests, 945 pass, 48 fail, 2 todo, the same failing tests as the thirteenth pass. The adductor magnus failures are explicit. F15 and F23 stay release blockers. No threshold was changed.

### 0.104 Decisions for you

1. **Latissimus packing:** the inversions are local and come from collide's per-node push on thin ends. Any fix would change how collide treats thin tendon zones for every muscle, not just the latissimus. Shall I design one, for example a thickness floor or treating end zones as rigid tendons, as a full-body candidate?
2. **Bone, row resolution and caps:** may I prototype row subdivision with projection onto bone, and bone-following end caps? This is a geometry-construction change with no data change, aimed at trapezius 18.3, L5 12.8 and gluteus maximus.
3. **Bone, held nodes:** may I prototype releasing held nodes that sit inside bone, so they move outward? This is for the pectoralis major belly.
4. **Record points inside simplified bones:** these may need a ruling on whether a row node may sit on the bone surface a few mm from its record point. Alternatively, the simplified bones may be what is wrong. I have not touched either.
5. **Trapezius gap:** is there a source you accept for the extent? If not, would an authored, spine-fractional extent be acceptable as a proposal for a full matrix?

## 0⁗⁗‴. Thirteenth pass: "Twelfth-pass gate decisions and next instructions" (2026-11-20)

### 0.91 Your rulings, and what was done

| § | Ruling | Done this pass |
|---|---|---|
| 1 | Trapezius: test independent cross-section lines per part, without changing attachments. Document the 63 mm middle-attachment gap separately, as a proposal. Keep the one chart unless a candidate passes on 4 bodies × seeds. | Done (§0.93, §0.94). Neither variant passes. The one chart stays. |
| 2 | Attachment lines through bone: proposals only, for 5 muscles, with sources, displacement, effects and 4-body results. | Done (§0.95). No data changed. |
| 3 | Latissimus: reproduce the 3 failing `endNearest` runs, find the first invalid stage and the cause. | Done (§0.92). |
| 4 | Warp floor: unchanged. Re-run only after the trapezius layout improves. | Not re-run; the layout did not improve (§0.96). |
| 5–6 | Serratus edge, and the deeper classifications. | Unchanged (§0.96). |
| 7 | Demo and repository. | Unchanged; no source change in the repository this pass (§0.97). |
| 8 | Transparent tests and full metrics per candidate. | §0.97 and the tables in [thirteenth-pass/](thirteenth-pass/). |

All candidate code this pass lives only in scratch copies. The repository's `src`, `test`, `dist`, attachment data and `package.json` are as they were at the end of the twelfth pass.

### 0.92 Latissimus `endNearest`: the three failing runs

Full table: [thirteenth-pass/latissimus-diagnosis.md](thirteenth-pass/latissimus-diagnosis.md).

**Reproduced.** The three failing runs reproduce exactly from the twelfth-pass matrix:

| Run | Raw self-intersections | Final self-intersections |
|---|---|---|
| ref-1 | 265 | 283 |
| female-2 | 271 | 374 |
| varied-4 | 280 | 343 |

The baseline on the same runs has 1–3 raw and 13–21 final.

**First invalid stage.** It is the raw build (before packing), in drape round 3 (step 22), not endpoint projection.
- On ref-1, interior node j12 s30 grazes the humerus. Its surface normal points inward and is not flipped, so pushOut's interior exit marches 28.7 mm *through* the humerus to the far face.
- The next steps jump 40.5 mm and 25.7 mm, and the crossings cascade from there.
- `endNearest` changes the end-row normals, so the flip count changes: 32–37 flips against 24–27. This is what puts the grazing node on the wrong side.

**Cause.** The cause is path direction and normal orientation in pushOut's interior exit, triggered by `endNearest`. The candidate causes are ruled in or out one switch at a time:

| Candidate cause | Test | Result |
|---|---|---|
| Endpoint projection | `enF`: freeze the end rows through the drape | Identical to `en` on all 6 runs. Not the cause. |
| Surface parameterisation | The same stations and chart in every variant | Not the cause: the failure appears and disappears with the exit rule alone. |
| Body variation | The same bodies, other seeds | Seeds 0, 2, 3 and 4 pass on ref; 0, 1, 3 and 4 on female; 0–3 on varied (twelfth-pass matrix). Not the body. |
| Neighbours | `enT`: remove teres major from the latissimus's neighbours (diagnostic only) | All 3 failures disappear (raw 0–6). Teres major's surface is the seed-dependent trigger, but removing a neighbour is not a fix. |
| Path direction | `enS`: interior exit shortened to the nearer face | Raw 0 on all 6 runs (§0.92a). |
| Path direction | `enN`: march to the nearest surface | Fixes ref-1 and female-2; varied-4 fails (raw 103). |

**The arm insertion defect has the same mechanism.**
- With the shorter exit (`enS`, and `bS` without `endNearest`), the worst bone point leaves the humerus. The "upper" 8.6–10.0 mm becomes pelvis 7.6–8.2 mm (`enS`) or 6.4–6.6 mm (`bS`).
- The 21 mm throw behind the shaft (§0.84) is the same interior exit going the long way.

**Still failing in every variant.**
- **L5 12.8 mm.** This is the attachment chord through the spinous process (§0.95), not the drape.
- **Folds and continuity** (base also fails these).

**The cost of `enS`.** Raw self-intersections fall to 0, but final self-intersections rise from 13–21 to 21–29 on the 6 runs. The extra crossings appear in packing.

#### 0.92a `enS` on all 20 runs

The latissimus sheet on 4 bodies × seeds 0–4 (20 runs; median / p90 / worst). Full per-run table: [thirteenth-pass/latissimus-diagnosis.md](thirteenth-pass/latissimus-diagnosis.md).

| Variant | Raw self-int. | Final self-int. | Fold stations | Twist ° | Bone mm | Worst bone on the humerus | Overlap mm | Volume ratio | Attachment mm |
|---|---|---|---|---|---|---|---|---|---|
| base | 2 / 7 / 11 | 21 / 26 / 31 | 8.5 / 10 / 11 | 16.9 / 18.8 / 20.9 | 9.0 / 12.8 / 12.8 | 15 of 20 runs | 1.35 / 3.04 / 3.43 | 1.000 | 0.05 |
| `en` (twelfth-pass candidate) | 1 / 265 / 280 | 21 / 283 / 374 | 8.5 / 9 / 12 | 15.2 / 16.8 / 36.8 | 8.1 / 12.8 / 12.8 | 2 of 20 | 1.09 / 3.09 / 3.48 | 1.000 | 0.05 |
| `enS` | **0** / 4 / 11 | **29.5 / 40 / 49** | 5 / 6 / 8 | 14.6 / 17.9 / 19.6 | 8.1 / 12.8 / 12.8 | **0 of 20** | 0.52 / 3.00 / 3.49 | 1.000 | 0.05 |

**What `enS` fixes:**
- No run breaks: the worst raw count is 11, the same as base.
- No run puts its worst bone point on the humerus.
- Fold stations fall on every body.

**What it costs:**
- Final self-intersections rise on 17 of 20 runs. The median goes 21 → 29.5 and the worst 31 → 49, on male-4.
- The raw count on male is 4–11 (base 2–4), so male is no better raw.
- Packing changes 25–56 other muscles per run.
- Fail categories: none new for the latissimus, but folds, bone and continuity still fail on every run. The 12.8 mm L5 penetration is unchanged in every run on ref.

**Verdict:** it does not pass, because the final self-intersections regress. It stays experimental.

**Status:** `endNearest` and the exit variants stay experimental and unmerged. The L5 12.8 mm penetration and the arm insertion defect remain explicit failures.

### 0.93 Trapezius: independent cross-section lines per part

Full table, with per-run regressions: [thirteenth-pass/trapezius-matrix.md](thirteenth-pass/trapezius-matrix.md).

**What was tested.** `partSections` re-stations each part (descending, transverse, ascending) by planes square to that part's own line. No station line comes from the whole sheet's chart. A boundary path shared by two parts takes the mean of the two arc positions. Attachments and path shapes are unchanged.
- **P1** = per-part + convergence + partSections.
- **P3** = per-part without convergence + partSections.

**Trapezius, 20 runs each (median / p90 / worst):**

| Variant | Raw self-int. | Final self-int. | Crossed sections | Inverted rings | Backward | Twist ° | Fold stations | Volume ratio | Attachment reach mm | Bone mm | Overlap mm |
|---|---|---|---|---|---|---|---|---|---|---|---|
| one chart (base) | 781 / 1014 / 1336 | 894 / 1218 / 1721 | 31 / 33 / 33 | 0 / 1 / 1 | 11 / 18 / 19 | 40 / 65.9 / 77.3 | 33 / 33 / 33 | 0.9999–1.0025 | 0 | 18.2 / 18.3 / 18.3 (head) | 0 / 1.53 / 2.42 |
| P1 | 394 / 1031 / 1618 | 467 / 1131 / 1799 | 16 / 18 / 19 | 0 / 1 / **2** | 7 / 8 / 12 | 28 / 37.9 / 55.5 | 24 / 33 / 33 | 0.9995–1.0003 | 0 | 18.2 / 18.3 / 18.3 | 1.52 / 3.20 / 3.47 |
| P3 | 257 / 424 / 802 | 388 / 534 / 860 | 14 / 16 / 17 | 0 / 1 / **2** | 5 / 7 / 7 | 19 / 35.0 / 38.9 | 21 / 23 / 27 | 0.9992–1.0003 | 0 | 18.2 / 18.3 / 18.3 | 0 / 3.52 / 3.94 |

**Worst final self-intersections per body (worst inverted rings):**

| Variant | ref | male | female | varied |
|---|---|---|---|---|
| one chart | 1053 (1) | 1218 (1) | 1721 (1) | 1107 (0) |
| P1 | 506 (0) | 566 (1) | **1799 (2)** | 866 (1) |
| P3 | 429 (1) | 860 (1) | 469 (**2**) | 534 (**1**) |

**What improved.** Section lines no longer overshoot and hook back the way the shared lines did. Crossed sections halve (31 → 14–16), the twist falls (40° → 19–28°), and P3 lowers self-intersections at the median and the worst.

**Why neither passes:**
- **New hard failures.** P1 and P3 invert 2 rings on female (base 1). P3 inverts a ring on varied, where base inverts none. P1 is worse than base on female.
- **Neighbour regressions.** Rhomboid major newly fails folds: 9 of 20 runs (P1) and 8 of 20 (P3). New overlap failures appear in neighbours on most runs, and the trapezius's own overlap worst rises (2.42 → 3.47 / 3.94 mm). Packing propagates the change to 9–52 other muscles per run.
- **No bone or fold-station gain.** The trapezius still fails folds, bone (18.2 mm at the inion, an attachment chord: §0.95), continuity and overlap in every variant.
- **Thickness and floor.** These were not recorded for P1 and P3 (the plain report does not record them), so the floor share and thickness are unmeasured for the candidates. This gap is stated rather than estimated.

**Decision applied (your §1):** keep the one chart and set per-part aside. `partSections` was not ported to the repository.

### 0.94 Trapezius middle-attachment gap: evidence and proposal (proposal only)

**What it is.** The transverse insertion ends at a point 140 mm lateral, about two-thirds of the way from the acromion to the root. The ascending insertion is the tubercle at the spine's root. Nothing is attached between them.

| Body | Gap mm | Spine length mm | Transverse insertion mm |
|---|---|---|---|
| ref | 73.6 | 177.2 | 91.9 |
| male | 71.6 | 172.9 | 90.0 |
| female | 63.9 | 155.6 | 81.9 |
| varied | 69.3 | 168.0 | 87.7 |

**Source.** Gray's *Anatomy* (1918), Trapezius: the middle fibres insert "into the medial margin of the acromion, and into the superior lip of the posterior border of the spine of the scapula". The inferior fibres "end in an aponeurosis, which glides over the smooth triangular surface on the medial end of the spine, to be inserted into a tubercle at the apex of this smooth triangular surface".

Gray's therefore supports extending the transverse insertion along the superior lip, medially. It does not support covering the smooth triangle, which the ascending aponeurosis glides over unattached. No source gives the triangle's width.

**Proposal tested (scratch data only).**
- A third point is added to the transverse insertion, 70 % of the way from pt(140,…) to the tubercle. The 70 % is authored.
- This leaves 19–22 mm for the smooth triangle. The new chord lies 0.77–0.88 mm in the scapula.

Settled self-intersections, bones only:

| Variant | ref | male | female | varied |
|---|---|---|---|---|
| one chart, no gap change (bones only) | 493 | 604 | 901 | 387 |
| one chart + gap | 920 | 556 | 217 | 913 |
| P1 + gap | 265 | 235 | 404 | 134 |
| P3 + gap | 346 | 355 | 69 | 314 |

**Effects.**
- With the one chart, the extension helps female and male but roughly doubles ref and varied, where j7 turns 155–162°.
- P1 + gap inverts a ring on ref and male. P3 + gap has no inversions in this check.
- No extension is consistently better, so a full 20-run matrix was not run.
- Volume, bone and overlap for the extension were not measured beyond this check.

**Proposal for your decision.** Extending the insertion is anatomically supported in direction but not in extent (the 70 % is authored). On its own it does not fix the layout, so I do not recommend applying it now. If the per-part question is reopened, P3 + gap is the only combination worth a full matrix.

### 0.95 Attachment lines through bone: proposals for 5 muscles (no data changed)

Full proposal, with method, per-segment table, sources and the 4-body × 5-seed results: [thirteenth-pass/attachment-proposals.md](thirteenth-pass/attachment-proposals.md).

**Deepest chord per muscle**, over 4 bodies, with the source-side displacement that would clear it:

| Muscle | Deepest segment (current definition) | In | Depth mm | Gray's supports | Source-side lift mm |
|---|---|---|---|---|---|
| Latissimus dorsi | L4 → sacral point | L5 spine | 11.4–12.6 | fascia (thoracolumbar), spatial only | 12.8 |
| Latissimus dorsi | PSIS → crest 45 % | ilium | 6.9–7.5 | direct line, posterior third of the crest | 15.2 |
| Trapezius | inion | occiput | 7.9–8.0 | direct line, superior nuchal line | 8.4 |
| Trapezius | ligamentum nuchae chord | cervical spines | 3.8–4.8 | ligament, spatial only | 45.4 (least lift 14.6) |
| Pectoralis major | sternoclavicular point → clavicle mid | clavicle | 5.8–6.3 | direct area, medial half of the clavicle | 7.6 |
| Gluteus maximus | crest 30 % → PSIS | ilium | 6.1–6.6 | direct area, behind the posterior gluteal line | 10.2 |
| Serratus anterior | inferior angle → 35 % up the border | scapula | 4.6–5.1 | direct area, costal surface | 7.4 |

**Lifted path results** (each muscle lifted alone; median, base → lift):

| Muscle | Own sheet | Neighbours |
|---|---|---|
| Latissimus | Raw self-int. 2 → 1433; twist 17 → 144°; fold stations 9 → 20; bone 9.1 → 10.8 mm (worst 12.8 → 13.0); volume up to 1.11 | 62 fail categories gained, 38 lost; rhomboid major folds on 3 runs |
| Trapezius | Final self-int. 894 → 1659; twist 40 → 100°; bone 18.2 unchanged | Rhomboid major folds on 8 runs; teres major overlap on 5 |
| Pectoralis major | Raw self-int. 13 → 473; bone 4.0 → 7.8 mm; gains an attachment failure on 3 runs | Subclavius overlap on 6 runs |
| Gluteus maximus | Final self-int. 103 → 311; gains continuity on 12 of 20 runs | Gluteus minimus overlap on 6 runs |
| Serratus anterior | Intermediate final 19 → 67 (p90 697); inferior 14 → 275; bone 2.7 → 5.3 mm | Rhomboid major folds on 8 runs |

All five lifted together: worse again on every sheet (table in the document).

**Reading.**
- Lifting the attachment chords out of bone, on the side the source describes, makes every sheet worse and does not reduce its own worst bone depth.
- The surface between the attachment rows still passes through the same bone, so the bone failures are not caused by the chords alone.
- Lifting to the nearest surface (blind snapping) was measured only for comparison and is not proposed.

**Proposal:** do not change any attachment definition now. The chord depths stay recorded as defects, and the latissimus L5 and trapezius inion depths stay the worst bone failures of their sheets. The data stays unchanged until you approve a change.

### 0.96 Warp floor, serratus, deeper relationships

- **Warp floor:** unchanged and not re-run, because the trapezius layout did not improve (§0.93). It remains recorded as a **serious structural defect**: the floor carries 69–97 % of the trapezius's fitted volume and hides 43–61 crossing quads (twelfth pass, §0.86). No universal floor change was made.
- **Serratus:** the 0.1 mm edge is kept, labelled "authored, not source-validated". Its edge folds stay visible and failing.
- **Deeper relationships:** all 21 classifications are kept. The 10 authored ones are not promoted.

### 0.97 Demo, repository, tests

**Demo.**
- Unchanged. The experimental builder stays the labelled default, with the body switch, overrides and inspection.
- Incomplete muscles stay labelled, and the old builder stays as the baseline.
- `ENTRY=/examples/anatomy.html npm run demo` is preserved.
- The twelfth-pass screenshots ([demo/](demo/)) still show the demo as it is. Nothing visible changed, so no new set was shot.
- The server on port 4180 was not touched, and `dist` was not rebuilt in the repository.

**Repository.**
- Nothing committed or pushed; HEAD is 0142c45.
- `package.json` keeps only your existing edit.
- No Phase 2 data, attachment definitions, skeleton or template changed.
- No Phase 4 work.

**Production:** bit-identical, 57 files, `ebb47154…cd3ce9`.

**Tests** (`node --test "test/*.test.mjs"` in a scratch copy identical to the repository's `src` and `test`):

- **995 tests, 945 pass, 48 fail, 2 todo.** These are the same totals as the twelfth pass, and the failing tests are the same by name.
- **An earlier run this pass, under load, gave 943 / 50.** The two extra failures were timing tests:
  - "meshes within budget" ([test/anatomy.test.mjs](../../../../test/anatomy.test.mjs), wall-clock, 6947 ms);
  - "builds within budget" ([test/body.test.mjs](../../../../test/body.test.mjs), CPU).

  On a quiet machine both pass (2756 ms; within budget). No threshold was changed.
- **Still failing, as intended or as blockers:**
  - the adductor magnus tests (ref seed 8 at 0.93, varied seed 7 at 0.89);
  - **F15**, the Rajagopal-derived numbers (release-blocked source);
  - **F23**, "contains the anatomy's assets and notices" (`assets/` and `NOTICE.md` in the release archive);
  - the builder's geometry checks: folds, inversions, self-intersection, bone, twist, backward steps, overlap, continuity, thickness, and the collide volume harness.
- No test was weakened, skipped, relabelled or turned into a TODO.

### 0.98 Decisions for you

1. **Latissimus exit rule.** `enS` (shorter interior exit) removes the raw failure on all 20 runs and takes the worst bone point off the humerus, but final self-intersections rise (median 21 → 29.5, worst 31 → 49). Should I next work on the packing stage, where its final self-intersections rise? Or set the exit rule aside until the L5 chord is decided?
2. **Trapezius.** Per-part is set aside as you ruled, and the one chart stays. The gap extension is supported in direction by Gray's but not in extent, and it does not help consistently. Should it be closed, or kept as a recorded proposal only?
3. **Attachment chords.** Lifting fails on all five muscles. I propose leaving the attachment data as it is and treating the bone failures as surface-placement defects (between the rows), not attachment-data defects. Do you agree?
4. **Warp floor.** It stays `cur` as a recorded serious defect. With the trapezius layout unchanged, there is nothing to re-run. Should it stay deferred?
5. **Release blockers.** F15 and F23 remain. No change requested.

## 0⁗⁗″. Twelfth pass: "Eleventh-pass gate decisions and next instructions" (2026-11-19)

### 0.82 Your rulings

1. **Trapezius:** the per-part candidate stays experimental and the one chart stays the baseline.
   - Investigate the middle-part insertion and the convergence fold.
   - Compare topology and fibre transitions without changing attachment definitions.
   - Keep the three directions.
   - Test convergence and blending apart, then together, at raw / packed / final.
   - Merge only if it passes every hard constraint on 4 bodies and all seeds.
2. **Warp floor:** run a full matrix of current / off / scaled to fitted thickness, with identical bodies, seeds and perturbations.
   - Report thickness before and after, and the floor's volume share.
   - Report whether the floor hides an unstable layout.
   - Cover all sheets, worst / p90 / median.
   - Don't choose a variant on fold count alone.
3. **Serratus:** seek evidence for margin thickness.
   - No invented minimum, no uniform floor, no change to σ = 0.2 mm or the fold thresholds.
   - If no source exists, keep the uncertainty explicit.
4. **Order:**
   1. trapezius insertion (bounded);
   2. latissimus;
   3. pectoralis major and gluteus maximus;
   4. warp floor and serratus.

   Trapezius experiments must not contaminate other builders, and `only` is kept and tested.
5. **Deeper lists:** keep the 21 relationships and their classes, and don't promote the 10 authored ones.
6. **Demo:** default experimental. Body switching and overrides verified; screenshots, startup, worst / p90 / median per muscle and per body; experimental structures named. Don't rebuild `dist` against the running server.
7. **Constraints:**
   - F15 and F23 stay release blockers.
   - Phase 2, `package.json` and the production baseline are kept.
   - No Phase 4, commit, push, publish or unvalidated merge.

### 0.83 Trapezius insertion

**Why convergence folds:**
- The per-part layout shares station lines across the parts.
- When the ascending part converges on the tubercle, its outer paths (j8 onwards) overshoot medially to x ≈ 103 mm and hook back toward 77 mm, which makes them anti-parallel to the transverse paths beside them.
- The join j7 then turns 144–175° (ref raw 138°, settled 158°).
- This is a layout defect, not an attachment one: the attachments were not changed.

**Variants** (ref body, bones only, raw → settled; self-intersections summed over ref / male / female / varied):

| Variant | What | Σ selfX, 4 bodies | Notes |
|---|---|---|---|
| A | one chart (baseline) | 2385 (493/604/901/387) | j7 73°; ascending ends spread 64 mm over bare spine |
| B | one chart + converge | 2251 | j7 138–175°: the hook |
| F | per part + converge | 2734 | j7 37°, but inverts 1–2 rings |
| C1 | per part + blend 1 | 3283 | no convergence; ends 55 mm off |
| D1 | per part + converge + blend 1 (eleventh-pass candidate) | 2338 | its blend imports the hook from the whole-sheet chart |
| H | D1 with the blend tapered over the insertion half (`blendTaper`, new) | 2781 | inverts 2 rings |
| H3 | H with blend 3 | 2275 | female j7 97°; inverts rings |

No variant beats A on every body, so none was merged. `blendTaper` is new, scoped by `only`, and off by default.

**Middle-part insertion (proposal only):**
- The transverse insertion stops at x = 140 mm, leaving 63 mm of the spine's superior lip unattached between it and the tubercle aponeurosis. This gap is what lets the ascending paths overshoot.
- The transverse part has only 2 paths, because U crowds paths at the part borders.
- Both are attachment or layout changes for you to rule on; nothing was changed.

### 0.84 Latissimus dorsi

Baseline over 20 runs (worst / p90 / median):
- final self-intersections 31/27/21;
- bone 12.8/12.8/9.1 mm (lumbar);
- 1–2 pinches;
- folds at s0 and s31.

**Mechanism 1, insertion.**
- The straight chord from the intertubercular groove +0.012 to +0.045 lies 0.3–2.7 mm inside the humerus at paths j6–12.
- pushOut moves nodes in bone along the sheet normal, which here points into the shaft, so j6–11 exit about 21 mm behind it: planned (237, 1395, 10) mm became (246, 1409, −3).
- The results:
  - a split end row;
  - a fold at s31;
  - the 8.2 mm "upper" bone hit;
  - the warp floor thickening j10–11 to 3.7 / 6.0 mm.

**Mechanism 2, origin.**
- The attachment polyline segment from L4 to the sacral point runs 11.7–12.8 mm through the L5 spinous process, and pins j7 and j8 sit on it.
- The iliac crest segment runs 6.9–7.6 mm into bone.
- These are attachment-data defects (proposal only).

**Candidate `endNearest`** (experimental, `?lat=nearest`, `{endNearest:true, only:["latissimus-dorsi"]}`):
- End-row nodes inside bone go to the nearest surface (gradient steps) instead of along the normal.
- **Isolated** (fieldsOf, 4 bodies): self-intersections 1–2 → 0, pinches → 0, insertion bone 7.4–8.8 → 1.8–5.0 mm, volume 0.998–1.003, origin fold at s0 gone.
- **Full matrix** (4 bodies × seeds 0–4, identical perturbations; tables: [twelfth-pass/latissimus-matrix.md](twelfth-pass/latissimus-matrix.md)):

| Latissimus, 20 runs | Baseline | endNearest |
|---|---|---|
| selfX raw | 11/9/2 | 280/271/1 |
| selfX final | 31/27/21 | 374/343/22 |
| bone nodes over, final | 269/267/256 | 444/439/406 |
| bone mm, final | 12.8/12.8/9.1 | 12.8/12.8/8.1 |
| pinches, final | 2/2/1 | 1/1/0 |
| twist °, final | 20.9/19.1/17.0 | 36.8/17.2/15.5 |
| volume dev %, final | 0.027/0.024/0.007 | 0.018/0.018/0.003 |

- 3 of 20 runs (ref-1, female-2, varied-4) break already in the raw build: 265–280 self-intersections and 38–46° twist.
- On the other 17 runs it is level with or better than the baseline.
- It fails the all-seeds condition, so it is not merged. The per-run cause of the 3 outliers is not yet located.
- **On other sheets** (isolated): gluteus 135–153 self-intersections, with 26–34 mm in bone at the sacral midline; pectoralis slightly worse. This is why it is scoped to latissimus.
- **Isolation:** default (no override) runs are hash-identical to the baseline (ref-0, female-2), and a repeat run is identical.
  - The other builders are bit-identical under the override ([test/sheet-overrides.test.mjs](../../../../test/sheet-overrides.test.mjs)).
  - In the full pipeline, trapezius's raw rows change because trapezius is laid over latissimus (its `laidOver` list). That is a dependency, not a leak.

### 0.85 Pectoralis major, gluteus maximus, and attachment chords

**Pectoralis major** (default):
- crossed sections at stations 2–7;
- bone 3.7–4.2 mm (torso);
- varied body: 19 self-intersections at s5–9.

**Gluteus maximus** (default):
- bone 5.3–8.1 mm at s1.3, j5.7 (pelvis);
- female: 35 self-intersections at s0–7, volume 0.982;
- folds and backward turns at s8.

**Attachment chords in bone** (straight segments between polyline points, all 4 bodies): every sheet has them.

| Sheet | Deepest |
|---|---|
| Latissimus | 12.8 mm (L5 spinous) |
| Trapezius | 8.0 mm (nuchal line) |
| Gluteus | 6.7 / 6.3 mm |
| Pectoralis | 6.3 mm (clavicular) |
| Serratus inferior | 5.1 mm (insertion) |

These pin attachment nodes in bone before any builder runs. They are proposals for the attachment data (a follow-the-surface chord, or added points); nothing was changed.

### 0.86 The warp floor, full matrix

**Setup:**
- Three variants:
  - `cur`: the current floor, `FLOOR_ADD`;
  - `off`: removed;
  - `scaled`: the addition scaled to the fitted local thickness.
- 4 bodies × seeds 0–4, with the same perturbation fields for every variant: 60 runs, plus a repeat per variant (identical).
- All 20 `cur` runs are hash-identical to the eleventh pass.
- Full tables: [twelfth-pass/floor-matrix.md](twelfth-pass/floor-matrix.md).

**Final self-intersections** (worst / p90 / median):

| Sheet | cur | off | scaled |
|---|---|---|---|
| Trapezius | 1721/1218/894 | 1291/1288/1043 | 1404/1373/855 |
| Latissimus | 31/27/21 | 47/34/26 | 35/31/21 |
| Pectoralis | 74/61/18 | 103/102/75 | 62/59/37 |
| Gluteus | 453/283/103 | 366/153/76 | 255/206/49 |
| Serratus superior | 607/550/173 | 634/580/175 | 507/464/168 |
| Serratus intermediate | 49/46/19 | 131/107/37 | 335/309/33 |
| Serratus inferior | 25/24/14 | 26/26/13 | 27/25/13 |

- **Volume, worst deviation:** trapezius 0.25 / 0.13 / 0.10 %; gluteus 0.30 / 0.01 / 0.00 %; serratus intermediate 0.04 / 0.05 / 0.26 %.
- **Bone:** unchanged by the floor (trapezius 18.3 mm, latissimus 12.8 mm in all three).

**What the floor does** (`cur`):

| Sheet | Floor's volume share | Quads crossing without the floor → with it |
|---|---|---|
| Trapezius | 69–97 % | 43–61 → 13–22 |
| Latissimus | 4.1–4.5 % | 10–13 → 2–3 |
| Pectoralis | 1.4–2.2 % | 23–24 → 0–2 |
| Gluteus | 1.8–2.1 % | 6–10 → 2–3 |
| Serratus | 0.3 % | 3–4 → 1 |

- In the trapezius it raises 88–119 nodes, at the end rows and at warped quads, where warp/edge reaches up to 0.82.
- On male at seed 0, it moves the trapezius thickness p90 from 1.7 to 7.2 mm.
- Unfloored, the trapezius profile reaches only 0.26–0.64 of the target volume; the fit relies on the floor.
- With the floor scaled, its share falls to 5–25 % and the unfloored profile reaches 0.80–0.96 of target.
- With it off, the crossings it had covered remain:
  - trapezius 27–36 quads;
  - latissimus 7–11;
  - pectoralis 22;
  - gluteus 6–13;
  - serratus 3.

**Conclusion:**
- The floor hides an unstable section layout, mostly in the trapezius, where it is most of the muscle's volume.
- No variant is better on every sheet: `off` and `scaled` help the trapezius and gluteus but hurt the pectoralis and serratus intermediate.
- No variant was chosen; `cur` stays. The underlying fix is the section layout (§0.83), not the floor.

### 0.87 Serratus margin thickness: evidence

No source found gives the thickness of serratus anterior at its margins.
- **Talbott & Witt 2013** (Clin Physiol Funct Imaging 33:192, PMID 23522012): ultrasound belly thickness at one site, superior to the most distal rib in the image. No margins.
- **Webb et al. 2018** (Anat Sci Int 93:98, PMID 27757809, n = 8 cadavers): PCSA per division (1.3 / 2.2 / 3.0 cm²) and the rib 2 inferior fascicle (1.6 cm²). No thickness.
- One further PDF returned 403. A general search found no width or thickness profiles.

So:
- the 0.1 mm border stays authored and labelled as such;
- σ = 0.2 mm, the fold thresholds and the sheet are unchanged;
- the noise's displacement still reaches 6–8× the border thickness (§0.74).

The uncertainty is explicit; nothing was invented.

### 0.88 Deeper lists and regional limitations

The 21 deeper relationships and their classes (5 confirmed, 6 partly, 10 authored; §0.79) are unchanged, and none was promoted.

Regional limitations recorded this pass:
- **Every sheet:** attachment chords in bone (§0.85).
- **Trapezius:** the 63 mm gap on the spine's superior lip, and the 2-path transverse part (§0.83).
- **Latissimus:** the origin through L5 (§0.84).
- **Gluteus maximus:** the sacral midline, where any nearest-surface end rule fails (§0.84).

### 0.89 Demo, screenshots, tests

**Demo:**
- The experimental sheet builder stays the default; the label now reads "twelfth-pass candidate".
- New: `?lat=nearest` (the latissimus candidate). When given with `?trap=parts`, the trapezius wins, since there is one `only` list.
- Changed: [examples/anatomy.html](../../../../examples/anatomy.html), [examples/anatomy-phase3-worker.js](../../../../examples/anatomy-phase3-worker.js) (comment), [scripts/anatomy/shots.mjs](../../../../scripts/anatomy/shots.mjs) (set 07).

**Startup:**
- `ENTRY=/examples/anatomy.html npm run demo`, as in §0.80.
- This pass, `dist` was built only in a scratch copy, because `npm run demo` rebuilds `dist`. The server on 4180 was not touched.

**Screenshots** ([demo/](demo/), `PLAYWRIGHT=<path to playwright/index.mjs> node scripts/anatomy/shots.mjs --phase phase3`). All sets were re-shot from the scratch copy:

| Sheet | Shows |
|---|---|
| [07-latissimus-insertion.jpg](demo/07-latissimus-insertion.jpg) | New. Latissimus on ref: baseline (top) against `?lat=nearest` (bottom), status front, fibres back, failures. The candidate's label shows the override applied. The insertion change is a few millimetres at the humerus, so it is small at this scale. |
| [04-bodies.jpg](demo/04-bodies.jpg) | Body switching across the four bodies. |
| [06-trapezius-candidates.jpg](demo/06-trapezius-candidates.jpg) | The trapezius one chart against the per-part candidate (`?trap=parts`). |

**Experimental structures** (not approved, not merged): the whole sheet builder; the trapezius per-part candidate (`perPart`, `blend`, `blendTaper`); the latissimus `endNearest`; the warp-floor variants `off` and `scaled` (measurement switches only, default `cur`).

**Tests** (`node --test "test/*.test.mjs"` in a scratch copy):
- **995 tests, 945 pass, 48 fail, 2 todo** (eleventh pass: 988 / 938 / 48 / 2).
- **+7 pass:** [test/sheet-overrides.test.mjs](../../../../test/sheet-overrides.test.mjs). It covers:
  - `only` isolation both ways (latissimus override against trapezius, pectoralis and gluteus; trapezius override against latissimus and pectoralis);
  - `blendTaper` without a blend being a no-op;
  - the latissimus end row within 5 mm (authored) of its line.
- **The failing tests are the same as in the eleventh pass, by name:**
  - the adductor magnus tests (intended);
  - F15 and F23 (release blockers);
  - the baseline builder's pre-existing checks.
- **Production:** bit-identical (`ebb47154…cd3ce9`, 57 files).

**Changed source:** [src/anatomy/muscle/sheet.ts](../../../../src/anatomy/muscle/sheet.ts). It adds `blendTaper`, `endNearest`, and `warpFloor` with its floor statistics (measurement only). All are off by default and scoped by `only`.

### 0.90 Decisions for you

1. **Trapezius layout.** The fold comes from shared station lines plus the 63 mm unattached stretch of the spine's superior lip. Choose one:
   - extend the transverse insertion along the lip (an attachment-data change);
   - give the per-part layout its own station lines per part;
   - stop working on the per-part candidate.
2. **Attachment chords in bone (§0.85).** May I propose surface-following chords, or added polyline points, for latissimus (L5, iliac crest), trapezius, pectoralis, gluteus and serratus? This changes Phase 2-adjacent attachment data, so it needs your approval.
3. **Latissimus `endNearest`.** It fixes the insertion on 17 of 20 runs and breaks 3 (raw). Should I locate those 3 outliers next, or set it aside until the chords are fixed?
4. **The warp floor.** It hides the trapezius's unstable layout, and no variant wins on every sheet. Should it stay `cur` until the layout is fixed, then be re-measured?
5. **Serratus.** No margin source was found. Should the authored 0.1 mm border stay, recorded as an explicit limitation?

## 0⁗⁗′. Eleventh pass: "Tenth-pass gate decisions and next instructions" (2026-11-19)

Your rulings on §0.73 are recorded here; each binds the next passes.
1. **Serratus perturbation:** the noise is smooth and spatially correlated. It keeps σ = 0.2 mm and the same seeds, and the baseline and every candidate get identical fields. The amplitude is not reduced, and the thin-sheet instability and self-intersection tests stay. The run reports the thinnest local thickness and the displacement against it. There are no fold-threshold changes, no serratus margin exemption and no invented minimum thickness.
2. **Trapezius volume loss:** fixed now in the one-chart baseline. The stage and operation are named, the target is held within tolerance on 4 bodies and every seed, and no post-hoc scaling is used. A regression test fails at the 3.3 % loss and passes with the fix. The per-part candidate does not hide the defect.
3. **Trapezius lower part:** its fibres converge on the medial end of the scapular spine, the tubercle (Gray's 1918). The aponeurosis is explicit, the fibres don't spread over bare spine, and no broad tendon strip is invented. The joins are blended over 2–3 paths and keep each part's direction. Both changes are compared on their own and together, and stay experimental.
4. **Order:**
   1. trapezius convergence and joins;
   2. the volume loss;
   3. both trapezius candidates validated on 4 bodies × the seeds;
   4. source-check the deeper lists;
   5. latissimus;
   6. the remaining sheets.
   Collide stays deferred.
5. **Reporting and demo:**
   - Each candidate reports crossings by part and section, continuity and join angles, attachment and tendon geometry, volume before and after settling, bone and neighbour overlap, worst / p90 / median under perturbation, and runtime and reproducibility.
   - The demo keeps the experimental default and the not-approved label.
   - New screenshots show the trapezius parts, fibres, joins and failures.
   - The startup command is confirmed.

### 0.74 §1: serratus perturbation, smooth noise

[report.mjs](../../../../scripts/anatomy/phase3/report.mjs) now draws each node's N(0, 1) per axis as before, then smooths the draws over the grid with a Gaussian of NOISE_LEN = 2 nodes each way (authored) and rescales, so each node still moves N(0, 0.20 mm) per axis.
- Each field gets its own stream, seeded by the seed and the field's name. The baseline and every candidate therefore get identical fields: checked, the serratus noise statistics are equal in the base and per-part matrices.
- The amplitude, the seeds, the thin-sheet instability check, the self-intersection check and the fold thresholds are unchanged. There is no margin exemption and no minimum thickness.

**Measured per field, 20 runs** (4 bodies × seeds 1–4 with seed 0 the control; "thickness" is 2 × half at interior rows):

| Field | Thinnest (mm) | Largest displacement (mm) | Displacement / thickness, worst node | p90 node, worst run |
|---|---|---|---|---|
| Serratus superior | 0.1 | 0.717 | 6.93 | 3.45 |
| Serratus intermediate | 0.1 | 0.812 | 6.43 | 3.08 |
| Serratus inferior | 0.1 | 0.755 | 6.34 | 2.84 |
| Trapezius | 0.1 | 0.796 | 7.96 | 2.90 |

The thinnest 0.1 mm nodes are the border paths (END_H). Even smooth, the noise still moves a node several times the sheet's thickness there.

**Laid serratus, white noise (tenth pass) → smooth noise (this pass):**

| Part | Runs folding | Self-intersections, worst / p90 / median |
|---|---|---|
| Superior | 18/20 → 15/20 | 47/39/17.5 → 5/4/2 |
| Intermediate | 13/20 → 5/20 | 14/10/3 → 4/4/0 |
| Inferior | 10/20 → 2/20 | 5/4/0.5 → 1/1/0 |

- The superior's seed-0 folds on male and varied equal its raw build's; they are not perturbation folds.
- The remaining perturbed folds: intermediate male s2, female s1, s2, varied s2, s3; inferior varied s1, s2.
- **Collide still adds most serratus folds:** final self-intersections at seed 0 are superior 203/81/354/171, intermediate 12/7/28/28 and inferior 15/10/12/13 (ref/male/female/varied), against 0–2 laid. Collide is deferred, as you ruled.

### 0.75 §2: the trapezius volume loss

- **Stage and operation:** settling (`fieldsOf`'s settle, its `flushEnd` rule). The sheet builder's warp floor (`setHalf`) raised end-row nodes lying in bone to 1–4 mm half thickness. The builder's volume fit counted that thickness, then settling's end flush thinned those nodes to 0.01 mm. Re-measured with the tenth-pass behaviour, bones only, the settled trapezius kept 0.9674 / 0.9692 / 0.9711 / 0.9650 of its target, having lost 3.2 / 3.3 / 2.7 / 3.2 % of its built volume in settling (ref / male / female / varied).
- **Fix:** the builder applies the same flush (`flushHalf`, the same `SETTLE_MARGIN`) to the end rows inside `setHalf` before its last volume fit, so the fit measures the sheet as settling will leave it. There is no scaling after the fact: the fit's own scale `k0` meets the target.
  - The tenth-pass behaviour is kept behind `sheetOverride.flushEnds = false` for A/B only.
- **After the fix:** settled/target 0.9989–0.9999 on the four bodies; settled/raw 0.9988–0.9999.
- **Regression test:** [test/sheet-volume.test.mjs](../../../../test/sheet-volume.test.mjs), one per body. It asserts settling takes at most 1 % (authored) and the settled volume is within the validators' VOLUME_TOLERANCE (3 %) of target. The tenth-pass behaviour loses 2.7–3.3 % in settling, over the 1 % the test allows, and lands at 0.965–0.971 of target. With the fix, all 4 pass.
- **Settled self-intersections, before → after:** 483 → 493, 598 → 604, 904 → 901, 407 → 387. The thicker, now-counted end rows change the layout slightly. This is a small regression on 3 bodies.
- **Other sheets** (before → after, [vol-others-before.txt](eleventh-pass/vol-others-before.txt) and [vol-others-after.txt](eleventh-pass/vol-others-after.txt)):
  - Settled volumes and settled self-intersections are unchanged within 0.0001.
  - The raw builds now equal the settled ones. Pectoralis major's raw build gains the 4 self-intersections that settling used to add (ref, male, female).
- **The per-part candidate doesn't hide it:** the same fix applies to both layouts, and both are measured on their own (§0.78).

**Not fixed: female seed 2, one-chart baseline, raw and laid stages.** This is a different defect, so I've kept it separate.
- **Measured:** raw 1.0398, laid 1.0453, final 1.0004 of target. It is the only run in 20 outside tolerance for the base trapezius before collide.
- **Cause, traced with a logging copy of the harness:**
  1. The rounds' fits converge (0.9977 at round 3).
  2. The last clearance (envelope + `pushOut`) warps the surface, and at the same `k0` the volume jumps to 1.1659.
  3. The last fit then lowers `k0` 5.6× (1.11e-3 → 1.98e-4), but the volume stops at 1.0398. The warp floor, which raises each quad's corners until its drawn faces stop crossing, may add up to `FLOOR_ADD` = 4 mm regardless of `k0`. On this warped surface the floor alone holds more than the target, so no `k0` can meet it.
- **Diagnostic only, not adopted:** with the warp floor off (`sheetOverride.warpFloor = false`), the same run gives raw 1.0013, laid 1.0027, final 1.0001. Trapezius self-intersections also fall: raw 1336 → 1123, final 1721 → 1291.
- **Why not adopted:** the warp floor applies to every sheet, and turning it off (or scaling `FLOOR_ADD` with `k0`) changes every sheet on every body. That needs its own full matrix, so it's decision 2 in §0.81.
- **Per-part candidate:** within tolerance at every stage on all 20 runs (laid 0.9904–1.0045).

### 0.76 §3: the trapezius ascending part converges on the tubercle

**Source:** Gray's 1918, the trapezius insertion (pp. 432–434): "the inferior fibers converge near the scapula, and end in an aponeurosis, which glides over the smooth triangular surface on the medial end of the spine, to be inserted into a tubercle at the apex of this smooth triangular surface".

**Implementation** ([sheet.ts](../../../../src/anatomy/muscle/sheet.ts), `SheetTopology.converge`):
- The ascending part's insertion row is placed by `placeClosed` with `convK`: its paths end within 10 mm of the tubercle, against 48–55 mm spread along the spine in the one-chart layout.
- The aponeurosis is the existing explicit tendon zone, with no new strip.
  - It is 19.9–22.0 mm long in the candidate (8.9–10.4 mm in the one-chart layout).
  - The flesh-end width is 30–33 mm (51–56 mm).
- No fibre end lies on the bare spine lateral to the tubercle: the ends span 10.0 mm on every body.
- The descending and transverse parts are unchanged.

**One chart + converge (B) was tried and rejected:** the transverse–ascending join folds on every body. Neighbouring paths there are 144–175° apart, and self-intersections rise on ref and male (957 and 871, against 493 and 604). So the one-chart baseline keeps its paths spread, and convergence applies only when laid per part.

### 0.77 §3: blended joins

When laid per part, the boundary path and one path each side (B = 1, so 3 paths, authored) are drawn back toward the whole sheet's relaxed chart, with weights 1/2, 1, 1/2. A part's direction then turns into its neighbour's across 3 paths rather than at one held path.
- Each part keeps its own direction outside the blend.
- The joins are measured at j5 (descending–transverse) and j7 (transverse–ascending).
- B = 3 (7 paths) was also measured. It is worse on ref, male and varied, so it's not the candidate.

**Bones only, settled, seed 0** ([trap11-all.txt](eleventh-pass/trap11-all.txt), [trap11-more.txt](eleventh-pass/trap11-more.txt); [trap11.mjs](eleventh-pass/trap11.mjs)). Self-intersecting pairs are listed for ref / male / female / varied:

| Variant | Self-intersections | Sum | Joins j5 / j7 | Inverted rings | Ascending ends spread |
|---|---|---|---|---|---|
| A one chart (baseline) | 493 / 604 / 901 / 387 | 2385 | 29–35° / 59–81° | 0 | 57–64 mm |
| B one chart + converge | 957 / 871 / 252 / 171 | 2251 | 19–32° / **144–175°** | 0 | 10 mm |
| C per part + blend 1 | 870 / 980 / 890 / 823 | 3563 | 24–44° / 33–68° | 0 | 57–64 mm |
| C3 per part + blend 3 | 656 / 895 / 743 / 863 | 3157 | 23–29° / 31–70° | 0 | 57–64 mm |
| F per part + converge | 685 / 400 / 777 / 872 | 2734 | 22–27° / 37–47° | 1 / 2 / 0 / 1 | 10 mm |
| **D1 per part + converge + blend 1 (candidate)** | 531 / 662 / 589 / 556 | 2338 | 23–27° / 43–74° | 0 / **2** / 0 / 0 | 10 mm |
| D3 per part + converge + blend 3 | 701 / 727 / 575 / 509 | 2512 | 25–36° / 50–69° | 0 | 10 mm |
| E per part (tenth pass) | 677 / 642 / 882 / 718 | 2919 | 22–27° / 36–75° | 0 | 56–64 mm |

- **Convergence and blending, separately and together:**
  - Blending alone (C) is worse than the baseline on every body.
  - Convergence alone, per part (F), lowers male but inverts rings.
  - Together (D1) they give the lowest per-part sum, slightly below the baseline's. Per body, D1 is worse than A on ref, male and varied, better on female, and inverts 2 rings on male.
- **By part and section** (D1 ref, origin/belly/insertion): descending 4/1/31, transverse 4/35/570, ascending 151/466/478 (the A line in trap11-ref.txt for comparison). The ascending part and the transverse insertion still carry most crossings.
- **Attachments:** worst end off its own attachment is 22–26 mm, from the descending part at the occipital landmark (unchanged, §0.56). Transverse is 5–10 mm, ascending 10.0 mm.
- **Bone:** 17.2–18.3 mm in every variant (the head, unchanged).
- **Volume:** settled/raw 1.000–1.007.
- **Runtime:** 1.2–1.6 s CPU per layout.
- **Continuity:** fails in every variant.

### 0.78 Validation: both candidates, full pipeline, 4 bodies × seeds 0–4

**Found and fixed during this pass:** the per-part override was global, so the first candidate matrix also laid the other sheets per part (gluteus maximus seed-0 raw went from 5–20 to 272–367).
- `sheetOverride.only` now scopes the layout overrides to the named records. The candidate is `{ perPart: true, only: ["trapezius"] }`.
- A test checks that gluteus maximus is bit-identical with and without the scoped override.
- The unscoped runs were discarded.

**Matrix:** [matrix.txt](eleventh-pass/matrix.txt), from [tab.js](eleventh-pass/tab.js).
- Seed 0 per body (ref/male/female/varied); then seeds 1–4 as worst / p90 / median of 16 perturbed runs.
- Stages: raw (built), laid (packed), final (after collide).

**Trapezius:**

| Measure | Base (one chart) | Candidate (per part, D1) |
|---|---|---|
| Self-intersections raw, s0 | 1010 / 859 / 855 / 537 | 745 / 1201 / 720 / 546 |
| Self-intersections raw, perturbed | 1336 / 1014 / 699.5 | 1258 / 995 / 745.5 |
| Self-intersections laid, s0 | 999 / 911 / 857 / 545 | 730 / 1180 / 724 / 546 |
| Self-intersections laid, perturbed | 1339 / 1034 / 700 | 1203 / 1040 / 779 |
| Self-intersections final, s0 | 1053 / 1039 / 924 / 811 | 973 / 1205 / 772 / 721 |
| Self-intersections final, perturbed | 1721 / 1218 / 873.5 | 1317 / 1293 / 911.5 |
| Volume laid (all runs) | 0.9961–**1.0453** (female s2) | 0.9904–1.0045 |
| Volume final (all runs) | 0.9999–1.0025 | 0.9995–1.0012 |
| Bone, deepest | 18.3 mm | 18.3 mm |
| Overlap, worst / runs with any | 2.4 mm / 7 of 20 | 2.9 mm / **13 of 20** |
| Overlap neighbours | erector spinae, serratus intermediate | erector spinae |
| Continuity fails | 20/20 | 20/20 |
| Run CPU, whole pipeline | 25.4–49.5 s, median 44.4 | 25.0–54.6 s, median 37.8 |
| Repeat of ref s1 | identical hash (4c889936fd3f) | identical hash (86c9362cbb01) |

**Final self-intersections, run by run (base / candidate):** the candidate is better on 7 of 20 and worse on 13.

| Body | s0 | s1 | s2 | s3 | s4 |
|---|---|---|---|---|---|
| ref | 1053 / 973 | 661 / 898 | 628 / 969 | 726 / 813 | 803 / 1317 |
| male | 1039 / 1205 | 1114 / 670 | 1218 / 1293 | 599 / 819 | 725 / 923 |
| female | 924 / 772 | 894 / 1112 | 1721 / 844 | 891 / 950 | 1034 / 1192 |
| varied | 811 / 721 | 839 / 946 | 856 / 900 | 1107 / 656 | 1016 / 662 |

- **Its worst run is lower** (1317 against 1721), but its p90 and median are higher, and its overlap runs nearly double.
- **Neither candidate passes any check it failed before.** Both fail folds, bone and continuity on every run.
- **Other muscles under the candidate:**
  - Pectoralis major and gluteus maximus are identical at every stage.
  - Serratus and latissimus are identical at raw and laid. They differ only after collide, which reacts to the trapezius beside them: serratus superior final s0 184/81/501/185 against 203/81/354/171.

### 0.79 §4: the deeper lists, checked against Gray's 1918

Each of the 21 "laid over" pairs in [deeper.ts](../../../../src/anatomy/muscle/deeper.ts) now carries its citation in a comment. The lists themselves are unchanged.
- **Source:** Gray's *Anatomy of the Human Body*, 20th ed., 1918, public-domain archive.org text. Pages are given in pairs because the text marks only even pages.
- **Confidence:**
  - "confirmed" means the text states the layering;
  - "partly" means it implies it (a bursa, a nerve or triangle between them);
  - "not stated" means authored from the region's layering, kept but labelled.
- The 1918 text has no "relations" paragraphs, so most adjacencies are not stated in it.

| Upper | Laid over | Confidence | Gray's 1918 | Evidence |
|---|---|---|---|---|
| Latissimus | Teres major | confirmed | pp. 434–435 | "curves around the lower border of the Teres major" |
| Pectoralis major | Pectoralis minor | confirmed | pp. 438–439 | minor "beneath the Pectoralis major" |
| Gluteus maximus | Gluteus medius | confirmed | pp. 474–475 | "posterior third is covered by the Glutaeus maximus" |
| Gluteus maximus | Vastus lateralis | confirmed | pp. 474–475 | bursa "between the tendon of the muscle and that of the Vastus lateralis" |
| Gluteus maximus | Adductor magnus | confirmed, adjacency at the insertion | pp. 474–475 | inserted "between the Vastus lateralis and Adductor magnus" |
| Trapezius | Rhomboids | partly | pp. 434–435 | triangle of auscultation |
| Trapezius | Supraspinatus | partly | pp. 932–933 | suprascapular nerve "beneath the Trapezius" into the supraspinous fossa |
| Latissimus | Erector spinae | partly | p. 434 | "lateral to the margin of the Sacrospinalis" |
| Gluteus maximus | Hamstrings (3) | partly | pp. 474–475 | bursa "on the tuberosity of the ischium" |
| Trapezius | Levator scapulae, erector spinae, latissimus | not stated (authored) | — | — |
| Latissimus | Serratus anterior | not stated (authored) | — | — |
| Pectoralis major | Subclavius, serratus anterior, coracobrachialis, biceps | not stated (authored) | — | — |
| Gluteus maximus | Piriformis, short rotators | not stated (authored) | — | — |

The search helper is [gq.py](eleventh-pass/gq.py). It only searches the downloaded text, which is not in the repo.

### 0.80 Demo, screenshots, tests

**Demo:**
- The experimental sheet builder stays the default, with the eleventh-pass label and the "EXPERIMENTAL · Phase 3 anatomy, not approved · gate not passed" banner.
- `?trap=parts` shows the per-part candidate.
- Fixed: a crash ("Cannot set properties of undefined (setting 'visible')") when a body's fit changed while one side's fields had arrived and the other's had not.

**Startup:**
- `ENTRY=/examples/anatomy.html npm run demo` was confirmed in a scratch copy of the repo, because `npm run demo` rebuilds `dist` and would have disturbed the server already running on 4180.
- The page, the worker and the modules served 200.
- The page reported "Phase 3: 114 bellies, built in 51 s" with no page errors ([demo-startup-check.png](eleventh-pass/demo-startup-check.png)).

**Screenshots** ([demo/](demo/), `PLAYWRIGHT=<path to playwright/index.mjs> node scripts/anatomy/shots.mjs --phase phase3`; the script starts its own server and does not rebuild). 01–05 were re-shot; 06 is new:

| Sheet | Shows |
|---|---|
| [06-trapezius-candidates.jpg](demo/06-trapezius-candidates.jpg) | Trapezius on the reference body, one chart (top) against the per-part candidate (bottom): parts, fibres and failures. The candidate's ascending fibres gather to the tubercle, and its joins turn without a hard step. In the failure view the remaining folds are marked in pink: near the acromion in the one chart, and fainter along the ascending part in the candidate. |

**Tests** (`node --test "test/*.test.mjs"` on the current `dist`, which `npx tsc` built after the last source change; `npm test` itself rebuilds `dist`, which would have disturbed the running demo server):
- **988 tests, 938 pass, 48 fail, 2 todo.** The tenth pass had 978 / 928 / 48 / 2.
- **+10 pass:** [test/sheet-volume.test.mjs](../../../../test/sheet-volume.test.mjs) (4, §0.75) and [test/sheet-converge.test.mjs](../../../../test/sheet-converge.test.mjs) (6: convergence on the tubercle, the blended joins, the experimental defaults, and the scoped override leaving other sheets bit-identical).
- **The failing tests are the same as in the tenth pass, by name; nothing new fails.** They include:
  - the 2 adductor magnus collide-volume tests (intended);
  - F15 and F23 (release blockers);
  - the baseline builder's pre-existing geometry checks.
- **Production:** the baseline build is bit-identical (`ebb47154…cd3ce9`, 57 files).

### 0.81 Decisions for you

1. **Trapezius candidate.** The per-part layout with convergence and blended joins (D1) meets your anatomy: ascending fibres on the tubercle through an explicit aponeurosis, joins over 3 paths. On the full pipeline, though, it is worse than the one-chart baseline on 13 of 20 runs, with nearly double the overlap runs, and it inverts 2 rings on male. Keep it experimental and work on its transverse insertion next, or drop it?
2. **The warp floor (§0.75).** It holds female seed 2's base trapezius 4 % over target. Removing it gave that run in-tolerance volume and fewer crossings, but it touches every sheet. May I measure it removed, or with `FLOOR_ADD` scaled to the fitted thickness, across the full matrix?
3. **Serratus.** Smooth noise cut the laid folds (superior 18 → 15 runs; intermediate 13 → 5; inferior 10 → 2). The noise still moves a node up to 6–8× the 0.1 mm border thickness. Accept these as the thin-sheet result, or should the border thickness be sourced?
4. **Next.** Latissimus (insertion and bone) and the remaining sheets were not reached in this pass. Proceed in your order?

## 0⁗⁗. Tenth pass: "Ninth-pass gate decisions and next instructions" (2026-11-19)

Your rulings on §0.67 are recorded here; each is binding for the next passes.
1. **Demo:** it is accepted as the primary development viewer, and everything in it stays: the experimental default, the not-approved label, incomplete muscles marked, the old builder as baseline and production default, and all the controls. After every pass it is checked with screenshots of the rendered geometry and the startup command is stated. Tests alone are not enough.
2. **Deeper-neighbour lists:** the mechanism is accepted. The relationships are provisional until each is checked against sources. Each needs its source, page or figure, region and confidence, and whether it is a direct attachment or spatial adjacency. Regional dependencies are allowed. No dependency is invented to improve geometry.
3. **Trapezius:** separate upper, middle and lower layouts joined along explicit shared boundaries. Each part keeps its fibre direction and attachments, and the joins have no gaps, overlaps, folds or abrupt twists. Validate on 4 bodies and the seeds, compare with the baseline and the ninth-pass candidate, and merge only on improvement without regressions.
4. **Serratus folds:** investigate packing only. Find the operation and its cause, with raw as the control, on 4 bodies × 5 seeds. Thresholds and collide are not changed, and nothing is hidden or loosened. If packing can't keep valid geometry, document the limit and propose an alternative.
5. **Order:** serratus packing, then trapezius per part, then source-check the deeper lists, then latissimus crossings and bone, then the remaining sheets. Collide stays deferred until packing is fold-free. The IT-tract junction stays estimated.
6. **Reporting:**
   - Every candidate reports raw and post-packing folds, self-intersections and twists, attachment, volume, bone, overlap, and runtime and reproducibility.
   - Perturbation is reported as worst case, p90 and median.
   - Comparisons use the same seeds and bodies, and regressions are named.
   - A fold-free raw mesh does not pass if packing folds it.

### 0.68 Result in brief

**Status: NOT PASSED.** One item is resolved and one was tried and not merged. Three are not started.

| # | Item (your order) | State |
|---|---|---|
| 1 | Serratus folds from packing | **Cause found and fixed** (§0.69). Packing no longer adds folds to the unperturbed serratus on any body: seed-0 laid = raw, part for part. The perturbed seeds still fold: 0.2 mm of noise per node folds these thin sheets on its own. That limit is documented with a proposal. |
| 2 | Trapezius per-part layouts | **Built, measured and not merged** (§0.70). Neither joining rule beats the one-chart layout without regressions, and both turn the normals 60–164° across the joins. The trapezius still uses one chart. |
| 3 | Source-check the deeper lists | Not started. The lists stay provisional. |
| 4 | Latissimus crossings and bone | Not started. They are still reported. |
| 5 | Remaining sheet work | Not started. |
| 6 | Collide | Deferred, unchanged. |

Other state:
- **Baseline:** the production default and bit-identical (`ebb47154…c77cd3ce9`), checked after every build in this pass.
- **Repository:**
  - nothing is committed or pushed; HEAD is 0142c45;
  - `package.json` is untouched;
  - no Phase 2 data changed;
  - F15 and F23 remain release blockers;
  - the adductor magnus tests still fail, as intended.
- **Demo:** checked (§0.71).

### 0.69 §4: serratus anterior, the fold that packing added

**Where.** The ninth-pass runs folded serratus at the laid stage even with no perturbation:
- superior on all 4 bodies;
- intermediate on ref and male (one crossed ring).

Each part is built by the sheet builder and then settled in `fieldsOf`. Serratus is not in a limb segment, so `settle` is its whole packing step: flush the ends, push nodes out of bone, `repin`, flush the ends again, remeasure. I replayed `settle` step by step on each body ([tools/settle.mjs](tenth-pass/tools/settle.mjs)). The replay matched the pipeline exactly.
- Flushing the ends and pushing out of bone change nothing that matters: at most 3 pushes of ≤ 0.03 mm, on the superior part only.
- **`repin` adds the fold**, at the scapular (insertion) end, stations 31–32.
- `repin` = `hold` (RBF pin carry) + `normalsAgain`, twice. `hold` moves nodes 0.000 mm ([tools/repin.mjs](tenth-pass/tools/repin.mjs)). **`normalsAgain` alone causes it.**

**Cause.** The sheet builder gives the end rows the next station's normal. One-sided differences along an irregular attachment line turn 35–60° (eighth pass, §0.55). `normalsAgain` recomputes every normal by finite differences and overrides that rule. The end-row normals turn by:

| Part | Normal turn | Effect |
|---|---|---|
| superior | 64–73° | 3–5 crossing pairs |
| intermediate | 59–63° | one crossed ring on ref and male |
| inferior | 42–54° | no fold |

So the fold is not caused by a neighbour, displacement or volume preservation. Settling silently dropped a builder rule.

**Fix** (in the experimental builder only; the baseline is untouched):
- A sheet field now records its rule, as `MuscleField.endNormals = "inner"`.
- In `fieldsOf`, `settle` keeps that rule whenever it sets normals again (`repin(f, keepEnds)`, `endRowsInner`). The pipeline code is in [src/anatomy/muscle/fascicles.ts](../../../../src/anatomy/muscle/fascicles.ts).
- `collide`'s own refit is unchanged, as instructed.
- The gate harness's perturbation now refits with `refit(f, true)` ([report.mjs](../../../../scripts/anatomy/phase3/report.mjs)), so the perturbed field keeps its own rule. For every field without a rule it is the same call as before.
- No threshold, check or deeper-neighbour constraint changed.

**Regression test.** [test/sheet-settle.test.mjs](../../../../test/sheet-settle.test.mjs), 4 tests, one per body. Settled serratus must have no more crossing pairs, crossed rings or inverted rings than raw, and the end rows must keep the rule.
- Negative control: I put the ninth-pass behaviour back in `dist` only. All 4 tests then fail on the fold check (superior raw 0 → settled 3, 1 → 4, 0 → 5, 2 → 4).
- With the fix: 4/4 pass.

**Pipeline results, 4 bodies × seeds 0–4, the same bodies and seeds as the ninth pass:**
- Tables: [raw.md](tenth-pass/raw.md), [laid.md](tenth-pass/laid.md), [final.md](tenth-pass/final.md), [ninth-pass-laid.md](tenth-pass/ninth-pass-laid.md).
- Run by run: [ninth-vs-tenth.txt](tenth-pass/ninth-vs-tenth.txt).
- Every cell is the worst case, then p90 and median.

| Serratus part | Raw folds | Laid folds, ninth → tenth | Seed 0 laid folds, ninth → tenth | Laid self-x worst / p90 / median, ninth → tenth | Final folds |
|---|---|---|---|---|---|
| superior | 10/20 (male, varied; also raw) | 20/20 → 18/20 | 4/4 → **2/4** (= raw: male 1, varied 2) | 48/41/19.5 → 47/39/17.5 | 20/20 → 20/20 |
| intermediate | 0/20 | 14/20 → 13/20 | 2/4 → **0/4** | 9/9/1 → 14/10/3 | 20/20 → 20/20 |
| inferior | 0/20 | 10/20 → 10/20 | 0/4 → 0/4 | 5/4/0.5 → 5/4/0.5 | 20/20 → 20/20 |

- **Seed 0:** packing now adds no folds, part for part, on every body.
- **Seeds 1–4: the 0.2 mm perturbation folds them.**
  - The intermediate's worst count rose from 9 to 14 pairs (ref seed 4 and varied seed 4). Its crossed rings fell from 1 to 0 on 8 runs.
  - Collide still folds every part in every run, as expected. It is deferred and unchanged.

**Regressions, named** (fails added against the same body and seed):
- **Laid stage:** 10 added, 5 removed.
  - Folds: 2 added (serratus intermediate, female s2 and varied s2: perturbation) and 5 removed.
  - Volume: **trapezius on 8 runs**. Its laid volume falls to 0.955–0.970 (ninth pass 0.974–0.986), below the limit.
  - The cause is exposure, not a new loss. Bones only on ref, settling takes 3.3 % off the trapezius by `flushEnd` alone: 11 end-row nodes lie in bone and are thinned, 6.7 mm of half thickness in total. No node moves and the normals contribute nothing ([tools/trapstep.mjs](tenth-pass/tools/trapstep.mjs)).
  - The ninth pass's recomputed end normals had added 2.0 % of volume, which hid this. So the ninth pass's trapezius volume pass rested partly on the same normal reset that folded serratus.
- **Final stage:** 67 added, 82 removed.
  - Mostly overlap (59 added, 74 removed), plus 3 adductor magnus volume.
  - This is collide's known sensitivity to small input changes (§0.33: 1 µm changes the pair count). Collide was not touched.
- **Raw stage:** no change.

**What remains: noise sensitivity, which is not packing.** On the settled parts I used each part's own random stream, 20 draws per cell, and normals kept ([serratus-noise-sweep.txt](tenth-pass/serratus-noise-sweep.txt), [tools/sweep.mjs](tenth-pass/tools/sweep.mjs)). Draws that fold:

| Part | Body | white 0.05 mm | white 0.1 mm | white 0.2 mm | smooth 0.2 mm |
|---|---|---|---|---|---|
| superior | ref, female | 4–5 | 16–17 | 20 | 12–14 |
| superior | male, varied (fold raw) | 20 | 19 | 20 | 19–20 |
| intermediate | all | 5–14 | 15–16 | 16–20 | 1–12 |
| inferior | all | 0–5 | 4–6 | 4–8 | 2–9 |

- The crossings sit at the scapular end, stations 31–32, and on the thin margins ([tools/where.mjs](tenth-pass/tools/where.mjs)).
- There the sheet is 0.1 mm thick at the end row, 1 mm one station in, and 0.1 mm at the side margins. The harness moves every node independently by 0.2 mm, which is more than that thickness. The two faces cross whatever packing does.
- Packing can't fix this without changing the thickness, the harness or the checks, and all three are your decisions. **Proposal (not done):**
  - (a) **Judge with spatially smooth noise of the same σ.** Independent per-node noise at 5–10 mm node spacing bends the mid-surface more sharply than any tissue does. In the smooth 0.2 mm column, only the parts that already fold raw (superior on male and varied) fold in every draw.
  - (b) **Give the serratus end rows a sourced digitation thickness**, instead of `END_H` = 0.05 mm, if a source is found. No value is proposed without one.
  - (c) **Keep white noise** and accept that serratus can't pass the perturbation check.
  - The thresholds stay as they are under all three.

### 0.70 §3: trapezius per-part layouts

**What was built.** It is an opt-in topology flag, `perPart` ([src/anatomy/muscle/sheet.ts](../../../../src/anatomy/muscle/sheet.ts)), and the trapezius record doesn't set it.
- The shared boundary between two parts is an explicit path: the last path of the part before. On every body that is paths 5 (descending | transverse) and 7 (transverse | ascending), of 13.
- The boundary is laid once and held, so the parts' mid-surfaces share its nodes: no gap and no overlap at the mid-surface by construction.
- Each part's interior is then relaxed between its own two borders and stationed by planes square to its own line, not the whole sheet's. The boundaries are recorded in `sheetDiag.boundaries`.
- There are two rules for the boundary:
  - **"straight":** laid straight in the unwrapped chart;
  - **"relaxed":** laid by the whole sheet's harmonic relaxation.
- Edges, pins, attachments, drape, thickness and volume are unchanged.

**Measured, bones only, 4 bodies, raw** ([trapezius-variants.txt](tenth-pass/trapezius-variants.txt), [tools/trap.mjs](tenth-pass/tools/trap.mjs)). Settled figures are in the same file.

| Body | One chart (ninth-pass candidate) | Per part, relaxed | Per part, straight | Normal turn across the joins (relaxed / straight) |
|---|---|---|---|---|
| ref | 470 self-x, cr 31, twist 29 | **643**, cr 18, 25 | 375, cr 15, 20 | 67°, 87° / 85°, 158° |
| male | 584, cr 32, 30 | **608**, cr 18, 28 | **692**, cr 17, **51** | 78°, 80° / 107°, 145° |
| female | 846, cr 31, 33 | **890**, cr 19, 17 | **861**, cr 16, 21 | 60°, 134° / 78°, 134° |
| varied | 399, cr 30, 28 | **716**, cr 18, **39** | **428**, cr 16, 23 | 155°, 128° / 83°, 164° |

Bold marks a regression against one chart.
- Attachment error is 0 in every variant. Volume is 0.997–1.002. Bone is 17.2–18.9 mm, the occipital landmark as before.
- The 90th percentile of the normal turn between paths two apart, elsewhere in the sheet, is 81–128°. That is how bent the whole sheet is, not just the joins.
- Baseline builder after collide, for reference (§0.57): ref 724, male 988, female 1073, varied 874.

**Verdict: not merged.**
- Both rules cut the crossed rings, 30–32 → 15–19, but self-intersections rise on 3 or 4 bodies.
- The joins turn 60–164°, which you ruled out as abrupt twists.
- The trapezius keeps the one-chart layout. The flag stays in the experimental builder for the next attempt.

**Why it fails, from the per-node maps** ([trapezius-one-chart-map.txt](tenth-pass/trapezius-one-chart-map.txt), [tools/trapmap.mjs](tenth-pass/tools/trapmap.mjs), [tools/trapchart.mjs](tenth-pass/tools/trapchart.mjs)):
- **In every variant, 85–99 % of the crossings are in the ascending part.** The joins are not the main problem. In the unwrapped chart:
  - the ascending paths run from T4–T12 on the midline (heights 1402–1219 mm on ref) up to an insertion stretch of 72–119 mm round the trunk at about 1450 mm;
  - its lowest fibres climb 228 mm over 56 mm round the trunk.
- **Only one tubercle point attaches.** The other ascending paths end on the bare spine between the transverse part's last point and the tubercle. `placePaths` spreads the part's paths over that gap.
- **The sheet is already folded before the drape.** With the drape switched off, the one-chart sheet already has 103 crossings on ref. The normals turn ≥ 100° between paths 8–10 at stations 10–20, and path 8 (150 mm) is shorter than both of its neighbours (168 and 171 mm). The drape then multiplies the crossings 4.5× (103 → 470).
- **So the next step is the ascending part's insertion, not the joins.** Two candidates, neither started (each needs your ruling, since it changes how the attachment is laid):
  - (a) The ascending paths converge on the tubercle as a tendon strip, with the bare-spine gap left free (no path ends there). That is the record's own description: "tubercle at the medial end of the scapular spine".
  - (b) The joins blend over 2–3 paths instead of being a single held path.
- **The drape's 4.5× amplification** is the same family of problem as the serratus noise: thin margins over a curved bone.

### 0.71 §1: the demo, checked

**Command** (unchanged):

```
ENTRY=/examples/anatomy.html npm run demo
```

Then open http://localhost:4180/examples/anatomy.html (`PORT=4181` if 4180 is taken; `NO_OPEN=1` to stop it opening a browser).
- The startup is unchanged.
- The only change to the demo is the builder label: "Sheet builder (tenth-pass candidate)", with "settling keeps end-row normals" in the badge.
- Nothing was removed. The baseline builder is still there and is still the production default.

These sheets were re-shot after the last build (`PLAYWRIGHT=<path to playwright/index.mjs> node scripts/anatomy/shots.mjs --phase phase3`, as the script's header says; Playwright isn't installed in the repo). They are in [demo/](demo/).

| Sheet | Shows |
|---|---|
| [01-page.jpg](demo/01-page.jpg) | The page as it opens, then the trapezius selected (its parts), the failures view and cross-sections at station 10 |
| [02-sheets.jpg](demo/02-sheets.jpg) | The five sheet muscles at the final stage, parts coloured |
| [03-trapezius-raw-final.jpg](demo/03-trapezius-raw-final.jpg) | Trapezius raw, final, and fibres |
| [04-bodies.jpg](demo/04-bodies.jpg) | All muscles on the four bodies |
| [05-views.jpg](demo/05-views.jpg) | Skeleton, attachments, fibres, failures, the raw stage, architecture colours |

**What the geometry shows** (reference body, final stage):
- Every sheet carries the tenth-pass label and the orange "EXPERIMENTAL · not approved · gate not passed" banner.
- The 100 bellies still built by the baseline builder are grey-blue and marked incomplete.
- Status panel:
  - 0 of 114 bellies pass every check (0 of the 14 sheet bellies);
  - folds 113, bone 100, continuity 101, overlap 62, attachment 2, volume 0, missing 0;
  - 91 overlap pairs over 1 mm.
- **Trapezius** (01, 03):
  - Its final mesh has 1056 crossing pairs, 28 crossed rings, 1 inverted ring and 17 backward steps. The twist is 34° and the bone depth 18.3 mm (head).
  - Volume is 1.000× and attachments 0.0 mm.
  - The crumple is visible at the acromion and spine end, and the station-10 cross-sections show the ascending part's rings crossing (§0.70).
- **Serratus superior** (02): visible only at the scapular margin in the left view. Its folds are listed in §0.69, but the demo's final stage shows collide's output, which still folds every part.
- **Latissimus and gluteus maximus:** unchanged from the ninth pass. The latissimus is a broad flat sheet. The gluteus maximus is lumpy, and its attachment fail stays (§0.66).
- **Controls:** all still present (builder, view, colour, stage, sides, overlays, pose, body sliders, camera).
- **Baseline builder:** still selectable and still the production default.

### 0.72 Tests and runtime

**Suite** (`npm test`, after the last source change): **978 tests, 928 pass, 48 fail, 2 todo**. The ninth pass had 974 / 923 / 49 / 2.
- **+4 pass:** the new [test/sheet-settle.test.mjs](../../../../test/sheet-settle.test.mjs), one per body. The block takes 341 s on one core, all four bodies under the experimental builder.
- **−1 fail:** "builds within budget". It is a timing test that flaked under CPU load in the ninth pass, and this time it passed. It was not changed.
- **The same 37 failing tests as the ninth pass, by name; nothing new fails:**
  - **Intended:**
    - the 2 adductor magnus collide-volume tests (ref s8, varied s7);
    - F15 (release-blocked source);
    - F23 (`assets/`, `NOTICE.md` in the release archive).
  - **Pre-existing, the baseline builder's geometry:**
    - fold, twist, inversion, backward-step, bone and thickness checks on each of the 4 bodies;
    - continuity;
    - overlap;
    - bone (§4.5, strict, Decision A).

- **Runtime:** report.mjs takes 31–37 s CPU per body and seed for the whole pipeline, against 37–48 s in the ninth pass (noted there under another load). The serratus fix doesn't measurably change the build. A trapezius layout takes 1.2–1.4 s CPU in every variant.
- **Reproducibility:** each body and seed gives one hash. Seeds 1–4 differ from the ninth pass only through the changed normals.

### 0.73 Decisions for you

1. **Serratus noise.** How should the perturbation check treat these thin sheets: (a) smooth noise of the same σ, (b) a sourced end thickness, or (c) keep white noise and accept the fail (§0.69)?
2. **Trapezius volume exposure.** The kept end normals expose a 3.3 % loss from `flushEnd` at in-bone end nodes (the occipital landmark convention, §0.56). Should this wait for the per-part rework, or should those end nodes be investigated now?
3. **Trapezius ascending part.** Proceed with (a) a tubercle tendon strip, the bare-spine gap left free, and/or (b) blended joins (§0.70)?
4. **Order.** Items 3–5 (source-checking the lists, latissimus, remaining sheets) were not started in this pass. Continue them next in your order, or take the trapezius ascending part first?

## 0⁗‴. Ninth pass: "Eighth-pass gate decisions, geometry priorities and working demo" (2026-11-18)

Your rulings on §0.62 are recorded here; each is binding for the next passes.
1. **Trapezius:** separate per-part layouts (upper, middle, lower) joined along explicit shared boundaries, with no gaps, overlaps or abrupt twists at the joins. Validate the combined mesh and each part.
2. **Sheet cross-sections:** measured perpendicular to the local fibre direction. Thresholds are unchanged and the self-intersection and validity checks stay independent. Each section documents its fibre direction, and the change must be shown not to hide folds.
3. **Gluteus maximus IT tract:** a separate connective-tissue structure. The junction is marked estimated, with its source or lack of one. Muscle and tract attachments are measured separately, and no pass is claimed because of the junction.
4. **Sheet dependencies:** an explicit deeper-neighbour list per sheet, each neighbour with its reason. Each sheet is built against those neighbours' actual geometry, with cycle detection and a deterministic order tested on 4 bodies.
5. **Latissimus:** the insertion crossings are not accepted. It needs a real transition shape, and the crossings stay visible in reports until resolved.
6. **Demo:** the new builder is the default in the dev demo, marked experimental. The demo also has to:
   - show unimplemented muscles in their actual state, marked incomplete;
   - label which builder made each structure;
   - provide the controls for body, muscle and part inspection, the views, and the failures;
   - start from a clean checkout with a documented command;
   - be checked by screenshots.
7. **Order:** demo, then dependencies, then trapezius, sections, latissimus, IT tract, the remaining muscles, and finally raw, packed and perturbation validation. No collide reject/refill work until the inputs are fold-free.
8. **Rules:** the baseline stays the bit-identical production default, with no merge. F15 and F23 remain release blockers. Phase 2, `package.json` and the committed baseline are preserved. No Phase 4 work, commit, push or publish without your approval.

### 0.63 Result in brief

**Status: NOT PASSED.** Two of the eight items are done (the demo, and the deeper-neighbour lists). The rest are not started, and none is reported as done.

| # | Item (your order) | State |
|---|---|---|
| 1 | Demo | **Done.** It launched and was checked visually; screenshots are in [demo/](demo/). See §0.64. |
| 2 | Deeper-neighbour dependencies | **Done.** Per-sheet lists with reasons, cycle detection, a deterministic order, 6 unit tests, and pipeline runs on 4 bodies × 5 seeds. See §0.65. |
| 3 | Trapezius per-part layouts | Not started. |
| 4 | Fibre-normal sections | Not started. The demo's section rings are still the mesh stations, and the demo says so. |
| 5 | Latissimus insertion | Not started. Its crossings are still reported (§0.65). |
| 6 | IT tract | Not started. Gluteus maximus still fails attachment by about 340 mm; the failure is still reported. |
| 7 | Remaining muscles, including vastus lateralis | Not started. |
| 8 | Raw, packed and perturbation validation | **The tooling is done.** [scripts/anatomy/phase3/report.mjs](../../../../scripts/anatomy/phase3/report.mjs) and [summarise.mjs](../../../../scripts/anatomy/phase3/summarise.mjs) give per-muscle tables at the raw, laid and final stages. The first full use is §0.65. |

Other state:
- The baseline is still the production default and bit-identical: the hash of all 57 fields is `ebb47154…c77cd3ce9`, checked after every build in this pass.
- Nothing is committed or pushed; HEAD is 0142c45.
- `package.json` was not touched.
- No Phase 2 data changed.
- The two adductor magnus tests still fail, as intended.

### 0.64 §6: the dev demo

**Command** (from a clean checkout, after `npm install`):

```
ENTRY=/examples/anatomy.html npm run demo
```

Then open **http://localhost:4180/examples/anatomy.html**.
- If port 4180 is taken, prefix `PORT=4181` and use that port.
- `NO_OPEN=1` stops it opening a browser.
- `npm run demo` builds `dist/` and serves the repo with `scripts/serve.mjs`.
- It uses no scratch files: the page, its worker ([examples/anatomy-phase3-worker.js](../../../../examples/anatomy-phase3-worker.js)) and the validators ([src/anatomy/validate/report.ts](../../../../src/anatomy/validate/report.ts)) are all in the repo.
- The first build takes about 45 s, both sides in parallel workers. The result is then kept in the browser (IndexedDB, keyed by a hash of the built code, the body and the builder), so a reload is instant until the code changes.

**What it shows by default:**
- The Phase 3 view with the sheet builder candidate.
- An orange "EXPERIMENTAL · Phase 3 anatomy, not approved" badge naming the builder, the body and "gate not passed".
- A status panel that says the candidate is not merged and the production default is unchanged.
- Each belly coloured by the builder that made it: red for the sheet builder, grey-blue for the baseline builder.
- The 100 bellies the new builder does not make yet. They are shown as the baseline builder makes them, labelled `baseline` and `incomplete` in the list and the inspector, and never shown as the new builder's.
- The old layered view is no longer the default. It stays under "Earlier views (review and automated tools)" because the gate tools (shots, bench, portraits) use it; they now ask for it explicitly.

**Controls:**

| Control | What it does |
|---|---|
| Builder | sheet, sections or baseline. |
| Body | reference, male, female or varied (`?fit=`). |
| View | all muscles, selected muscle only, skeleton, attachments, fibres, cross-sections (selected), validation failures. |
| Colour | builder, validation status, parts, architecture, tissue. |
| Stage | final (packed, laid, collided) or raw (as built). |
| Sides | left, right or both. |
| Incomplete muscles | show or hide the ones not rebuilt. |
| Failure markers | folds (crossing triangles, magenta), bone (deepest point, yellow), attachment points not reached (cyan), overlap over 1 mm (orange). |

- Clicking a muscle, or its row in the list, opens the inspector: record, belly, builder, stage, and its parts as chips (click one to highlight it).
- The inspector also shows every check's value: folds (crossing pairs, crossed or inverted rings, twist, backward steps), bone, volume against target (estimated targets marked), attachment, continuity, overlap partners, fibre, and build time.
- In the cross-section view a station slider lights one ring. Failing stations are red.
- The list can be filtered by builder, incomplete, or any failing check, including missing geometry.

**Checked by launching it.** I ran it in Chromium (Playwright) and looked at every screenshot. There were no page, console or HTTP errors. The sheets are made by a repo tool:

```
npm run build && node scripts/anatomy/shots.mjs --phase phase3
```

That writes to [demo/](demo/).

| Sheet | What it shows |
|---|---|
| [demo/01-page.jpg](demo/01-page.jpg) | The whole page: as it opens; trapezius selected with its parts; the failures view; the cross-sections at station 10. |
| [demo/02-sheets.jpg](demo/02-sheets.jpg) | The five sheet muscles, parts coloured. |
| [demo/03-trapezius-raw-final.jpg](demo/03-trapezius-raw-final.jpg) | Trapezius raw and final, and its fibres. |
| [demo/04-bodies.jpg](demo/04-bodies.jpg) | All muscles on the four bodies. |
| [demo/05-views.jpg](demo/05-views.jpg) | Skeleton, attachments, fibres, failures, raw stage and architecture views. |

**What the screenshots show about the geometry:**
- The trapezius is one sheet whose lower fibres run up, not out. This is the fibre reversal from §0.57 that the per-part layouts (item 3) are meant to fix.
- The gluteus maximus sheet is lumpy, and its tract end points down the thigh. That is item 6.
- The latissimus has a visible twist at its insertion. That is item 5.

**Status shown on the reference body, both sides:**
- 114 bellies; 14 made by the sheet builder; 100 incomplete.
- No belly passes every check.
- Bellies failing each check: folds 113, bone 100, continuity 101, overlap 62, volume 0, attachment 2, missing 0.
- 87 overlap pairs deeper than 1 mm.
- This is with the deeper-neighbour lists (§0.65). The sheets were re-shot after that change, and the badge names the builder "ninth-pass candidate: deeper-neighbour lists". Before the change the counts were bone 101, continuity 100, overlap 58, volume 2, and 94 pairs.

**Known limits of the demo:**
- The section rings are the mesh's stations, not sections square to the fibres (item 4). The key says so.
- The build time per muscle is wall-clock in the worker and approximate. The gate tables use CPU time.

### 0.65 §4: deeper-neighbour dependencies

**What was built:**
- [src/anatomy/muscle/deeper.ts](../../../../src/anatomy/muscle/deeper.ts) lists each sheet's deeper neighbours, with a reason for each. The lists are labelled `authored` (from standard anatomical relations, not checked against a page).
- What lies deeper but is not modelled is listed in `unmodelled`, so that gap stays visible. Examples: the intercostals under serratus anterior; splenius and semispinalis under trapezius.

| Sheet | Laid over (besides the bones) | Not modelled beneath it |
|---|---|---|
| trapezius | levator scapulae, rhomboids, supraspinatus, erector spinae, latissimus dorsi | splenius, semispinalis capitis, serratus posterior superior |
| latissimus dorsi | erector spinae, teres major, serratus anterior | serratus posterior inferior, external oblique, intercostals |
| pectoralis major | pectoralis minor, subclavius, serratus anterior, coracobrachialis, biceps brachii | intercostals |
| serratus anterior | none | intercostals (it lies on the ribs) |
| gluteus maximus | gluteus medius, piriformis, short rotators, the three hamstrings, adductor magnus, vastus lateralis | sacrotuberous ligament, coccygeus |

**How the order works:**
- `sheetOrder` is a stable topological sort of `buildOrder`. It refuses a cycle, naming the loop, and refuses a neighbour that no record has.
- Only two records move:
  - pectoralis major, to after biceps;
  - gluteus maximus, to after semitendinosus.
- The baseline builder does not use the lists. Its order and its obstacles are unchanged, and its hash is unchanged.

**How the pipeline uses them** ([mesh.ts](../../../../src/anatomy/muscle/mesh.ts) `fieldsInOrder`):
- Each sheet is laid over the bones plus the actual built geometry of its listed neighbours, and nothing else.
- Before this pass, a sheet was laid over every muscle built before it.
- A new hook, `onLaidOver`, reports what each sheet was laid over and any listed neighbour that was missing.

**Tests:** 6 unit tests in [test/sheet-deeper.test.mjs](../../../../test/sheet-deeper.test.mjs), all passing. They check:
- every sheet is listed, with a reason for each neighbour;
- there is no cycle;
- a synthetic cycle is found and refused;
- an unknown neighbour is refused;
- neighbours come before their sheet;
- the order is the same on every call;
- only the two records move.

**On 4 bodies** (ref, male, female, varied × seeds 0–4: 20 runs, side 0):
- Every sheet was laid over exactly its listed neighbours, with none missing, in all 20 runs.
- The order was the same on every body.
- Determinism: each body's seed-0 run was repeated, and the final meshes hash the same:
  - ref `bc64d00b4c…`
  - male `f69498c6d49b…`
  - female `3275d443c929…`
  - varied `0082098a90bc…`
- CPU time: 36–51 s per side, against 52–64 s for the eighth-pass candidate.

**Effect on the sheets.** Tables: [ninth-pass/raw.md](ninth-pass/raw.md), [laid.md](ninth-pass/laid.md) and [final.md](ninth-pass/final.md). The eighth-pass candidate on the same 4 bodies at seed 0 is in [eighth-pass-raw.md](ninth-pass/eighth-pass-raw.md) and [eighth-pass-final.md](ninth-pass/eighth-pass-final.md). Cells are the worst case over the runs.

| Belly (raw) | Eighth pass: folds, self-x, volume, bone | Deeper lists: folds, self-x, volume, bone |
|---|---|---|
| serratus superior | 4/4, 1270, **0.796–18.841 ✗**, 18.3 | 10/20, 2, 1.000, 3.6 |
| serratus intermediate | 4/4, 405, **0.696–3.885 ✗**, 10.2 | **0/20**, 0, 1.000–1.002, 4.8 |
| serratus inferior | 4/4, 5, 1.000, 2.7 | **0/20**, 0, 0.998–0.999, 2.7 |
| latissimus dorsi | 4/4, 239, 0.999–1.001, 16.1 | 20/20, 16, 0.997–1.002, 12.7 |
| pectoralis major | 4/4, 44, 0.999–1.002, 4.3 | 20/20, 67, 0.997–1.003, 4.3 |
| trapezius | 4/4, 884, 0.999–1.000, 18.3 | 20/20, **1337**, 0.998–**1.176 ✗**, 18.3 |
| gluteus maximus | 4/4, 32, 0.931–0.994 ✗, 7.5 | 20/20, 24, 0.935–0.999 ✗, 8.5 |

**What this shows:**
- **Better:**
  - The serratus volume failures are gone at every stage.
  - Serratus intermediate and inferior are the first sheet bellies built fold-free (raw) on all 4 bodies and all 5 seeds.
  - Serratus superior went from 1270 crossing pairs to at most 2, and is fold-free in half the runs.
  - Latissimus went from 239 to at most 16.
- **Worse:**
  - Trapezius has more crossings: 1337 against 884 (p90 1053).
  - On one perturbed seed its raw volume reaches 1.176 (fail). Over the rhomboids and levator scapulae it is now pushed further than it was over everything built before.
  - Pectoralis major rose from 44 to 67 crossings.
  - On the reference body, latissimus bone penetration rose from 7.9 to 12.7 mm (the four-body eighth-pass worst was 16.1).
  - Neither is a pass or a fail change, but both are recorded.
- **Unchanged:**
  - Gluteus maximus still fails attachment by 340 mm (the IT-tract end, item 6).
  - Every sheet still fails bone.
- **Packing and collide put folds back in:**
  - Serratus intermediate and inferior are fold-free raw, but laid they fold in 14/20 and 10/20 runs (up to 9 crossing pairs).
  - Final, they fold in 20/20 (up to 84 and 29).
  - So the downstream stages fold clean inputs. Under your ruling (§7) no collide work is done until the inputs are fold-free; this is recorded for when it is.
- **Final stage:**
  - No sheet belly passes every check.
  - All sheet volumes are 0.999–1.001.
  - Self-intersecting pairs, worst case: trapezius 1777, serratus superior 722, gluteus maximus 372, serratus intermediate 84, pectoralis major 78, latissimus 39, serratus inferior 29.

**Whole side, final** (57 bellies, 20 runs):
- Volume fails: 0 in every run (the eighth pass had 1–2 per body).
- Overlap: 21–37 bellies (eighth pass 23–38).
- Folds: 56–57.
- Bone: 48–51.
- Continuity: 51–55.
- Attachment: 1 (gluteus maximus).
- The baseline builder on ref seed 0, for comparison: overlap 29, folds 57, bone 50.
- Rhomboid major (a baseline-builder belly) is fold-free on ref seeds 0–2 only. That comes from collide, not from progress, and is not counted as any.

**Not done for item 2:** the lists are authored, not checked against a page. Each reason is written out so that you can check it.

### 0.66 Items not started (3–7)

None of these was started in this pass. Your order puts each after the demo and the dependencies, and nothing about them is claimed.
- **Trapezius per-part layouts (3).** It is now the worst sheet, at 1337 raw crossing pairs. The per-part layouts are the next item.
- **Fibre-normal sections (4).** The validators and the demo still measure the mesh's stations. The demo says so.
- **Latissimus insertion (5).** There are 16 raw and 39 final crossing pairs. They are reported, not excepted, and no threshold was raised.
- **IT tract (6).** The gluteus maximus attachment fails by 340 mm. That failure is reported as it stands.
- **Remaining muscles and vastus lateralis (7).** 100 bellies are still the baseline builder's and are shown as incomplete.
- **Item 8:** the tools exist and were used in §0.65. The packed and perturbation tables there are the first full use. Validation of the whole set waits on items 3–7.

### 0.67 Changed files, blockers and decisions

**Changed or added in this pass** (none committed):
- **Demo:**
  - [examples/anatomy.html](../../../../examples/anatomy.html), the Phase 3 view, now the default;
  - [examples/anatomy-phase3-worker.js](../../../../examples/anatomy-phase3-worker.js).
- **Gate tools, asking for the old view explicitly:**
  - [examples/bench.html](../../../../examples/bench.html);
  - [scripts/portraits.mjs](../../../../scripts/portraits.mjs);
  - [scripts/anatomy/shots.mjs](../../../../scripts/anatomy/shots.mjs) (which also gains `--phase phase3`).
- **Moved from scratch into `src/`** so that the demo runs from a checkout. Both are opt-in through `builder:`, and the default stays `baseline`:
  - the sheet builder [src/anatomy/muscle/sheet.ts](../../../../src/anatomy/muscle/sheet.ts), byte-identical to [eighth-pass/candidate/sheet.ts.txt](eighth-pass/candidate/sheet.ts.txt);
  - the section builder, [sections.ts](../../../../src/anatomy/muscle/sections.ts).
- **Validators shared by the demo and the tools:** [src/anatomy/validate/report.ts](../../../../src/anatomy/validate/report.ts).
- **Dependencies:**
  - [src/anatomy/muscle/deeper.ts](../../../../src/anatomy/muscle/deeper.ts);
  - [mesh.ts](../../../../src/anatomy/muscle/mesh.ts) (the sheet order, the per-sheet obstacles, and the `onLaidOver`, `onLaid`, `perturb` and `collide` hooks);
  - [test/sheet-deeper.test.mjs](../../../../test/sheet-deeper.test.mjs).
- **Reporting:** [scripts/anatomy/phase3/report.mjs](../../../../scripts/anatomy/phase3/report.mjs) and [summarise.mjs](../../../../scripts/anatomy/phase3/summarise.mjs).
- **Gate docs:** [demo/](demo/) (5 sheets), [ninth-pass/](ninth-pass/) (6 tables).
- The per-run JSONs are not in the repo. They hold per-muscle volumes, and the volume targets are not cleared for publication (F15).

**Tests** (`npm run build && node --test "test/*.test.mjs"`, after the last change): 974 tests, 923 pass, 49 fail, 2 todo.
- The 48 known failures are unchanged: the folds, bone, overlap and continuity tests; F15; F23; and the two adductor magnus tests.
- The 6 new deeper-neighbour tests pass.
- The 49th failure is `builds within budget` in [test/body.test.mjs](../../../../test/body.test.mjs), the timing test that flakes under CPU load (§0.61). Rerun alone, its file passes 8/8. Its threshold was not changed.
- The baseline hash after the final build is `ebb471543e7c1e68e9e8173db7be90c10e874a83d66f8543f8c9763c77cd3ce9` (57 fields), unchanged.

**Blockers, unchanged:**
- F15: Rajagopal-derived values must not be pushed.
- F23: the release archive must contain `assets/` and `NOTICE.md`.
- The two adductor magnus tests fail, as intended.

**Decisions for you:**
1. **Demo:** is it what you asked for? It is the dev default; production is unchanged.
2. **Deeper lists:** they are accepted as they stand unless you correct a pair. In particular:
   - Latissimus is laid over serratus anterior, so latissimus comes after serratus.
   - Serratus anterior has no modelled neighbour; it lies on the ribs only.
3. **Trapezius:** it got worse over its actual neighbours (§0.65). Does this change anything in your per-part ruling, or do I go straight to item 3?
4. **Clean serratus inputs:** packing and laying, then collide, fold the serratus inputs that are now clean. Is that recorded for later (my reading of §7), or should packing (not collide) be looked at before item 3?

## 0⁗″. Eighth pass: "Seventh-pass gate decisions and next instructions" (2026-11-18)

**Status: NOT PASSED.**
- No muscle is eligible for merge under §4. Every sheet belly folds on every body and seed.
- The candidate stays in scratch. Copies are in [eighth-pass/candidate/](eighth-pass/candidate/): `sheet.ts.txt`, and `fascicles.diff` (the builder switch, on top of the seventh-pass candidate).
- The default builder is unchanged and bit-identical: hash `ebb47154…cd3ce9`, 57 fields.
- Nothing was added to or changed in `src/` or `test/`.

### 0.54 Result in brief

| Instruction | Result |
|---|---|
| §1: dedicated 2D sheet layout | Built for trapezius, pectoralis major, gluteus maximus, serratus anterior (3 parts) and latissimus dorsi. Each muscle has its own topology record (§0.55), not one generic layout. Built against bones only, gluteus maximus, pectoralis major (except varied) and serratus intermediate/inferior have no self-intersections; serratus superior has none on ref and female. Volume is within 1.5 % except gluteus maximus female (1.5 %). |
| §1: no folds | **Not met.** Trapezius folds on every body (399–846 crossing pairs). Pectoralis major has 5–6 crossed station rings. Latissimus has 1–2 crossings in its margin cells. In the real pipeline (§0.57), the serratus superior and intermediate also fold, and their volume fails. |
| §2: attachments as fixed constraints | Every attachment point is a corner of the chart's edge or a cover pin from the start. There is no endpoint scaling or snapping after the build. Points inside the simplified bones are reported per body (§0.56) and nothing is adjusted. Raw reach to every non-aponeurosis point is 0.0 mm, except pectoralis major on varied (1.8 mm). |
| §3: round and strap defects (vastus lateralis) | Not started. |
| §4/§5: raw validation | Done on 4 bodies, two ways: bones-only, and the real pipeline order (§0.57). They differ, and the pipeline is the one that counts. |
| §5: packed validation | Not applicable as written: no sheet muscle is in a pack segment under either builder, so their "packed" row is empty. The stage that follows raw for sheets is "laid", then "collided" (§0.58). |
| §3: reject vs refill | Not started. Its prerequisite, fold-free raw and packed meshes, is not met. |
| Perturbation | 4 bodies × seeds 0–8 × 2 builders, 72 runs, no crashes (§0.58). |
| Tests | 968: 918 pass, 48 fail, 2 todo, the same as the seventh pass (§0.61). |

### 0.55 §1: the sheet layout and each muscle's topology

The construction is described at the head of [candidate/sheet.ts.txt](eighth-pass/candidate/sheet.ts.txt).
- **Chart.** Each sheet is laid as a 2D chart, with u across and s along. It runs between two edges chained from its own attachments, part after part in the record's order.
- **Parts.** Each part keeps its own stretch of both edges, sized by its volume share, so part boundaries and order are kept.
- **Attachment points.** Every attachment point is the exact end of a path.
- **Body axis.** Paths run in cylindrical coordinates about the body's axis (the trunk's, or the hip's for gluteus maximus). They are then draped clear of the bone beneath.
- **Thickness:**
  - the belly profile along each path;
  - a bend cap, so no face goes past 0.7 of the concave radius of curvature;
  - a turn cap: where neighbouring normals turn, a face would otherwise run backwards;
  - a warp floor: on a warped quad, the top and bottom faces split the quad along opposite diagonals and can cross, so the half thickness is raised only until the exact triangle test clears;
  - a volume secant, run again after the final pass.
- **Constants.** Every constant is authored, not sourced: TENDON_STRIP 10 mm, BEND_SHARE 0.7, WARP_GAP 0.2 mm, the floor's ceiling of 2× or +4 mm, and SLOPE 1.0.

Per-muscle topology (the `SHEETS` record):

| Muscle | Topology | Switches (measured on ref fold counts, not sourced) |
|---|---|---|
| trapezius | 3 parts round the trunk; the insertion order is reversed against the origin (descending on the clavicle, ascending on the scapular spine) | none |
| pectoralis major | clavicular / sternocostal / abdominal; sternocostal origin[1] under the belly as a cover pin; laminar insertion (the parts' lines overlap on the crest); twisted ribbon from s = 0.55, the abdominal part passing deep | no plane-section stations |
| gluteus maximus | about the hip axis; inferior origin[1] (sacrotuberous) as a cover pin; the superior and middle parts insert on an authored **aponeurosis junction** for the iliotibial tract (Gray's 1918: "ends in a thick tendinous lamina, which passes across the greater trochanter"). The junction's position is authored. | none |
| serratus anterior | 3 separate bellies, superior / intermediate / inferior, each its own chart round the trunk | no drape envelope |
| latissimus dorsi | round the trunk; twisted insertion from s = 0.55 | end-row normals not copied |

The switches turn off a step that made that one muscle fold on ref. They are tuning, and are reported as such.

### 0.56 §2: attachments as fixed constraints

- **Areas.** The edge of the chart holds the origin and insertion lines and areas. Areas or slips lying under the belly are cover pins on the deep face, and are named in the topology, not inferred. No point is dropped: the builder's `missed` list is empty on every body.
- **Aponeurosis.** Gluteus maximus's superior and middle insertions end on the authored iliotibial junction, not on the femur. The tract from the junction to the Phase 2 insertion landmark is reported as a separate length, not as a muscle-reach failure:
  - ref: 477 and 444 mm;
  - varied: 492 and 458 mm;
  - male: 480 and 447 mm;
  - female: 451 and 421 mm.

  The pipeline tool `stages.mjs` measures reach to every point, so it records gluteus maximus at about 330 mm. That is the tract, and it is why the sheet runs show 1 "reach failure" each (§0.58). How the tract should count is a decision (§0.62).
- **Points inside the simplified bones.** These are Phase 2 landmarks, reported and not moved. Data: [raw/inbone-*.txt](eighth-pass/raw/).
  - trapezius descending origin[0].0/.1 and origin[1].0 (nuchal line and ligament): 4.6–7.6 mm;
  - pectoralis sternocostal origin[1] (costal cartilages): up to 4.0 mm; abdominal origin: up to 2.8 mm;
  - serratus insertions on the scapula: 1.0–2.7 mm;
  - latissimus insertion (intertubercular groove): about 2.7 mm;
  - gluteus maximus: under 0.8 mm.

### 0.57 Raw validation, 4 bodies

**Bones only** (each sheet built alone against the skeleton): [raw/sheets-*.txt](eighth-pass/raw/). X = self-intersecting triangle pairs, cr = crossed station rings, bone = strict depth in mm.

| Belly | ref | varied | male | female |
|---|---|---|---|---|
| trapezius | X470 cr31 bk8, vol 0.999, bone 18.3 | X399 cr30 bk6, 0.997, 18.2 | X584 cr32 bk9, 1.002, 18.2 | X846 cr31 bk9, 0.998, 17.3 |
| pectoralis major | X0 cr5, 1.001, 4.2 | X12 cr1 bk1, 1.001, 4.3, reach 1.8 mm | X0 cr5, 1.001, 4.2 | X0 cr6, 1.002, 3.7 |
| gluteus maximus | X0, 0.989, 5.6 | X0, 0.999, 5.3 | X0, 0.990, 5.9 | X0 bk1, 0.985, 8.0 |
| serratus superior | X0, 1.000, 1.9 | X2, 1.000, 1.2 | X1, 1.000, 1.0 | X0, 1.000, 3.6 |
| serratus intermediate | X0, 1.000, 4.7 | X0, 1.002, 4.8 | X0, 1.000, 4.6 | X0, 1.000, 4.4 |
| serratus inferior | X0, 0.999, 2.7 | X0, 0.999, 2.7 | X0, 0.999, 2.6 | X0, 0.998, 2.6 |
| latissimus dorsi | X2, 0.999, 12.7 | X1, 1.000, 8.8 | X2, 1.000, 12.6 | X1, 0.999, 7.4 |

**In the pipeline** (seed 0, built in `buildOrder` against bones plus every muscle laid before it, as production does): raw → collided, with the baseline's collided figures in brackets.

| Belly | ref | varied | male | female |
|---|---|---|---|---|
| trapezius | X640 v1.000 b18.3 → X738 v1.000 b18.3 (base X724 b19.2) | X884 v0.999 b18.2 → X959 v1.000 b18.2 (base X874 b19.1) | X682 v0.999 b18.2 → X1061 v1.000 b18.2 (base X988 b19.1) | X754 v1.000 b17.2 → X933 v1.001 b17.2 (base X1073 b18.0) |
| pectoralis major | X44 v1.001 b4.2 → X54 v1.000 b4.2 (base X772 b6.7) | X9 v1.002 b4.3 → X19 v1.000 b3.9 (base X904 b6.4) | X0 v0.999 b4.1 → X20 v1.000 b4.1 (base X764 b6.7) | X0 v1.001 b3.7 → X8 v1.000 b3.9 (base X882 b6.1) |
| gluteus maximus | X7 v0.991 b5.5 → X36 v1.000 b5.5 (base X2470 b9.6) | X18 v0.994 b5.3 → X19 v1.000 b5.3 (base X2068 b13.6) | X32 v0.988 b6.4 → X127 v1.000 b9.1 (base X2021 b8.6) | X15 **v0.931** b7.5 → X115 v1.000 b8.7 (base X2503 b8.2) |
| serratus superior | X891 **v18.84** b16.0 → X1227 **v8.90** b15.5 (base X59 b1.0) | X1270 **v7.87** b18.3 → X1534 **v1.39** b18.3 (base X56 b1.1) | X410 **v5.16** b4.9 → X752 v1.029 b4.3 (base X84 b1.0) | X161 **v0.80** b1.3 → X200 v1.000 b2.2 (base X290 b4.2) |
| serratus intermediate | X366 **v3.89** b10.2 → X597 **v0.954** b8.5 (base X30 b4.5) | X6 **v0.70** b2.3 → X23 v1.000 b2.3 (base X71 b4.4) | X405 **v2.48** b5.7 → X476 v1.001 b5.2 (base X36 b4.4) | X6 v0.997 b2.3 → X15 v1.000 b2.3 (base X38 b4.2) |
| serratus inferior | X5 v1.000 b2.7 → X12 v1.000 b2.7 (base X46 b5.3) | X3 → X11, b2.7 (base X37 b4.9) | X2 → X12, b2.6 (base X39 b5.0) | X2 → X18, b2.6 (base X4 b4.8) |
| latissimus dorsi | X207 v0.999 b7.9 → X196 v1.000 b5.8 (base X125 b12.8) | X162 v0.999 b16.1 → X206 v1.000 b14.8 (base X159 b8.0) | X194 v0.999 b12.5 → X216 v1.000 b6.9 (base X184 b12.6) | X239 v1.001 b4.9 → X259 v1.000 b4.8 (base X111 b7.5) |

- **Why the pipeline differs from bones-only.** The drape and push-out react to muscle obstacles as well as bone. The serratus is laid after the scapular muscles. [raw/nb-ref-*.txt](eighth-pass/raw/) rebuilds each sheet against bones plus one neighbour at a time:
  - **Serratus anterior.** With any single neighbour, volume stays within 0.2 %. Infraspinatus alone adds 122 crossings to the superior part. Teres major alone adds 137 to the intermediate, and teres minor and the triceps long head also add some. Only the combination gives 18.8×. So the volume secant is diverging on a mesh that the obstacles have folded. It is not one bad neighbour.
  - **Trapezius.** Rhomboid major (+201), the serratus parts (+107 and +136) and latissimus (+74) each add crossings.
  - **Gluteus maximus.** Biceps femoris long head adds 1.
- **Defect classes that remain:**
  - **Trapezius.** The descending and ascending fibres run in opposite directions along the one longitudinal coordinate. The crossings sit on paths j6–j10, where the two directions meet: "same face far" and top×bottom pairs. One chart over the whole sheet can't represent this, and switches don't help: no single switch cleared it on ref. The grid data were lost with the scratch area and were not re-run.
  - **Pectoralis major's crossed rings.** These are a measurement-frame effect. A station row slants: at s4 the ring spans about 110 mm along the muscle line, so projecting it square to the centroid tangent crosses it, although the surface built against bones only has no self-intersections on ref, male and female. The test was not changed.
  - **Latissimus.** The crossings are in the margin wedge cells (j11–12) at s0 and s31, where the twisted insertion turns the normals by about 90°. The warp there is 7.5–15.6 mm. Thickening the wedge to clear it would be non-anatomical, so it is left and reported.
  - **Gluteus maximus female.** The raw volume is 0.931 in the pipeline, against 0.985 bones-only. The secant stops on a capped mesh. Collide refills it to 1.000.

### 0.58 Pipeline stages and perturbation

**Setup:** the same harness as the seventh pass (σ = 0.2 mm on free nodes, gap ±10 %, rounds 14–18, mulberry32 seeds). 4 bodies × seeds 0–8 × {baseline, sheet}, 72 runs, no crashes, no non-finite numbers. Data: [perturbation/runs.json](eighth-pass/perturbation/runs.json) holds each run's summary and the sheet bellies' rows at every stage. Summary: [perturbation/summary.txt](eighth-pass/perturbation/summary.txt).

**Stages.**
- No sheet muscle is in a pack segment, so "packed" is empty for these bellies under both builders, and §5's packed validation has nothing to measure for them.
- Building the sheets changes the raw rows of 6–7 muscles laid after them. They see the sheets as obstacles.
- After collide, 49–50 muscles' rows differ, because collide sees everything.

**Sheet bellies, seeds 1–8, worst / p90 over 32 runs per builder:**

| Belly | measure | baseline worst / p90 | sheet worst / p90 |
|---|---|---|---|
| trapezius | collided self-intersections | 1232 / 1200 | 1875 / 1545 |
| trapezius | collided bone mm | 19.2 / 19.2 | 18.3 / 18.3 |
| pectoralis major | collided self-intersections | 1020 / 993 | 110 / 100 |
| pectoralis major | collided bone mm | 6.8 / 6.7 | 4.9 / 4.5 |
| gluteus maximus | collided self-intersections | 3430 / 2622 | 515 / 164 |
| gluteus maximus | raw abs(vol − 1) | 0.004 / 0.004 | **0.089 / 0.072** |
| gluteus maximus | collided bone mm | 13.8 / 12.1 | 9.7 / 9.5 |
| serratus superior | collided abs(vol − 1) | 0 / 0 | **13.3 / 6.06** |
| serratus superior | collided bone mm | 4.2 / 4.1 | **20.4 / 18.3** |
| serratus intermediate | collided abs(vol − 1) | 0 / 0 | **0.61 / 0.43** |
| serratus inferior | collided self-intersections | 51 / 48 | 108 / 86 |
| serratus inferior | collided bone mm | 5.5 / 5.3 | 2.7 / 2.7 |
| latissimus dorsi | collided self-intersections | 244 / 203 | 434 / 388 |
| latissimus dorsi | collided bone mm | 12.8 / 12.8 | 17.3 / 12.6 |

Every sheet belly is folded in every run under both builders.

**Whole body, collided, per run** (worst / p90 over seeds 1–8):

| Measure | baseline | sheet |
|---|---|---|
| folded muscles | 57 / 57 | 57 / 57 |
| self-intersections | 96 408 / 95 197 | 100 843 / 97 751 |
| muscles > 0.5 mm in bone | 51 / 50 | 51 / 50 |
| worst bone depth, mm | 21.2 / 19.2 | 20.4 / 19.0 |
| overlap pairs > 1 mm | 63 / 50 | 61 / 51 |
| worst overlap, mm | 12.9 / 7.4 | 9.1 / 7.2 |
| CPU s per body | 63.5 / 62.5 | 92.8 / 90.5 |

**Volume beyond 3 % after collide.** These are hard-constraint breaks.
- **Baseline:** adductor magnus ischiocondylar in 2 of 32 runs (the known §0.47 defect).
- **Sheet builder:**
  - serratus superior in 25 runs;
  - adductor magnus in 7 runs, plus seed 0 on female;
  - serratus intermediate in 6 runs.
- The sheets change what collide sees, and that triggers the adductor magnus fallback defect more often.

**Verdict under §4:** no sheet belly qualifies.
- **Pectoralis major, gluteus maximus and serratus inferior** are much better than the baseline on self-intersections and bone, in the worst case and at p90. They still fold in every run, so they fail §4's fold criterion. Gluteus maximus also misses volume at the raw stage under perturbation (up to 8.9 %).
- **Serratus superior and intermediate** are worse on every measure in the pipeline.
- **Trapezius and latissimus** are worse on self-intersections.

### 0.59 §3: round and strap muscles, and reject vs refill

Neither was started. Your order makes both depend on fold-free raw and packed sheets, which this pass did not reach. The two adductor magnus tests in [test/collide-volume.test.mjs](../../../../test/collide-volume.test.mjs) are kept, unchanged and failing (ref seed 8, varied seed 7, VOLUME_TOLERANCE 0.03).

### 0.60 Per-muscle eligibility (§4)

| Belly | folds | attachments | volume | bone | no pipeline regression | ≥ baseline | eligible |
|---|---|---|---|---|---|---|---|
| trapezius | fails | ok (in-bone landmarks reported) | ok | 17–18 mm, like baseline | fails (more crossings) | no | **no** |
| pectoralis major | fails (5–6 rings; 0–44 pairs) | 1.8 mm on varied | ok | 3.7–4.9 mm | ok | better | **no** |
| gluteus maximus | fails (7–515 pairs) | tract semantics open | fails (raw 0.931 female, perturbed up to 8.9 %) | 5–10 mm | ok | better | **no** |
| serratus superior | fails | ok | fails (up to 24×) | up to 21 mm | fails | worse | **no** |
| serratus intermediate | fails | ok | fails | up to 20 mm | fails | worse | **no** |
| serratus inferior | fails (2–18 pairs) | ok | ok | 2.6–2.7 mm | ok | better | **no** |
| latissimus dorsi | fails | ok | ok | up to 17 mm | fails | worse | **no** |

### 0.61 Tests, runtime and an incident

- **Tests.** The suite gives 968 tests: 918 pass, 48 fail, 2 todo. That is the same as the seventh pass ([eighth-pass/suite.txt](eighth-pass/suite.txt)). Nothing was added, weakened or skipped.
  - A first run made while the 72 perturbation runs held all 8 cores gave 916 / 50. The 2 extra failures were "meshes within budget" (wall-clock) and "builds within budget". Both passed alone and in the clean re-run, so the difference was load.
- **Runtime.** The sheet builder adds about 30 s CPU per body: 83–93 s against 53–64 s. Almost all of it is the warp floor's triangle tests and the volume refits. This is not a production timing.
- **Incident.** The session's scratch area was wiped between sessions, which lost the candidate and its tools. I rebuilt them by replaying, in order, every recorded file change from the session transcript in a sandbox. Repo writes went to a throwaway copy, and `node`, `git` and `kill` were stubbed.
  - **Verification:** the seventh-pass candidate is identical to [seventh-pass/candidate/](seventh-pass/candidate/); the baseline hash is unchanged; and every recorded bones-only figure in §0.57 was reproduced exactly.
  - **Stray file:** one file (`pert8-missing.txt`) had been written into the repo root by a failed command before the rebuild. It was removed. It held only a list of missing run names.

### 0.62 Decisions for you

1. **Trapezius topology.** Should trapezius be built as separate per-part charts (descending, transverse, ascending) joined along their shared boundaries? Fibre direction reverses across the sheet, and one chart with one longitudinal coordinate can't hold that. The alternative is one chart with a per-part longitudinal coordinate, which changes `meshOf`'s single grid and so would touch the baseline's shared mesher.
2. **Cross-sections for slanted sheets.** Pectoralis major's crossed rings come from station rows that slant about 110 mm along the muscle. Should the fold test's crossed-ring check use sections derived from the surface (planes square to the local fibre direction) for sheets, as §1 asks ("cross-sections derived consistently from the surface")? This would replace a measurement frame, not loosen a threshold. Nothing has been changed until you decide.
3. **Gluteus maximus aponeurosis.** Should the iliotibial tract be a separate structure, with its own reach rule (junction to Phase 2 landmark), so that the muscle belly's attachment accuracy is measured at the junction? Today the pipeline tool counts the about-330 mm tract as a reach failure. The junction's position is authored and needs a source if kept.
4. **Obstacles while laying sheets.** In the pipeline, the sheets fold and lose volume because of the muscles already laid (§0.57). Options:
   - (a) lay sheets against bones only and leave contact to collide;
   - (b) give each sheet an explicit deep-neighbour list (serratus under the scapular muscles);
   - (c) change the build order.

   Each changes the pipeline, so I have not chosen one.
5. **Latissimus margin wedge.** Accept the 1–2 margin-cell crossings at the twisted insertion as a known, reported defect, or require a different insertion topology (a strip that folds over itself, as the real tendon does)?

## 0⁗′. Seventh pass: "Sixth-pass gate decisions and next instructions" (2026-11-18)

**Status: NOT PASSED.**
- Every muscle still fails at least one hard constraint on every body. Of the 228 muscle-body cases (57 × 4), 227 do. The one exception is anconeus on the varied body, with the candidate builder.
- The section-reconstruction candidate was not merged. It stays in scratch, and a copy is under [seventh-pass/candidate/](seventh-pass/candidate/).
- The only file added to the tree is the adductor magnus regression test, which fails as intended.
- Nothing is committed or pushed. HEAD is 0142c45, `package.json` is untouched, and Phase 2 data are unchanged.
- No Phase 4 work was done. F15 and F23 remain release blockers.

### 0.44 Result in brief

| Question | Answer |
|---|---|
| §1: is section reconstruction built? | Yes, as a scratch candidate behind a builder switch. The baseline stays the default, and the default output is bit-identical (hash `ebb47154…cd3ce9`, 57 fields). |
| §1: does it fix the defects at the raw-section stage? | Partly. Across the 4 bodies, self-intersections fall 63–70 % and sections twisted past 45° fall from 21–24 to 5–8. Fold-free raw muscles rise from 3–4 to 9–13. Sheet muscles (trapezius, pectoralis major, gluteus maximus) still fold. |
| §1: is it mergeable? | **No.** It regresses on hard constraints: at the raw stage, 11–13 muscles per body miss an attachment by more than 1 mm (worst 14.7 mm), and 4–7 per body are off volume by more than 3 % (worst 2.26×). After collide, 24–30 muscles per body are worse than baseline in self-intersections or bone depth. The worst bone depth rises from 19.2 to 21.3 mm. |
| §2: perturbation, worst case and p90 | See §0.49. Neither builder satisfies the hard constraints in any of the 64 runs: all 57 muscles fold and 47–51 cross bone in every run. Neither crashes. The candidate is better on every run for self-intersections and twist, but worse at p90 and worst case for bone depth (21.3 against 19.2 mm p90), and breaks volume once (vastus medialis obliquus 1.073). |
| §3: adductor magnus at 0.89 and 0.93 | Reproduced exactly (0.930, 0.890), root cause found (§0.47), and a regression test added that fails as intended. The solver is not changed. |
| §4: attachment ends | Built from the attachment points and the local bone in the candidate (§0.48). Bone depth at the ends is not solved. No new exceptions; the 76 are unchanged. |
| Merge | None. Under the no-regression rule nothing qualifies. |

### 0.45 §1: section reconstruction, the approach and its rationale

**Why.** The sixth pass traced most folds to the build stage. The baseline wraps each of the 13 paths over the bone separately in 3D. Nothing ties neighbouring paths together, so rungs cross, sections turn over, and the frame at each end is whatever the attachment points happen to give.

**What the candidate does.** The candidate is in [candidate/sections.ts.txt](seventh-pass/candidate/sections.ts.txt), called from `fieldOf` when `builder: "sections"`; see [candidate/fascicles.diff](seventh-pass/candidate/fascicles.diff). It builds every section in one coordinate system per muscle, chosen by architecture:

- **Tube construction** (fusiform, pennate, strap, and narrow flat or convergent muscles):
  - A spine runs from the origin's middle to the insertion's middle, wrapped clear of the bone and smoothed. It is a coordinate system, not a surface.
  - A rotation-minimising (double-reflection) frame runs along the spine. It turns gradually from the origin's edge direction to the insertion's. A declared twist (latissimus) is weighted toward the insertion. A turn of more than 90° with no declared twist reverses the pairing across instead of twisting.
  - Each path is laid in (σ along, x across). σ is monotone from the path's own origin to its own insertion. x stays in order across with a minimum gap. Neighbouring sections are sheared toward each other until no (σ, x) cell is inverted and no section leans more than 45° along the muscle (`SLOPE` = 1). Before this, pectineus's insertion ran along the femur, so its sections ran along the muscle.
  - The height above the frame is a taut string over the bone, kept the local half-thickness clear. It moves only along the frame normal, so the order across survives.
- **Sheet construction** (several parts side by side, or flat or convergent muscles whose origin is wider than half their length):
  - A ruled surface between cleaned end edges: points kept in order along the chord, offsets smoothed. It reaches the attachment's own points over the last 4 stations.
  - Each node goes up along one consistently oriented, smoothed normal.
- **Thickness:** the baseline's belly profile and tendon. Contour fullness is set per architecture (`CONTOUR_POW`, authored). A finite bend cap keeps either face from doubling back. The target volume is reached by a secant on the scale, with heights recomputed until the scale settles (at most 6 rounds).
- **Ends:** see §0.48.

Every constant in the candidate is labelled *authored*. None is sourced.

**Defects actually fixed at the raw stage**, ref body, before → after:

| Muscle | Defect | Fix | Result |
|---|---|---|---|
| biceps femoris, long head | spike at the origin: neighbours lifted round a point 4.7 mm inside the drawn pelvis | end clearance follows the end pins' own depth | selfX 374 → 0, twist 77° → 15° |
| biceps femoris, short head | twist 115° | stable frame | selfX 504 → 0, twist 4° |
| semitendinosus, semimembranosus | twist 133°, 70° | stable frame | selfX 0 on both |
| rectus femoris | twist 56° | stable frame | selfX 0, twist 0°, bone 3.8 → 0.7 mm |
| pectineus | sections ran along the muscle (insertion along the femur) | slope limit and monotone ramp | selfX 22 → 0 |
| rhomboid minor, sartorius, triceps lateral head, inferior gemellus | twist, crossed rungs | stable frame, order across | selfX 0 |
| tensor fasciae latae | selfX 4690, twist 153° | stable frame | selfX 138, twist 31° (still folded) |

**Not fixed, and why:**
- **Sheets.** On trapezius, pectoralis major and gluteus maximus, the cleaned edges and consistent normals cut self-intersections by 30–45 %, but all 3 still fold. Their ends chain several parts' attachments, and the ruled surface between them doubles back. Pectoralis major's origin rung zigzags with steps up to 167 mm against a 215 mm chord, and its insertion collapses. A sheet needs its own 2D chart and parameterisation, which this pass did not build.
- **Vastus lateralis.** The (σ, x) warp that brings deep pins home moves nodes along the layout, so their clearance above the bone was measured at the wrong place. Re-measuring after the warp cut self-intersections from 26 to 21. The muscle still goes 13 mm through the femur at s9, and its insertion misses its attachment by 14.7 mm.

### 0.46 Before → after, every stage, all 4 bodies

Stages:
- **raw:** as built, before any settling.
- **built:** `fieldsOf`'s result.
- **laid:** every field placed, before collide.
- **collided:** final.

`packed` and `settled` apply to the 24 muscles in packed segments only; they are in the data files, not the table. "Bone" is the strict check (surface, interior, through; limit 0.5 mm). Data: [seventh-pass/stages/](seventh-pass/stages/). Tool: [tools/stages.mjs](seventh-pass/tools/stages.mjs). Each cell reads baseline → candidate.

| Body | Stage | Folded (of 57) | Self-intersections | Twist > 45° | In bone > 0.5 mm (worst mm) | Volume off > 3 % (worst) | Continuity failures | Attachment missed > 1 mm (worst mm) |
|---|---|---|---|---|---|---|---|---|
| ref | raw | 53 → 44 | 38329 → 12612 | 24 → 5 | 55 (19.3) → 52 (27.3) | 0 (1.004) → 4 (2.258) | 54 → 47 | 0 (0.062) → 11 (14.68) |
| ref | built | 56 → 50 | 40067 → 19875 | 23 → 6 | 48 (19.2) → 49 (19.2) | 2 (0.86) → 10 (2.282) | 53 → 47 | not measured |
| ref | laid | 56 → 54 | 41267 → 23451 | 24 → 16 | 50 (19.2) → 48 (19.2) | 4 (0.86) → 12 (2.282) | 54 → 53 | not measured |
| ref | collided | 57 → 56 | 67065 → 51636 | 30 → 16 | 50 (19.2) → 48 (21.3) | 0 (0.99) → 0 (1.01) | 53 → 53 | 0 (0) → 0 (0.001) |
| male | raw | 54 → 48 | 35221 → 10409 | 23 → 6 | 53 (19.1) → 52 (27.0) | 1 (1.049) → 4 (2.567) | 52 → 48 | 0 (0.058) → 11 (10.91) |
| male | built | 56 → 50 | 36870 → 17649 | 20 → 8 | 48 (19.1) → 48 (19.1) | 3 (0.928) → 10 (2.556) | 52 → 48 | not measured |
| male | laid | 56 → 55 | 38845 → 21267 | 24 → 20 | 51 (19.1) → 47 (19.1) | 4 (0.928) → 14 (2.556) | 53 → 54 | not measured |
| male | collided | 57 → 56 | 80153 → 45838 | 29 → 21 | 49 (19.1) → 48 (21.0) | 0 (0.987) → 0 (1.025) | 55 → 54 | 0 (0) → 0 (0) |
| female | raw | 54 → 48 | 36023 → 13186 | 22 → 8 | 52 (18.1) → 52 (25.4) | 0 (0.993) → 7 (1.695) | 53 → 49 | 0 (0.055) → 13 (9.58) |
| female | built | 56 → 52 | 38272 → 21081 | 22 → 10 | 47 (18.0) → 48 (20.1) | 2 (0.734) → 10 (1.624) | 51 → 49 | not measured |
| female | laid | 56 → 55 | 40222 → 25138 | 28 → 26 | 48 (18.0) → 51 (20.1) | 5 (0.734) → 12 (1.624) | 52 → 54 | not measured |
| female | collided | 57 → 56 | 62321 → 52916 | 32 → 28 | 50 (18.0) → 48 (19.1) | 0 (0.972) → 0 (1.021) | 52 → 53 | 0 (0) → 0 (0) |
| varied | raw | 54 → 47 | 34667 → 12523 | 21 → 6 | 53 (19.1) → 52 (27.9) | 0 (0.994) → 6 (0.604) | 55 → 49 | 0 (0.056) → 12 (13.814) |
| varied | built | 56 → 51 | 37070 → 18595 | 21 → 9 | 49 (19.1) → 48 (19.1) | 2 (0.802) → 11 (0.604) | 55 → 50 | not measured |
| varied | laid | 56 → 54 | 38926 → 22649 | 25 → 21 | 51 (19.1) → 50 (19.1) | 4 (0.802) → 13 (0.604) | 56 → 53 | not measured |
| varied | collided | 57 → 56 | 75264 → 46505 | 31 → 25 | 49 (19.1) → 49 (21.1) | 0 (1.016) → 0 (0.992) | 55 → 55 | 0 (0) → 0 (0) |

| Body | Overlap pairs > 1 mm (worst mm), final | CPU s, whole build incl. measurement |
|---|---|---|
| ref | 47 (7.1) → 53 (6.8) | 48.2 → 39.9 |
| male | 43 (5.3) → 54 (6.3) | 49.1 → 40.8 |
| female | 51 (5.7) → 37 (6.0) | 51.1 → 45.2 |
| varied | 42 (5.3) → 21 (3.6) | 50.6 → 42.5 |

**Reading the tables:**
- The candidate is clearly better at the raw stage on folds, self-intersections and twist.
- It is worse there on attachment reach, volume and worst bone depth.
- Packing, settling and collide take back most of the fold gain: 56 of 57 are still folded after collide on every body.
- Overlap is mixed: worse on ref and male, better on female and varied.
- Per-muscle collided regressions against baseline:

  | Body | Muscles worse than baseline |
  |---|---|
  | ref | 27 |
  | male | 24 |
  | female | 30 |
  | varied | 29 |

  The lists are in [stages/summary.txt](seventh-pass/stages/summary.txt).
- The largest regressions are in bone depth:
  - adductor longus: 4 → 13 mm
  - obturator internus: 6 → 11–16 mm
  - piriformis: 4–5 → 9–12 mm
  - vastus lateralis: 0–1.7 → 9–11 mm
  - biceps brachii long head: 1.8 → 5–8 mm

  These come from the tube's taut string sitting closer to the bone than the baseline's per-path wrap. The settle and collide stages then don't recover it.

### 0.47 §3: why collide accepts adductor magnus at 0.89 and 0.93

**Reproduction.** Same harness, same seeds:
- ref body, seed 8: adductor magnus (ischiocondylar part) ends at **0.930** of its target;
- varied body, seed 7: it ends at **0.890**.

Both are bit-for-bit the sixth pass's numbers.

**Instrumentation.** A scratch-only trace hook in `collide` records, each round:
- the deepest overlap, whether every muscle held its volume, and whether the round was kept;
- this muscle's volume after the move and thin step, after the ×k refill, and after `settle`.

The hook leaves the output bit-identical. Traces: [collide-trace/](seventh-pass/collide-trace/).

**Where the volume leaves tolerance** (ref, seed 8):

| Round | Overlap left, mm | Every volume held? | Kept? | Adductor magnus: after move/thin → after ×k → after settle |
|---|---|---|---|---|
| 0 (entry) | 16.5 | no | yes | enters at **0.975**: packing settled it from 0.986 to 0.975, already at the 0.025 edge |
| 1 | 13.8 | no | yes | 0.835 → ×1.100 → 0.911 → **0.908** |
| 2–5 | 11.5 … 6.9 | no | yes | about 0.83 → ×1.1 (capped) → about 0.89–0.90 |
| 7 | 5.8 | no | **yes, the last kept** | 0.851 → ×1.1 → 0.897 → **0.930** |
| 11 | 11.0 | no | no | 0.794 → ×1.1 → **0.723** (thicker, less volume) → 0.830 |
| 16 | 13.7 | no | no | 0.416 → ×1.1 → 0.990 → 0.088 |

The varied body, seed 7, follows the same pattern: it enters at 0.955, loses 13–19 % a round, last-kept round 7 at **0.890**.

**Root cause.** Three things combine:
1. **The loss per round is larger than the refill can return.** A round's pushes and two-sided thinning take 8–17 % of this muscle's volume. The refill `k` is clamped to [0.9, 1.1], so it can't return that in one round. The muscle stays about 10 % short in every round.
2. **The volume measure isn't monotone in thickness for this mesh.** Adductor magnus is folded when it reaches collide: twist 166°, 700–780 self-intersections after packing. Its volume is the signed volume of a self-intersecting mesh, so from round 11 thickening it by ×1.1 *lowers* the measured volume (0.794 → 0.723). The refill can't converge on a folded mesh.
3. **The acceptance rule falls back when no round holds.** Collide keeps the least-overlap round among rounds where every muscle held its volume. If no round did, it keeps the least-overlap round among all rounds, whatever its volume. In both runs this muscle is off in every round, so no round ever held, and the fallback chose round 7. The only correction after that thins muscles that are *too large*. A short muscle is never refilled or rejected, so 0.930 and 0.890 pass through.

Cause 2 ties this to §1: on a fold-free mesh, cause 2 disappears and cause 1 would probably converge over two or three rounds. As instructed, the solver, packing and threshold were not changed.

**Regression test.** [test/collide-volume.test.mjs](../../../../test/collide-volume.test.mjs) runs the harness's own perturbation, number for number, for ref seed 8 and varied seed 7. It asserts every muscle is within the volume test's 3 % after collide. Both cases **fail on the current tree**, reporting exactly `adductor-magnus/ischiocondylar 0.930` and `0.890`. That is intended: it is the test for this defect, and it must not be loosened or marked todo. Runtime is about 40 s CPU per case.

### 0.48 §4: attachment ends in the reconstruction

In the candidate, ends are built from the attachment definitions and the local bone, not by scaling the end:
- The end stations are the attachment points themselves: non-deep pins exact, deep pins brought home by a radial warp in the tube's (σ, x, z) chart.
- A point end is a short tendon strip across the point (`pointEnd`), not every path collapsed onto one point.
- An end station has half-thickness 0.05 mm (`END_H`, authored).
- The clearance near an end follows the end points' own depth below the drawn bone, blended to full clearance over 3 stations. Neighbours are not lifted round a point that lies inside a simplified bone, which removed the biceps femoris spike.
- The frame at each end is set by the end's own edge direction, with no twist added at the end.

**What remains at the ends.**
- **End points inside bone.** Some Phase 2 attachment points lie inside the drawn (simplified) bones; for example, biceps femoris long head's origin is 4.7–5.3 mm inside the pelvis. The strict bone check reports these, and they stay as failures. Fixing them means moving Phase 2 landmarks or adding exceptions, and both are forbidden. Each one is listed as inherent to the drawn bone, not fixed.
- **Reach regressions.** The candidate misses attachments by more than 1 mm on 11–13 muscles per body at the raw stage:

  | Muscle | Worst miss, mm |
  |---|---|
  | vastus lateralis | 13.8–14.7 |
  | gluteus medius | 10.4–10.8 |
  | gluteus minimus | 9.9–10.1 |
  | longissimus | 4.9–10.1 |
  | iliacus | 3.4–7.8 |
  | teres major | 4.3 |
  | subscapularis | 4.2–4.5 |
  | vastus intermedius | 3.1–3.7 |
  | latissimus | 3.1–3.8 |

  These are areas whose deep pins the warp brings home only near the pin node, not over the whole attachment area. The baseline has none of these. This alone rules out a merge.
- No new enthesis exceptions were added. The existing 76 are documented and unchanged, and the strict bone check stays active and unchanged.

### 0.49 §2: perturbation, baseline against candidate under identical seeds

**Setup:** 4 bodies × seeds 1–8, both builders, 64 runs. The perturbation is the sixth pass's own: σ = 0.2 mm on free nodes, gap ±10 %, collide rounds 14–18, generator mulberry32(0x9e3779b9 ^ seed). Seeds are reproducible. Control seed 0 is the deterministic run in §0.46. Data: [perturbation/runs.json](seventh-pass/perturbation/runs.json), with per-run summaries and every muscle's collided row. Summary: [perturbation/summary.txt](seventh-pass/perturbation/summary.txt). Measures are per run, at the collided stage. Each run covers 57 muscles.

| measure (collided stage, per run) | baseline worst | p90 | median | candidate worst | p90 | median |
|---|---|---|---|---|---|---|
| folded muscles | 57 | 57 | 57 | 57 | 57 | 57 |
| self-intersections | 9.64e+04 | 9.51e+04 | 8.8e+04 | 6.62e+04 | 6.34e+04 | 5.42e+04 |
| twist > 45° | 35 | 34 | 31.5 | 28 | 26 | 23 |
| muscles > 0.5 mm in bone | 51 | 50 | 49 | 50 | 49 | 48 |
| worst bone depth, mm | 21.2 | 19.2 | 19.1 | 21.4 | 21.3 | 21 |
| muscles off volume > 3 % | 1 | 0 | 0 | 1 | 0 | 0 |
| worst volume deviation | 0.11 | 0.0229 | 0.0155 | 0.073 | 0.023 | 0.0135 |
| continuity failures | 54 | 54 | 53 | 55 | 54 | 53.5 |
| attachments missed > 1 mm | 0 | 0 | 0 | 0 | 0 | 0 |
| overlap pairs > 1 mm | 63 | 50 | 39 | 55 | 50 | 43.5 |
| worst overlap, mm | 12.9 | 7.39 | 5.81 | 8.62 | 7.81 | 5.75 |
| CPU s | 61.4 | 59.7 | 56.8 | 52 | 49.8 | 46.4 |

**Hard constraints, in every run:**

| Constraint | Baseline | Candidate |
|---|---|---|
| Crashes, invalid meshes, non-finite numbers | 0 of 32 runs | 0 of 32 runs |
| Folds | Violated in all 32 runs; 57 of 57 folded in every run | Violated in all 32 runs; 57 of 57 folded in every run (56 in the deterministic control) |
| Strict bone | Violated in all 32 runs; 48–51 muscles | Violated in all 32 runs; 47–50 muscles; worst depth 21.0–21.4 mm against the baseline's 19.1–21.2 |
| Volume within 3 % | Broken in 2 runs: adductor magnus ischiocondylar 0.930 (ref, seed 8) and 0.890 (varied, seed 7) | Broken in 1 run: vastus medialis obliquus 1.073 (ref, seed 6). Adductor magnus holds in those two seeds only because its input changed, not because the defect is fixed. |
| Attachment reach ≤ 1 mm after collide | 0 failures | 0 failures. The raw-stage misses (§0.48) are pulled home by settle and collide's pins. |

**Paired comparison** (same body, same seed; candidate better / equal / worse, of 32):

| Measure | Better | Equal | Worse |
|---|---|---|---|
| Self-intersections | 32 | 0 | 0 |
| Twist > 45° | 32 | 0 | 0 |
| Muscles in bone | 20 | 7 | 5 |
| Worst bone depth | 1 | 0 | 31 |
| Worst volume deviation | 16 | 0 | 16 |
| Continuity failures | 7 | 10 | 15 |
| Overlap pairs | 15 | 1 | 16 |
| Worst overlap | 15 | 0 | 17 |

**Verdict under §2:** the candidate is not acceptable. On the worst case and p90 it is worse on bone depth (21.4 against 21.2 mm worst; 21.3 against 19.2 mm p90). It is no better on folds, and it still breaks a hard constraint (volume) in one run. Its median gains in self-intersections and twist don't excuse that.

### 0.50 Per-muscle failures, unresolved (deterministic runs, 4 bodies)

On every body, under both builders, all 57 muscles fail at least one hard constraint at the final stage:
- **Folds:** baseline 57 of 57; candidate 56 of 57. The exception is rhomboid minor on ref, male and female, and anconeus on varied.
- **Bone (strict):** 48–50 per body under both.
- Per-muscle rows for every stage are in [stages/*.json](seventh-pass/stages/). The raw-stage comparison for ref, one line per muscle, is [stages/ref-raw-permuscle.txt](seventh-pass/stages/ref-raw-permuscle.txt).

Unresolved, by kind:
- **Sheet folds:** trapezius, pectoralis major, gluteus maximus, serratus anterior (3 parts), latissimus dorsi. These need a sheet parameterisation (§0.45).
- **Deep, curved muscles folding on the bone:**
  - iliacus;
  - the short rotators, except inferior gemellus at the raw stage;
  - tensor fasciae latae;
  - gluteus minimus;
  - multifidus;
  - erector spinae.
- **Raw-stage reach misses** (§0.48): vastus lateralis, glutei medius and minimus, longissimus, iliacus, teres major, subscapularis, vastus intermedius, latissimus.
- **Raw-stage volume off** with the candidate: quadratus femoris (2.26× on ref), gluteus maximus (0.61), pectineus (0.75), serratus superior (0.87). The secant converges on a folded or capped mesh's signed volume, so these are not trustworthy targets.
- **Bone depth at ends inside the drawn bones:** inherent, listed in the sixth-pass table [sixth-pass/bone-strict-table.md](sixth-pass/bone-strict-table.md), and unchanged.
- **Adductor magnus volume under perturbation:** §0.47. The test fails.

### 0.51 Runtime and numerical instability

- **Runtime.** CPU per body, whole build including the stage measurements: baseline 48.2–51.1 s, candidate 39.9–45.2 s. The candidate is faster because the tube layout replaces the per-path wraps. Neither number is a production timing. The regression test takes about 40 s CPU per case.
- **Instability seen:**
  - signed volume of folded meshes, which defeats both the candidate's volume secant (2.26×) and collide's refill (§0.47);
  - collide's adductor magnus collapsing to 0.088 by round 16, discarded by best-round keeping but showing the solver doesn't converge for that muscle;
  - the candidate's sheet normals flipping between neighbouring nodes before smoothing.
- No crashes and no non-finite numbers in any run (§0.49).

### 0.52 Tests

- **Added:** [test/collide-volume.test.mjs](../../../../test/collide-volume.test.mjs), with 2 cases. Both fail on the current tree, as intended (§0.47).
- **No test added for the candidate's fixes.** It isn't merged, so the defects it fixes aren't fixed in the tree.
- **No test weakened, skipped or converted to todo.**
- **Suite:** 968 tests: 918 pass, 48 fail, 2 todo. That is the sixth pass's 966 / 918 / 46 / 2 plus the 2 new cases, which fail as intended. No other test changed outcome. Full output is in the scratch file `f7/suite7.txt`.

### 0.53 Decisions for you

1. **Sheets.** Should the next pass build sheets in their own 2D chart (one parameterisation over all parts' attachments, with monotone order across checked as in the tube), instead of ruled surfaces between chained end edges? Without it, the five sheet muscles can't become fold-free.
2. **Reach.** The candidate's deep-pin warp has to bring a whole attachment area home, not just the pin nodes. Should attachment areas become pinned edges of the (σ, x) chart, so the tube is laid out from them rather than warped to them?
3. **Adductor magnus.** The root cause is a solver acceptance rule plus a folded input. Once §1 gives fold-free inputs, should collide (a) reject or refill a short muscle in the fallback path, or (b) raise the per-round refill cap? The threshold stays at 3 % either way. Nothing is changed until you decide.
4. **Partial merge.** Should the tube construction be merged for the muscles where it is better on every measure? There are none at the final stage today, so this question would only arise after 1 and 2.

## 0⁗. Sixth pass: "Fifth-pass gate decisions and instructions" (2026-11-17)

### 0.36 Result in brief, and §1: Decision 3 reverted

| Item | Outcome | Merged |
|---|---|---|
| §1 revert Decision 3 | All 16 record moves are reverted to their `old` values. The audit trail is kept. | Yes. Records only; no Phase 2 change. |
| §2 fold-free geometry | Root causes measured, with numbers below. One lofting prototype (planar sections) cut crossed sections from 471 to 6–11, but lost up to 50 % of volume and regressed several muscles. **Rejected.** **0 of 57 muscles are fold-free on any body. All 57 are blockers.** | No. |
| §3 stricter bone check | Added as `boneCrossing` in [validate/bone.ts](../../../../src/anatomy/validate/bone.ts), with 4 body tests and 4 checker tests. Baseline: 49–50 of 57 muscles fail on each body. The face check fails 39–41. | Yes: the check and its tests. The 4 body tests fail, as expected. |
| §4 perturbation testing | Seeded protocol in [sixth-pass/tools/perturb.mjs](sixth-pass/tools/perturb.mjs). 8 perturbed seeds plus 1 control, × 4 bodies × 2 variants (72 runs). The candidate is unstable and worse; the **baseline is itself sensitive** (see §0.39). | Harness only (gate data folder, not `src/`). |
| §5 MRI volume sources | On hold, as instructed. No volume target changed. | n/a |
| §6 report | This section. Data are in [sixth-pass/](sixth-pass/). | n/a |

**§1, what was done:**
- The 16 attachment-record moves of Decision 3 are back at their `old` values: D-03, 09, 12, 13, 17, 21, 22, 23, 41, 42, 46, 53, 57, 59, 61 and 75. They are in the Phase 3 muscle records ([arm, chest, hip, shoulder, thigh].ts).
- Every record was checked against `old` in [decision3.json](decision3.json).
- **The audit trail is kept:**
  - [decision3.json](decision3.json) keeps each record's `old`, `new`, justification and reference.
  - It now also carries `status: reverted` and a per-record `reverted` note.
  - §0.18–§0.29 are unchanged.
- **The enthesis list is back at 76 entries** (it was 60 after Decision 3), regenerated as before.
  - These are the pre-existing exceptions the moves had removed. **None is new.** No bone-contact exception was added.
- CD3 and CDJ are not applied. No Phase 2 data were touched: the "Phase 2 data are not changed" tests pass on all 4 bodies.

**Effect of the revert** (deterministic baseline; base4 is the fifth-pass tree with Decision 3):

| Body | Overlap pairs, base4 → now (worst mm) | Bone, face check, base4 → now | Adductor brevis, face check, mm | Varied iliacus, face check, mm |
|---|---|---|---|---|
| ref | 37 → **47** (7.1) | 39 → 41 | 0.08 | — |
| male | 39 → **43** (5.3) | 37 → 39 | 0.12 | — |
| female | 40 → **51** (5.7) | 34 → 39 | 0.46 | — |
| varied | 40 → **42** (5.3) | 37 → 40 | 0.07 | **0.00** (was 2.3) |

- As §0.29 predicted, the two Decision 3 regressions (adductor brevis on every body, iliacus on varied) are gone on the face check.
- **Overlap is worse on every body, by 2–11 pairs, and more bone faces enter bone.** This is the state before Decision 3, and it is now the baseline.

### 0.37 §2: fold-free geometry — root causes, attempt, and results

**Root causes** (measured on ref, as built, before packing; tools in [sixth-pass/tools/](sixth-pass/tools/)):

1. **The rungs themselves are bad. This is the main cause, and it is upstream of the mesh.** A "rung" is one station's mid points across the muscle.
   - **Abrupt turns:** in 27–28 of 57 muscles per body, the rung chord turns more than 60° between neighbouring stations, mostly at the ends where the two attachments are paired up. Examples: teres minor 172° at s27, iliacus 152° at s32, semitendinosus 145° at s16, quadratus femoris 143° at s9.
   - **Crossed rungs** (mid points out of order across) occur at some station in 47–48 muscles per body.
   - **Zero-width rungs:**
     - Inferior gemellus is 0 mm wide at s1–15.
     - Biceps femoris short head pinches to 4.1 mm against a 14.8 mm half thickness.
     - Vastus lateralis pinches to 10 mm at s7.
   - **Degenerate parameterisation:** in these muscles the rungs run along the paths, so the sheet covers itself (|sin(path, rung)| < 0.3).

     | Muscle | Share of nodes |
     |---|---|
     | gluteus maximus | 24 % |
     | coracobrachialis | 17 % |
     | trapezius | 14 % |
     | psoas | 10 % |

     Spinalis is a U-shaped channel swept along its own axis.
   - **Erratic widths:** sartorius runs 1, 10, 41, 76 … 0 mm.
2. **Thickness is a smaller cause than the mid-surface.**
   - With every half thickness set to 0.05 mm, crossings still number 31,567 pairs. The full mesh has 26,176 as built. So the faces don't add the crossings; the mid-sheet and the rungs do.
   - The mid-sheet alone self-crosses in 38 of 57 muscles (2,177 pairs).
3. **Lofting defect:** the top and bottom faces split each quad along opposite diagonals.
   - Sharing one diagonal halves the thin-tube crossings (31,567 → 15,012).
   - On the full mesh the effect is small (26,176 → 25,150).
4. **Thickness beyond the local bend** on the concave side of a rung (offset doubling back).
   - A discrete clamp with normal smoothing reaches 13,693 pairs, but loses about 9 % of volume.
5. **The pipeline multiplies what is built.** Final crossings / built crossings:

   | Body | Built | Final | Ratio |
   |---|---|---|---|
   | ref | 26,176 | 67,065 | 2.6× |
   | male | 25,470 | 80,153 | 3.1× |
   | female | 25,764 | 62,321 | 2.4× |
   | varied | 26,406 | 75,264 | 2.9× |

   - Packing, settling and collide all move nodes independently of section validity. Collide adds the most: laid 41,267 → collided 67,065 on ref.

**Attempt** (scratch copy `wt-f6`, `src/anatomy/muscle/section.ts`, not in this tree): rebuild every station as a planar section.
- **How it works:**
  - The plane holds the rung chord.
  - Free nodes are projected into the plane; pins are kept.
  - Crossed rungs are smoothed straight.
  - Normals are in-plane, with one convention for every station.
  - Thickness is limited by the rung's bend.
  - Volume is put back where there is room.
  - A ring that still crosses is thinned.
- **Result on ref, as built:**

  | Measure | Before | After |
  |---|---|---|
  | crossed sections | 471 | 6–11 |
  | self-crossing pairs | 26,176 | 14.7–18.4k |
  | volume | — | up to 42–50 % lost |
  | fold-free muscles | 0 | 1–3 of 57 |

  Some muscles regress, e.g. triceps long head 157 → 432 pairs.
- **The perturbation runs (§0.39) found two more defects:**
  - Straight rungs give an infinite bend limit, so the volume put back piles onto a few nodes: half thickness reaches 5.4 m (vastus lateralis) and 1.27 m (spinalis).
  - Unperturbed, the build crashes on all 4 bodies (the obstacle grid overflows).
- **Rejected.** It violates volume preservation and regresses muscles. Planar re-sectioning per station cannot fix rungs that are wrong in the first place (causes 1a–1e).
- **What would be needed:** construct the rungs correctly, so the sections are well-formed before any lofting. That means:
  - pair the attachment curves by arc length with monotone correspondence (no 60°+ turns at the ends);
  - give each muscle a minimum width tied to its thickness;
  - for sheet muscles whose fibres run along the attachment line (gluteus maximus, trapezius, spinalis, psoas), use a parameterisation that does not run rungs along the paths;
  - allow more paths where the anatomy needs them (§2 says not to fix their number);
  - after that, make packing, settling and collide keep each section valid (e.g. reject a move that crosses a section) rather than checking afterwards.

  This is a rebuild of the field construction, not a patch. I have not started it without your approval.

**No regression tests for resolved failures were added**, because no fold failure was resolved: nothing was merged. The 20 fold tests (§0.18) still fail on known folds and are unchanged.

**Fold results, every muscle, all 4 bodies** (final meshes, strict checker [folds.ts](../../../../src/anatomy/validate/folds.ts), unchanged thresholds).
- Full per-section lists: [sixth-pass/folds-{body}.json](sixth-pass/folds-ref.json).
- **Every muscle fails on every body; each one is a blocker.**

Totals:

| Body | Fold-free | Self-crossing pairs | Crossed sections (muscles) | Inverted | Twist > 45° (muscles) | Backward sections (muscles) |
|---|---|---|---|---|---|---|
| ref | 0/57 | 67,065 | 636 (52) | TFL [19] | 30 | 287 (35) |
| male | 0/57 | 80,153 | 690 (53) | obturator internus [11–14], adductor magnus [17] | 29 | 308 (37) |
| female | 0/57 | 62,321 | 658 (51) | obturator internus [11, 12], TFL [18, 21] | 31 | 285 (35) |
| varied | 0/57 | 75,264 | 699 (53) | obturator internus [12], adductor magnus [4] | 31 | 293 (33) |

Per muscle:
- **Self-crossing pairs** are given per body (ref / male / female / varied).
- **Crossed sections, worst twist and backward sections** are for ref.
- **Built-stage causes** are for ref:
  - turn: the rung chord turns more than 60° between stations;
  - pinch: width under half the thickness;
  - degenerate: share of nodes where the rung runs along the paths;
  - crossed rungs: stations with mid points out of order.
- **Built pairs** are the ref crossings before packing.

| Muscle | ref | male | female | varied | Crossed | Twist ° | Backward | Built-stage causes (ref) | Built pairs |
|---|---|---|---|---|---|---|---|---|---|
| supraspinatus/supraspinatus | 894 | 894 | 774 | 973 | 16 | 41 | 3 | turn 138° at s17,31; crossed rungs 17 | 898 |
| infraspinatus/infraspinatus | 6 | 6 | 13 | 4 | 1 | 6 | 0 | — | 6 |
| teres-minor/teres-minor | 572 | 843 | 764 | 737 | 9 | 146 | 0 | turn 172° at s27,29; crossed rungs 30 | 708 |
| deltoid/deltoid | 375 | 304 | 292 | 241 | 2 | 12 | 9 | crossed rungs 14 | 110 |
| teres-major/teres-major | 766 | 488 | 277 | 286 | 15 | 57 | 7 | crossed rungs 3 | 88 |
| subscapularis/subscapularis | 401 | 373 | 207 | 460 | 2 | 6 | 2 | — | 11 |
| subclavius/subclavius | 326 | 364 | 305 | 431 | 9 | 24 | 0 | turn 79° at s5,6; crossed rungs 31 | 326 |
| pectoralis-minor/pectoralis-minor | 119 | 196 | 172 | 141 | 0 | 0 | 0 | turn 101° at s32 | 70 |
| pectoralis-major/pectoralis-major | 772 | 764 | 882 | 904 | 9 | 41 | 3 | turn 93° at s26; crossed rungs 12 | 1,079 |
| serratus-anterior/superior | 59 | 84 | 290 | 56 | 2 | 36 | 0 | crossed rungs 3 | 16 |
| serratus-anterior/intermediate | 30 | 36 | 38 | 71 | 0 | 10 | 0 | crossed rungs 3 | 33 |
| serratus-anterior/inferior | 46 | 39 | 4 | 37 | 2 | 15 | 0 | crossed rungs 4 | 39 |
| rhomboids/minor | 317 | 326 | 22 | 15 | 4 | 85 | 2 | turn 105° at s29; crossed rungs 4 | 313 |
| rhomboids/major | 10 | 11 | 29 | 25 | 0 | 9 | 1 | — | 0 |
| levator-scapulae/levator-scapulae | 430 | 274 | 378 | 376 | 13 | 20 | 6 | crossed rungs 9 | 262 |
| multifidus/lumbar | 1,577 | 1,573 | 1,441 | 1,816 | 16 | 90 | 23 | turn 120° at s32 | 1,405 |
| quadratus-lumborum/quadratus-lumborum | 1 | 1 | 1 | 1 | 0 | 4 | 0 | — | 1 |
| brachialis/brachialis | 137 | 130 | 122 | 161 | 1 | 24 | 0 | crossed rungs 11 | 88 |
| coracobrachialis/coracobrachialis | 538 | 575 | 433 | 719 | 17 | 14 | 0 | degenerate 17 %; crossed rungs 4 | 296 |
| triceps-brachii/long-head | 347 | 305 | 236 | 440 | 6 | 23 | 0 | turn 61° at s31; crossed rungs 21 | 157 |
| triceps-brachii/lateral-head | 276 | 75 | 80 | 80 | 1 | 35 | 0 | crossed rungs 25 | 248 |
| triceps-brachii/medial-head | 207 | 174 | 108 | 146 | 0 | 46 | 4 | crossed rungs 13 | 167 |
| gluteus-minimus/gluteus-minimus | 1,591 | 1,649 | 1,691 | 1,653 | 10 | 52 | 20 | crossed rungs 9 | 1,571 |
| gluteus-medius/gluteus-medius | 574 | 747 | 786 | 596 | 4 | 10 | 11 | crossed rungs 5 | 638 |
| piriformis/piriformis | 326 | 360 | 305 | 665 | 12 | 42 | 1 | turn 128° at s31; crossed rungs 16 | 494 |
| short-rotators/superior-gemellus | 490 | 466 | 324 | 400 | 7 | 75 | 0 | crossed rungs 14 | 115 |
| short-rotators/obturator-internus | 6,940 | 7,264 | 7,362 | 6,586 | 23 | 171 | 17 | turn 89° at s24,31; crossed rungs 22 | 3,343 |
| short-rotators/inferior-gemellus | 3,817 | 5,345 | 3,065 | 6,340 | 22 | 157 | 14 | turn 90° at s1,2,3; pinch s1 0/1.4 mm; crossed rungs 8 | 1,313 |
| short-rotators/quadratus-femoris | 448 | 555 | 418 | 660 | 3 | 61 | 1 | turn 143° at s9,10,12; crossed rungs 13 | 857 |
| biceps-femoris/long-head | 683 | 1,400 | 943 | 1,147 | 3 | 91 | 0 | turn 91° at s4,8; crossed rungs 21 | 379 |
| biceps-femoris/short-head | 618 | 678 | 854 | 842 | 7 | 44 | 2 | turn 119° at s10,12,26; pinch s11 4.1/14.8 mm; crossed rungs 30 | 508 |
| gluteus-maximus/gluteus-maximus | 2,470 | 2,021 | 2,503 | 2,068 | 20 | 92 | 17 | degenerate 24 %; crossed rungs 15 | 914 |
| iliopsoas/psoas | 1,440 | 1,213 | 1,362 | 1,425 | 22 | 133 | 2 | turn 124° at s32; degenerate 10 %; crossed rungs 15 | 1,778 |
| iliopsoas/iliacus | 3,454 | 3,268 | 2,227 | 2,277 | 22 | 79 | 15 | turn 152° at s32; crossed rungs 21 | 839 |
| vastus-intermedius/vastus-intermedius | 392 | 804 | 536 | 631 | 9 | 52 | 6 | turn 63° at s31,32; crossed rungs 26 | 264 |
| adductor-magnus/adductor | 1,843 | 2,151 | 1,753 | 2,029 | 15 | 64 | 24 | crossed rungs 2 | 490 |
| adductor-magnus/ischiocondylar | 3,221 | 5,297 | 2,566 | 4,207 | 22 | 134 | 9 | turn 78° at s20; crossed rungs 11 | 182 |
| semimembranosus/semimembranosus | 2,181 | 3,140 | 1,999 | 3,213 | 14 | 102 | 3 | turn 127° at s1,18; crossed rungs 13 | 481 |
| erector-spinae/iliocostalis | 511 | 1,029 | 691 | 574 | 14 | 32 | 0 | turn 70° at s32; crossed rungs 21 | 556 |
| erector-spinae/longissimus | 1,920 | 1,712 | 1,586 | 1,634 | 26 | 48 | 3 | turn 105° at s32; crossed rungs 17 | 581 |
| erector-spinae/spinalis | 1,277 | 1,047 | 1,209 | 1,022 | 25 | 58 | 1 | turn 77° at s32; crossed rungs 13 | 896 |
| latissimus-dorsi/latissimus-dorsi | 125 | 184 | 111 | 159 | 1 | 27 | 0 | — | 20 |
| biceps-brachii/long-head | 1,847 | 1,797 | 1,578 | 1,541 | 21 | 54 | 0 | crossed rungs 31 | 236 |
| biceps-brachii/short-head | 679 | 828 | 804 | 602 | 10 | 70 | 0 | crossed rungs 25 | 7 |
| anconeus/anconeus | 143 | 128 | 150 | 129 | 12 | 50 | 0 | crossed rungs 18 | 144 |
| vastus-lateralis/vastus-lateralis | 103 | 134 | 132 | 84 | 3 | 33 | 4 | pinch s7 10/32.6 mm; crossed rungs 30 | 421 |
| tensor-fasciae-latae/tensor-fasciae-latae | 4,909 | 5,094 | 5,508 | 5,235 | 23 | 154 | 0 | crossed rungs 9 | 54 |
| vastus-medialis/longus | 2,294 | 3,671 | 1,538 | 2,308 | 21 | 57 | 2 | turn 98° at s2,3,26; crossed rungs 29 | 332 |
| vastus-medialis/obliquus | 1,275 | 2,124 | 1,704 | 1,874 | 16 | 25 | 17 | — | 287 |
| adductor-brevis/adductor-brevis | 4,187 | 4,291 | 2,559 | 5,829 | 25 | 58 | 26 | crossed rungs 15 | 366 |
| semitendinosus/semitendinosus | 1,531 | 2,456 | 1,427 | 2,069 | 13 | 88 | 1 | turn 145° at s16,17; crossed rungs 15 | 403 |
| trapezius/trapezius | 724 | 988 | 1,073 | 874 | 11 | 21 | 7 | degenerate 14 % | 247 |
| rectus-femoris/rectus-femoris | 259 | 501 | 404 | 309 | 5 | 27 | 0 | crossed rungs 13 | 209 |
| adductor-longus/adductor-longus | 1,874 | 1,953 | 1,295 | 1,973 | 20 | 48 | 18 | turn 77° at s1; crossed rungs 5 | 194 |
| pectineus/pectineus | 853 | 1,070 | 948 | 1,275 | 17 | 28 | 5 | — | 22 |
| gracilis/gracilis | 1,407 | 3,796 | 1,003 | 2,399 | 17 | 94 | 1 | turn 108° at s27,29; crossed rungs 7 | 289 |
| sartorius/sartorius | 2,453 | 3,157 | 3,039 | 2,515 | 16 | 120 | 0 | turn 90° at s4,5,9; crossed rungs 21 | 425 |

### 0.38 §3: the stricter bone check, and the baseline failures

**The check** ([validate/bone.ts](../../../../src/anatomy/validate/bone.ts), exported as `boneCrossing`) looks in three places, each reported separately with depth, muscle, bone (skeleton part name), station, path and point:

| Part | What it samples | What it catches |
|---|---|---|
| surface | every vertex and the middle of every triangle | surface penetration |
| interior | 7 points through the thickness, top face to bottom face, at every node and every cell centre (the mid-surface among them) | interior crossing |
| through | every edge whose two ends are outside bone, followed along its length by sphere tracing (a step never longer than the distance to bone, minimum 0.1 mm), then refined to the deepest point | a mesh passing right through a bone the vertex test misses |

- The limit is 0.5 mm (DESIGN §4.5). There are **no exceptions:** no enthesis footprint and no tolerance beyond 0.5 mm.
- `boneDepth` (the face check) is unchanged and remains its own diagnostic and tests.
- **The checker has its own tests** ([test/muscle-foundation.test.mjs](../../../../test/muscle-foundation.test.mjs)):
  - A strip mesh runs right through a 2 mm bone slab with every vertex outside it. The vertex test reads nothing; `through` finds it at its full depth (1 mm, the slab's middle), between the right stations; `interior` finds it too. A clear mesh passes all three.
  - The first version of `through` reported 0.93 mm for that 1.0 mm slab (step sampling). The test caught it, and the deepest point is now refined. The test was not loosened.
- **The new body tests fail**, one per body: "no muscle's surface, interior or edges go into a bone deeper than 0.5 mm". Each failure names the muscle, the part, the depth, the bone and the station. They are baseline failures; none is skipped.

**Baseline results** (final meshes; data in [sixth-pass/bone-strict-{body}.json](sixth-pass/bone-strict-ref.json); built-stage results in `bone-strict-built-*.json`; classification in [bone-strict-classified.json](sixth-pass/bone-strict-classified.json)):

| Body | Fail strict | Fail face check | Severe > 5 mm | Moderate 2–5 | Minor 0.5–2 | At an end (≤ 3 stations) | Mid-belly | Face clean, inside or through only | Present as built | Added by pack/settle/collide | Check CPU s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ref | 50 | 41 | 22 | 17 | 11 | 28 | 22 | 10 | 44 | 6 | 4.2 |
| male | 49 | 39 | 21 | 17 | 11 | 27 | 22 | 10 | 42 | 7 | 4.4 |
| female | 50 | 39 | 15 | 23 | 12 | 30 | 20 | 11 | 44 | 6 | 4.8 |
| varied | 49 | 40 | 17 | 20 | 12 | 27 | 22 | 9 | 44 | 5 | 4.6 |

**How the classes are defined:**
- **Cause:**
  - "at an end": the deepest point is within 3 stations of an attachment end, i.e. enthesis-related;
  - "mid-belly": the deepest point is elsewhere;
  - "face clean": the face check reads ≤ 0.5 mm but the strict check fails;
  - "present as built": the deepest built-stage depth is > 0.5 mm and at least half the final depth, so the failure is not introduced by packing or collide.
- **Severity** uses the deepest of the three parts.

**What this shows:**
- **Most failures are construction failures, not solver failures:** 42–44 per body are already there as the field is built.
- About half are at the attachment ends, where the thick muscle meets its enthesis. The rest are mid-belly: the muscle's line or sheet runs through a bone. Examples:
  - iliacus through the femoral head and neck region (s20–27);
  - TFL through the femur at s17 (12 mm on ref);
  - gluteus maximus through the femur at s26–32;
  - obturator internus through the pelvis at s17.
- **Gluteus maximus:** the face check reads 0.59–0.79 mm on each body. Strict: ref 9.6, male 8.6, female 8.2, varied 13.6 mm, through the thigh bone, at s32 on 3 bodies and s26.5 on varied. **It passes right through bone.** That predates Decision 3, and it is not a Phase 2 change: nothing in Phase 2 was modified.
- Muscles that pass the face check but fail strict, on ref:

  | Muscle | Face, mm | Strict, mm | Bone |
  |---|---|---|---|
  | psoas | 0.04 | 5.9 | pelvis |
  | iliocostalis | 0.26 | 7.9 | pelvis |
  | adductor brevis | 0.08 | 4.1 (through) | pelvis |
  | adductor longus | 0.05 | 4.1 (through) | — |
  | gracilis | 0.31 | 2.6 | — |
  | triceps long head | 0 | 1.4 | — |
  | vastus lateralis | 0 | 1.7 (through) | — |
  | quadratus lumborum | 0.03 | 1.2 | — |

- **Pass strict on all 4 bodies (5):** brachialis, coracobrachialis, vastus medialis longus, vastus medialis obliquus, rectus femoris.

**Per muscle** (ref / male / female / varied):
- Each body column gives the deepest depth in mm, the part (surf, inte, thro), the bone and the station.
- The class is for ref.
- Sorted by the worst depth.

| Muscle | ref | male | female | varied | Face, ref, mm | Class (ref) |
|---|---|---|---|---|---|---|
| trapezius/trapezius | 19.2 surf head s0 | 19.1 surf head s0 | 18.0 surf head s0 | 19.1 surf head s0 | 7.57 | severe, end, surface, built |
| iliopsoas/iliacus | 14.1 thro thigh s25 | 14.8 thro thigh s26.5 | 13.9 surf thigh s20.7 | 16.6 thro thigh s20.5 | 1.27 | severe, mid-belly, surface, built |
| gluteus-maximus/gluteus-maximus | 9.6 thro thigh s32 | 8.6 thro thigh s32 | 8.2 thro thigh s32 | 13.6 thro thigh s26.5 | 0.7 | severe, end, surface, built |
| adductor-magnus/ischiocondylar | 9.9 surf thigh s13.3 | 13.0 thro thigh s15.5 | 4.8 surf thigh s12 | 6.0 surf thigh s15.3 | 7.89 | severe, mid-belly, surface, pack/settle/collide |
| latissimus-dorsi/latissimus-dorsi | 12.8 thro lumbar s0 | 12.6 thro lumbar s0 | 7.5 thro pelvis s0 | 8.0 thro pelvis s0 | 2.72 | severe, end, surface, built |
| tensor-fasciae-latae/tensor-fasciae-latae | 12.0 thro thigh s17.5 | 6.3 thro thigh s16.5 | 7.0 thro thigh s17 | 7.2 thro thigh s17 | 4.07 | severe, mid-belly, surface, pack/settle/collide |
| short-rotators/inferior-gemellus | 11.0 thro pelvis s5.5 | 7.6 thro pelvis s4.5 | 7.0 thro pelvis s4.5 | 10.9 thro pelvis s5.5 | 7.44 | severe, mid-belly, surface, built |
| erector-spinae/iliocostalis | 7.9 surf pelvis s0.3 | 8.4 thro pelvis s0.5 | 7.3 surf pelvis s0.3 | 8.3 thro pelvis s0.5 | 0.26 | severe, end, interior-only, built |
| short-rotators/superior-gemellus | 7.3 surf thigh s32 | 7.1 surf thigh s32 | 6.5 surf thigh s32 | 6.7 surf thigh s32 | 7.29 | severe, end, surface, built |
| semimembranosus/semimembranosus | 7.2 surf pelvis s0 | 7.2 surf pelvis s0 | 6.7 surf pelvis s0 | 7.0 surf pelvis s0 | 7.21 | severe, end, surface, built |
| pectoralis-major/pectoralis-major | 6.7 thro scap s0.5 | 6.7 thro scap s0.5 | 6.1 thro scap s0.5 | 6.4 thro scap s0.5 | 4.01 | severe, end, surface, built |
| teres-minor/teres-minor | 6.3 thro scap s7.5 | 5.8 thro scap s7.5 | 1.8 surf scap s0 | 1.9 surf scap s0 | 1.71 | severe, mid-belly, surface, built |
| deltoid/deltoid | 6.3 thro scap s0.5 | 6.1 thro scap s0.5 | 4.8 surf scap s0.7 | 5.9 thro scap s0.5 | 0.92 | severe, end, surface, built |
| short-rotators/obturator-internus | 6.2 thro pelvis s8.5 | 6.1 thro pelvis s16.5 | 5.7 thro pelvis s17.5 | 5.6 thro pelvis s17.5 | 3.15 | severe, mid-belly, surface, built |
| adductor-magnus/adductor | 6.1 thro thigh s23 | 5.5 thro thigh s23 | 5.9 thro thigh s23 | 5.6 thro thigh s23 | 4.47 | severe, mid-belly, surface, built |
| teres-major/teres-major | 6.1 thro scap s7 | 4.8 thro scap s6.5 | 4.1 thro scap s8.5 | 4.9 thro scap s8.5 | 1.24 | severe, mid-belly, surface, pack/settle/collide |
| iliopsoas/psoas | 5.9 thro lumbar s0.5 | 6.0 thro lumbar s0.5 | 5.4 thro lumbar s0.5 | 5.5 thro pelvis s26.5 | 0.04 | severe, end, interior-only, built |
| subscapularis/subscapularis | 4.7 thro torso s6.5 | 5.6 thro scap s11 | 4.2 thro torso s9.5 | 4.4 surf scap s0 | 4.52 | moderate, mid-belly, surface, built |
| erector-spinae/spinalis | 5.5 thro lumbar s3 | 5.1 thro lumbar s3.5 | 3.1 thro torso s29.5 | 3.4 thro torso s25.5 | 0.39 | severe, end, interior-only, built |
| semitendinosus/semitendinosus | 5.4 surf pelvis s0 | 5.4 surf pelvis s0 | 5.0 surf pelvis s0 | 5.3 surf pelvis s0 | 5.44 | severe, end, surface, built |
| piriformis/piriformis | 5.4 surf thigh s32 | 5.0 surf thigh s32 | 4.4 surf thigh s32 | 4.2 surf thigh s32 | 5.4 | severe, end, surface, built |
| gluteus-medius/gluteus-medius | 5.2 surf pelvis s0.7 | 5.3 thro pelvis s0.5 | 5.4 surf pelvis s0.7 | 5.1 surf pelvis s0.7 | 4.91 | severe, end, surface, built |
| serratus-anterior/inferior | 5.3 thro scap s31.5 | 5.0 inte scap s31.5 | 4.8 thro scap s31.5 | 4.9 thro scap s31.5 | 2.65 | severe, end, surface, built |
| levator-scapulae/levator-scapulae | 4.6 thro scap s29.5 | 5.0 thro scap s29.5 | 3.9 thro scap s30.5 | 3.5 thro scap s30.5 | 1.59 | moderate, end, surface, built |
| supraspinatus/supraspinatus | 4.9 surf upper s32 | 4.7 surf upper s32 | 4.4 surf upper s32 | 4.5 surf upper s32 | 4.93 | moderate, end, surface, built |
| erector-spinae/longissimus | 4.8 thro torso s20.5 | 4.8 thro torso s25 | 4.4 thro torso s18 | 4.5 thro torso s17.5 | 0.64 | moderate, mid-belly, surface, built |
| biceps-femoris/long-head | 4.7 surf pelvis s0 | 4.8 thro thigh s10.5 | 4.4 surf pelvis s0 | 4.6 surf pelvis s0 | 4.71 | moderate, end, surface, built |
| serratus-anterior/intermediate | 4.5 inte torso s25.5 | 4.4 thro torso s1.5 | 4.2 thro torso s1.5 | 4.4 thro torso s25 | 2.31 | moderate, mid-belly, surface, built |
| adductor-brevis/adductor-brevis | 4.1 thro pelvis s12 | 2.5 thro pelvis s8 | 2.6 thro pelvis s12.5 | 4.5 thro pelvis s9.5 | 0.08 | moderate, mid-belly, interior-only, pack/settle/collide |
| adductor-longus/adductor-longus | 4.1 thro pelvis s8 | 4.5 thro pelvis s9 | 3.9 thro pelvis s8 | 4.3 inte pelvis s7 | 0.05 | moderate, mid-belly, pass-through, pack/settle/collide |
| serratus-anterior/superior | 1.0 surf scap s32 | 1.0 surf scap s32 | 4.2 thro torso s3 | 1.1 surf scap s32 | 1.02 | minor, end, surface, built |
| vastus-intermedius/vastus-intermedius | 4.0 surf thigh s19.7 | 3.4 surf thigh s19.7 | 4.0 thro thigh s18.5 | 3.7 surf thigh s19.7 | 1.37 | moderate, mid-belly, surface, built |
| rhomboids/major | 3.2 thro torso s0.5 | 3.3 thro torso s0.5 | 2.9 thro torso s0 | 3.2 thro torso s0 | 0.8 | moderate, end, surface, built |
| infraspinatus/infraspinatus | 2.7 inte scap s9 | 2.7 inte scap s9 | 3.3 inte scap s9 | 2.7 inte scap s9 | 2.3 | moderate, mid-belly, surface, built |
| gluteus-minimus/gluteus-minimus | 2.8 surf thigh s32 | 2.6 surf thigh s32 | 2.3 surf thigh s32 | 2.3 surf thigh s32 | 2.76 | moderate, end, surface, built |
| gracilis/gracilis | 2.6 thro shin s28.5 | 2.7 thro shin s28.5 | 2.4 thro shin s28.5 | 2.5 thro shin s28.5 | 0.31 | moderate, mid-belly, interior-only, built |
| triceps-brachii/lateral-head | 2.6 surf upper s0 | 2.6 surf upper s0 | 2.5 surf upper s0 | 2.5 surf upper s0 | 2.64 | moderate, end, surface, built |
| subclavius/subclavius | 2.0 surf torso s0 | 1.9 surf torso s0 | 2.1 surf torso s0 | 2.4 surf scap s0 | 2.03 | moderate, end, surface, built |
| triceps-brachii/medial-head | 2.1 surf upper s24 | 2.1 surf upper s25 | 2.0 surf upper s25 | 2.0 surf upper s25 | 2.12 | moderate, mid-belly, surface, built |
| short-rotators/quadratus-femoris | 2.1 surf pelvis s0 | 2.1 surf pelvis s0 | 1.9 surf pelvis s0 | 2.0 surf pelvis s0 | 2.06 | moderate, end, surface, built |
| biceps-brachii/short-head | pass | 0.6 thro upper s3.5 | 2.0 surf upper s23 | 0.6 thro upper s3.5 | ≤0.5 | — |
| sartorius/sartorius | 1.8 thro thigh s27.5 | 1.3 thro thigh s27.5 | 1.5 thro thigh s27.5 | 1.9 thro thigh s27.5 | 0.71 | minor, mid-belly, surface, built |
| rhomboids/minor | 1.8 thro torso s0 | 1.6 thro torso s0 | 1.9 thro torso s0 | 1.9 thro torso s0 | 0.5 | minor, end, interior-only, built |
| biceps-brachii/long-head | 1.9 surf fore s32 | 1.9 surf fore s32 | 1.7 surf fore s32 | 1.8 surf fore s32 | 1.88 | minor, end, surface, built |
| vastus-lateralis/vastus-lateralis | 1.6 thro thigh s5.5 | pass | pass | pass | 0 | minor, mid-belly, pass-through, built |
| triceps-brachii/long-head | 1.4 thro upper s25.5 | 0.8 thro upper s25.5 | 0.9 thro upper s25.5 | 0.8 thro upper s25.5 | 0 | minor, mid-belly, interior-only, pack/settle/collide |
| biceps-femoris/short-head | pass | pass | 1.3 thro thigh s3.5 | pass | ≤0.5 | — |
| multifidus/lumbar | 1.2 thro lumbar s0 | 1.2 thro lumbar s0 | 1.3 thro lumbar s0 | 1.2 thro lumbar s0.5 | 0.9 | minor, end, surface, built |
| quadratus-lumborum/quadratus-lumborum | 1.2 thro lumbar s25 | 1.1 thro lumbar s25 | 0.9 thro lumbar s25 | 0.9 thro lumbar s25 | 0.03 | minor, mid-belly, interior-only, built |
| pectoralis-minor/pectoralis-minor | 1.1 surf scap s32 | 1.1 surf scap s32 | 1.2 surf scap s32 | 1.1 surf scap s32 | 1.1 | minor, end, surface, built |
| anconeus/anconeus | 0.6 surf fore s9 | pass | pass | pass | 0.64 | minor, mid-belly, surface, built |
| pectineus/pectineus | 0.5 surf pelvis s0 | 0.6 thro pelvis s0.5 | 0.6 thro pelvis s0.5 | 0.6 thro pelvis s0.5 | 0.54 | minor, end, surface, built |
| brachialis/brachialis | pass | pass | pass | pass | ≤0.5 | — |
| coracobrachialis/coracobrachialis | pass | pass | pass | pass | ≤0.5 | — |
| vastus-medialis/longus | pass | pass | pass | pass | ≤0.5 | — |
| vastus-medialis/obliquus | pass | pass | pass | pass | ≤0.5 | — |
| rectus-femoris/rectus-femoris | pass | pass | pass | pass | ≤0.5 | — |

### 0.39 §4: perturbation testing

**Protocol** ([sixth-pass/tools/perturb.mjs](sixth-pass/tools/perturb.mjs); summary [perturbation-summary.txt](sixth-pass/perturbation-summary.txt); every run [perturbation.json](sixth-pass/perturbation.json)):
- **Seeds:** 1–8, recorded in each run, plus seed 0, the unperturbed control. The control reproduces the deterministic pipeline exactly: ref gives 67,065 crossing pairs, the same as the fold run.
- **Draws:** one mulberry32 stream per seed, in a fixed order that does not depend on the variant. **A seed perturbs the baseline and the candidate identically.**
- **Solver inputs:**
  - collide gap × (1 + U(−0.10, 0.10)), i.e. 0.54–0.66 mm;
  - collide rounds 16 + U{−2…+2}.
- **Initial geometry:**
  - each field as first built: every free node's mid-surface is moved by N(0, σ = 0.2 mm) per axis, scaled by (1 − hold), so attachment pins stay exact;
  - normals are then refitted and the volume remeasured.
  - σ and the ranges are authored. They are below the drawn bones' own resolution and are meant as a "should not matter" disturbance.
- **Pipeline:** `fieldsInOrder` stage for stage (pack, settle, lay, collide).
- **Measures:** taken with the repo's own validators, whichever variant built the meshes.
- **Kept as they were:** the deterministic tests are unchanged.

**Baseline (current tree), seeds 1–8, median / p90 / worst, and the control (seed 0):**

| Measure | ref | male | female | varied |
|---|---|---|---|---|
| Overlap pairs | 41 / 56 / 63 (ctl 47) | 37 / 45 / 50 (43) | 36 / 41 / 41 (51) | 47 / 49 / 59 (42) |
| Overlap worst, mm | 5.7 / 7.4 / 8.1 (7.1) | 5.4 / 7.5 / **12.9** (5.3) | 6.1 / 6.2 / 6.9 (5.7) | 5.6 / 6.3 / 6.5 (5.3) |
| Bone, face check, count | 42 / 42 / 43 (41) | 40 / 40 / 40 (39) | 38 / 38 / 39 (39) | 41 / 42 / 42 (40) |
| Bone, strict count (worst mm) | 50 / 51 / 51 (19.3) | 49 / 49 / 49 (20.8) | 50 / 50 / 50 (18.8) | 49 / 50 / 50 (21.2) |
| Volume, worst error % | 2.0 / 2.2 / **7.0** (1.0) | 1.3 / 2.1 / 2.3 (1.3) | 1.2 / 1.7 / 1.9 (2.8) | 1.5 / 2.5 / **11.0** (1.6) |
| Self-crossing pairs | 87k / 92k / 95k (67k) | 91k / 96k / 96k (80k) | 89k / 94k / 94k (62k) | 82k / 89k / 95k (75k) |
| Fold-free muscles | 0 in every run | 0 | 0 | 0 |
| Continuity fails (muscles) | 53 / 54 / 54 (53) | 53 / 53 / 54 (55) | 53 / 54 / 54 (52) | 54 / 54 / 54 (55) |
| Attachment reach > 1 mm | 0 in every run | 0 | 0 | 0 |
| Build CPU s, 7 runs in parallel | 22.6 / 23.3 / 24.4 | 24.9 / 25.8 / 26.1 | 25.0 / 25.8 / 26.2 | 25.5 / 26.4 / 26.6 |

**The baseline is sensitive.** A 0.2 mm disturbance:
- **raises self-crossing pairs by 9–43 %** (median). Every control sits below its own perturbed range except varied.
- **moves the overlap count by up to ±16 pairs.**
- **makes the volume test fail in 2 of 32 runs:** adductor magnus, ischiocondylar part, at 0.930 (ref, seed 8) and 0.890 (varied, seed 7). A rerun of both seeds gave identical numbers.
  - Cause: when no collide round holds every volume within 2.5 %, collide keeps the least-overlap round regardless (collide.ts, "or among all rounds if none did").
  - **This is a defect in the current solver.** The deterministic tests do not see it because the unperturbed run happens to hold.
- **The strict bone count moves by at most ±1.** Its worst is stable: trapezius at its occipital origin.

**The deterministic numbers are therefore optimistic, and a single run cannot judge a candidate.** From now on I propose to judge on the p90 and worst of these seeds, not on the control.

**Candidate: planar sections (§0.37), same seeds.**
- **Crash:** unperturbed (seed 0) it crashes on all 4 bodies; half thickness reaches metres on straight rungs.
- **Seeds 1–8, median against the baseline median:**

  | Measure | Candidate | Baseline |
  |---|---|---|
  | overlap pairs | 79–101 | 36–47 |
  | worst volume error | 55–87 % | 1.2–2.0 % |
  | muscles failing volume | 3–7 | 0 |
  | strict bone count | 53–54 | 49–50 |
  | self-crossing pairs | 90–103k | 82–91k |
  | continuity fails | 54–56 | 53–54 |

- **Attachment reach:** up to 9.1 mm in some runs (baseline 0).
- **CPU:** +15–30 %.
- **Rejected: unstable and materially worse on every measure.**

### 0.40 Metrics of the tree as it stands (deterministic, after the revert)

| Body | Volume fails (3 %) | Worst volume error | Overlap pairs (worst mm) | Bone: face / strict | Attachment reach > 1 mm | Continuity fails* | Fold-free | Build CPU s |
|---|---|---|---|---|---|---|---|---|
| ref | 0 | 0.96 % | 47 (7.1) | 41 / 50 | 0 | 53 | 0/57 | 14.8 (alone) |
| male | 0 | 1.32 % | 43 (5.3) | 39 / 49 | 0 | 55 | 0/57 | — |
| female | 0 | 2.78 % | 51 (5.7) | 39 / 50 | 0 | 52 | 0/57 | — |
| varied | 0 | 1.60 % | 42 (5.3) | 40 / 49 | 0 | 55 | 0/57 | — |

\* Continuity uses the gate-metrics criterion: any pinch, an area jump > 25 % or a bend > 30° between rings.

**Columns and runtime:**
- "Bone: face" counts muscles > 0.5 mm on the vertex check, which includes faces at the restored enthesis exceptions.
- **Build CPU:** 14.8 s on ref when run alone; 22–27 s per body with 7 builds in parallel.
- **Check CPU per body:** strict bone check 4.2–4.8 s; fold check about 0.8 s.

### 0.41 Tests

`npx tsc -p .` builds clean. `node --test "test/*.test.mjs"`: **966 tests, 918 pass, 46 fail, 2 todo** (before this pass: 958 / 914 / 42 / 2).
- The 8 new tests are the §3 tests. The 4 checker tests pass. The 4 strict body tests fail on the baseline, as reported in §0.38.
- The other 42 failures are exactly the same tests as before, compared by name: folds (20), face-check bone and enthesis tests, overlap, continuity, VL/GMed thickness, F15 and F23.
- No test was weakened, skipped or turned into a TODO.

### 0.42 Outstanding defects and blockers

| # | Defect | Severity | Status |
|---|---|---|---|
| B1 | **Every muscle folds on every body** (57/57 × 4). The root cause is rung construction (§0.37 causes 1–2), multiplied by pack, settle and collide (2.4–3.1×). | Blocker | Open. A field-construction rebuild is needed (§0.37). |
| B2 | **49–50 muscles per body cross bone** on the strict check. 15–22 are severe (> 5 mm): trapezius at the occiput 18–19 mm, iliacus 14–17 mm, gluteus maximus right through the femur 8–14 mm, TFL 6–12 mm. 42–44 are present as built. | Blocker | Open. Same origin as B1 (construction). The ends need the enthesis treatment designed, not excused. |
| B3 | **Collide can keep a round that breaks volume** (2 of 32 perturbed runs; adductor magnus ischiocondylar at 0.89–0.93). | Blocker for any solver change | Open. Not fixed: it is a solver change and you asked that collide work wait until folds are fixed. |
| B4 | **Results are chaotic under 0.2 mm disturbances** (self-crossings +9–43 %, overlap ±16 pairs). | Major | Measured. Proposal: judge on the seeded distribution. |
| B5 | Overlap rose with the revert: 42–51 pairs per body, worst 7.1 mm. | Major | Accepted by §1. Expected to change with B1. |
| B6 | Continuity fails on 52–55 muscles per body (gate-metrics criterion). | Major | Open. Tied to B1 (rung turns and pinches). |
| F15 | Rajagopal-derived numbers must not be redistributed. | Release blocker | Unchanged. The block and its tests are kept. Nothing was pushed. |
| F23 | The release archive must carry `assets/` and `NOTICE.md`. | Release blocker | Unchanged. The packaging test is kept. |

### 0.43 Decisions for you

1. **Field construction rebuild (B1, B2).** May I start rebuilding how a field's rungs are made? That covers monotone arc-length pairing of the attachment curves, minimum width, a parameterisation for sheet muscles whose fibres run along the attachment line, and paths added where needed. Packing, settling and collide would then be made to preserve section validity. It would be done in a scratch copy and judged on all 4 bodies by the strict fold and bone checks and the seeded distribution, and it touches only `src/anatomy/muscle/`.
2. **Judging rule.** Should candidates be judged on the p90 and worst over seeds 1–8 (§0.39), with the control reported but not decisive? And are σ = 0.2 mm and gap ±10 % the disturbance you want?
3. **Collide volume fallback (B3).** Fix it now as a correctness defect (never keep a round that breaks the volume test), or wait for B1 as instructed for collide work?
4. **Ends (B2).** About half of the strict bone failures are at attachment ends. Should the end treatment be part of the rebuild in item 1? I propose it should, and no exception would be added.

## 0‴. Fifth pass: "Gate reviewer decisions and next instructions" (2026-11-17)

### 0.27 Result in brief

| Item | Outcome | Merged |
|---|---|---|
| §1 crescent thigh layout | Two prototypes (v1, v2) built in a scratch copy and tested on all 4 bodies. Both add folds to VI and VL on every body, and v2 also makes VL thicker and adds bone contact. **Both rejected.** | No. The current packing is kept. |
| §2 exact-volume collide | Volume held to ≤ 1e-4 relative error. With folds as a hard constraint (CDX) the solver freezes. Without it (CDXN) it converges, but overlap rises on 3 of 4 bodies. **Both rejected.** | No. Collide is unchanged. |
| §3 volume targets | Unchanged. No new source was investigated this pass. | n/a |
| §4 adductor brevis and iliacus regressions | **Cause found:** the collision response, not the attachment moves or packing. Thirteen fixes were tried. None clears both regressions on all 4 bodies without another regression. | No. **Decision 3 remains NOT validated.** |
| §5 report | This section. Fold data per muscle and section are in [fifth-pass/](fifth-pass/). | n/a |

**What this means:**
- The gate does not pass.
- Every muscle mesh still self-intersects on every body (§0.32).
- No candidate improves the relevant metrics without regressing a passing one.
- F15 and F23 remain release blockers.

**Method:**
- Every prototype ran in its own scratch copy of the tree. The repository's `src/` and `test/` were not edited in this pass.
- The baseline is the current working tree, called base4 below.
- "Pairs" is the number of muscle pairs overlapping by more than the overlap test's limit; "worst" is the deepest such overlap.
- "Bone" is the number of muscles with any face more than 0.5 mm in bone. The count includes the long-standing exceptions; the named regressions are the ones that matter.
- CPU time is per body, for a full build of the body (`process.cpuUsage`).
- A repeat run of the baseline gave identical numbers, so the runs are deterministic.

### 0.28 Baseline (base4, the current working tree)

| Body | Pairs (worst mm) | Bone | Volume fails | Folds: self-crossing pairs / crossed / inverted sections / twist > 45° muscles / backward sections | CPU s |
|---|---|---|---|---|---|
| ref | 37 (7.3) | 39 | 0 | 84,649 / 712 / 1 / 31 / 317 | 20.7 |
| male | 39 (4.8) | 37 | 0 | 80,373 / 705 / 2 / 33 / 296 | 20.6 |
| female | 40 (5.2) | 34 | 0 | 70,191 / 703 / 5 / 32 / 297 | 20.3 |
| varied | 40 (4.8) | 37 | 0 | 72,890 / 706 / 5 / 31 / 299 | 20.4 |

**The two §4 regressions in base4:**
- Adductor brevis enters bone on every body: ref 1.4 mm, male 2.2, female 1.6, varied (in the bone total).
- Iliacus enters bone on varied by 2.3 mm.

### 0.29 §4: the adductor brevis and iliacus regressions

**Cause: the collision response.** I took each stage separately, comparing base4 with wt-pre3 (base4 with the 16 Decision 3 moves reverted):

- **Adductor brevis** is clear of bone after packing on all 4 bodies, in both trees. It enters bone only during collide. Its own attachment records did not change; the 16 moves change its neighbours, so collide pushes it along a different path.
- **Iliacus (varied)** has unchanged records. Five neighbours moved: D-46 gluteus medius, D-53 gluteus minimus, D-57 piriformis, D-59 obturator internus and D-61 gemellus. Their new positions change the pushes iliacus receives in collide.
  - Its deepest mid-surface point is 1.5 mm in bone after packing in both trees.
  - After collide it is 0 mm in pre3, but 4.9 mm in base4.
  - In base4, node j5 s18 has its whole thickness inside the ilium.
- **The attachment moves are not themselves wrong.** All 16 points still lie 0.08–1.26 mm outside the bone (§0.21). Nothing was moved back, no exception was added and no Phase 2 landmark was touched.

**Fixes tried** (all in scratch wt-fix; none merged):

| Variant | What it does | Result | Verdict |
|---|---|---|---|
| A, B, AB | Settle fully after each round and/or after the kept round is restored | Regressions shrink but stay on at least one body | Rejected |
| C, C2 | Settle fully and push held nodes clear after the final thinning | Same as above | Rejected |
| CD, CD2, CD3 | C, plus each interior node keeps the longest bone-free stretch along its normal | **Best overall.** Clears adductor brevis on all 4 bodies, and iliacus on ref, male and female. Varied iliacus 2.3 → 0.7 mm, still failing. Male gains a new overlap (obturator internus × adductor brevis, 1.3 mm), and adductor brevis × adductor longus goes 3.1 → 3.8 mm. CPU about 19–20 s. | Not merged: one failure and one regression remain |
| CDE | CD, plus lift nodes that pass right through bone | Clears both regressions. But pairs rise (ref 41, male 41, varied 46) and two volume tests fail (male teres minor 1.041, varied iliacus 1.042). | Rejected |
| CDG | CD, but nodes through bone keep only the superficial clear stretch | Same as CD3, except male iliacus is no longer cleared. The varied node is wholly in bone, so it has no clear stretch to keep. | Rejected |
| CDH | Lift embedded nodes superficially until clear | Varied iliacus 0 mm. But pairs rise to 46 and iliacus overlaps piriformis 4.8 mm, superior gemellus 3.8, obturator internus 2.7 and gluteus maximus 2.6. | Rejected |
| CDHI | Lift embedded nodes deep | Varied pairs 44 (gluteus maximus × iliacus 4.5 mm, piriformis 4.4). Female obturator internus bone 1.6 → 2.7 mm and 42 pairs. Male pairs 41. | Rejected |
| CDJ | Refuse any step that takes a node's mid-surface into bone | Clears both regressions on all 4 bodies. But ref goes to 43 pairs (worst 6.8 mm) with 1 volume failure, and male goes to 40 pairs (worst 5.6 mm). Female 32 (5.0) and varied 37 (4.3) improve. CPU about 28 s. | Not merged: regresses ref and male |

**Why lifting fails on varied iliacus:** the embedded node lies across the ilium, so either lift direction pushes the muscle into the gluteal muscles.

**Resolution: not achieved.** The two closest candidates are:
- **CD3:** one remaining failure, varied iliacus at 0.7 mm, plus a new male overlap.
- **CDJ:** clears both regressions, but adds overlap on ref and male.

Under your rule neither may merge. **Decision 3 is not validated.**

**Folds of the two closest candidates** (totals as in §0.28):

| Body | CD3 | CDJ |
|---|---|---|
| ref | 84,913 / 712 / 2 / 31 / 317 | 79,133 / 694 / 5 / 31 / 314 |
| male | 79,818 / 706 / 3 / 34 / 299 | 86,524 / 707 / 5 / 34 / 305 |
| female | 69,901 / 703 / 4 / 32 / 297 | 79,861 / 705 / 4 / 33 / 300 |
| varied | 72,455 / 706 / 5 / 31 / 299 | 82,373 / 718 / 5 / 31 / 298 |

- **CD3** is neutral on folds. It adds one inverted section each on ref and male.
- **CDJ** adds inverted sections on ref (1 → 5) and male (2 → 5). Adductor brevis self-crossings rise on every body: ref 4,636 → 5,438, male 4,409 → 5,343, female 3,655 → 4,086, varied 3,774 → 4,802. Varied iliacus gains inverted section 23.

### 0.30 §1: crescent thigh layout (scratch wt-cres)

**What was built:**
- VI is packed deep against the femur; VL wraps over it as a crescent.
- In each section, 720 rays are cast from the bone centre, and the combined VI + VL depth along each ray is split between them.
  - VL's share rises smoothly across the arc. Its ramp width is the authored value `BAND` = 0.2.
  - Edges taper but keep a least depth `EDGE` of 3 mm (authored), so there is no wedge and no zero-thickness edge.
- Areas match each muscle's packed cell exactly: the split point is found by bisection.
- **v1:** orients each arc by matching end points.
- **v2:** orients each arc along the section, takes its normals from the arc tangent, and blends toward the chord layout where either muscle's area is under 12–30 %.

**Results against base4:**

| Body | Pairs (worst) base4 → v1 → v2 | New bone contact | VI self-crossings, base4 → v2 | VI twist, base4 → v2 | VL self-crossings, base4 → v2 |
|---|---|---|---|---|---|
| ref | 37 (7.3) → 34 (5.7) → 50 (8.6) | v1: none. v2: semimembranosus 0.6 → 1.9 mm | 608 → 2,046 | 44° → 124° | 127 → 614 |
| male | 39 (4.8) → 41 (5.7) → 40 (7.2) | v1: adductor brevis 2.2 → 3.2 mm | 654 → 2,177 | 50° → 158° | 94 → 381 |
| female | 40 (5.2) → 35 (6.0) → 42 (6.0) | v1: adductor magnus (ischiocondylar) 1.4 → 4.1 mm | 534 → 1,642 | 47° → 145° | 96 → 609 |
| varied | 40 (4.8) → 39 (5.5) → 42 (6.4) | v2: iliacus 2.3 → 2.6 mm | 718 → 2,050 | 49° → 165° | 122 → 434 |

**Where the new folds are (v2, crossed sections):**
- VI crosses itself at ref sections 3–24 (21 sections, from 11), male 7–26, female 6–24 and varied 5–26.
- VL crosses itself at ref sections 4, 6, 7, 10, 11, 13, 16, 18–20, 24 and 25 (12, from 4); male 10 sections, female 9 and varied 9.
- The full lists are in [fifth-pass/fold-changes-vs-baseline.txt](fifth-pass/fold-changes-vs-baseline.txt).

**v1 folds on ref:**
- VI self-crossings 608 → 1,909, with 3 inverted sections (7, 9, 10) where there were none, and twist 44° → 126°.
- VL self-crossings 127 → 743.
- Inverted sections over all muscles 1 → 7.
- v1's fold numbers for the other bodies are not reported: that tree was rebuilt during the run, so they are unreliable.

**VL thickness at the ultrasound site got worse (v2):**

| Body | Thickness, mm | Width, mm |
|---|---|---|
| ref | 50.2 → 63.4 | 92 → 119 |
| male | 49.6 → 62.4 | |
| female | 43.9 → 55.6 | |
| varied | 45.3 → 56.6 | |

- The profile is lopsided, with a 3.3–3.4 mm edge on one side.
- The layout spreads VL around the arc, but collide then squeezes it back into a thick band.

**CPU:** v2 took about 28 s per body, against 20.5 s for base4.

**Verdict:**
- v1 reduces overlap on ref and female, but adds folds and new bone contact. Under your rule, "a reduction in overlap does not compensate for new folds."
- v2 is worse on overlap, folds, bone and thickness.
- **Both are rejected and the current packing is retained.**

**Why it folds:** the arc's position jumps from section to section. Where VI's share of the arc changes quickly along the thigh, neighbouring rings turn against each other (twist up to 165°), and the loft between them crosses itself.

**What would need to be true for a crescent to work:** the arc split would have to be solved along the whole muscle at once, smooth from section to section, not one section at a time. That is a larger change. I have not started it.

### 0.31 §2: exact-volume collision step (scratch wt-vol)

**What was built:**
- `exactVolume` rescales each muscle's free thicknesses until its volume error is at most 1e-4 (relative), in up to 16 iterations.
  - A node whose face would come within 0.3 mm of bone is reverted and fixed.
  - It runs before collide, inside every step (volume, settle, volume) and at the end.
- A kept round must have every volume within 1e-3.
- The old 0.9–1.1 clamp does not apply.
- No threshold anywhere was changed.

**CDX: fold prevention as a hard constraint.**
- A step is accepted only if that muscle's self-crossing count does not rise. Otherwise a half step is tried, and if that also fails the step is refused.

| Body | Pairs (worst mm) | Volume error | CPU s |
|---|---|---|---|
| all 4 | 103–114 (13.8–16.6) | ≤ 1e-4 (final 8–10e-5) | about 79 |

- **Convergence:** none. On ref, about 55 of 57 muscles are refused in every round. Overlap stays at 16.55 from round 0 to round 16, while self-crossings fall only 35,876 → 35,794.
- **Cause:** I measured each operation alone on ref (one side, 35,876 self-crossing pairs as packed):

| Operation alone | Self-crossing pairs |
|---|---|
| refit | 35,876 |
| settle | 36,077 |
| exactVolume | 35,945 |
| old clamped rescale | 35,949 |

  - Almost any thickness change adds crossings on a mesh that already crosses itself.
  - So "no new folds" cannot be met as a step-by-step constraint until packing produces meshes that are fold-free to begin with.
- **Rejected.**

**CDXN: exact volume, with no fold constraint.**
- **Convergence (ref):** overlap 16.55 → 12.0 → 10.8 → … → 5.2 at round 15, then 5.96 at round 16. Round 15 is kept.

| Body | Pairs (worst mm) | Self-crossing pairs, base4 → CDXN | Other |
|---|---|---|---|
| ref | 38 (5.2) | 84,649 → 83,984 | Bone 35 |
| male | **54** (6.8) | 80,373 → 63,773 | |
| female | **48** (6.4) | 70,191 → 79,730 | |
| varied | **42** (6.1) | 72,890 → 81,950 | Iliacus bone 1.5 mm |

- Volume error is below 1e-4 on every muscle and body. CPU is about 37 s per body.
- **Folds:**
  - Ref inverted sections rise 1 → 3, with adductor brevis gaining section 23; male rises 2 → 3.
  - Varied adductor brevis twist rises 51° → 155°.
  - Female VL self-crossings rise 96 → 278.
- **Rejected:** overlap regresses on male, female and varied, and folds rise on female and varied.

**Numerical stability:**
- Runs are deterministic: a repeat of base4 gave identical numbers.
- To test sensitivity, CDXNj adds a seeded 1 µm perturbation to every node before collide. On ref:
  - pairs 38 → 41, worst 5.2 → 5.1 mm;
  - iliacus bone 0 → 1.0 mm;
  - self-crossings 83,984 → 86,728.
- A micrometre change at the start moves the outcome by several overlap pairs and about 1 mm of bone contact. **The collide trajectory is chaotic**, and this is also true of the baseline's push-and-settle loop.
- So a single-run improvement of one or two pairs is not evidence on its own. Any future candidate should be judged over several perturbed runs.

**Failure cases:**
- CDX freezes. Over 16 rounds on ref it reverted 871 nodes and halved 881 steps.
- No NaN, divergence or non-termination occurred in any run.

### 0.32 Fold test results by muscle and section

- **Every muscle fails on every body (57/57).** No candidate changes that.
- The full per-muscle, per-section results are in [fifth-pass/](fifth-pass/):
  - [folds-by-muscle.json](fifth-pass/folds-by-muscle.json): base4, cres2, CD3, CDJ and CDXN, all 4 bodies, every muscle, with section lists.
  - [baseline-folds-{body}.txt](fifth-pass/baseline-folds-ref.txt): a readable table of the baseline.
  - [fold-changes-vs-baseline.txt](fifth-pass/fold-changes-vs-baseline.txt): every muscle whose result changed in each candidate.

**Baseline summary:**

| Body | Muscles with crossed sections | Inverted sections | Worst self-crossing muscles |
|---|---|---|---|
| ref | 53 | adductor magnus (adductor part) [4] | inferior gemellus 9,638, obturator internus 7,036, adductor magnus (ischiocondylar part) 5,319, TFL 4,661, adductor brevis 4,636 |
| male | 54 | obturator internus [13]; adductor magnus [5] | obturator internus 7,524, inferior gemellus 6,708, TFL 4,573, adductor brevis 4,409, iliacus 3,950 |
| female | 54 | obturator internus [11, 12, 14]; inferior gemellus [9]; TFL [16] | obturator internus 6,512, inferior gemellus 5,666, TFL 4,912, adductor brevis 3,655, adductor magnus (ischiocondylar part) 3,627 |
| varied | 53 | obturator internus [12]; iliacus [22]; adductor magnus [16]; TFL [20, 21] | obturator internus 6,339, TFL 5,504, inferior gemellus 4,869, iliacus 4,672, adductor brevis 3,774 |

- Twist above 45° affects 31–33 muscles per body.
- The fold check costs about 780–800 ms of CPU per body.

### 0.33 A gap in the bone check (found, not changed)

**The gap:**
- The bone test checks mesh faces only.
- A node whose mid-surface is inside bone while both faces are outside is not caught. That happens when the muscle is threaded through a thin bone.

**Measured on base4** (deepest mid-surface point in bone, with faces passing):

| Body | Muscle | Depth, mm |
|---|---|---|
| ref | gluteus maximus | 11.2 (8.9 as packed; 7.2 in pre3) |
| ref | teres major | 1.8 |
| ref | iliacus | 0.7 |
| varied | iliacus | 4.9 |
| varied | gluteus maximus | 0.7 |
| varied | psoas | 0.6 |

- I have not added a stricter test. Under your rules a test change needs your approval.
- **Proposal:** add a check that no muscle's mid-surface is more than 0.5 mm in bone. It would fail today on the cases above, including gluteus maximus, which predates Decision 3.

### 0.34 Runtime summary (CPU per body, full build)

| Build | CPU s |
|---|---|
| base4 | 20.3–20.7 |
| CD2 / CD3 | 17.3–20 |
| CDJ | about 28 |
| crescent v2 | about 28 |
| CDXN | about 37 |
| CDX | about 79 |
| Fold check alone | 0.78–0.80 |

### 0.35 Decisions for you

1. **Decision 3** cannot be validated with the collide we have. Which way should I go?
   - (a) Pursue CD3 further, which leaves one failure: varied iliacus at 0.7 mm.
   - (b) Pursue CDJ further, which clears both regressions but regresses overlap on ref and male.
   - (c) Revert the 16 moves to the pre3 state until packing is fold-free.

   Any of these needs your approval. I lean to (c), because the root problem is upstream in packing.
2. **Folds come first.** Both the exact-volume constraint and the crescent fail on meshes that already self-intersect. I propose the next pass targets fold-free packing itself: section lofting and smooth section-to-section correspondence. Collide and crescent work would wait until then. Do you approve?
3. **Should I add the mid-surface bone test** from §0.33? It would add new failures, including gluteus maximus on ref.
4. **Should collide candidates be judged over several perturbed runs** (§0.31), given that the trajectory is chaotic?
5. **Volume sources (§3):** none was investigated this pass. Should I spend time on open MRI sources next, or hold?

## 0″. Fourth pass: "Next Corrections and Decisions (Gate Review 0.17)" (2026-11-17)

### 0.18 Result in brief

| | Done | Merged into the working tree |
|---|---|---|
| Decision 1: fold regression test | Yes. 5 checks × 4 bodies, every muscle. Every one fails today, and each failure names the muscle, the body and the sections. | Yes: [validate/folds.ts](../../../../src/anatomy/validate/folds.ts) and 20 tests |
| Decision 2: VL / GMed thickness | Cause isolated (section width and sector allocation, then profile shape). One geometry experiment was run and rejected. Volume unchanged. | No geometry change |
| Decision 3: 16 attachment adjustments | Yes, in the Phase 3 muscle records only. All 16 points now lie 0.08–1.26 mm outside the bone on all 4 bodies. Their 16 enthesis exceptions were removed (76 → 60). | Yes |
| Decision 4: collide | Cause of the 35 → 47 / 43 → 51 rise traced round by round. Five variants were tried; none is better on every measure. | No change to collide |
| §6 packing | Not attempted this pass: Decision 2 shows the fix must be crescent sector allocation (§0.21). | No |

Decision 3 is the only geometry change. With it, overlap fell on every body (ref 47 → 37, male 43 → 39, female 51 → 40, varied 42 → 40). The fold test shows every muscle mesh still self-intersects. **The gate does not pass.**

### 0.19 Decision 1: the mesh-fold regression test

[src/anatomy/validate/folds.ts](../../../../src/anatomy/validate/folds.ts) (`foldsOf`, `selfIntersections`, `ringCrosses`). Tests in [test/muscle-foundation.test.mjs](../../../../test/muscle-foundation.test.mjs), "Decision 1: no muscle mesh folds, on any body". Each body has five tests, and each checks every muscle:

| Check | Rule (authored thresholds) |
|---|---|
| Self-intersection | No two non-adjacent triangles of one mesh cross. Grid broad phase, then exact Möller–Trumbore (eps 1e-6). |
| Folded section | No cross-section ring, projected square to the muscle's local axis, crosses itself. |
| Inverted section | No ring's signed area flips sign against the muscle's own winding. |
| Sudden twist | No ring turns more than 45° (`TWIST_LIMIT`) about the axis from its neighbour. |
| Invalid transition | No surface vertex steps backwards along the axis by more than 0.5 mm (`BACKWARD_LIMIT`) between consecutive sections. |

A failure message reads, for example, `adductor-longus/adductor-longus on reference bodyOf({}): 2463 crossing triangle pairs at sections 0,1,3,4,…`. There are no skips or todos. A packing that self-intersects cannot merge, because this test fails.

**Current state** (after collide; muscles affected out of 57):

| Body | Self-intersecting | Crossing pairs | Folded sections | Inverted | Twist > 45° | Backward |
|---|---|---|---|---|---|---|
| Reference | 57 | 84,649 | 53 | 1 | 31 | 38 |
| Male | 57 | 80,373 | 54 | 2 | 33 | 35 |
| Female | 57 | 70,191 | 54 | 3 | 32 | 33 |
| Varied | 57 | 72,890 | 53 | 4 | 31 | 33 |

The worst meshes are the short rotators (obturator internus 6.3k–7.5k pairs, inferior gemellus 4.9k–9.6k) and tensor fasciae latae.

Where the folds arise (reference, by stage):

| Stage | Crossing pairs |
|---|---|
| Raw packed sections | 6,595 |
| After pack | 7,598 |
| After settle | 7,795 |
| All 57 fields before collide | 41,267 |
| After collide | 67k–85k, depending on the kept round |

So the unpacked fields start folded (thin sheets with raw finite-difference normals), and collide adds 3–5k pairs every round (§0.22). The reference count rose from 67k to 85k this pass because collide now keeps round 14 rather than round 8, not because of the moved points.

### 0.20 Decision 3: the 16 attachment adjustments

All are in the Phase 3 muscle attachment records ([shoulder.ts](../../../../src/anatomy/reference/muscles/shoulder.ts), [chest.ts](../../../../src/anatomy/reference/muscles/chest.ts), [arm.ts](../../../../src/anatomy/reference/muscles/arm.ts), [hip.ts](../../../../src/anatomy/reference/muscles/hip.ts), [thigh.ts](../../../../src/anatomy/reference/muscles/thigh.ts)), each marked `/* D-xx */` in place. No landmark was moved.
- The full record (old and new values, justification, reference, offsets on 4 bodies) is in [decision3.json](decision3.json).
- **Justification, common to all 16:** Gray's places each attachment on the bone surface, and the record's text says so. The authored point lay 1.9–7.2 mm inside the drawn bone. The new point is the nearest position on the drawn surface of the same facet (decisionD.json `proposedLocal`).
- **Reference:** Standring (ed.), *Gray's Anatomy*, 42nd ed., 2020, by chapter: ch. 46 (shoulder, pectoral region, arm) and ch. 80 (gluteal region, thigh). These are the records' own citations.
- **Basis:** authored. The site is Gray's; the position on the simplified drawn bone is ours.

| Id | Attachment | Inside before (mm) | Outside after: ref / male / female / varied (mm) |
|---|---|---|---|
| D-03 | supraspinatus insertion, greater tubercle superior facet | 4.4–4.9 | 0.62 / 0.80 / 0.68 / 0.94 |
| D-09 | subscapularis origin near the inferior angle | 4.2–4.5 | 0.49 / 0.51 / 0.34 / 0.30 |
| D-12 | pectoralis major sternocostal origin, costal cartilage | 1.9–2.1 | 0.51 / 0.58 / 0.29 / 0.09 |
| D-13 | the same, next point | 3.7–4.0 | 0.47 / 0.47 / 0.35 / 0.35 |
| D-17 | subclavius origin, first rib–cartilage junction | 1.9–2.3 | 0.89 / 0.91 / 0.62 / 0.59 |
| D-21 | serratus anterior (intermediate), medial border at the spine root | 2.3 | 0.46 / 0.37 / 0.12 / 0.30 |
| D-22 | serratus anterior (inferior), inferior angle | 2.6–2.7 | 0.51 / 0.47 / 0.15 / 0.20 |
| D-23 | serratus anterior (inferior), medial border | 2.3–2.5 | 0.50 / 0.47 / 0.35 / 0.43 |
| D-41 | triceps lateral head origin, posterior humerus | 2.4–2.6 | 0.53 / 0.55 / 0.46 / 0.55 |
| D-42 | triceps medial head origin | 2.0–2.1 | 0.48 / 0.49 / 0.36 / 0.48 |
| D-46 | gluteus medius origin, outer ilium below the crest | 4.6–4.9 | 0.48 / 0.32 / 0.53 / 0.50 |
| D-53 | gluteus minimus insertion, anterior greater trochanter | 2.3–2.8 | 0.49 / 0.62 / 0.66 / 0.89 |
| D-57 | piriformis insertion, upper border of the greater trochanter | 4.1–5.4 | 0.08 / 0.48 / 0.66 / 1.26 |
| D-59 | obturator internus origin, inner pelvis | 2.9–3.1 | 0.54 / 0.48 / 0.57 / 0.55 |
| D-61 | inferior gemellus origin, upper ischial tuberosity | ~7 | 0.48 / 0.34 / 0.40 / 0.45 |
| D-75 | semimembranosus origin, lateral facet of the ischial tuberosity | 6.6–7.2 | 0.48 / 0.30 / 0.50 / 0.49 |

D-57 uses 90 % of the proposed move. At 100 % the point was 1.85 mm off the bone on the varied body; at 80 % it went 0.49 mm into the bone on the reference.

**The 16 enthesis exceptions for these points were removed** from [validate/entheses.ts](../../../../src/anatomy/validate/entheses.ts) (76 → 60). The test "each exception is needed" still passes, so the remaining 60 are all still needed. No cap or threshold changed.

**Effect.** I compared against a scratch copy of the same tree with only these 16 values reverted. Same code and same metrics; overlap pairs > 1 mm (worst), strict bone count, volume fails > 3 %, continuity fails:

| Body | Before | After |
|---|---|---|
| Reference | 47 (7.1) · 41 · 0 · 53 | **37** (7.3) · **39** · 0 · 54 |
| Male | 43 (5.3) · 39 · 0 · 55 | **39** (4.8) · **37** · 0 · 52 |
| Female | 51 (5.7) · 39 · 0 · 52 | **40** (5.2) · **34** · 0 · 52 |
| Varied | 42 (5.3) · 40 · 0 · 55 | **40** (4.8) · **37** · 0 · 54 |

- **Muscles that came out of the bone:**
  - semimembranosus 7.2 → 0.6 mm;
  - AM ischiocondylar 7.9 → 1.5;
  - piriformis 5.4 → 0.6;
  - gluteus medius 4.9 → 0.6;
  - supraspinatus 4.9 → 1.6;
  - subscapularis 4.5 → 1.9;
  - serratus anterior (inferior) and both triceps heads → 0.
- **Neighbour regression (reported, not fixed).** Adductor brevis now enters the bone by 1.4 mm (ref), 2.2 (male) and 1.6 (female), from 0. On varied, iliacus does the same: 0 → 2.3 mm. These muscles were not moved; the change comes from how collide settles their moved neighbours. Both are among the bone failures outside the exceptions below.
- **Bone failures outside the exceptions** (the Decision A test), before → after:
  - ref 6 → 7: rhomboids minor 0.5, obturator internus 1.2, iliacus 1.2, semimembranosus 0.6, anconeus 0.6, adductor brevis 1.4, trapezius 0.5;
  - male 5 → 5;
  - female 5 → 3;
  - varied 5 → 4.
- **Attachment accuracy:** all 277 attachment points are reached at 0.0 mm on all 4 bodies.
- **Volume:** no muscle is more than 3 % off its target on any body.
- **The female adductor magnus volume failure is gone** (it was 1 fail in §0.12; now 0).

**Not adjusted:**
- **D-73** (semitendinosus) and **D-15, D-26:** no new evidence. D-15 and D-26 are soft-tissue origins (external oblique aponeurosis, ligamentum nuchae), so a bone position would not be supported.
- **D-04, D-24, D-25** are deferred as instructed.
- **D-31, D-58, D-62** and the inion are unchanged.
- **Ischial tuberosity approx note:** it is Phase 2 landmark text in a committed file, so it is recorded here for a future Phase 2 update and not changed.

**Images** (female, the largest overlap change; same viewer, camera and pose): [decision3-sheets/](decision3-sheets/) (front, back, three-quarter). At whole-body scale the moves are a few millimetres and hardly visible. The tables above are the evidence.

### 0.21 Decision 2: why VL and GMed are too thick

All measurements are at the exact probe sites:
- **VL:** 50 % greater trochanter → lateral femoral epicondyle (Jacob 2022).
- **GMed:** 50 % iliac crest → greater trochanter, the SENIAM site (Lanza 2022).

The section is read at the field station nearest the site (2.5 mm and 0.9 mm off it).

| Reference body | VL | GMed |
|---|---|---|
| Section width (across the mid-surface) | 92 mm | 106 mm |
| Section area (Σ thickness × spacing) | 46.8 cm² | 40.5 cm² |
| Mean thickness (area ÷ width) | **50.8 mm** | 38.4 mm |
| Max thickness (centre) | 74.5 mm | 58.6 mm |
| Max ÷ mean (ellipse 1.27, flat 1.0) | 1.47 | 1.53 |
| Limit (mean + 2 SD, stature-scaled) | 29.9 mm | 41.9 mm |

The female body shows the same pattern: VL 84 mm wide, 36.3 cm², mean 43 mm, max/mean 1.51; GMed mean 35 mm, max/mean 1.52.

**Causes, in order:**
1. **VL, width:** even a perfectly flat VL section of the same area would be 51 mm thick, 1.7× the limit. With this area, the limit needs a width of at least 158 mm (flat) to 200 mm (elliptical).
   - Measured around the femur at the site, VL occupies only a **92° sector lateral to the femur and fills it radially from the bone out to 73 mm**.
   - Vastus intermedius lies *anterior* (an 84° sector), not between VL and the femur.
   - Gray's (42nd ed., ch. 80, thigh) describes vastus intermedius lying deep to vastus lateralis, with VL wrapping it laterally and anterolaterally.
   - The packing gives each muscle a radial sector instead of layered crescents. This is a packing defect (§6), not a volume error.
2. **Edges and centre:** the mesh puts each section's edge vertices on the mid-surface (thickness 0 at both edges), so the profile is a lens, not the flat, tapered section ultrasound shows. This is what decides GMed: its mean (38 mm) is already under its limit, and only the peak fails.
3. Gluteus maximus also crosses the VL site in the model (14 cm² at mid-thigh). That is noted, not yet explained.

**Experiment: profile flattening, rejected.** Each station's area was kept, with super-ellipse exponents k = 2, 4, 8 (ref):

| k | VL thickness | VL bone / overlap pairs | GMed thickness | GMed bone / overlap pairs |
|---|---|---|---|---|
| current | 50.2 | 0 / 1 | 44.6 | 0.6 / 0 |
| 4 | 57.3 | 1.9 / 5 | 42.7 | 0.7 / 0 |
| 8 | 56.0 | 2.1 / 5 | 41.7 (passes) | 1.8 / 2 |

On the reference body, flattening fixes GMed only at k = 8, and it costs bone and overlap. VL gets worse, because width is its problem. Not merged.

**Methodological differences** (why the comparison is approximate even once geometry is right):
- **Posture:** Jacob is supine with the knee extended, Lanza side-lying; the model is in bind pose, unloaded.
- **Method:** B-mode measures aponeurosis to aponeurosis with probe pressure. The model reports 2 × half normal to its mid-surface at the nearest node, and a ray probe.
- **Population:** Jacob is UK adults aged 18–29 (n = 32 men, 41 women); Lanza is 15 women and 5 men in the USA. The model's volume belongs to a 1.70 m, 75 kg generic man.
- **Location:** the station is within 2.5 mm of the site; the probe direction is lateral (horizontal).
- **Stature scaling** of the limit stays labelled as an authored engineering approximation (thickness.ts).

**Volume was not changed.** VL volume (979 cm³ on ref) comes from Rajagopal force ÷ 60 N/cm² × optimal fibre length, scaled by stature³. An independent check needs open MRI data:
- Handsfield et al. 2014 (J Biomech 47:631, doi:10.1016/j.jbiomech.2013.12.002; young adults) has no open full text.
- The abstracts of Lixandrão 2014 (JSCR, VL CSA; mixed age 24–72) and Homma 2019 (Surg Radiol Anat, GMed CSA) contain no numbers.

So there is no independent evidence yet, and the volume stays.

### 0.22 Decision 4: why overlap rose (35 → 47 ref, 43 → 51 female)

The per-round trace, current tree. Each round shows overlap pairs, worst depth (mm), whether every volume holds within 2.5 % (✓ or ✗), and crossing pairs:

| Round | Ref | Female |
|---|---|---|
| 0 | 110 · 16.8 · ✗ · 36k | 101 · 14.9 · ✗ · 38k |
| 4 | 84 · 10.5 · ✓ · 56k | 62 · 7.9 · ✗ · 55k |
| 6 | 64 · 7.4 · ✗ · 63k | 50 · 7.5 · ✓ · 62k |
| 9 | 49 · 7.3 · ✗ · 75k | **40 · 5.2 · ✓ · 70k (kept)** |
| 13 | 43 · 6.4 · ✗ · 83k | 33 · 5.0 · ✗ · 79k |
| 14 | **37 · 7.3 · ✓ · 85k (kept)** | 36 · 6.3 · ✓ · 79k |
| 15 | 39 · 7.7 · ✗ · 86k | 35 · 5.4 · ✓ · 81k |
| 16 | 36 · 4.8 · ✗ · 89k | 39 · 6.8 · ✗ · 83k |

**Cause:**
1. Collide keeps the round with the least *worst depth* among the rounds where *every* volume holds.
2. Each round rescales volume, clamped to 0.9–1.1, then settles. That makes a few muscles oscillate in and out of tolerance: AM ischiocondylar, inferior gemellus, obturator internus, adductor brevis.
3. So the later rounds, with fewer pairs, are excluded.

Before Decision 3, ref held only up to round 8 (47 pairs). The earlier 35 came from a selection that did not require volume.

**Variants tried** (ref, final, every volume within tolerance unless stated):

| Variant | Pairs (worst) | Bone strict | Crossing pairs | Verdict |
|---|---|---|---|---|
| Current | 47 (7.1) | 41 | 67k | — |
| Unfold after collide (3 normal passes) | 84 (13.0), 9 volume fails | 51 | 30k | Worse overlap |
| Unfold every round | 91, 36 volume fails | — | 28k | Rejected |
| Pre-unfold once | 45 (6.1) | 41 | 70k | Collide refolds |
| Plain smoothing, 2 / 4 passes, + pre | 68 (12.3) / 66 (12.1) | 42 / 44 | 45k / 40k | Worse overlap |
| Fold guard (per-muscle step halving if folds grow) | 95 (15.9) | 43 | 41k | Worse overlap |
| Fold guard + pre-unfold | 93 (17.9) | 41 | 24.6k | Worse overlap |

**No variant is better on every measure.** Fewer folds always costs overlap, because the folds are where collide hides depth.

A lexicographic selection would pick female round 15 (35 pairs) over round 9 (40), but it worsens the worst depth (5.4 against 5.2 mm) and adds 11k crossing pairs. So collide is unchanged.

A real constrained optimisation needs exact volume restoration (no clamp) and a fold term in each step, not in the round choice. That is a design change I propose rather than make (§0.26).

### 0.23 Validation, all four bodies (current working tree)

| Body | Overlap pairs (worst) | Bone strict | Bone outside exceptions | Folds (crossing pairs) | Continuity fails | Volume > 3 % | VL / GMed thickness (limit) | Attachments max (mm) | CPU (s) |
|---|---|---|---|---|---|---|---|---|---|
| Reference | 37 (7.3) | 39 | 7 | 84,649 | 54 | 0 | 50.2 (29.9) / 44.6 (41.9) | 0.0 | 16.9 |
| Male | 39 (4.8) | 37 | 5 | 80,373 | 52 | 0 | 49.6 (29.5) / 44.4 (41.4) | 0.0 | 17.1 |
| Female | 40 (5.2) | 34 | 3 | 70,191 | 52 | 0 | 43.9 (23.9) / 41.0 (38.4) | 0.0 | 16.6 |
| Varied | 40 (4.8) | 37 | 4 | 72,890 | 54 | 0 | 45.3 (25.2) / 43.4 (40.5) | 0.0 | 16.6 |

- CPU is the process user + system time for the full muscle build, per body.
- Closure: 0 open meshes and 0 inward meshes on every body.
- `npx tsc -p .`: clean.
- Full suite (`node --test "test/*.test.mjs"`): **958 tests, 914 pass, 42 fail, 2 todo** (previously 938 / 914 / 22 / 2).
  - The 20 new failures are the fold tests.
  - The other 22 are the same failure kinds as §0.15: strict bone, bone outside exceptions, overlap, continuity, thickness, and the F15 release blocker.
  - No test was weakened, skipped or turned into a todo.

### 0.24 Files changed in this pass

- New:
  - [src/anatomy/validate/folds.ts](../../../../src/anatomy/validate/folds.ts)
  - [docs/anatomy/gates/phase3/decision3.json](decision3.json)
  - [docs/anatomy/gates/phase3/decision3-sheets/](decision3-sheets/) (3 images)
- Edited:
  - [src/anatomy/validate/index.ts](../../../../src/anatomy/validate/index.ts) (export)
  - [src/anatomy/validate/entheses.ts](../../../../src/anatomy/validate/entheses.ts) (16 exceptions removed)
  - [test/muscle-foundation.test.mjs](../../../../test/muscle-foundation.test.mjs) (fold tests)
  - [shoulder.ts](../../../../src/anatomy/reference/muscles/shoulder.ts) (D-03, D-09)
  - [chest.ts](../../../../src/anatomy/reference/muscles/chest.ts) (D-12, D-13, D-17, D-21, D-22, D-23)
  - [arm.ts](../../../../src/anatomy/reference/muscles/arm.ts) (D-41, D-42)
  - [hip.ts](../../../../src/anatomy/reference/muscles/hip.ts) (D-46, D-53, D-57, D-59, D-61)
  - [thigh.ts](../../../../src/anatomy/reference/muscles/thigh.ts) (D-75)
  - this GATE.md
- Not touched: `package.json`, every Phase 2 file (landmarks, skeleton, template), collide.ts, pack.ts, fascicles.ts.
- Whole working tree against 0142c45:
  - modified: examples/anatomy.html, package.json (yours), src/anatomy/index.ts, muscle/attachments.ts, the muscle record files arm, back, build, chest, hip, shoulder, thigh and types, validate/index.ts, test/body.test.mjs;
  - untracked: docs/anatomy/gates/phase3/, scripts/bench-body.mjs, muscle/collide, fascicles, mesh, obstacles, pack and solid (.ts), reference/muscles/volume.ts, validate/entheses, folds, muscles and thickness (.ts), test/muscle-architecture.test.mjs, test/muscle-foundation.test.mjs.

### 0.25 Remaining failures, none hidden

- **Folds:** every muscle on every body (§0.19).
- **Overlap:** 37–40 pairs > 1 mm, mostly the adductor and hamstring group.
- **Bone, outside the exceptions:** 3–7 per body, including the new adductor brevis and iliacus (varied) regressions.
- **Strict bone:** 34–39 per body.
- **Continuity:** 52–54 meshes.
- **Thickness:** VL and GMed on all 4 bodies (§0.21). VL is 1.7–1.8× its limit; GMed is 6–7 % over.
- **F15:** release blocker.

### 0.26 For your decision

1. **Packing (§6):** may I prototype layered crescent sections for the thigh in an isolated scratch tree? VI would sit deep on the femur, with VL wrapping it laterally. The edge thickness would taper rather than reach zero. It would be gated by the fold test and every metric above, and merged only if better on all of them.
2. **Collide:** may I prototype exact volume restoration (no 0.9–1.1 clamp) with a fold penalty inside each step, in a scratch copy and under the same gate?
3. **Volume:** if you can provide Handsfield 2014 Table data (or approve another open MRI source), I will check VL and GMed volume against it independently. Until then, volume stays.
4. **The two neighbour regressions** from Decision 3 (adductor brevis, iliacus on varied): accept them as reported and pursue them through the packing work, or treat them as blocking Decision 3?

## 0′. Third pass: "Next Implementation Instructions After Gate Review" (2026-11-16)

### 0.9 Decision B: richer sections, prototyped and compared, none merged

**What was built.** I prototyped every approach in an isolated copy of the tree (scratchpad `wt-P`), behind a switch, so with the switch off it is byte-for-byte today's behaviour. All of them replace one step: reading each muscle's packed power-diagram cell back as a section. The packing itself is unchanged.

| Variant | Representation | Paths |
|---|---|---|
| **P0, current** | 13 chords across the cell's long direction: a straight sheet | fixed 13 |
| **Pr, ribbon** | Medial curve of the rasterised cell, with a thickness profile and per-path normals. It follows a C-shaped, crescent or curved cell. | **adaptive per muscle:** paths ≤ half the section thickness apart (2.5–5 mm) and ≤ 10° of curve between paths, rounded up to a whole refinement of 13, so the field's own paths and pins are kept. AM and VL reached 25 on every body. |
| **Pc, contour loft** | The cell's boundary sampled at 2 × paths points, then lofted as a closed sheet | as Pr |
| **Pra** | Ribbon on every packed muscle | as Pr |
| **Prh** | Ribbon on AM, VL and the hamstrings | as Pr |

**Same mesh topology on every body (DESIGN §4.3).** A body-dependent path count would break the one-topology rule. So the count is adaptive per muscle, measured over the four gate bodies, then fixed per muscle.

**Measured** (full pipeline: pack, collide and settle; in each cell, overlap pairs > 1 mm (worst) / bone failures outside the exceptions):

| Variant | Reference | Male | Female | Varied | Volume fails | CPU, ref |
|---|---|---|---|---|---|---|
| **P0 current** | 47 (7.1) / 6 | 43 (5.3) / 5 | 51 (5.7) / 5 | 42 (5.3) / 5 | 0 | 20.7 s |
| Pr ribbon, AM + VL | 24 (4.6) / 5 | 40 (4.6) / 4 | 34 (4.7) / 5 | 37 (4.2) / 4 | 0 | 24.4 s |
| Pc contour, AM + VL | 39 (5.7) / 9 | 39 (4.4) / 4 | 41 (6.6) / 4 | 40 (5.0) / 4 | 0 | — |
| Pra ribbon, all | 39 (4.0) / 7 | 44 (5.7) / 7 | 51 (5.6) / 3 | 32 (4.4) / 4 | 1 (female) | — |
| Prh ribbon, AM + VL + hamstrings | 34 (5.7) / 9 | 41 (4.3) / 5 | 38 (6.5) / 1 | 52 (7.8) / 4 | 0 | — |

- **Packing stage alone** (collide off), overlap pairs (worst) on ref / female:
  - P0: 96 (16.8 mm) / 107 (14.9 mm)
  - ribbon: 99 / 102
  - contour: 91 / 101
- So none of the representations reduces the overlap the packing itself leaves. Pr's full-pipeline gain comes from collide having a better-shaped starting sheet.
- Continuity fails: 52–56 per body in every variant, with no material difference.

**Selected on those numbers: Pr (ribbon, AM and VL).** I merged it, at 25 paths fixed per muscle, and its tests passed. **Then I found it folds.**

**The fold check.** A plane section of a surface that does not intersect itself is a set of disjoint closed curves. So two crossing segments of one muscle's section prove that its mesh passes through itself. No existing metric detects this. I cut the final meshes at two planes per body (35 % and 60 % of VL's length) and counted same-muscle crossings, shown as VL / AM / every muscle:

| Body, plane y | Current (P0) | Ribbon (Pr, merged) |
|---|---|---|
| ref 0.79 | **0** / 24 / 203 | 30 / 64 / 289 |
| ref 0.71 | **0** / 20 / 211 | 95 / 71 / 351 |
| male 0.77 | **0** / 41 / 194 | 9 / 81 / 215 |
| male 0.69 | **0** / 58 / 229 | 47 / 77 / 271 |
| female 0.73 | **0** / 23 / 192 | 71 / 73 / 296 |
| female 0.65 | **0** / 11 / 113 | 26 / 39 / 267 |
| varied 0.80 | **0** / 48 / 303 | 7 / 65 / 244 |
| varied 0.71 | **0** / 42 / 200 | 35 / 53 / 209 |

![Decision B sections](decisionB-sections.png)

[decisionB-sections.png](decisionB-sections.png): same planes, current on the left, ribbon on the right. The ribbon's vastus lateralis (orange) is crumpled through itself.

**Decision.** The ribbon folds the two muscles it was meant to improve, on every body and plane. That is worse than the current code on mesh integrity, which your rule makes decisive.
- Its lower overlap count is partly an artefact: a crumpled sheet has less of itself where neighbours are.
- **It is rolled back, not merged.**
- The merged port (pack.ts, fascicles.ts, mesh.ts, section.ts and the test) is archived in scratchpad `decisionB/port-merged/`.
- After the rollback, every gate metric equals P0 exactly on all four bodies (compared field by field).

**Not met: "Do not use a fixed 13-path representation."** Every muscle is still 13 paths, because no richer representation has yet beaten it without folding.

**What the next attempt needs** (my recommendation):
- A ribbon whose medial curve is smoothed, with a minimum curvature radius of at least the local half thickness, so its offset faces cannot cross.
- **A self-intersection test** (the plane-section crossing count above, or a triangle–triangle test) in the suite *before* any new representation is merged. Without it, a folded mesh passes every current test.

**Pre-existing folds in the current code**, found by the same check and not caused by this pass:
- tensor fasciae latae, 16–120 crossings per plane;
- gluteus maximus, 28–49;
- adductor magnus, 11–58;
- gracilis, vastus medialis, sartorius and the hamstrings.

Today's tests cannot see them. Adding the self-intersection test would make them fail honestly, which I have not done without your agreement because it adds failing tests. **For your decision (§0.17).**

### 0.10 Decision C: thickness evidence for vastus lateralis and gluteus medius

The full record is in [thickness-evidence.json](thickness-evidence.json); the code is in [src/anatomy/validate/thickness.ts](../../../../src/anatomy/validate/thickness.ts).

| Muscle, site | Cohort | Method | Thickness, mean ± SD (range) | Source, licence |
|---|---|---|---|---|
| Vastus lateralis, 50 % of its length (greater trochanter to lateral epicondyle) | 32 men, 18–29 y, 176.7 ± 7.6 cm, 73.7 kg; Leeds | B-mode ultrasound, supine, knee extended, relaxed; superficial to deep aponeurosis | **21.9 ± 3.9 mm** (16.5–32.4) | Jacob et al., *BMC Geriatrics* 2022;22:538, Table 2, doi:10.1186/s12877-022-03183-4; CC BY 4.0 |
| Vastus lateralis, as above | 41 women, 18–29 y, 166.1 ± 7.9 cm, 64.9 kg | as above | **19.3 ± 2.5 mm** (14.4–26.6) | as above |
| Gluteus medius, 50 % from iliac crest to greater trochanter (SENIAM) | 20 adults (15 F, 5 M), 28.7 y, 1.70 ± 0.10 m, 69.7 kg; USA | B-mode ultrasound, side-lying, relaxed (EMG-checked) | **28 ± 6 mm** | Lanza et al., *Musculoskelet Sci Pract* 2022;62:102612, Table 1, doi:10.1016/j.msksp.2022.102612; PMC author manuscript, only summary numbers used, cited |

- **Supporting sources:**
  - Whiler et al. (ultrasound VL): consistent, but its dispersion is probably SE, not SD, so it is not used as a limit.
  - Skorupska et al. (MRI): gluteus medius volume. Our GMed targets are of the order of the MRI volumes.
- **Scaling, authored and not sourced:** limit = (mean + 2 SD) × body stature / cohort stature. The reference body is taken as male.

**Model against the limit**, from the Decision C test in [test/muscle-foundation.test.mjs](../../../../test/muscle-foundation.test.mjs), current code. Normal thickness is 2 × half at the mid-surface node at the probe point; the probe is the lateral ray. Values are in mm.

| Body | VL normal (probe) | VL limit | Over | GMed normal (probe) | GMed limit | Over |
|---|---|---|---|---|---|---|
| Reference 1.78 m (male) | 50.5 (62.0) | 29.9 | +69 % | 44.1 (63.5) | 41.9 | +5 % |
| Male 1.756 m | 49.3 (63.0) | 29.5 | +67 % | 44.1 (63.0) | 41.4 | +7 % |
| Female 1.63 m | 44.5 (55.0) | 23.9 | +86 % | 40.4 (57.0) | 38.4 | +5 % |
| Varied 1.72 m (female) | 32.6 (54.5) | 25.2 | +29 % | 50.1 (62.5) | 40.5 | +24 % |

**Conclusion.** Both muscles are thicker than the sourced limit on every body: VL by 29–86 %, GMed by 5–24 %. Their volumes are plausible. The excess is in **shape**: a thick centre and thin edges (VL is 18–19 mm at P50 but 58–65 mm at P90 over its mid-surface).
- So their protrusions through the Phase 1 skin are **partly a muscle geometry defect**, not only a skin limitation.
- The four Decision C tests fail honestly; they are not marked todo.

**Uncertainty** (listed in the JSON):
- in-vivo ultrasound under probe pressure against an unloaded model;
- young-adult cohorts;
- the GMed cohort is small and mostly female;
- stature scaling is authored.

### 0.11 Decision D: the 23 records, classified one by one

The full record is in [decisionD.json](decisionD.json). The 23 "needs visual review" records plus the two trapezius-inion records make 25. For each record it gives:
- depth on all four bodies and the landmarks used;
- current and proposed coordinates in the bone frame;
- the move, with the after-depth on all four bodies;
- every other attachment within 15 mm, before and after the move;
- the justification, and an image.

Evidence: [decisionD-1.png](decisionD-1.png) and [decisionD-2.png](decisionD-2.png), 60 mm slices. Tan = drawn bone, red = current point, green = proposed point, blue = landmarks, grey = neighbouring attachments.

| Class | Records |
|---|---|
| 1. Genuine landmark error | **none** |
| 2. Simplified bone (keep the exception; the bone lacks relief) | D-31 latissimus insertion, D-58 superior gemellus insertion, D-62 inferior gemellus insertion |
| 3. Attachment definition (offset or authored point) | D-03, D-09, D-12, D-13, D-15, D-17, D-21, D-22, D-23, D-26, D-41, D-42, D-46, D-53, D-57, D-59, D-61, D-73, D-75 |
| 4. Uncertain | D-04 infraspinatus origin, D-24 and D-25 trapezius at the inion |

**Proposed (for your approval; nothing changed).**
- **Move 16 points 2.5–7.9 mm outward**, landing 0.1–0.9 mm outside on all four bodies:
  - D-03, D-09, D-12, D-13, D-17, D-21, D-22, D-23, D-41, D-42, D-46, D-53, D-59, D-61, D-75;
  - D-57 overshoots to 1.1–1.8 mm outside on the fitted bodies, so a smaller offset is suggested.
- **Do not move 3 points** (class 2), because moving them would separate structures that share a tendon:
  - D-58 and D-62: the gemelli would go from 2.8 mm apart to 7.1 and 8.3 mm;
  - D-31: latissimus would come within 3.1 mm of the pectoralis major insertion.
- **Redefine, not move:**
  - D-73: the semitendinosus and biceps LH common head, as one point. A single move would take semitendinosus from 4 mm to 8.2 mm from biceps LH.
  - D-15 and D-26: candidates for soft-tissue attachments (abdominal aponeurosis, ligamentum nuchae).
- **Inion (D-24, D-25): not moved.**
  - Phase 2 defines the inion about 5 mm inside the drawn bone, with an explicit approx note (Phase 2 F4, kept on purpose). It measures 5.37 mm inside.
  - Moving it to suit the simplified skull would be the change you warned against.
  - Option for you: define the trapezius point as the inion's projection onto the drawn surface. That changes the attachment definition, not the landmark.
- **Ischial tuberosity.** It is 4.25 mm inside, within its 6 mm limit, but it has no approx note: a Phase 2 documentation gap.
  - I tested snapping it to the surface, in memory only. That does not fix its attachments: inferior gemellus 7.4 → 9.6 mm inside, quadratus femoris 2.1 → 4.5, AM adductor part 4.5 → 6.2.
  - So it is not a landmark error. Recommended: add the approx note (Phase 2 text, for your approval) and leave its position.

### 0.12 Tendon ends (§6) and the collide volume correction: done

- **Tendon ends lie flush.** In [src/anatomy/muscle/fascicles.ts](../../../../src/anatomy/muscle/fascicles.ts), `flushEnd` (called at both end stations after settle and repin) keeps each end node on its attachment's own point. Where one face of the end goes into the bone, the end thins instead, until that face is no deeper than the point itself (measured on the exact shapes).
  - New test: "tendon ends lie flush: no end-ring face is deeper in the bone than its own end node, within 0.05 mm" (muscle-foundation.test.mjs:159). It passes on all four bodies.
- **Volume held in collide.** [src/anatomy/muscle/collide.ts](../../../../src/anatomy/muscle/collide.ts) now keeps the least-overlap round among the rounds where every muscle holds its volume within 2.5 %. If no round did, a muscle left swollen is thinned back to its target; thinning adds no overlap and no bone.
- **Effect since the second-pass review** (§0.7 below), shown as bone outside exceptions / overlap pairs (worst) / volume fails:

| Body | Second pass | Now |
|---|---|---|
| Reference | 29 / 35 (4.9) / 0 | **6** / 47 (7.1) / 0 |
| Male | 25 / 43 (5.3) / 0 | **5** / 43 (5.3) / 0 |
| Female | 21 / 43 (5.5) / 1 | **5** / 51 (5.7) / **0** |
| Varied | 18 / 36 (4.7) / 0 | **5** / 42 (5.3) / 0 |

**The overlap got worse on the reference and female bodies.** Intermediate runs give some clues, but I have not isolated the cause:
- With the tendon fix alone, female was 29 pairs and reference 39, but male failed volume (AM ischiocondylar 0.745).
- Requiring every volume to hold makes collide keep a later round, with more overlap. Collide's round choice is sensitive (16 rounds, many muscles pushed at once).

Reported as a regression, not hidden.

### 0.13 Timing (§5): done

[test/body.test.mjs](../../../../test/body.test.mjs) now measures `bodyMesh()` in **CPU time** (`process.cpuUsage`), with the budget unchanged at 6000 ms. It passes in the full parallel suite. [scripts/bench-body.mjs](../../../../scripts/bench-body.mjs) measures the build on its own, outside the suite (median 3199 ms CPU).

### 0.14 Validation, all four bodies (current code)

| Body | Bone strict / outside exceptions | Overlap pairs (worst) | Attachment reach (max, > 1 mm) | Continuity fails | Volume outside 3 % | Mesh closure (open / inward) | Skin vertices outside (worst) | Skin: bulge defects | Build CPU |
|---|---|---|---|---|---|---|---|---|---|
| Reference | 41 / 6 | 47 (7.1 mm) | 0.0 mm, 0 | 53 | 0 | 0 / 0 | 896 (45.5 mm) | 58 | 20.0 s |
| Fitted male | 39 / 5 | 43 (5.3 mm) | 0.0 mm, 0 | 55 | 0 | 0 / 0 | 988 (45.1 mm) | 52 | 20.1 s |
| Fitted female | 39 / 5 | 51 (5.7 mm) | 0.0 mm, 0 | 52 | 0 | 0 / 0 | 868 (39.2 mm) | 25 | 20.6 s |
| Varied | 40 / 5 | 42 (5.3 mm) | 0.0 mm, 0 | 55 | 0 | 0 / 0 | 923 (43.0 mm) | 37 | 20.3 s |

- The CPU column is muscle generation, both sides, with the four bodies run at once.
- The skin defect count follows the §0.4 rule; the full data are in [skin-classification.json](skin-classification.json), regenerated on this code.
- Defects:
  - pectoralis major on every body;
  - also erector spinae spinalis, gracilis and triceps lateral head on the reference;
  - biceps brachii LH on the male and varied bodies.
- Gluteus medius is the worst protrusion everywhere, and is now known to be over-thick (§0.10).

**Bone outside the exceptions, worst:**

| Body | Worst outside the exceptions (mm) |
|---|---|
| Reference | AM ischiocondylar 7.9, semimembranosus 2.2, iliacus 1.3, anconeus 0.6, trapezius 0.5, rhomboid minor 0.5 |
| Male | semimembranosus 1.9, obturator internus 1.1, iliacus 1.1, gluteus medius 0.5, trapezius 0.5 |
| Female | AM ischiocondylar 4.8, TFL 2.1, biceps brachii SH 2.0, inferior gemellus 1.3, iliacus 1.2 |
| Varied | semimembranosus 2.8, subscapularis 1.8, AM ischiocondylar 1.6, obturator internus 0.7, psoas 0.6 |

**Comparison images, regenerated on this code.** The views are front, side, back and three-quarter, comparing the original Phase 3 with now:
- male: [front](male-01-front.jpg), [side](male-02-side.jpg), [back](male-03-back.jpg), [three-quarter](male-04-three-quarter.jpg);
- female: [front](female-01-front.jpg), [side](female-02-side.jpg), [back](female-03-back.jpg), [three-quarter](female-04-three-quarter.jpg);
- varied: [front](varied-01-front.jpg), [side](varied-02-side.jpg), [back](varied-03-back.jpg), [three-quarter](varied-04-three-quarter.jpg).

**Checks:**
- **tsc:** clean (`npx tsc -p .`).
- **Full suite** (`node --test "test/*.test.mjs"`): **938 tests, 914 pass, 22 fail, 2 todo**. It took 79.6 s real, 252.9 s user CPU.
  - Todo: F15 (Rajagopal licence) and F23 (`package.json` "files"). Both are release blockers.

### 0.15 Remaining failures (22), none hidden

| Failing test | Bodies | Count |
|---|---|---|
| No muscle deeper than 0.5 mm in bone (strict) | all 4 | 4 |
| Outside the enthesis exceptions, ≤ 0.5 mm (Decision A) | all 4 | 4 |
| No two muscles overlap deeper than 1 mm | all 4 | 4 |
| Sections change smoothly (continuity) | all 4 | 4 |
| VL and GMed no thicker than the scaled mean + 2 SD (Decision C) | all 4 | 4 |
| muscle-architecture.test.mjs:144, bone, and :150, overlap | reference | 2 |

No exception was widened, no threshold relaxed, and no failure turned into a todo. The 76 enthesis exceptions are the same table as the second pass.

### 0.16 Files

**Modified (tracked):**

```
M examples/anatomy.html
M package.json                 (yours, untouched by me)
M src/anatomy/index.ts
M src/anatomy/muscle/attachments.ts
M src/anatomy/reference/muscles/back.ts
M src/anatomy/reference/muscles/build.ts
M src/anatomy/reference/muscles/chest.ts
M src/anatomy/reference/muscles/hip.ts
M src/anatomy/reference/muscles/shoulder.ts
M src/anatomy/reference/muscles/types.ts
M src/anatomy/validate/index.ts
M test/body.test.mjs
```

**Untracked:**

```
docs/anatomy/gates/phase3/      (this gate, its JSON and images)
scripts/bench-body.mjs
src/anatomy/muscle/collide.ts
src/anatomy/muscle/fascicles.ts
src/anatomy/muscle/mesh.ts
src/anatomy/muscle/obstacles.ts
src/anatomy/muscle/pack.ts
src/anatomy/muscle/solid.ts
src/anatomy/reference/muscles/volume.ts
src/anatomy/validate/entheses.ts
src/anatomy/validate/muscles.ts
src/anatomy/validate/thickness.ts
test/muscle-architecture.test.mjs
test/muscle-foundation.test.mjs
```

`src/anatomy/muscle/section.ts` (the ribbon) is not in the repo; it is archived with the port.

New in this pass:
- [thickness.ts](../../../../src/anatomy/validate/thickness.ts);
- `flushEnd` and the topology, tendon and thickness tests;
- the collide volume correction;
- the CPU timing;
- `decisionD.json`, `decisionD-1.png`, `decisionD-2.png`, `thickness-evidence.json` and `decisionB-sections.png`.

### 0.17 For your decision

1. **B.** Shall I add the self-intersection (fold) test to the suite now? It would fail on the current code (TFL, gluteus maximus, AM and others) and gate any new section representation. The next representation would be a curvature-limited ribbon.
2. **C.** VL and GMed are over-thick in shape. Should the fix be in the section shape (spread the volume to the edges), or should their volume targets be revisited?
3. **D.** Approve, reject or amend:
   - the 16 proposed point moves;
   - the D-73 joint redefinition;
   - soft-tissue attachments for D-15 and D-26;
   - the inion-projection option for D-24 and D-25;
   - the ischial-tuberosity approx note.
   All are Phase 2 data or text.
4. **Overlap regression** on the reference and female bodies (§0.12). Should holding volume keep priority over the least-overlap round?

## 0. Second pass: after your gate review (2026-11-16)

This section answers "Phase 3 — Continue After Gate Review: Anatomical Corrections". Sections 1–15 below are the first pass, kept as the record your review was based on.

### 0.1 Result in brief

| Item | Outcome |
|---|---|
| A. Bone penetration | **Done as asked.** The blanket allowance (`boneDepthBeyondAttachments`) is removed. It is replaced by an explicit table of 76 exceptions, one per Phase 2 point measured inside the drawn bone, each with a 10 mm radius, a cap and a justification, and tested. The strict 0.5 mm test is unchanged. **18–29 bellies per body still fail** outside the exceptions; they are reported as geometry failures. |
| B. Packing redesign | **Attempted, not landed.** A muscle-specific polar packing was written and measured. It made the full pipeline worse, so it was rolled back to the gate-review packing (§0.3). Geometry is therefore unchanged from your review. |
| C. Skin | **Classified, not fixed.** Muscle generation does not read the skin. Each protrusion is classified (§0.4). An open question remains on the thickness of vastus lateralis and gluteus medius. |
| D. Landmarks and bones | **Report delivered, no data changed.** 76 records in [discrepancies.json](discrepancies.json), with slice evidence in `discrepancies-1…5.png` (§0.5). |
| §6 Remaining geometry | **Not fixed.** Overlap, continuity, the fitted-female volume and the skin results are as at review. |
| §7 Timing | **Investigated; contention confirmed.** The budget was not changed (§0.6). |
| §8 hm08 | Unchanged and documented for Phase 4. |
| F15, F23 | Still release blockers, still todo. |

### 0.2 Decision A: explicit enthesis exceptions

**Changes:**
- [src/anatomy/validate/entheses.ts](../../../../src/anatomy/validate/entheses.ts) is new. It holds `ENTHESIS_EXCEPTIONS` (76 entries), `ENTHESIS_RADIUS` = 10 mm and `ENTHESIS_CAP_LIMIT` = 8.5 mm.
- In [src/anatomy/validate/muscles.ts](../../../../src/anatomy/validate/muscles.ts), `boneDepthOutsideEntheses` replaces `boneDepthBeyondAttachments`.

**Each exception:**
- **Point.** It names one Phase 2 attachment point measured more than 0.5 mm inside its drawn bone on at least one of the four bodies.
- **Footprint and cap.** Within 10 mm of that point, and only there, the muscle may lie inside the bone as deep as the cap. The cap is the point's worst measured depth, plus 0.5 mm, rounded up. The largest cap is 8.2 mm (semimembranosus origin).
- **Justification and cause.** The justification names the tissue that attaches there (tendinous, aponeurotic or fleshy). The cause class comes from the Decision D measurement.
- **Not a fix.** Every exception is a Phase 2 discrepancy awaiting your review.

**Tests in [test/muscle-foundation.test.mjs](../../../../test/muscle-foundation.test.mjs):**
- **Explicit.** Each entry names a real point on its own bone, once, with a cause and a justification.
- **Bounded.** The radius is 10 mm and each cap is at most 8.5 mm.
- **Needed and complete.** On every body, each listed point lies inside its bone by no more than its cap minus 0.5 mm. Any point more than 0.5 mm inside on any body must be listed, and a listed point that never is fails the test.
- **Geometry, per body.** Outside the footprints, and deeper than the cap inside them, the 0.5 mm limit applies.
- **Strict.** The strict 0.5 mm test (`boneDepth`) is unchanged.

The three table tests pass. The per-body geometry test **fails on all four bodies**:

| Body | Strict 0.5 mm (unchanged) | Outside the exceptions | Worst outside |
|---|---|---|---|
| Reference 1.78 m | 49 | 29 | semimembranosus 7.9 mm, piriformis 6.2, supraspinatus 5.6, biceps femoris LH 5.3 |
| Fitted male 1.756 m | 47 | 25 | semimembranosus 7.9, adductor magnus ischiocondylar 3.2, biceps brachii LH 2.7 |
| Fitted female 1.63 m | 45 | 21 | adductor magnus ischiocondylar 2.8, biceps brachii LH 2.6, semitendinosus 2.3 |
| Varied 1.72 m | 45 | 18 | adductor magnus ischiocondylar 3.0, biceps brachii LH 2.7, sartorius 2.0 |

**What remains, by cause.** These are muscle-geometry failures, not exceptions:
- **The belly going into bone beyond the 10 mm footprint.** This covers the hamstrings and short rotators on the ischium and greater trochanter, which are ellipsoids here, and supraspinatus in the supraspinous fossa. Volume or placement, not the point.
- **Tendon ends at points on the surface.** A tendon's two faces lie either side of its point, so one face enters the bone by about the tendon's half thickness, 0.5–1.3 mm. Examples are gracilis, adductor longus, biceps femoris SH and brachialis. This is an end-orientation defect: the end should lie flat against the bone.

### 0.3 Decision B: a packing redesign was attempted and rolled back

**What was built.** A replacement for `pack.ts`:
- each segment is unrolled into polar coordinates about the bone;
- each muscle gets its own cell (a power diagram with per-muscle sites, weights and reach, bone floor and fascial gap);
- sections are read back as a midline with a thickness profile across the muscle's own sheet direction;
- the result is interpolated between planes onto the mid-surface;
- planned normals are kept on packed nodes;
- the thigh range was extended to t = 0.06–0.9.

**Measured:**

| | Gate-review packing (kept) | Polar packing (rejected) |
|---|---|---|
| Thigh only (built, packed, settled): pairs > 1 mm, worst | 48, 16.8 mm | 46, 10.2 mm |
| Full pipeline, reference: overlap pairs, worst | **35, 4.9 mm** | 84, 6.4 mm |
| Full pipeline, reference: volume outside 3 % | **0** | 7 (triceps medial head 0.39) |
| Full pipeline, reference: skin vertices outside | **933** | 1887 |

**Why it failed:**
- **Plane to plane, the planned sections were unstable at first.** Orientation and extent jumped between neighbouring planes, so the mid-surface crinkled. Fixed by orienting each section along the muscle's own built across-direction.
- **The mesh then still did not follow the plan.** The mid-surface's own normals turned up to 78° from the planned ones. Fixed by keeping the planned normals on packed nodes.
- **Volume was lost.** The 13-path ribbon cannot represent large or C-shaped cells: vastus lateralis's mesh section was 65 cm² against a cell of 113. The volume gain then inflated other muscles.
- **The arm segment broke outright** (triceps).
- **Not reached.** The proximal adductors (t < 0.2), the gluteal region, and the lumbar and back regions.

**Rolled back.** Because it measured worse, `pack.ts` and `fascicles.ts` were restored byte-for-byte from the gate-review backup. The experiment is archived outside the repo (scratchpad `experiment-polar-pack/`). The geometry you reviewed is the geometry now, so new before/after body sheets would be identical to the review sheets (`*-0N-*.jpg` here). I did not regenerate them.

**What I think B needs next.** Needs your view:
- **Section representation.** A per-plane representation the mesh can actually carry: more paths across wide or curved muscles, or a sheet that may fold. The fixed 13-path ribbon cannot hold a C-shaped vastus or a wrapping adductor magnus.
- **Pelvis-bounded packing** for the proximal thigh and hip. The cells there must respect the pubis and ischium, not only the femur.
- **Volume budget.** Several cells cannot hold their target volume in the space available, which points back to the volume targets (§0.4).

### 0.4 Decision C: skin protrusions classified, not fixed

Muscle generation does not read the skin; it is read only to measure. For each muscle with vertices outside the Phase 1 envelope, I compared its half thickness at those vertices with its own 90th-percentile half thickness.

**The rule:**
- ≥ 1.1× its own 90th percentile is a **muscle geometry defect**: a local bulge.
- Otherwise it is a **Phase 1 skin limitation**.
- The 1.1 ratio is authored, not sourced.
- Full data: [skin-classification.json](skin-classification.json).

| Body | Vertices outside | Bulge (muscle defect) | Skin limitation | Worst |
|---|---|---|---|---|
| Reference | 933 | 59 (erector spinae spinalis and others) | 874 | gluteus medius 45.5 mm |
| Fitted male | 961 | 54 | 907 | gluteus medius 45.1 mm |
| Fitted female | 869 | 26 (pectoralis major) | 843 | gluteus medius 39.2 mm |
| Varied | 947 | 40 (pectoralis major) | 907 | gluteus medius 42.9 mm |

**The limit of this rule.** It cannot catch a muscle that is too thick everywhere. Full thickness at the protrusions:
- vastus lateralis 44–48 mm, with a 90th percentile of 59–66 mm;
- gluteus medius 47–51 mm.

These look thicker than I would expect, but I have no sourced thickness reference in the repo, so I have not called them defects. A sourced thickness reference is needed before "skin limitation" can be accepted for these two. That also bears on their volume targets.

**Phase 4 note.** Trapezius sits 4 mm thick on its Phase 2 attachments with its mid-surface outside the envelope in 89 % of protruding vertices. That is a skin limitation: the Phase 1 neck and shoulder envelope is too tight. Gluteus maximus is the same.

**Not done:** no genuine defect was corrected in this pass. B was the route for that, and it was rolled back.

### 0.5 Decision D: discrepancy report

[discrepancies.json](discrepancies.json) holds 76 records, one per Phase 2 attachment point more than 0.5 mm inside its drawn bone on any gate body. Each record gives:
- **Location:** the landmark name or names, with their definition, stated tolerance and source; the bone; and the primitive drawing it.
- **Measurement:** depth per body, and the outward unit direction to the bone surface.
- **Relationships:** how the point is placed (landmark, landmark plus offset, between two landmarks, or an authored point), the other attachments sharing the landmark, and the attachment's citation.
- **Assessment:** a classification, a recommended correction, and the phase (all are Phase 2 data).

Evidence: `discrepancies-1.png` … `-5.png`, a 40 mm slice through each point on the reference body.

| Classification | Count | Reading |
|---|---|---|
| Authored placement ≤ 2 mm inside | 40 | Likely simplified bone: the primitives have no tubercle or crest relief |
| Landmark inside the bone, within its stated tolerance | 11 | Likely simplified bone |
| Authored placement > 2 mm inside | 20 | Needs visual review: placement or bone shape |
| Landmark offset carries the point beyond its tolerance | 3 | Needs visual review |
| Landmark inside the bone beyond its tolerance | 2 | trapezius at the inion: the landmark is defined about 5 mm inside the bone, so it is a landmark convention, not an error |

**Biggest:**
- semimembranosus, semitendinosus and biceps femoris LH origins on the ischial tuberosity (5–7 mm);
- short rotators and piriformis at the greater trochanter (5–7 mm);
- supraspinatus insertion (4.9 mm);
- subscapularis origin [0].1 (4.5 mm), which the slice shows inside the scapular body.

The simplified-bone versus wrong-coordinate split above is a rule of thumb, stated in the file. The 23 "needs visual review" records need a person to look at them. **No Phase 2 data changed; any correction needs your approval.**

### 0.6 §7: timing

| Run | `bodyMesh()` (body.test.mjs:16, budget 6000 ms wall) |
|---|---|
| Direct, CPU-timed | 2536 ms wall, 3389 ms CPU |
| `node --test test/body.test.mjs`, three runs | pass ×3 |
| Full suite, default parallel | **6067 ms: fails** (85.96 s real, 271 s user CPU) |
| Full suite, `--test-concurrency=1` | **passes** (171.8 s real) |

**Conclusion.** The failure is CPU contention from the parallel muscle test files, which build 5 bodies at about 24 s CPU each. It is not Phase 1 geometry, and it was reproduced in isolation. The budget and the Phase 1 code are unchanged.

**Recommended (yours to approve, not done):** measure CPU time in that test, as the envelope test already does.

### 0.7 Validation, all four bodies

Geometry is the gate-review geometry.

| Body | Bone strict / outside exceptions | Overlap pairs (worst) | Attachment reach (max) | Continuity fails | Volume outside 3 % | Skin vertices outside (worst) | Build CPU |
|---|---|---|---|---|---|---|---|
| Reference | 49 / 29 | 35 (4.9 mm) | 0.0 mm | 54 of 57 | 0 | 933 (45.5 mm) | 23.9 s |
| Fitted male | 47 / 25 | 43 (5.3 mm) | 0.0 mm | 54 | 0 | 964 (45.1 mm) | 24.0 s |
| Fitted female | 45 / 21 | 43 (5.5 mm) | 0.0 mm | 54 | 1 (adductor magnus ischiocondylar 0.928) | 872 (39.2 mm) | 23.4 s |
| Varied | 45 / 18 | 36 (4.7 mm) | 0.0 mm | 55 | 0 | 950 (42.9 mm) | 23.8 s |

The two skin columns count slightly differently: §0.4 omits the cap vertices.

- **tsc:** clean.
- **Full suite:** 925 tests, 903 pass, 20 fail, 2 todo (F15, F23).
- **The 20 failures:**
  - 4 bodies × 5 anatomical tests (strict bone, outside exceptions, overlap, continuity, plus volume on the fitted female) = 17;
  - 2 in muscle-architecture.test.mjs (bone and overlap), unchanged from review;
  - 1 timing failure, which passes serially.
- **Serial suite:** 904 pass, 19 fail.

### 0.8 Unresolved, for your decision

1. **B.** How to continue: a richer section representation and pelvis-bounded packing (§0.3), or a different direction. The current packing remains the best measured.
2. **Thickness references** for vastus lateralis and gluteus medius (§0.4), before their protrusions are accepted as skin limitations.
3. **D.** Which of the 23 "needs visual review" discrepancies to correct in Phase 2, and how (move the point, or add relief to the bone).
4. **§7.** Whether to switch body.test.mjs:16 to CPU time.
5. **Tendon-end orientation** at surface points, which causes the 0.5–1.3 mm residual bone failures (§0.2). It is a Phase 3 fix I can make once B's direction is set.

## 1. What was asked, and the result

| § | Request | Result | Evidence |
|---|---|---|---|
| 1 | Protect the project: keep 0142c45, package.json and the Phase 3 work; no reset, stash, discard, commit or push | **Done** | `git log` still ends at 0142c45. `package.json` keeps only your own edits. The original Phase 3 tree is backed up and checked out in a scratch worktree (wt-C) for the before images. |
| 2 | Every attachment point on its muscle, ≤ 1 mm; line and area attachments; per-attachment test; no landmark moves, no test weakening | **Pass** | `test/muscle-foundation.test.mjs`: one test per attachment, 4 bodies each, all pass. The worst point on any body is 0.0 mm (§3). |
| 3 | No snapping; Phase 2 landmarks are the truth; explain the bone mismatch; test that Phase 3 does not change Phase 2 | **Pass** (the mismatch remains, documented) | The snap is removed (`attachmentSurfacePoints` → `attachmentBoneOffset`, which measures and never moves). The foundation tests compare the landmark table, the records, the landmark positions and the attachment points before and after building, and check that every pin is an unmoved attachment point. The mismatch is described in §4. |
| 4 | Fitted bodies (male, female, varied): reach, volume, bone, overlap, continuity, closure, landmarks; viewer switch on the same pipeline | **Tests in place.** Reach, closure and landmarks pass; volume fails on 1 body; bone, overlap and continuity fail on all 4 | §5. The viewer has a **Body** menu and `?fit=male\|female\|varied`, both using `fitSkeleton(...).body` through the same `fieldsInOrder`. |
| 5 | Skin: analysis; minimal fix only | **Analysed; no fix applied** | §6. The only minimal fix (bounding the packing by the limb outline) couples Phase 3 to a skin, so it is put to you instead. |
| 6 | Overlap ≤ 1 mm, bone ≤ 0.5 mm, by compartment and geometry, not by global push-apart | **Not met** | §7. One geometric correction (each thigh station keeps its own packed cell) brought the worst overlap from 6.5 to 4.9 mm. The rest needs a redesign of the packing (§8, decision B). |
| 7 | hm08: document the mismatch, do not force alignment, keep the data | **Done** | §9, `hm08-mismatch.json`. |
| 8 | Before/after sheets: 3 bodies × 4 views × 3 contents, identical camera | **Done** | §10, 12 sheets. |
| 9 | tsc and the full suite; failures listed one by one | **Done** | §11. |
| 10 | This document | This file | |

## 2. Root causes found

Each cause is listed with its effect and what was done about it.

1. **Multi-part muscles collapsed onto one shaft.**
   - Effect: a muscle with several parts was reduced to one line of action between the means of its attachments. Points on the outer parts ended up far from any surface.
   - This was the largest of the 230 mm misses.
   - Fixed: each attachment point is pinned exactly.
2. **Area attachments were laid along their back edge only.**
   - Effect: the rest of each area's points fell off the muscle.
   - Fixed: ends are laid over the area's corners (`onCorners`). Points between the ends are pinned to the cover face or the deep face (cover and deep pins).
3. **Ends were snapped onto the drawn bone.**
   - `attachmentSurfacePoints` moved every point up to 25 mm onto the simplified bone. The muscle then reached a point that was not the Phase 2 landmark.
   - Fixed: the snap is removed. The offset is now only measured (`attachmentBoneOffset`).
4. **Packing and collision moved the ends.**
   - `packSegment`, `settle` and `collide` moved every node, attachment nodes included.
   - Fixed: a hold mask (a Wendland radial falloff around each pin) scales every move, and `repin` restores the pins exactly after each stage.
5. **End caps were fans from the ring centroid.**
   - The centroid of a curved strip lies off the strip, so the cap cut chords across the attachment.
   - Fixed: strip caps follow the middle path (`capTriangles`).
6. **The `flat` fade switched packing off for the adductors.**
   - The packing weight multiplied by `1 − flat`, so flat stations kept no cell at all.
   - Adductor magnus, adductor longus and gracilis were left unpacked, and their overlaps with the hamstrings were the worst in the body.
   - Fixed: see §7.
7. **One convex cell per plane, centred on each muscle's station centroid.**
   - The power diagram gives each muscle one convex region per cross-section.
   - An oblique or curved sheet, such as adductor magnus wrapping behind the femur or vastus lateralis around it, is not convex in section, so its true section crosses its neighbours' cells.
   - The overlaps that remain after packing sit at t = 0.3–0.5 and are up to 15 mm deep before `collide`.
   - **Not fixed:** this needs a redesign (§8, decision B).
8. **The proximal thigh is not packed.** The packed range is t ∈ [0.2, 0.9], so the hip-and-groin crossing (t < 0.2) is left to `collide`. Not fixed (decision B).
9. **The packing is round, centred on a femur that sits laterally.**
   - The cross-section is laid out as a disc about the femur. The real thigh section is broad and pear-shaped, so the lateral muscles are pushed out through the skin.
   - There is enough room inside: the Phase 3 thigh muscles take 120–155 cm² of section, against 210–260 cm² inside the skin. Even so, 19–32 cm² lies outside the skin.
   - Not fixed (decision C).
10. **`collide` pushes outward without limit.**
    - Gluteus medius built alone reaches 14 mm outside the skin. In the full pipeline it reaches 45.5 mm.
    - Rectus femoris: 0 mm alone, 32 mm in the full pipeline.
    - Not fixed: a bound needs an outline (decision C).
11. **Phase 2 landmarks and the drawn bones disagree.** See §4. These are Phase 2 data, so they were left as they are (decision A or D).

## 3. Corrections made

All of these are in Phase 3 code. No Phase 2 skeleton, landmark, template or reference datum changed, except the one reverted flag below, which was a Phase 3 addition.

- **Exact pins** (`fascicles.ts`): every Phase 2 attachment point is a pin, at its exact coordinates.
  - Line and area attachments are laid over their corners (`onCorners`).
  - Points inside a sheet pin the cover face or the deep face.
  - The `slip` attachments (the latissimus slips on the ribs and the inferior angle) are digitations and are held the same way.
- **Hold mask and `repin`** (`fascicles.ts`, `pack.ts`, `collide.ts`): pack, settle and collide scale each node's move by `1 − hold`, and pins are restored exactly after each stage.
- **Strip end caps** (`fascicles.ts` `capTriangles`, `mesh.ts`): the cap follows the middle path. The mesh stays closed and consistently wound, and has the same triangles on every body.
- **Snap removed** (`attachments.ts`): `attachmentSurfacePoints` is replaced by `attachmentBoneOffset`, which only measures.
- **Packing keeps every station's cell** (`pack.ts`).
  - The trace weight no longer includes `flat`. Instead, `round` (the blend toward the packed round section) fades with flatness.
  - A new `inCell` holds a flat station's node inside its own cell: it clamps the faces to the cell's chord along the node's normal and keeps the fascial gap.
  - Result on the reference body: overlap went from 37 pairs, worst 6.5 mm, to 35 pairs, worst 4.9 mm. Reach, volume and closure are unchanged.
- **Vastus medialis `continuous: true` reverted** (`reference/muscles/thigh.ts`, back to 0142c45).
  - The flag merged its two parts into one belly, so the attachments of the part that was dropped were missed.
  - This is why the architecture test's packed count changed from 56 to 57. The two VM parts are built separately again. The test was not loosened.
- **Viewer** (`examples/anatomy.html`):
  - A **Body** menu (reference / fitted man 1.756 m / fitted woman 1.63 m / varied) and `?fit=`.
  - Fitted bodies come from `fitSkeleton(...).body` and go through the same pipeline. The sliders are disabled while a fitted body is shown.
- **Validation** (`validate/muscles.ts`): `boneDepthBeyondAttachments` was added for the proposed enthesis allowance.
  - It is clearly labelled not approved, and its test fails.
  - `boneDepth` remains the strict check, and its test is unchanged.
- **Tests:**
  - `test/muscle-foundation.test.mjs` is new: §2 to §4, on four bodies.
  - In `test/muscle-architecture.test.mjs`, only the packed-belly count changed (56 → 57, explained above).

**Kept from the original Phase 3, unchanged by this pass:**
- the reference flags `continuous` (trapezius, pectoralis major, gluteus maximus, medius and minimus, deltoid) and `slip` (the latissimus rib slips and the inferior-angle slip);
- their types and the build.ts helpers;
- `obstacles.ts`, `solid.ts` and `volume.ts`.

## 4. Landmarks against the drawn bones (§3)

The Phase 2 landmarks were placed on the hm08 template's anatomy. The drawn bones are simplified capsules and ellipsoids. They disagree as follows, on the reference body, measured with `attachmentBoneOffset` over all 273 points:

- **66 points lie more than 0.5 mm inside their own drawn bone**, worst 7.6 mm (the trapezius descending origin). Other examples:
  - inferior gemellus origin 7.4 mm;
  - superior gemellus insertion 7.3 mm;
  - semimembranosus origin 7.2 mm;
  - piriformis insertion 5.4 mm;
  - semitendinosus origin 5.4 mm.
- **22 points lie more than 5 mm outside their bone**, worst 20.7 mm.

A muscle that reaches such a point must go into the bone by as much. Because of this, **removing the snap made the strict bone test worse**: 9 bellies over 0.5 mm before, 49 after.
- **37 of the 49** have their deepest vertex within 25 mm of one of their own attachment points that is itself more than 0.5 mm inside the drawn bone. These are marked "enthesis" in the list in §7.
- **The other 12** are at most 1.8 mm deep:
  - rhomboid minor, lumbar multifidus, brachialis, triceps long head, psoas, iliacus, biceps short head, anconeus, VM obliquus, adductor longus, gracilis, biceps femoris short head;
  - these are genuine geometry or packing faults, not landmark faults.

The landmarks were not moved and the bones were not redrawn. Both are Phase 2 data, and the request said to change them only with your approval (decision D).

## 5. Fitted bodies (§4)

| Body | How built |
|---|---|
| Reference | `bodyOf({})`, 1.78 m (the viewer's sliders) |
| Fitted man | `fitSkeleton({ sex: "male", stature: 1.756 }).body` |
| Fitted woman | `fitSkeleton({ sex: "female", stature: 1.63 }).body` |
| Varied | `fitSkeleton({ sex: "female", stature: 1.72, z: { sittingheight: −1.5, biacromialbreadth: +1.5, span: +1.5 } }).body`: a tall woman, short in the trunk, broad-shouldered and long-armed |

Before and after measurements, from the same script on both trees. Before is the original Phase 3 (wt-C); after is the working tree. CPU time is measured, not wall-clock.

| Body | Tree | Reach max (points >1 mm of 273) | Volume >3% off | Strict bone >0.5 mm (worst) | Overlap pairs >1 mm (worst) | Continuity failures | Open / inward | Vertices outside skin (worst) | Build CPU |
|---|---|---|---|---|---|---|---|---|---|
| Reference bodyOf({}) 1.78 m | before | 230.6 mm (180) | 0 | 9 (6.2 mm) | 31 (5.3 mm) | 52 of 56 | 0 / 0 | 875 (45.6 mm) | 24.2 s |
|  | after | **0.0 mm (0)** | 0 | 49 (7.9 mm) | 35 (4.9 mm) | 54 of 57 | 0 / 0 | 933 (45.5 mm) | 23.9 s |
| Fitted man 1.756 m | before | 226.7 mm (181) | 0 | 10 (6.7 mm) | 23 (4.6 mm) | 54 of 56 | 0 / 0 | 893 (44.8 mm) | 25.3 s |
|  | after | **0.0 mm (0)** | 0 | 47 (7.9 mm) | 43 (5.3 mm) | 54 of 57 | 0 / 0 | 964 (45.1 mm) | 24.0 s |
| Fitted woman 1.63 m | before | 210.4 mm (174) | inferior gemellus 1.032 | 8 (5.7 mm) | 22 (5.2 mm) | 54 of 56 | 0 / 0 | 864 (39.3 mm) | 24.5 s |
|  | after | **0.0 mm (0)** | adductor magnus / ischiocondylar 0.928 | 45 (7.7 mm) | 43 (5.5 mm) | 54 of 57 | 0 / 0 | 872 (39.2 mm) | 23.4 s |
| Varied 1.72 m | before | 213.4 mm (180) | 0 | 10 (6.0 mm) | 25 (4.6 mm) | 54 of 56 | 0 / 0 | 833 (42.9 mm) | 24.1 s |
|  | after | **0.0 mm (0)** | 0 | 45 (7.7 mm) | 36 (4.7 mm) | 55 of 57 | 0 / 0 | 950 (42.9 mm) | 23.8 s |

On the fitted bodies, overlap got worse in pair count (for example, man 23 → 43). In the original, the muscle ends could drift apart freely. Now they are held on landmarks that sit close together, at the ischial tuberosity, the pubis and the greater trochanter. The worst depth is about the same: 4.6–5.3 mm before, 4.7–5.5 mm after.

## 6. Skin (§5): analysis

Of the four kinds of cause asked about (superficial or deep, placement, volume, envelope), here is what was measured on the reference body. On it, 933 vertices lie outside the skin, from 22 bellies. Per-muscle numbers are in the measurement output kept with the scratch scripts.

- **Placement (the main cause).**
  - For gluteus medius (62% of its outside vertices), vastus lateralis (54%), rectus femoris (62%) and trapezius (89%), the muscle's own mid-surface lies outside the skin. The muscle is in the wrong place, not too thick.
  - The thigh's cause is the round packing about the laterally placed femur (cause 9), made worse by `collide` (cause 10).
- **Volume.**
  - In gluteus maximus, the hamstrings, deltoid, pectoralis major and triceps, the mid-surface is inside the skin. Only the faces poke through, by 3–23 mm.
  - At those places the belly's half thickness is 2–4 times its own median. The volume is held to the target, but it bunches where the packing pinches it elsewhere.
- **Envelope.** The skin wraps the Phase 1 musculature, not the Phase 3 muscles.
  - Where the two differ in shape, a correct Phase 3 muscle can still be outside.
  - At the neck, the trapezius edge bridges the concave Phase 1 envelope, 24 mm out even when built alone.
- **Superficial and deep.** Both kinds go out:
  - superficial: gluteus maximus, deltoid, pectoralis major, trapezius;
  - deeper: gluteus medius, vastus lateralis, rectus femoris.
  - Depth in the layer order is not the deciding factor. Placement is.
- **Attachment points.** No attachment point lies outside the skin on the reference body. On the fitted bodies only, the triceps olecranon points are 1.3–3.2 mm out. That is a Phase 2 landmark-to-skin relation.

**No fix was applied.** The skin is not to be redesigned. The only minimal Phase 3 fix, bounding the packing by the limb's outline, makes the muscles depend on a skin, so it is put to you as decision C.

## 7. Overlap and bone (§6)

All 35 pairs over 1 mm on the reference body, grouped by the request's priority regions:

- **Adductor / hamstring / thigh: 28 of the 35 pairs, including the worst.**
  - Adductor magnus is the deepest:
    - adductor part × VM longus 4.9 mm;
    - ischiocondylar part × VM longus 4.7;
    - × adductor brevis 4.2;
    - × adductor longus 3.8;
    - × semimembranosus 3.7 and 3.4;
    - × semitendinosus 3.7;
    - its own two parts 3.4.
  - Between the hamstrings: biceps femoris long head × semimembranosus 4.0; semimembranosus × semitendinosus 3.2.
  - Sartorius: × VM longus 3.8; × vastus intermedius 3.5.
  - The remaining thigh pairs are 1.2–3.3 mm.
  - The `flat` correction helped, but the cause is still the convex-cell model (cause 7).
- **Hip / gluteal: 4 pairs.**
  - Gluteus maximus × semimembranosus 2.3 mm.
  - Obturator internus × inferior gemellus 1.5.
  - Superior gemellus × inferior gemellus 1.1.
  - Biceps femoris long head × gluteus maximus 1.1.
  - These lie in the unpacked proximal region (cause 8).
- **Lumbar erector / iliocostalis: 1 pair.** Iliocostalis × longissimus 1.8 mm. The back is not packed by planes; only `collide` acts on it.
- **Trapezius: none over 1 mm.**
- **Outside the priority list: 3 pairs.**
  - Triceps long head × biceps long head 4.1 mm.
  - Teres minor × teres major 2.6.
  - Coracobrachialis × biceps long head 1.3.

The pair lists for the fitted bodies are in the failing test output (§11). This pass did not add repeated global push-apart, as asked. More `collide` rounds would push muscles further through the skin (cause 10).

**Strict bone failures**, reference body, worst depth. "Enthesis" means the deepest vertex is within 25 mm of an attachment point that is itself inside the drawn bone (§4).

| Belly | Worst | | Belly | Worst | |
|---|---|---|---|---|---|
| semimembranosus | 7.9 mm | enthesis | gluteus-minimus | 3.4 mm | enthesis |
| trapezius | 7.7 mm | enthesis | triceps lateral head | 3.2 mm | enthesis |
| inferior gemellus | 7.6 mm | enthesis | obturator internus | 3.1 mm | enthesis |
| superior gemellus | 7.5 mm | enthesis | adductor magnus / ischiocondylar | 2.9 mm | enthesis |
| piriformis | 6.2 mm | enthesis | biceps brachii long head | 2.9 mm | enthesis |
| semitendinosus | 5.9 mm | enthesis | serratus anterior / inferior | 2.7 mm | enthesis |
| supraspinatus | 5.6 mm | enthesis | latissimus dorsi | 2.7 mm | enthesis |
| biceps femoris long head | 5.3 mm | enthesis | quadratus femoris | 2.4 mm | enthesis |
| gluteus-medius | 4.9 mm | enthesis | infraspinatus | 2.3 mm | enthesis |
| subscapularis | 4.5 mm | enthesis | subclavius | 2.3 mm | enthesis |
| adductor magnus / adductor | 4.5 mm | enthesis | serratus anterior / intermediate | 2.3 mm | enthesis |
| pectoralis-major | 4.2 mm | enthesis | triceps medial head | 2.1 mm | enthesis |
| tensor fasciae latae | 4.1 mm | enthesis | sartorius | 1.8 mm | enthesis |
| teres minor | 1.7 mm | enthesis | levator scapulae | 1.6 mm | enthesis |
| pectoralis minor | 1.6 mm | enthesis | deltoid | 1.5 mm | enthesis |
| serratus anterior / superior | 1.5 mm | enthesis | vastus intermedius | 1.4 mm | enthesis |
| teres major | 1.2 mm | enthesis | gluteus maximus | 1.2 mm | enthesis |
| psoas | 1.2 mm | | iliacus | 1.2 mm | |
| lumbar multifidus | 1.2 mm | | rhomboid major | 0.8 mm | enthesis |
| brachialis | 0.8 mm | | biceps brachii short head | 0.8 mm | |
| triceps long head | 0.7 mm | | adductor longus | 0.9 mm | |
| biceps femoris short head | 0.9 mm | | gracilis | 0.8 mm | |
| anconeus | 0.6 mm | | VM obliquus | 0.6 mm | |
| erector spinae / longissimus | 0.6 mm | enthesis | pectineus | 0.5 mm | enthesis |
| rhomboid minor | 0.5 mm | | | | |

## 8. Decisions requested

- **A. Enthesis allowance in the bone check** (`boneDepthBeyondAttachments`, written but not approved).
  - Near its own attachment, a muscle may go as deep as that attachment point lies inside the drawn bone, plus the tendon's half thickness, falling off 1 mm per mm.
  - Even with it, 26–33 bellies still fail on the four bodies. A wider 2× cone left 6.
  - It is a change to how §4.5 is measured, so it is yours to accept or reject. The strict test stays either way.
- **B. Packing redesign.** Replace one convex cell per plane with true per-plane footprints:
  - each muscle's actual section shape, laid out with fascial gaps;
  - extended to the proximal thigh, and to the hip and back regions that only `collide` handles now.
  - This is the only route I see to ≤ 1 mm overlap without global push-apart.
- **C. Bound the packing and `collide` by the limb outline.**
  - This would keep muscles inside the skin, and it fixes most of the placement cause.
  - It makes Phase 3 read the skin's outline (Phase 1 envelope now, hm08 later), which the current design does not do.
- **D. Correct Phase 2 landmarks or drawn bones** where they disagree by more than a few millimetres (§4: 66 inside, 22 more than 5 mm outside). Either:
  - move the landmarks onto the drawn bones; or
  - reshape the bones near the entheses.
  - This changes Phase 2 data, so it needs your approval.

## 9. hm08 (§7)

`hm08-mismatch.json` records the heights of the Phase 2 skin landmarks on hm08 against `fitSkeleton` at hm08's stature (1.6659 m), measured from the floor.

- **Fitted man** (hm08 minus ours):
  - cervicale +20 mm, acromion +30, patella −48, lateral malleolus +11, vertex +11;
  - the others within 2 mm.
- **Fitted woman:** cervicale +16, acromion +26, iliac crest −24, trochanter −23, tibiale −15, patella −62, lateral malleolus +15.

The request's figures (knee 61–66 mm, ankle 105–110 mm, neck 37–41 mm) were **not reproduced**. Their definition is not in the repository, and the file says so.

No alignment was forced. The data are kept for Phase 4, which owns fitting the template to the skeleton.

## 10. Images (§8)

Twelve sheets, one per body and view:
- bodies: fitted man, fitted woman, varied;
- views: front, side, back, three-quarter.

Each sheet has three rows, with before and after side by side:
- skeleton and landmarks;
- Phase 3 muscles without skin;
- Phase 3 muscles with the skin.

How they were made:
- Bind pose, 600 × 600 px per shot, the same camera yaw, framing and lights for both trees.
- **Before:** the original Phase 3 tree (wt-C), served from its own `dist/`. It is rendered by a copy of the current viewer (`anatomy-gate.html`), whose only difference from the original viewer is the body switch. The original viewer could not show fitted bodies.
- **After:** the working tree's `examples/anatomy.html`.
- The reference body is not in the sheets, because the request named the reference male, the reference female and a varied body. Its numbers are in §5.

| Body | Front | Side | Back | Three-quarter |
|---|---|---|---|---|
| Fitted man 1.756 m | [male-01-front.jpg](male-01-front.jpg) | [male-02-side.jpg](male-02-side.jpg) | [male-03-back.jpg](male-03-back.jpg) | [male-04-three-quarter.jpg](male-04-three-quarter.jpg) |
| Fitted woman 1.63 m | [female-01-front.jpg](female-01-front.jpg) | [female-02-side.jpg](female-02-side.jpg) | [female-03-back.jpg](female-03-back.jpg) | [female-04-three-quarter.jpg](female-04-three-quarter.jpg) |
| Varied 1.72 m | [varied-01-front.jpg](varied-01-front.jpg) | [varied-02-side.jpg](varied-02-side.jpg) | [varied-03-back.jpg](varied-03-back.jpg) | [varied-04-three-quarter.jpg](varied-04-three-quarter.jpg) |

What the sheets show:
- **Skeleton rows.** Before and after are the same, as they must be. The skeleton and landmarks are untouched.
- **Muscle rows.**
  - After: the trapezius reaches its full origin up to the occiput, and the pectoral and latissimus sheets reach their attachments.
  - Before: these ended short of their attachments, the 230 mm misses.
  - The thighs still bulge laterally in both, which is cause 9.
- **Skin rows.**
  - After: much less of the lumbar back shows through.
  - New: the trapezius shows at the neck, where the Phase 1 envelope is concave (§6, envelope).
  - Unchanged: the lateral thigh and gluteal protrusions.

## 11. Test results (§9)

- `npx tsc -p .`: **clean**, exit 0.
- `node --test "test/*.test.mjs"`: **922 tests, 900 pass, 20 fail, 2 todo**.

The failures, one by one:

| # | Test | Body | Kind |
|---|---|---|---|
| 1 | muscle-architecture.test.mjs:144 · no muscle goes into a bone deeper than 0.5 mm | reference | anatomical (R7 / R1) |
| 2 | muscle-architecture.test.mjs:150 · no two muscles overlap deeper than 1 mm | reference | anatomical (R7 / R3) |
| 3 | muscle-foundation.test.mjs:101 · strict bone ≤ 0.5 mm | reference | anatomical (R1) |
| 4 | muscle-foundation.test.mjs:107 · bone beyond attachments (proposed allowance) | reference | anatomical (R2) |
| 5 | muscle-foundation.test.mjs:116 · overlap ≤ 1 mm | reference | anatomical (R3) |
| 6 | muscle-foundation.test.mjs:125 · continuity | reference | anatomical (R4) |
| 7 | muscle-foundation.test.mjs:101 · strict bone | fitted man | anatomical (R1) |
| 8 | muscle-foundation.test.mjs:107 · bone beyond attachments | fitted man | anatomical (R2) |
| 9 | muscle-foundation.test.mjs:116 · overlap | fitted man | anatomical (R3) |
| 10 | muscle-foundation.test.mjs:125 · continuity | fitted man | anatomical (R4) |
| 11 | muscle-foundation.test.mjs:96 · volume within 3% | fitted woman | anatomical (R5) |
| 12 | muscle-foundation.test.mjs:101 · strict bone | fitted woman | anatomical (R1) |
| 13 | muscle-foundation.test.mjs:107 · bone beyond attachments | fitted woman | anatomical (R2) |
| 14 | muscle-foundation.test.mjs:116 · overlap | fitted woman | anatomical (R3) |
| 15 | muscle-foundation.test.mjs:125 · continuity | fitted woman | anatomical (R4) |
| 16 | muscle-foundation.test.mjs:101 · strict bone | varied | anatomical (R1) |
| 17 | muscle-foundation.test.mjs:107 · bone beyond attachments | varied | anatomical (R2) |
| 18 | muscle-foundation.test.mjs:116 · overlap | varied | anatomical (R3) |
| 19 | muscle-foundation.test.mjs:125 · continuity | varied | anatomical (R4) |
| 20 | body.test.mjs:16 · procedural body "builds within budget" (< 6000 ms, wall-clock) | Phase 1 mesh | **timing, reproduced in isolation** |

**Failure 20, the timing test.** In the full suite, `bodyMesh()` took 8492 ms against a 6000 ms wall-clock budget.
- Run alone (`node --test test/body.test.mjs`), it passed 3 times out of 3.
- Measured directly, the build takes 2464 ms wall and 3271 ms CPU.
- The function is Phase 1 code (`src/three/`), which this pass does not touch.
- The full suite runs test files in parallel, and the two muscle test files build the muscles on five bodies at about 24 s of CPU each.
- So this is contention measured in wall-clock time, not an anatomical failure. It remains a flaky test that should measure CPU time.

**Todo tests, still release blockers:**
- **F15:** "release: no muscle number cites a release-blocked source" (`muscles.test.mjs:195`).
- **F23:** "contains the anatomy's assets and notices" (`package.test.mjs:29`).

Passing: every per-attachment reach test (all 273 points, on 4 bodies each), the landmark and record preservation tests, the pins-are-unmoved tests, and closure and winding on every body.

## 12. Remaining defects

Each is listed separately. None is classed as a machine-load failure.

| # | Defect | Bodies | Cause | Owner |
|---|---|---|---|---|
| R1 | Strict bone depth over 0.5 mm: 45–49 bellies, worst 7.7–7.9 mm | all 4 | 37 of 49 come from Phase 2 landmarks inside the drawn bones (§4); 12 are geometry, ≤ 1.8 mm | decisions A and D, then Phase 3 |
| R2 | Bone depth beyond the proposed allowance: 26–33 bellies | all 4 | the same 12 geometric cases, plus pack and collide displacement next to the ends | decision A, then Phase 3 |
| R3 | Overlap over 1 mm: 35–43 pairs, worst 4.7–5.5 mm | all 4 | single convex cell per plane; unpacked proximal thigh, hip and back (causes 7, 8) | decision B |
| R4 | Continuity: 54–55 of 57 bellies fail at least one bound (pinch, a jump over 25%, a bend over 30°) | all 4 | ends held on pins while the middle is packed; it also failed (52–54 of 56) on the original tree | decision B; the bounds themselves are authored (validate/muscles.ts), not sourced |
| R5 | Volume: adductor magnus / ischiocondylar 0.928 of its target | fitted woman | pinned at both ends in a crowded section, so it can't fill out; on the original tree, inferior gemellus 1.032 failed on this body | decision B |
| R6 | 872–964 vertices outside the skin, worst 39–46 mm | all 4 | placement (causes 9, 10), local bunching, the Phase 1 envelope (§6) | decision C; Phase 4 for the skin |
| R7 | Architecture test (reference body): bone and overlap | reference | the same as R1 and R3 | as R1 and R3 |
| R8 | hm08 against `fitSkeleton`: up to 62 mm (female patella) | template | Phase 2 fitting; not in Phase 3's scope | Phase 4 |
| F15 | Rajagopal numbers release-blocked (todo test) | | licence unverified | **release blocker**, unchanged |
| F23 | Package lacks `assets/` and `NOTICE.md` (todo test) | | `package.json` left as is | **release blocker**, unchanged |

## 13. Limitations of this pass

- **Before images.** They render wt-C's code in a copy of the current viewer, not wt-C's own viewer, because the original viewer had no fitted bodies. The muscle and skin code shown is wt-C's own `dist/`.
- **Skin layer.** The skin in the images and the outside counts is the Phase 1 envelope (`envelopeOf`). It is not built from the Phase 3 muscles.
- **The varied body.** It is one body, chosen to stretch the trunk, shoulder and arm proportions. It is not a sample of the ANSUR distribution.
- **Overlap measurement.** Depth is measured at the vertices of each mesh against the other solid, so an overlap smaller than the vertex spacing can be missed.
- **Bounds that are authored, not sourced.** The continuity bounds (70%, 25%, 30°) and the proposed allowance's 1 mm-per-mm falloff are both authored. The 0.5 mm and 1 mm limits are DESIGN §4.5's.
- **Build cost.** The build takes about 24 s of CPU per body on this machine. That is unchanged by this pass and unrelated to the phone budget (Phase 8).

## 14. Changed files

Against **0142c45** (the working tree, `git status`):

| File | State | Notes |
|---|---|---|
| `package.json` | modified | **Your edits only**, untouched by Phase 3; to be excluded from any commit |
| `examples/anatomy.html` | modified | Phase 3 architecture mode; Body menu and `?fit=` (this pass) |
| `src/anatomy/index.ts` | modified | exports |
| `src/anatomy/muscle/attachments.ts` | modified | attachment points; `attachmentBoneOffset` (this pass replaced the snap) |
| `src/anatomy/reference/muscles/back.ts` | modified | `continuous`, `slip` flags (original Phase 3) |
| `src/anatomy/reference/muscles/build.ts` | modified | helpers for the flags (original Phase 3) |
| `src/anatomy/reference/muscles/chest.ts` | modified | flags (original Phase 3) |
| `src/anatomy/reference/muscles/hip.ts` | modified | flags (original Phase 3) |
| `src/anatomy/reference/muscles/shoulder.ts` | modified | flags (original Phase 3) |
| `src/anatomy/reference/muscles/types.ts` | modified | `continuous`, `slip` types (original Phase 3) |
| `src/anatomy/validate/index.ts` | modified | exports |
| `src/anatomy/muscle/collide.ts` | new | |
| `src/anatomy/muscle/fascicles.ts` | new | |
| `src/anatomy/muscle/mesh.ts` | new | |
| `src/anatomy/muscle/obstacles.ts` | new | |
| `src/anatomy/muscle/pack.ts` | new | |
| `src/anatomy/muscle/solid.ts` | new | |
| `src/anatomy/reference/muscles/volume.ts` | new | |
| `src/anatomy/validate/muscles.ts` | new | |
| `test/muscle-architecture.test.mjs` | new | |
| `test/muscle-foundation.test.mjs` | new | this pass |
| `docs/anatomy/gates/phase3/GATE.md` | new | this file |
| `docs/anatomy/gates/phase3/hm08-mismatch.json` | new | this pass |
| `docs/anatomy/gates/phase3/*.jpg` | new | 12 sheets, this pass |

`src/anatomy/reference/muscles/thigh.ts` is **unchanged from 0142c45**. The original Phase 3 had changed it, and this pass reverted that change (§3).

Against the **original Phase 3 state** (wt-C), this pass changed only these, with lines added and removed:

| File | + / − |
|---|---|
| `src/anatomy/muscle/fascicles.ts` | +273 / −39 |
| `src/anatomy/muscle/pack.ts` | +42 / −4 |
| `src/anatomy/validate/muscles.ts` | +24 / −0 |
| `examples/anatomy.html` | +20 / −2 |
| `src/anatomy/muscle/attachments.ts` | +6 / −18 |
| `src/anatomy/muscle/mesh.ts` | +7 / −6 |
| `src/anatomy/muscle/collide.ts` | +3 / −2 |
| `src/anatomy/index.ts` | +1 / −1 |
| `src/anatomy/validate/index.ts` | +1 / −1 |
| `test/muscle-architecture.test.mjs` | +1 / −1 |
| `src/anatomy/reference/muscles/thigh.ts` | +1 / −1 (revert to 0142c45) |
| `test/muscle-foundation.test.mjs` | new |
| `docs/anatomy/gates/phase3/` | new (this file, the hm08 JSON, the sheets) |

## 15. Sign-off

Not passed. Nothing is committed or pushed. First pass superseded by §0 (second pass), which awaits your review of §0.8. F15 and F23 remain release blockers.
