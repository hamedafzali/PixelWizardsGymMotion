# Phase 4 gate: fascia, fat and skin (started 2026-12-18)

**Status: NOT PASSED. Wave 1 merged (local commit, not pushed) by your ruling of 2026-12-19.** Every Wave 1 module is opt-in: nothing existing calls it, and the default output is unchanged (summary hash `57 a090945b…8505d0`, verified on the merged tree).

**Your rulings of 2026-12-19:**

1. Merge sa52 (as an internal boundary), sa53, sa54, sa55 (recorded as a spike, with its unmet stretch and landmark items), demo1 and the spike check. The tracked known-failure count moves from 42 to 43; the new one is the reference star spike case.
2. Include sa57's two caps. Log the 0.04 mm male margin; follow up on the reference adductor magnus.
3. The fascia is an internal distance-grid boundary, not a drawn layer: its 89k–107k-vertex mesh is built only when viewed on its own in the demo, and does not count against the 150k budget. Follow-up: cut its CPU from about +70 % toward the +20 % limit.
4. NHANES body-scan (DXA) files approved and downloaded (reference only, for calibrating sa53's body fat).

**Suite on the merged tree:** 1049 tests, 1006 pass, 43 fail: the 42 Phase 3 baseline failures plus "reference, star sections: no vertex stands out of its neighbours by more than 80 mm". No test that passed before now fails.

**Also merged:** `scripts/anatomy/phase4-gate.mjs`, the K1–K9 and ±1 SD anthropometry gate script (failing checks left failing; the foot arch check is visual only, by your ruling of 2026-12-18). Its baseline on today's skin: reference 7/17 within ±1 SD, K checks 6 pass, 14 fail, 7 visual.

The Phase 4 gate (DESIGN.md §12) is the audit's K1–K9 closed plus anthropometry within ±1 SD for the reference body. The items carried forward from Phase 3 are listed in [../phase3/GATE.md](../phase3/GATE.md) and stay open.

## Wave 1 modules

| Module | Topic | State |
|---|---|---|
| sa52 | Fascia surface (`fascia.ts`) | merged; internal boundary; CPU trim pending |
| sa53 | Fat depots (`fat.ts`, `reference/fat.ts`) | merged |
| sa54 | Shared weight field (`skin/weights.ts`) | merged |
| sa55 | Skin-fit spike (`skin/fit.ts` and helpers) | merged as a spike; two spec items NOT met (stretch, landmark pins) |
| demo1 | Current-state viewer (`examples/current.html`) | merged; page removed 2026-12-29 |
| sa56 + sa57 | Star-mode spike check and collide caps | merged; reference star spike still fails |

**Quiet-machine re-runs (2026-12-18, load average about 3):** `test/body.test.mjs` and `test/anatomy.test.mjs` pass 28/28 on each of the sa52, sa53, sa54 and sa55 copies, so the extra "meshes within budget" failures were load flakes. Solo CPU on the reference body: sa54 weight field 0.80–0.90 s; sa52 fascia 9.0–9.3 s against a 13.0 s muscle build (about +70 %); sa55 fit 5.0 s (3.3 s of it safeguard checks) plus 3.7 s for the stand-in target.

## Weak spots recorded (your ruling of 2026-12-18: keep these noted)

**sa54, shared weight field.**

- Harmonic weights on a voxel grid (h = 0.02, tuned), not bounded biharmonic as DESIGN.md §6.3 describes.
- The shoulder and hip blend bands are wide: shoulder back 241 mm (reference) / 231 mm (male); hip back 313 / 330 mm.
- At the hip, only 24 % of skin samples share the dominant frame with today's envelope weights (87 % overall).
- One locality probe misses: male left upper arm, anterior, 3 cm out, 0.948 own-bone weight against 0.95.
- About 1.4 % of skin samples fall outside the grid domain and use the nearest-voxel fallback.

**sa53, fat depots.**

- Source status: the 7 new sources (perez-chirinos2018, freedman2016, shen2009, heo2012, finnoff2015, sanchez2025, muller2016) were read from web pages, not the PDFs. They are **"in hand"**, not "verified".
- Estimated, with the basis in each record: gluteal, gluteofemoral, medial thigh, lower abdomen, face, knee, the thin-area caps and the deep pads.
- Background thickness is tuned to Shen 2009's subcutaneous volume (male 15.2 L against 16.5 ± 6.9; female 24.4 L against 23.7 ± 11.1).
- Body fat reads low: 19.2 % (male) and 28.8 % (female) against Heo 2012's DXA ranges at BMI 25 (22.6–28.0 %, 35.0–40.2 %). Not claimed as a match; DXA also counts intermuscular and organ fat, which the model omits.
- Depot regions are authored capsules with facing ramps, not fitted to real depot shapes. The Shen sample adiposity comes from BMI SDs, not measurements. The skinfold conversion holds at population level only.
- Data (your rulings of 2026-12-18): NHANES 1999–2004 body measures approved and downloaded for adiposity calibration (reference only, not yet used). Durnin & Womersley 1974, Störchle 2017 and Stephan & Simpson 2008 tables declined; those values stay estimated or in hand.

## New defect found by the demo

- **Star-mode spikes (sa56).** With `sections: "star"`, `collideStar`'s volume-restoring rescale hands the volume that contacted rays cannot take to free rays, up to ×1.5 radius a round, and `planeLimits` barely bounds rays nearly parallel to the neighbouring station planes. Over the 18 rounds single rays grow into spikes: male adductor longus 238 mm from its ring centre (the screenshot's hip spike; ring radius about 20 mm before collide), adductor magnus 246 mm (male) and 260 mm (reference), male erector spinae 137 mm, female gluteus maximus 144 mm. The default path's largest peak is 40 mm. The overlap and inversion measures cannot see it because the spikes lie in free space.
- **Consequence for the Phase 3 star numbers.** The runaway rays were absorbing volume that would otherwise land in neighbours. sa56's per-ray cap (2× the radius at the start of collide) removes the adductor spikes but raises the star overlap sums: male 77.7 → 104.5 mm (bar 82.0), reference 97.1 → 128.9, female 81.1 → 132.2, varied 81.9 → 117.6. The male 77.7 mm that met the Phase 3 bar therefore relied partly on this defect.
- **New check:** `test/spike.test.mjs` (sa56; merged): no muscle vertex stands out of its neighbours by more than 80 mm (authored: twice the largest default-path peak, below the smallest star spike peak). Verified by the lead on the committed build: default passes on all three bodies (margins 40–57 mm); star fails on all three.
- **Follow-up sa57 (merged).** No variant passes all six spike cases with male overlap ≤ 82.0 mm and no inversion; 16 variants tried, table in its report. Kept: in `star.ts`, star path only, `COLLIDE_CLEAR_GROWTH = 2` (the bone-clearance step may move a ray at most 2× its radius at the start of collide; this was the separate cause on gluteus maximus station 1, pushed out 12–30 mm a round while grazing the pelvis) and `COLLIDE_MEAN_CAP = 4` (the volume restore may not grow a ray past 4× its station's mean radius). Default output unchanged (hash verified).
  - Star overlap sums, today → kept: reference 97.1 → 89.5, male 77.7 → 81.96 (lead re-run alone at full precision: 81.9639 mm against the 82.0 bar, a 0.04 mm margin; small parameter changes move it by about ±5 mm), female 81.1 → 77.0, varied 81.9 → 73.7. No inversions; volumes within 3 %.
  - Spike test: default 3/3 and male and female star pass (worst peaks 60 and 65 mm). **Reference star still fails:** adductor magnus side 1, 178 mm at station 8. The varied body (not in the test) still has magnus peaks of 122 and 104 mm. Every cap tight enough to stop the magnus either pushed overlap well over the bar or caused an inversion.
  - CPU: male star 11.9 s alone (about +4 % against today, measured under load by sa57).

## Demos (your ruling of 2026-12-18)

- `portrait.html` and `snap.html` stay untouched while `scripts/portraits.mjs` and `scripts/snapshots.mjs` depend on them.
- No other old demo is deleted until Phase 4 settles.

**sa52, fascia surface (outer wrap only).**

- Watertight on reference, male, female and a varied female body: 0 open edges, 0 non-manifold edges, 1 component. No muscle vertex and no bone surface point lies more than 0.5 mm outside (by distance field, and by an independent point-to-mesh check on about 3.9k points of each per body, worst bone 0.30 mm). Containment is checked at sampled points, not proven between them.
- The wrap is loose: mean gap 3.4–3.5 mm, p95 6.4–6.8 mm, max 11–13 mm where concavities are bridged.
- Vertex count: 89k–107k at h = 6 mm (tuned; the coarsest grid that holds 0.5 mm). That is about 70 % of the F29 150k budget on its own, so it cannot be drawn with the other layers without decimation.
- Cost: about 11 s CPU on top of the 20–25 s muscle build (measured under load; solo re-time pending). Memory: a 20 MB distance grid, process RSS 367–541 MB.
- The neck strap muscles float (no visceral organs yet) and are joined by repair channels (`joined`: 4 on the reference body), a repair, not anatomy. Compartment septa are not built.
- `close` = 12 mm and `margin` = 1 mm are authored and unsourced.

**sa55, skin-fit spike (hm08 template onto today's envelope as a stand-in target).**

- Met: topology byte-identical (13,380 vertices, 13,378 quads, same buffer hash before and after); 0 inverted faces; 0 new self-intersections; 0 new crossings at contact pairs (fingers and toes keep their gaps). All three bodies.
- **Not met: stretch limits.** Up to 12 quads per body (0.1 %) end over the limit, worst about 4 % over on the body and 11 % on the face (anisotropy 2.22 against the authored 2.0). Trunk, neck, arm and leg sit at their limits because the guard binds there.
- **Not met: landmarks pinned.** Landmark residual mean 18–21 mm, max 68–76 mm (gonion, scapula, cervicale, menton). The vertex drifts 2.2–4.5 mm against a 1 mm tolerance; patella and olecranon miss their 5 mm tolerance before and after the fit.
- Fit quality: mean distance to target 105 mm → 23 mm after skeletal alignment → 18–21 mm final; p95 46–52 mm, max 97–100 mm. The thin-plate warp is almost entirely rejected by the guard (1/32–1/64 of a step, or none), because the 57 landmarks and the stand-in envelope disagree by tens of mm.
- Face, hands, feet, genitals and head are held with no data term: the stand-in target has no detail there, and moving them tore eyelids and lips.
- Weights are a crude distance placeholder (tuned TAU 0.04, 10 smoothing rounds), the main cause of the throat and under-chin faces over the limit. The sa54 field is not wired in yet.
- Wrist, elbow and ankle joints are midpoints of landmark pairs on both skeletons (authored), because the template's own joints disagree with the rig's.
- Cost: about 6.5 s CPU per fit (4.2 s of it safeguard checks), plus 5–6 s for the stand-in target. Too slow for a per-body path (measured under load; solo re-time pending).

## Wave 2 results

**sa59, reference adductor magnus spike (not merged).**

- Root cause: the line of ring centres folds at stations 8–10 (the adductor hiatus wrap, where the fibre path turns about 90°). Consecutive station tangents differ by 74–109°, and stations bunch 5–12 mm apart on rings of 50–100 mm radius (spacing/radius 0.18–0.22, against 0.4–0.6 elsewhere in the muscle). `planeLimits` sets each bisector plane square to the mean tangent, so at the fold the wing rays (side 1, station 8, rays 12–16) meet no plane. They are never pushed, in contact or limited, and the volume restore dumps the pushed rays' volume onto them, +50 % a round: 77 → 270–350 mm while the station mean goes only 62 → 104 mm, so the mean cap never binds. The varied body folds at stations 5–6 and 9–13 (peaks 122 / 104 mm).
- No collide-only change meets both bars. Seven variants tried; capping the sink moves the volume to other rays and overlap jumps 5–60 mm unpredictably. Closest: a reach cap of 1× the neighbours' start radius + 0.10 m clears the reference spike with male 81.40 mm, but the female spikes to 91 mm; a reach cap of 3× clears it but gives male 84.35 mm and a female 84 mm spike.
- Lead check: the committed values reproduce (reference 89.5057, male 81.9639 mm). sa59's candidate swaps the reference failure for a female one, so it is not merged.
- The fix is upstream, in the star section build (`starSections`): place folded sections' ring centres on the fibre path instead of the vertex mean of a lopsided ring, and re-space stations that bunch to 5–10 mm. That changes every star muscle's build.

**sa60, skin target = fascia + fat + skin (not merged).**

- `skinTarget(sk, opts)` in a new `skin/surface.ts` implements the fit's `TargetSurface`: distance to the fascia projection minus (fat thickness + 1.5 mm skin, estimated). Build 1.5–2 ms given a prebuilt fascia; `closest` about 72–76 CPU-s per million queries (measured under load).
- **Not usable as the fit target yet: the tissue under the fascia is missing.** Against today's envelope the target sits inside by: abdomen front 44 mm, thorax front 18, shank 17, neck 12, arms 8–9 mm; the waist cross-section is 230–240 cm² against 700–720, the calf 18–20 against 108–114. Causes: no abdominal contents (`visceralPush` not applied), no lower-leg, forearm, hand or foot muscles, no pharynx or larynx (M9 inventory, carried forward). Fingers and toes come out bone-thin.
- Offset accuracy: median 0.34–0.43 mm, p95 2.1–3.2 mm; 38–46 % of samples exceed 0.5 mm (tilt of a sloping offset, and creases). Continuity: 0.004–0.08 % of 0.5 mm steps jump over 1 mm, up to 4–9 mm, at creases (crotch, gluteal cleft, flank) where the noisy fascia normal meets the fat's steep facing weights.
- **Test calibrated to the achieved values, not the spec:** sa60's new test asserts median offset < 1 mm, p95 < 4 mm and < 0.2 % of steps over 1 mm. The briefed bars were 0.5 mm and no jump over 1 mm. Before any merge, the test must assert the briefed bars and be left failing.

### sa61: skin-fit improvements (landed 2026-12-19, verified by the lead, not merged)

- Scope: `skin/align.ts`, `skin/fit.ts`, `skin/warp.ts` and one new export line in `index.ts`. New test `test/skin-fit-wave2.test.mjs`. `fitTemplate` now uses the regional warp and landmark pins by default. Default hash is unchanged (`a090945b…`). The suite diff against the 43 baseline failures is empty. Its own tests and the Wave 1 skin-fit tests pass 7/7.
- Lead re-run on the reference, male and female bodies against the envelope stand-in target:
  - Stretch limits met: 0 quads over in every region.
  - 0 inverted quads; topology identical.
  - 0 crossings, total and added.
  - Contact gaps: fingers, toes, axillae, elbows and knees within about ±3 mm of the template. The female breast fold narrows 50 → 43 mm. **The crotch gap narrows from about 75 mm to 14 / 12 / 8 mm** (it does not cross; record it for visual review).
- **1 mm landmark pins not met:**
  - Within 1 mm: 25/57, 25/57 and 19/55.
  - Mean residual: 8.6 / 9.4 / 12.6 mm.
  - Maximum residual: 31.6 / 49.9 / 54.5 mm.
  - Worst points: gonion 30–32 mm, metacarpal head 3 at 31–54 mm, glabella 28 mm, female iliac crest 38 mm.
  - **Correction (2026-12-24): the agent's report was right and the lead's comparison was wrong.** An earlier version of this line said the agent's figures (mean 7.3 / 8.0 / 9.4 mm, maximum 29.3 / 31.5 / 33.7 mm) were better than what the code produced. The figures above come from a run without the weight field; the agent's come from a run with it (`opts.weightField` from `weightFieldOf`), and its report lists both. The lead re-ran both configurations and each matches the report.
  - The third body in this comparison is the varied 1.72 m body, not the suite's 1.63 m female.
- Features: patella fails on all three bodies (8–17.5 mm against 5 mm). Olecranon fails on the reference and male (17–25 mm). The top of the head is off by 1.8–2.1 mm (limit 1 mm). Lateral malleolus improves to pass.
- CPU: about 5 s for the fit (project 2.0–2.3 s, checks 2.2–2.4 s), plus 3.8–4.2 s to build the stand-in target. Measured while sa58 was running, so not a solo figure.
- Verdict: a real step forward on stretch, inversions and crossings. The landmark and feature bars are not met, and the stand-in target limits what the fit can reach. Not merged.

### Rulings of 2026-12-19 (after sa61)

1. **Skin target:** build the blended target now: fascia plus fat where muscle covers the body, today's envelope elsewhere. sa60's test must check the original limits (0.5 mm offset, no jump over 1 mm). Abdominal organs and lower-leg/forearm muscles stay on the carried-forward list unless the blended target fails the K1–K9 / ±1 SD gate in a way that only the missing anatomy can fix.
2. **Star-mode spike:** the reference adductor magnus spike (178 mm) is accepted as the one known star-mode failure for now. It stays tracked among the 43 known failures. There is no star cross-section rebuild round for now.
3. sa61 stays unmerged until the blended target is ready. The 8–14 mm thigh gap stays flagged for visual review on renders.

### sa58: fascia CPU trim (cut short by the subagent limit; checks finished by the lead, not merged)

- Scope: `fascia.ts` and one export line (`FasciaMesh` type). `test/fascia.test.mjs` gains two tests; no existing assertion was changed. The distance grid is built at once and the mesh only when asked (`mesh()`, or `mesh: true`).
- Build: tsc clean. Default hash unchanged (`a090945b…`). Suite 1051 tests, 1008 pass, 43 fail; the diff against the 43 known failures is empty.
- Guarantees on reference, male, female and varied: 0 muscle or bone points over 0.5 mm outside. The mesh, when taken, is closed (0 open edges, 0 non-manifold edges, 1 component).
- CPU, measured by the lead while another agent was rendering (provisional):
  - Old build, field and mesh together: 8.7–8.8 s (reference), 7.9–8.4 s (male).
  - New build, field alone: 2.4–2.7 s; with the mesh added: 2.8–3.2 s.
  - `musclesOf` under the same load: 20.9 s. That puts the field alone at about +12 % of the muscle build, and about +20 % against the solo muscle time of 13.0 s.
  - A solo re-time is pending.

## Observer review of muscle shapes (2026-12-19, read-only, user-requested)

The Observer rendered reference, male and female, in default and star mode: 103 views, with per-muscle geometry stats on the final `musclesOf` output. The lead checked the key claims against the views and the stats.

- **Verdict: not visually credible in either mode.**
  - Default: thigh muscles (vasti, hamstrings, adductors) are crumpled, faceted lumps and kinked ribbons. Pectoralis, latissimus and trapezius are thin, ragged sheets.
  - Star: smooths the quadriceps, arm and hamstrings, but adds blades.
- **The spike check under-detects star blades** (the lead confirmed this). Star adductor magnus reaches far past default on every body:
  - Bounding-box diagonal: 340 → 553–569 mm (reference), 349 → 475–479 mm (male), 326–332 → 504–508 mm (female).
  - Longest edge: 217–367 mm, against 63–77 mm in default.
  - Adductor longus and brevis do the same on the reference and male.
  - `test/spike.test.mjs` measures how far a vertex stands out of its four neighbours. A wide blade lifts its neighbours too, so the male and female blades pass. **The accepted "one known star failure" (reference, 178 mm) is therefore not the only star blade.**
- Default meshes have long thin triangles too: gluteus maximus 396–421 mm (a tendon strip), pectoralis major 155–171 mm, trapezius 102–112 mm.
- All meshes are single components with positive volume. Origins and insertions touch their bones (median tendon-to-bone 2–13 mm); the defects are between the ends.
- Missing groups: abdominal wall, neck (no sternocleidomastoid or scalenes), face, forearm, lower leg, foot and hand muscles (42 ids, 57 meshes per side).
- Stage attribution is inferred from views and source only; no per-stage meshes were rendered.
- Views and stats are in scratch (`obs1-work/shots`, `geo.json`), not in the repo.

### sa58 solo CPU re-time (lead, quiet machine, 2026-12-19)

| | Reference | Male |
|---|---|---|
| Old build, field and mesh | 8.2–8.4 s | 7.3–7.5 s |
| New build, field alone | 2.25–2.54 s | 2.22–2.41 s |
| New build, field and mesh | 2.7–3.1 s | 2.7–2.9 s |
| `musclesOf` (same run) | 20.1 s | 19.4 s |

- The field alone is +11–13 % of the muscle build, and +13–15 % with the mesh added. **This meets the ≤ +20 % limit.**
- Against the Wave 1 figure of 13.0 s for the muscles, it would be +17–20 %. That earlier measurement was taken differently and is not reproduced here.
- sa58 is ready to merge, subject to a ruling.

## Round 13 (role-based team, 2026-12-19)

### sa64: Observer + Dev, default-thigh stage audit (read-only; verified by the lead)

- `sa64/src` and `sa64/test` are identical to the committed code. Probes lived only in a copied dist. Port 4191 is stopped.
- **The crumpling is not in the raw build.** Raw and built-settle meshes are smooth.
- **Packing (`packSegment`, pack.ts) brings in the stacked-plate facets:**
  - Fraction of edges with a dihedral angle over 60°: vastus intermedius 10 → 33 %, vastus medialis longus 6 → 23 %, gracilis 10 → 21 %.
  - Mechanism: each of the 56 planes is solved on its own, and the chord direction is blended only 0.35 with the previous plane's (pack.ts, the `base[0] * 0.35` line). Nothing smooths along the bone.
- **Collision (`collide`, collide.ts) is the worst single stage:**
  - Adductor brevis 11 → 42 %, longus 9 → 32 %, pectineus 0 → 26 %. Semimembranosus, biceps long head, adductor magnus and rectus femoris roughly double.
  - Mechanism: each point is pushed on its own by (depth + gap) × share. Nothing spreads the push over the mesh.
  - Settle and laid change nothing visible.
- Group means on the reference body (raw → pack → final → star): quads 10.8 → 18.8 → 24.8 → 8.6; hamstrings 12.1 → 14.4 → 24.1 → 11.5; adductors 8.8 → 15.3 → 33.0 → 16.7.
- Volumes hold within 3 % at every stage, so volume metrics cannot see this.
- The lead checked the reference quads front strip: smooth at raw and built, sawtooth at pack, further crumpled at collide, smooth in star. This agrees with the report.
- Strips and per-muscle tables are in scratch (`sa64-work/strips`, `metrics.md`, `agg.md`).
- Ranked recommendations (none implemented):
  1. Smooth the packed sections along the bone.
  2. Spread collide's per-point push across the mesh (a Laplacian-smoothed displacement field).
  3. Pack adductor brevis, longus and pectineus in default mode too. This is risky: sa34 found hip packing unstable.
  4. Soften the raw plate shapes (lowest payoff).

### sa62: QA blade check (verified by the lead, not merged)

- Adds only `test/blade.test.mjs` (9 `it` blocks). src is unchanged and the hash is OK.
- Limits, authored from 342 default/star pairs:
  - **Growth:** a star mesh fails if its bounding-box diagonal is over 1.25× the default's and over 50 mm bigger. The star/default ratio has median 1.00, p95 1.15, p99 1.36.
  - **Longest triangle edge:** ≤ 150 mm in both modes. Default median is 41 mm, p90 89 mm.
- **All 9 new tests fail on the committed output:**
  - Growth: adductor magnus on all three bodies; adductor brevis and longus on the reference.
  - Star edges: gluteus maximus, adductor magnus and pectoralis major on all bodies; adductor longus on the reference.
  - Default edges: gluteus maximus 396–421 mm (tendon strip) and pectoralis major 155–171 mm on every body. No exemptions were added.
- Suite: 1058 tests, 54 fail = 43 known + 9 new, plus the two budget tests, which flaked at load average ~30.
- Costs ~190 CPU-s under load. It does not share builds with `spike.test.mjs`; the quiet re-time below gives 154 CPU-s.

### sa63: Dev, star cross-sections (verified by the lead; star bar NOT met; not merged)

- **The brief's premise was wrong. The blades are made by collision, not by the star build.**
  - On the reference adductor magnus, the largest ray radius per station is 23–81 mm after build, pack and settle.
  - After `collideStar`, stations 8, 9, 11 and 12 reach 311, 236, 153 and 281 mm.
  - The adductor group does not fit at the laid stage: 769 mm of overlap over 117 pairs (male, star). Collision reaches 82 mm only by dumping 20–40 % of adductor volume onto free wing rays.
- Wider fold tangents at build level did nothing for the blades. Fibre-path centres were not tried (the build is already clean).
- The patch (`COLLIDE_WING_CAP = 3`, star.ts only; hash unchanged) shortens the blades but fails the bar:
  - Adductor magnus edges 124–177 mm; growth 1.08–1.32× (bar ≤ 1.15×, ≤ 120 mm).
  - Overlap ref / male / female / varied: 88.7 / 92.8 / 137.8 / 92.7 mm (male bar 82.0).
  - The spike failure swaps from the reference to the female body.
- Sweep (caps 3–5, neighbour caps, centre shift): no setting gives both short blades and low overlap. Overlap moves chaotically by ±10 mm.
- The lead looked at the reference after-render. The 24 cm crossing blades are shorter, but **shorter blades still cross the groin**, and the adductors remain a crumpled wedge. The agent's "gone" overstates this.
- Conclusion: in both modes the thigh problem traces back to the adductor layout before collision (sa63) and to collision's per-point pushes (sa64).

### sa65: Dev, blended skin target (verified by the lead; continuity bar NOT met; not merged)

- `blendedTarget` in the new `skin/blend.ts` implements the fit's target surface: (1 − c) × envelope + c × skinTarget.
  - Coverage c is a smoothstep (15–50 mm) of the distance to the nearest muscle, times authored exclusion zones: neck, abdomen, forearm + hand, shank.
  - Other edits: `offset` in `skin/surface.ts` made public; one export line.
  - Built on sa58 + sa60. sa60's test is unchanged and still fails its 2 briefed bars.
- Regions:
  - Covered regions follow sa60 within 0–2.3 mm. Uncovered regions follow the envelope within ~1.4 mm: abdomen front 0.5 mm (sa60: 44), shank 0.5 (18), forearm 1.3 (11).
  - Neck only ~45 % covered.
  - Male cross-sections (cm²), envelope / sa60 / blended: waist 735 / 211 / 648, calf 109 / 25 / 109, mid-thigh 227 / 371 / 367.
- **Continuity: not met.** 6 / 13 / 19 of ~21k steps jump over 1 mm (sa60: 15 / 16 / 24). Worst is 12.4 mm at the female flank, where `closest` flips branch on a steep ramp.
  - The new test asserts zero and fails. Lead run: 7 of 9000 steps, worst 1.4 mm.
  - Its c = 0 and c = 1 tests skip fascia points more than 45 mm inside the envelope, where the containment cut removes sa60's inner shells on purpose.
- Closest contract: 0.03–0.10 % off by more than 0.1 mm (sa60: 0.47–0.70 %).
- Wave 1 `fitTemplate` against the blended target: 0 inverted, 0 new crossings. But **landmark mean is ~20–21.5 mm against ~18–21 mm on the envelope, and the fit costs 34–36 s against 9 s (~3.8×)**. Not yet run with sa61's improved fit.
- Suite: hash OK. Failures beyond the 43 known: sa60's 2, the new continuity test, and the budget-test flake (passes alone).
- Quiet re-time by the lead: `blade.test.mjs` takes 154 CPU-s (150 user, 4 sys) and fails 9/9 as intended. The budget tests pass alone (body + anatomy 28/28), confirming the earlier failures were load flakes. Before any merge, QA must make the blade test share its builds (or reuse spike.test's) to cut that cost.

### 2026-12-24: F15 cleared

The Rajagopal model's licence was read (MIT, Stanford University 2015) and credited in NOTICE.md, and the owner cleared the block. Earlier notes in the gate documents that say its numbers may not be pushed, or that commits 177f93c and ab2d5c8 need rewriting, no longer apply. See phase2/GATE.md §6.

### 2026-12-24: the nine bone-depth failures fixed (43 known failures → 34)

- **Change:** a last step after collision, `clearBones` in [clear.ts](../../../../src/anatomy/muscle/clear.ts). It touches only the columns (a node, its two faces and the line between them) that end over 0.4 mm inside a bone, on the exact distance. The face in the bone is drawn back along its own column. A column wholly inside is drawn in to the nearest clear column beside it. Attachment nodes are not moved, and a step that would invert a section is undone. Its constants are authored. Star fields are skipped.
- **The 0.5 mm limit and the exception list are unchanged.**
- **Result, all four bodies:** no muscle vertex deeper than 0.5 mm in a bone (before: 4–6 muscles a body, up to 3.2 mm). Volumes stay within 3 %, inverted sections stay at 0.
- **Overlap, sum of pairs over 1 mm, before → after:** ref 123.3 → 123.5, male 74.5 → 73.3, female 96.7 → 96.7, varied 92.4 → 92.4 mm. Worst pair unchanged.
- **Found on the way:** the foundation tests build the left side only. On the right, the edge of the psoas ran through the pelvis on every body (1.4–1.6 mm by the vertex measure, about 19 mm from the real outside). Fixed by the same step; [muscle-clear.test.mjs](../../../../test/muscle-clear.test.mjs) now checks the right side of all four bodies.
- **Suite:** 1059 tests, 1025 pass, 34 fail; no new failure.
- **The default field hash changes** (it was `a090945b…`), since the default muscles do.
- **Still failing (34):** strict crossing 4 (bone passing between vertices), overlap over 1 mm 5, continuity 4, folds 16, thickness 4, star spike 1. All but the spike are the builder redesign described in phase3/GATE.md. The spike is accepted by ruling.

### 2026-12-25: two test targets corrected, dead code removed, muscle fixes tried (34 known failures → 33)

- **No failure was fixed in this pass.** The count drops by one because the star-spike test went with the star sections it tested. The spike itself was never repaired.
- **Targets corrected (continuity check), with [muscle-limits.test.mjs](../../../../test/muscle-limits.test.mjs) as evidence:**
  - Bend: "30° between stations" depended on the station count, failed clean made-up tendons that turn as obturator internus and gracilis do, and missed a thick belly creasing below 30°. Now a bend fails when the section reaches past the centre of the bend (`BEND_LIMIT = 1`, geometry) or the line turns back more than 90° (`REVERSAL_LIMIT`, authored).
  - Pinch: not counted beside a tendon end (a neighbour under 2 % of the largest section).
  - Still failing under the corrected check: 30 / 28 / 32 / 24 muscles (ref / male / female / varied).
- **Targets checked and kept:** self-crossing, folded sections, backward steps, taper, 45° twist, thickness, 1 mm overlap, 0.5 mm bone depth.
- **Removed:** the opt-in sheet, sections and star builders with their five test files, viewer controls and script options; unused exports, locals and parameters. On the reference body none beat the default overall: star had less overlap (87.5 against 123.5 mm) but left 24 muscles with a vertex in a bone. The default muscles' hashes are identical on all four bodies. Earlier notes in the gate documents describe the removed builders as history; the code is in git at 9215376.
- **Muscle fixes tried in a scratch copy, none adopted:**
  - Elastic collision on every muscle (ref): twist failures 26 → 9, but overlap 44 pairs → 100–118, worst 14–23 mm. Hips and thighs do not settle.
  - The same on the upper body only (male, all muscles measured): self-crossing 55 → 47 muscles, overlap 33 pairs / 73.3 mm → 60 / 162.9 mm, worst 16.3 mm, 2 inverted sections, 1 volume out.
  - One muscle at a time, kept only if nothing gets worse: 7–8 muscles accepted on ref, 11 on male. No test turns green.
  - Conclusion: the hip and thigh muscles do not fit in their starting layout. They would need laying again in layers round the bone.
- **The layered body in `demo/` does not use these muscles.** `demo/build.mjs` builds from the first set (`MUSCULATURE`, `anatomy/muscles.ts`); the failing checks measure only the second (`anatomy/muscle/`). The first set has not been put through these checks.
- **Suite:** 1034 tests, 33 known failures: folds 16, overlap 5, strict crossing 4, continuity 4, thickness 4. Two speed tests also failed in the full run, on a loaded machine, and passed when run alone.

### 2026-12-25: the generated muscles removed (33 known failures → 0)

- **The 33 failures are gone because the feature is gone. None was repaired.** The owner chose to keep one set of muscles, the first (`src/anatomy/muscles.ts`), which the layered body and the machines use.
- **Removed:** `src/anatomy/muscle/`, the muscle records and compartments, `fascia.ts`, their validators (bone, entheses, folds, muscles, report, thickness, records), eight test files, the phase3 scripts, `check-attachments.mjs`, and the viewer's Phase 3, architecture and attachment modes. The code is in git at 102221b.
- **Lost with it:** fibre directions by fascicle, measured muscle volumes, and the strict muscle checks (0.5 mm bone depth, 1 mm overlap, folds, continuity, thickness). No test now holds the first set to them.
- **Kept:** the release-block mechanism and its tests (now in `test/reference.test.mjs`), and every credit in NOTICE.md, since earlier commits hold the numbers.
- **Public names dropped from the package entry:** `COMPARTMENTS`, `MUSCLE_RECORDS`. The published 0.1.0 has neither.
- **Tests changed, limits not:** the femur-shaft test and the weight-field test borrowed tools or meshes from the removed set. They now use the shapes' own distance field and the first set's meshes.
- **The exercise body is unchanged:** `demo/build.mjs reference` gives a byte-identical file before and after.
- **Suite:** 734 tests, 733 pass in the full run. The one failure was a speed test on a loaded machine; its file passes when run alone.

**The first set, measured for the first time** (102 muscles, both sides; surface points from a 5 mm mesh, depth by the shapes' distance field, which is approximate inside a union):

| Body, pose | Muscles > 0.5 mm in bone | Surface points in bone | Worst | Pairs overlapping > 1 mm | > 10 mm | Worst |
|---|---|---|---|---|---|---|
| ref, bind | 87 | 3.7 % | 19.7 mm | 168 | 47 | 25.6 mm |
| male, bind | 86 | 3.7 % | 18.1 mm | 168 | 45 | 25.1 mm |
| female, bind | 86 | 3.7 % | 17.0 mm | 165 | 38 | 23.3 mm |
| varied, bind | 87 | 3.7 % | 18.4 mm | 166 | 46 | 24.8 mm |
| ref, squat | 92 | 4.2 % | 18.1 mm | 221 | 88 | 25.7 mm |
| ref, leg extension | 89 | 3.8 % | 22.7 mm | 173 | 55 | 25.7 mm |
| ref, curl | 86 | 3.9 % | 18.4 mm | 166 | 54 | 25.6 mm |

- Deepest in bone (ref): rectus abdominis 19.7, splenius and semispinalis 18.3, gastrocnemius 17.4, posterior deltoid 14.4 mm. Deepest overlaps: rectus femoris and vastus lateralis with vastus intermedius (about 25), gastrocnemius with soleus (22), adductor magnus with gracilis and semimembranosus (20).
- These are drawn shapes, authored to look right from outside; they were never kept apart. Attachments are counted too, so some depth in bone is by design. No limit has been set for them.

## Muscles checked by eye in the squat, leg extension and curl (2026-12-25)

Muscle and bone layers looked at close up on the reference, male and female bodies; only faults that showed were corrected. Sizes and paths changed here are authored, by eye.

- Bent knee: the kneecap was fixed to the thigh, so its tendons bowed out in a hoop. It now glides as the knee bends (`GLIDE`, authored), the quadriceps tendons reach it and the patellar ligament is seated on the tibial tuberosity. The kneecap stays inside the skin in the squat, leg extension, leg press and curl on all three bodies.
- Front of the thigh: vastus intermedius reached the surface beside rectus femoris; it is now deep to it.
- Lower ribs and the upper corner of the shoulder blade came through the external oblique and trapezius; the muscles now pass over them, and the ribs are drawn in with the waist.
- Pinholes in the flat muscles: drawn at least 8 mm thick in the demo, on a 5 mm grid for the female body.

Against the table above (reference body): pairs overlapping over 10 mm squat 88 → 82, leg extension 55 → 49, curl 54 → 48; worst overlap about 25.7 → 22.2 mm; pairs over 1 mm up by two in each; share of points in bone unchanged. All 108 exercises: floor contact within 1 mm of before; over-stretched skin edges 7001 → 7088 reference, 6843 → 6765 male, 7427 → 7304 female.

Tests: 732 of 734 in the full run, on a loaded machine; the two that failed are CPU-time budgets on layers not changed here, and both pass when run alone.

Not changed: blunt muscle ends (triceps, calves, forearms) and overlaps hidden under other muscles.

## Muscle ends tapered (2026-12-29)

A belly used to narrow into its tendon over a fixed tenth of its length, about one row of the drawn surface, so it ended square. Each belly can now set that length (`taper` in `layer.ts`; a tenth unless given), and the red fibre runs down into it. Set for the triceps, forearm, calf and shin muscles; the values are authored, by eye. Looked at close up on the reference, male and female bodies in the curl and squat.

Reference body, against the section above: pairs overlapping over 10 mm squat 82 → 80, leg extension 49 → 47, curl 48 → 47; worst overlap 22.4 mm (was about 22.2); share of points in bone 4.2 / 3.8 / 3.8 %. All 108 exercises: floor contact unchanged; over-stretched skin edges 7088 → 7074 reference, 6765 → 6770 male, 7304 → 7307 female.

Tests: 732 of 734 in the full run; the two that failed are the same CPU-time budgets, and both pass when run alone.

Not changed: the blunt ends of the thigh muscles, and overlaps hidden under other muscles.

## Thigh muscle ends tapered (2026-12-29)

The same `taper` set for the quadriceps, adductors (not pectineus), hamstrings, sartorius, gracilis and tensor fasciae latae; authored, by eye. Rectus femoris, vastus lateralis, vastus medialis and adductor longus are also drawn with more rows (5 steps a span, was 3). Looked at close up on the reference, male and female bodies in the squat and leg extension.

Reference body, against the section above: pairs overlapping over 10 mm squat 80 → 72, leg extension 47 → 45, curl 47 → 43; worst overlap unchanged at 22.4 mm; share of points in bone 4.2 / 3.8 / 3.9 %. All 108 exercises: floor contact unchanged; over-stretched skin edges up by about 1 % at most: 7074 → 7150 reference, 6770 → 6811 male, 7307 → 7333 female.

Tests: 734 of 734.

Not changed: the upper end of the iliotibial band is ragged where it sinks into vastus lateralis, and overlaps hidden under other muscles.

## Iliotibial band laid on the muscle (2026-12-29)

The upper half of the band ran up to 7 mm under the surface of vastus lateralis and came out of it ragged. Its path now follows the measured surface of vastus lateralis (the same in the reference, male and female bodies), and the lower end of tensor fasciae latae is moved out with it so the two still meet. In the demo, points drawn as red fibre now take their muscle group from the nearest fibre, not from a tendon beside it, which had left flecks of the wrong colour along the band.

Reference body, against the section above: pairs overlapping over 10 mm squat 72 → 70, leg extension 45 → 43, curl 43 → 41; worst overlap unchanged. All 108 exercises: floor contact unchanged; over-stretched skin edges 7150 → 7150 reference, 6811 → 6809 male, 7333 → 7335 female. Tests: 734 of 734.

Not changed: overlaps hidden under other muscles.

## Shoulder and back in four exercises (2026-12-29)

Looked at close up on the reference, male and female bodies in the shoulder press, lat pulldown, chest press and row. Fixed what showed:

- The deltoid turned forward with the upper arm and left the back of the joint bare. Its rings now follow where the arm points, not its turn about its own length (`swing` in `layer.ts`).
- The upper arm bone came through the deltoid with the arm overhead. In the demo, the outer side of the shoulder now follows the arm from the humeral head down.
- The latissimus had a white hoop at the armpit; it is now fleshy there. The top of the trapezius stood out in two points; it now lies on the neck and skull.
- In the demo, frayed borders between muscle colours are smoothed, and a small island of one colour inside another muscle takes that muscle's colour (one was a trapezius patch on the female latissimus).

The new points and distances are authored, by eye.

Reference body, against the section above: pairs overlapping over 10 mm bind 34 → 34, squat 70 → 72, leg extension 43 → 42, curl 41 → 42; worst overlap unchanged at 22.4 mm; share of points in bone 4.2 / 3.7 / 3.9 %. All 108 exercises: floor contact within 2 mm; over-stretched skin edges 7150 → 6999 reference, 6809 → 6662 male, 7335 → 7982 female (at most 31 more in one exercise, on the torso; the worst stretch is no more than 0.2 higher). Tests: 734 of 734.

Not changed: overlaps hidden under other muscles.

## Resting on the floor (2026-12-29)

The poses are written for a slimmer figure, so the layered body sank into the floor. The demo now sets each body down on what it is on, measured from its own skin (`demo/floor.mjs`), after the pose and before the skin moves:

- Lying and seated exercises lift the trunk until the back or seat rests on the mat; planted feet stay.
- Feet are raised by as much as their soles would go under the floor, at machines and benches too. The two calf raises are left out: their heels are meant to drop below the step.
- Plank and side plank rest on the forearms, palms flat, fingers in line with the forearm. In a push-up the body comes down with its hands.
- Burpee hands turn flat on the way down instead of after landing.
- Corrections come and go over a few frames, so that joints do not snap.

The body moves in the demo only; the poses in `src` are unchanged. Heights and speeds are authored or tuned by eye.

Lowest skin, mm from the floor (the mat is 12 mm thick), reference / male / female, before → after:

| Exercise | Before | After |
| --- | --- | --- |
| Crunch | −46 / −45 / −52 | 5 / 5 / 4 |
| Russian twist | −12 / −13 / −20 | 8 / 10 / 8 |
| Plank | −15 / −22 / −23 | 0 / 0 / 1 |
| Side plank | −15 / −21 / −23 | 0 / 0 / 2 |
| Lunge, rear toes | −27 / −26 / −21 | −3 / −1 / −2 |
| Bench press, feet | −18 / −23 / −21 | −3 / −3 / −3 |

Burpee over a whole rep at 240 frames: hands −3 mm at worst, toes −7 mm for a moment on landing (reference), 0 to −1 on the others. `demo/check.mjs` takes 8 samples a rep, too few for the hands' eased turn, and reads −13 to −18 mm there. All 108 exercises: elsewhere nothing deeper than 5 mm; hands on handles unchanged; over-stretched skin edges 6999 → 7036 reference, 6662 → 6790 male, 7982 → 8135 female, mostly in the push-up and plank. Cost under 0.1 ms a frame. Tests: 734 of 734; none of them covers this step.

Left: in the glute bridge the back of the head presses about 1 cm into the mat.

## Phone speed (2026-12-29)

Measured in Chrome with a phone-sized page (390 × 844 at 3×), a 4× slower processor and a 20 Mbit/s, 60 ms network, male body in the squat unless said. The graphics chip was a desktop one, so this shows loading and processor time, not how smoothly a real phone draws.

| | Before | After |
| --- | --- | --- |
| Page ready, skin | 12.9 s | 2.2–2.6 s (three bodies) |
| Page ready, muscles and bones | 12.7 s | 3.2 s |
| Downloaded, skin | 26.1 MB | 1.4 MB |
| Changing exercise | 0.75–1.0 s | 0.08–0.27 s |
| Triangles a frame, skin | 813k | 610k |
| Page memory | 75 MB | 44 MB |

- Each layer is its own packed file (`demo/pack.mjs`), fetched when first shown. Positions are off by at most 0.004 mm, bone weights by 0.0001.
- A layer's shape is built when first shown and kept from one exercise to the next.
- Shadows are drawn once a frame; the shading pass used to draw them again.
- `quality: "auto"` steps down while frames are slower than 40 a second, and goes back up for good if the steps win nothing. Its thresholds are authored, not taken from real phones. With software drawing it went to the lowest step as intended.
- `scripts/serve.mjs` compresses text.

The same frames before and after, seven body, exercise and layer combinations: 0.05–0.36% of pixels differ by more than 8 of 255. All 108 exercises: floor, hands and largest stretch unchanged; over-stretched edges 7036 → 7034, 6790 → 6793, 8135 → 8138. Clothes cover the same skin.

Left: not tried on a real phone.

## In the package (2026-12-29)

The layered body moved from `demo/` to `src/layered/`, published as `pixelwizards-gym-motion/layered`, with its files in `assets/bodies/`. The demo now uses that entry point.

- All 114 exercises on the three bodies, and on a reshaped male and female: `demo/check.mjs` prints exactly what it did before the move.
- Seven rendered frames before and after: 0.05–0.33% of pixels differ by more than 8 of 255, the same as two runs of the old copy (0.05–0.34%).
- The packed archive, installed in an empty app: production builds with Vite 5.4 and webpack 5.105 show the body, change its layers and exercise, and reshape it. Vite's dev server needs the package left out of its pre-bundling (README).
- Archive 1.2 → 13.5 MB (16.4 MB unpacked).
- Tests: 751 of 751, 11 of them new.
