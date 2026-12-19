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
| demo1 | Current-state viewer (`examples/current.html`) | merged |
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
