# Phase 2 gate: Foundations (2026-11-07)

Phase 2 builds the data and tools the realistic body will stand on, and **no new muscle geometry** ([DESIGN.md §12](../../DESIGN.md#12-phases)). The muscles, skin and bones on screen are still the Phase 1 procedural layers that the [audit](../../AUDIT.md) recorded. What is new sits beneath them:
- where things are: landmarks;
- how big people are: ANSUR II;
- what the muscles are: records;
- the skin's template and its map;
- the means to check all of it.

**Status: approved on 2026-11-13 and checkpointed locally.** The checkpoint commit is not pushed (§8). `package.json` is untouched and not in the commit.

- **Your decisions of 2026-11-13, carried out:**
  - landmark groups A–G (§4): all 65 points placed as decided, visually verified, and on your approval listed in the map's `reviewed`;
  - the map fixes F31, F33–F36, F38 and the placement tests F37 (§7, "Resolution evidence");
  - F13 and F17 accepted limitations; F32 accepted provisionally (§7);
  - owners: F19, F22, F26 → Phase 4; F27 → Phase 3 (§7).
- **Your approval, given 2026-11-13:** this gate and the checkpoint commit's contents (§8, §9).
- **Deferred by your decision:** the phone benchmarks, to the Phase 8 performance gate (§5).
- **Release-blocked, not checkpoint-blocked:** Rajagopal's numbers (F15), which must not be pushed to the public repository, and the package contents (F23) (§6).

## 1. Gate criteria

| Criterion (DESIGN §12) | Result | Evidence |
|---|---|---|
| Registry rules pass | **Pass** | `registryProblems()` and `recordProblems()` are empty (test/reference.test.mjs, test/validate.test.mjs). 27 sources: 3 verified, 6 in hand, 18 to verify; 4 reference-only, none of their content in the repo. One source is **release-blocked** (F15, §6). |
| Landmark and population tests pass | **Pass** | 135 landmarks (87 bony, 40 surface, 8 constructed) with definitions, sources and soft-tissue depths. ANSUR II: 61 measures; 4 082 men, 1 986 women; Gaussian conditioning. `fitSkeleton` fits the skeleton to landmark targets and fixes the arm length on fitted bodies. Tests: test/landmarks, fit, reference. |
| Template verified and mapped | **Mapped, corrected, visually verified and approved** | hm08 is pinned by SHA-256, CC0, verified: 13 380 vertices, closed apart from the eyes and mouth, consistently wound outward, 1.666 m tall. Map: 65 landmark vertices, 14 girth loops, 22 masks, 23 contact pairs. After the fixes: 34 no flag, 31 check, 0 magenta; 0 placement-test failures (the pre-fix map fails 20). `"status": "reviewed"`, with all 65 names in `reviewed` ([landmark-review.md](landmark-review.md), §4). |
| Benchmark baseline on the three mobile classes | **Deferred to the Phase 8 performance gate (your decision)** | `examples/bench.html` measures every row of §10.1. A development baseline is recorded on this Mac. The device classes and the formal criterion are recorded for the later gate (§5). |
| No new muscle geometry | **Pass** | Muscles exist as records only: 42 records, 69 parts, 19 compartments (shoulder, chest, back, arm, hip, thigh). The one change to `layer.ts` makes the existing forearm and hand stretch correctly on fitted bodies (the wrist splits bone from hand); on the reference body it changes nothing. |

Tests: **703 tests, 701 pass, 0 fail, 2 todo** (`node --test "test/*.test.mjs"`, after `npx tsc -p .`). The two todo tests are the release checks for F15 and F23 (§6). They fail as expected and are reported, but they do not fail the suite.

## 2. What Phase 2 built

| Item | Where |
|---|---|
| Source registry: every number cites a source with its licence, use and status, and a release block where one applies | `src/anatomy/reference/sources.ts` (`blocked`, `releaseBlockers()`), `schema.ts`, `NOTICE.md` |
| Landmarks: definitions, bone, type, soft-tissue depth model | `src/anatomy/reference/landmarks.ts` |
| Population: ANSUR II, 61 measures by sex, conditioned on what is known | `src/anatomy/reference/populations/`, derived by `scripts/anatomy/derive-ansur.mjs` |
| Skeleton fit to landmark targets | `src/anatomy/fit.ts` |
| Muscle records and compartments (data only) | `src/anatomy/reference/muscles/`, `compartments.ts`; attachments resolved by `src/anatomy/muscle/attachments.ts` |
| Template import and map | `assets/anatomy/hm08-body.bin`, `hm08-map.json`; `src/anatomy/template.ts`; `scripts/anatomy/import-template.mjs`, `map-template.mjs` |
| Landmark review: five checks per landmark (line miss, tolerance, depth, population, relations); the map is left as it is | `node scripts/anatomy/map-template.mjs --review` writes [landmark-review.json](landmark-review.json); report in [landmark-review.md](landmark-review.md) |
| Validation library, the five categories of §11 | `src/anatomy/validate/`: `mesh` (geometric), `anthropometry`, `anatomy`, `motion` (biomechanical), `visual` (the sheet's views, regions, exercise frames and checklist), with `section` for girths and cross-sections. Shared by the tests, the map script and the viewer. |
| Viewer modes 6, 9, 10, and the template | `examples/anatomy.html?mode=attachments` (6), `landmarks` (9), `section` (10), `template`; `window.pins()` lists the template landmarks in view, for labelled shots |
| Benchmark | `examples/bench.html`; `scripts/anatomy/bench.mjs` (headless); results in `docs/anatomy/bench/` |
| Gate sheets | `node scripts/anatomy/shots.mjs --phase phase2` renders the seven sheets below |
| Placement tests (F37): region, adjacency and adjacent-region checks for every template landmark, with the first review's misplacements as regressions | `test/placement.mjs`, `test/placement.test.mjs` |
| Release checks | `test/package.test.mjs` packs the real npm archive and lists it (F23); `test/muscles.test.mjs` "release blocks" (F15) |

## 3. Renders: the image index

Unless stated otherwise, these show the reference body (1.78 m) at the start of the curl, or the template hm08 (1.666 m, A-pose). Each sheet can be redrawn with `node scripts/anatomy/shots.mjs --phase phase2 [--only <sheet>]`.

| # | Sheet | Shows | Findings it shows |
|---|---|---|---|
| 1 | [01-template-masks](01-template-masks.jpg) | **Re-rendered 2026-11-13.** hm08 with its corrected map: landmark vertices (dots coloured by method, rule in yellow; magenta only for a far line miss that is not mesh spacing: none now), girth loops (yellow), region masks; front, left, back, the head front and left, 3/4 | F19 (slim template), F22 (no inframammary fold), F24 (face mask rechecked: it ends at the corrected jaw line), F38 (zygion and gonion now on the cheekbone and the jaw's angle) |
| 2 | [02-template-contacts](02-template-contacts.jpg) | **Re-rendered 2026-11-13** (landmark dots moved; contacts unchanged). Contact pairs: axillae, elbows, groin, knees, under the breast | F22 (the inframammary pair is reserved; the fold itself is missing) |
| 3 | [03-attachments](03-attachments.jpg) | Mode 6: every record's origins (red) and insertions (blue) on the reference skeleton | F13, F14 (records), F16 (thin rib cage front, short lumbar transverse processes), F17 (anconeus, pectineus) |
| 4 | [04-landmarks](04-landmarks.jpg) | Mode 9: bony landmarks (red), surface landmarks (yellow) on their depth lines, constructed (green) | F1, F2 (joint centres), F4, F5 (landmarks on the bone), F6 (knee landmarks high), F7 (C7 low), F9 (elbow), F20 (scapula), F28 (midThigh) |
| 5 | [05-sections](05-sections.jpg) | Mode 10: transverse at mid-thigh, chest and waist; coronal through the hips; sagittal at the midline and through the left leg | F22 (mouth interior), F25 (trunk cavity reads as fat), F26 (empty band at the knees), F27 (femur medial and anterior) |
| 6 | [06-landmarks-head-trunk](06-landmarks-head-trunk.jpg) | **Re-rendered 2026-11-13 from the corrected map.** Template landmark vertices, labelled by review status (white: no flag; amber: check; magenta). Panels: face front and left, left shoulder, shoulders and chest, neck and back, trunk left, pelvis front, left and behind | Resolution of F35 (trunk), F36 (acromion on the bone's edge), F38 (zygion on the cheekbone, gonion at the jaw's angle); F21 (xiphisternale level with the nipples) |
| 7 | [07-landmarks-limbs](07-landmarks-limbs.jpg) | **Re-rendered 2026-11-13 from the corrected map (including the heel).** The same for the left limbs: the elbow front, outside and behind; the wrist and hand front and outside; the palm side; the knee inside, front, outside and behind; the ankle and foot front, outside and behind | Resolution of F31 (epicondyles across the hinge; metacarpalHead3 on the knuckle), F33, F34 (knee cluster in order); the heel on pternion |

Of these, 01–05 are the five sheets from before this review, and 06 and 07 were added for it. 01, 02, 06 and 07 show the template map and were re-rendered after the corrections; 03–05 show the reference body, which the corrections don't touch, and are unchanged. The tests (F3, F10, F11, F11a, F30), the registry and package (F12, F15, F18, F23) and the benchmark (F29) have no picture; their evidence is named in §7.

![template masks](01-template-masks.jpg)
![sections](05-sections.jpg)

The visual checklist of §11.4 (`CHECKLIST`, `checklistTable()`) starts at Phase 3, when muscle geometry exists.

## 4. Template landmark review

The full report is [landmark-review.md](landmark-review.md): all 65 points with their vertices, methods, anatomical targets, positions, tolerances, line misses, depths, statuses and flags; what changed; the decisions carried out with their visual checks; before-and-after numbers; the ANSUR II measures and the relations; and close-ups 06 and 07.

- **All 65 are marked reviewed, on your approval of 2026-11-13.** `assets/anatomy/hm08-map.json` (SHA-256 `7eccacdb…c762c`) is `"status": "reviewed"` with all 65 names in `reviewed`. Its landmark vertices are the ones verified (the map before the marking was `3dc4fd56…46dba`; only `status` and `reviewed` differ). Regeneration keeps a reviewed vertex and warns if the rules would now propose another.
- **Automatic status:** 34 no flag, 31 check, 0 magenta (first review: 20, 43, 2).
- **Placement tests (F37):** 0 failures on the corrected map; the pre-fix map fails 20.
- **Your decisions, carried out:**

  | Group | Count | Your decision | Result |
  |---|---|---|---|
  | A | 21 | Accept after visual confirmation | Confirmed in 06 and 07. The roll fix moved the styloids slightly and put the heel on its lateral flank; the heel is now placed as pternion (the most posterior heel vertex) and confirmed |
  | B | 10 | Re-place after F31 | Re-placed by the roll-aware limb map; confirmed (07 elbow, hand) |
  | C | 12 | Re-place after F33/F34 | Patella and fibular head by the knee rule, the rest re-cast; malleoli unchanged (world-height artefact); confirmed (07 knee, ankle) |
  | D | 14 | Re-place after F35 | Re-cast with each body's own trunk depth; confirmed (06), with the xiphisternale relation (F21) and a lateral ASIS noted |
  | E | 2 | Verify the acromion against the bone | Placed by shape on the acromion's lateral edge; confirmed (06 shoulder) |
  | F | 2 | Accept with a qualification | Now on the medial edge of the ball of the foot; 4.5 mm line miss (tolerance 4), at hm08's vertex spacing |
  | G | 4 | Re-place after F38 | Zygion on the cheekbone in front of the ear, gonion at the jaw's angle; confirmed (06, 01) |

- **Done on your approval:** all 65 names are in `reviewed`, so regeneration keeps them.

In the viewer, `examples/anatomy.html?mode=template`, hovering a vertex shows its name and line miss.

## 5. Benchmark, and the deferred phone requirements

**Your decision: the phone benchmarks are deferred to the later performance gate** (Phase 8, "Tiers and regression"). They are not a Phase 2 checkpoint blocker.

**Recorded for that gate, as formal acceptance criteria:**
- **Device classes:** each runs `examples/bench.html` in its own browser and saves the result as `docs/anatomy/bench/<class>.json`.
  1. Low-end Android, Mali-G52 class GPU.
  2. Mid-range Android, Pixel 6a or Galaxy A5x class.
  3. iPhone 13 or newer.
- **Vertex budget:** the mid-range tier may draw at most **150 000 vertices** with all layers, under §10.3. This is a pass or fail criterion of the performance gate, not a guide.
- **Today's count:** 541 092 vertices with all layers (curl), 3.6 times the budget. The excess is Phase 1 placeholder geometry: SDF bones (215k) and procedural muscles (214k), dense rather than detailed. Phase 3 (muscle architecture) and Phase 4 (template skin, baked bones) replace them, and the count must be re-measured there. The Phase 8 gate checks it on the devices.

**Development baseline**, for regression on this machine only: [`docs/anatomy/bench/baseline.json`](../../bench/baseline.json), a copy of `dev-mac.json`. It was taken on this Mac (8 cores) in headless Chrome on its GPU (Metal), with 120 frames per case in a 640 × 480 frame. These numbers are not budgets: vsync holds the frame rate at 60, and the JS heap is cumulative over the run's page loads.

| All layers | Curl | Squat | Press |
|---|---|---|---|
| Vertices drawn | 541 092 | 544 132 | 547 584 |
| Triangles drawn | 1.08 M | 1.09 M | 1.10 M |
| Draw calls | 122 | 122 | 122 |
| CPU per frame (solve + rig + render) | 1.66 ms | 1.35 ms | 1.24 ms |
| GPU per frame (timer queries) | 5.3 ms | 4.9 ms | 5.1 ms |

| Per layer (curl) | Draw calls | Vertices |
|---|---|---|
| Skeleton | 19 | 215 212 |
| Muscles | 102 | 214 375 |
| Skin | 1 | 111 505 |

- **Build:** 7.6 s cold, 0.12 s cached (122 parts). The store holds 33 MB.
- **Per-frame uploads:** no vertex buffer is rewritten, because skinning runs on the GPU. Each frame uploads 4.5 kB of bone textures and 1.9 kB of uniforms.
- **GPU buffers:** 45 MB.
- **Collision:** none yet. It arrives with Phase 3 (muscle packing) and Phase 6 (deformation), so its column reads "not yet".

## 6. Licences and packaging

### Rajagopal 2016 (F15): numbers release-blocked

**Cleared 2026-12-24.** The agreement was read on simtk.org/projects/full_body. It is the standard MIT licence, "Copyright (c) 2015, Stanford University", which permits redistribution and modification if the notice is included. NOTICE.md now carries it, and the owner cleared the block. The opensim-models copy we read states no licence of its own; we take the original's to cover it. The history no longer needs rewriting for this reason (§8). The rest of this section is the record as it stood before.

| | |
|---|---|
| Model | Rajagopal A, Dembia CL, DeMers MS, Delp DD, Hicks JL, Delp SL. *Full-body musculoskeletal model for muscle-driven simulation of human gait.* IEEE Trans Biomed Eng 2016;63(10):2068–2079, doi:10.1109/TBME.2016.2586891 |
| Exact version used | `Models/Rajagopal/Rajagopal2016.osim` in opensim-org/opensim-models at commit `d9b05d470b1a481c222372c85b75772faf8f7792`, SHA-256 `3f5c5f23…376bf4`, retrieved 2026-11-07. Per that folder's README, it is modified from SimTK's distribution: converted to the OpenSim 4.5 file format, with `fiber_damping` set to 0.1 for all muscles. SimTK's current download is FullBodyModel-4.0.zip (2018-10-12); the earlier one is FullBodyModel.zip (2016-04-04). |
| Licence | **Unverified.** SimTK (simtk.org/projects/full_body) labels the downloads "MIT Use Agreement", but the agreement's text sits behind its download script and has not been read. The opensim-models repository has no LICENSE file; its README and the model's README state no licence; the .osim file states none. |
| Attribution | **Unverified until the agreement is read.** As things stand, we cite the paper and the model in NOTICE.md and in each value's citation. If it is MIT-style, the copyright and permission notice must go with substantial portions; whether derived numbers count is part of what needs confirming. |
| Permitted uses | **Unverified.** To confirm: may numbers read from the model (maximum isometric force, optimal fibre length, pennation) be redistributed, as derived data, under our MIT licence? |
| What we hold | Maximum isometric force, optimal fibre length and pennation for **28 hip and thigh muscle parts**, as a table in `src/anatomy/reference/muscles/build.ts`. The model file itself is not committed. |
| Status | **Release-blocked.** The registry entry carries `blocked` (`src/anatomy/reference/sources.ts`), and NOTICE.md says so. `releaseBlockers()` lists the blocked sources a set of citations uses. A test records the block (`test/muscles.test.mjs`, "records which sources are release-blocked"), and a `todo` test, "release: no muscle number cites a release-blocked source", must pass before a release ships. |
| To clear it | Read the SimTK agreement, or ask the authors or SimTK. If it permits redistributing derived numbers, record the exact terms and the attribution, remove `blocked`, and turn the todo into a normal test. If not, replace the numbers with sources we may ship, such as Ward 2009 and Handsfield 2014 facts, cited as facts. |

**A note on the checkpoint:** this repository is public on GitHub, and `build.ts` holds the numbers. A local commit ships nothing. A *push* of a branch containing them would redistribute them. **Your decision (2026-11-13):** the numbers stay release-blocked and are not pushed to GitHub until redistribution rights are verified. A local checkpoint may include them; a branch containing them is not pushed (§8).

### Package contents (F23)

- **Requirement:** a published package must contain `assets/anatomy/hm08-body.bin`, `assets/anatomy/hm08-map.json` and `NOTICE.md`, alongside `dist/` and `LICENSE`. The template is what the anatomy is built on, and NOTICE.md carries the attribution its sources need.
- **Today:** `package.json` lists only `"files": ["dist", "src", "README.md", "CHANGELOG.md"]`, so none of the three would ship.
- **package.json is untouched.** It has your own uncommitted edits (the description's ellipsis and `packageManager`). It is left alone and will be excluded from the Phase 2 checkpoint commit.
- **Test:** `test/package.test.mjs` runs `npm pack` with scripts skipped, into a temporary folder, and lists the real tarball.
  - "packs the library and its licence" passes.
  - "contains the anatomy's assets and notices" is a `todo`. It fails today, as it should, without failing the suite.
  - Before a release, add `assets` and `NOTICE.md` to `"files"`, and make the todo a normal test.

## 7. Findings

Each finding is listed with:
- **Severity.** *High*: wrong anatomy or a legal or packaging gap that later work would build on. *Medium*: a measurable error with a known owner. *Low*: minor, or tooling only. *Info*: a recorded fact, not a defect.
- **Status.** *Resolved* only where evidence is named. *Accepted limitation* where it stays, by design. *Open* otherwise.
- **Owner:** the phase that fixes it, from DESIGN §12. DESIGN names no phase for skeleton corrections. Since muscles are packed on the bones in Phase 3, I propose they start Phase 3; this is marked "3 (proposed)".
- **Blocks:** whether it blocks the Phase 2 checkpoint, a later gate, or a release.

### Status

| # | Finding | Severity | Status | Owner | Blocks Phase 2 checkpoint? | Blocks later | Evidence |
|---|---|---|---|---|---|---|---|
| F1 | Rig knee 27.5 mm off the ISB knee centre | Medium | Open | 3 (proposed) | No | Phase 6 (§11.5 joint arcs); release | 04 |
| F2 | Rig elbow 16 mm distal of the epicondyle midpoint | Low | Open | 3 (proposed) | No | Phase 6; release | 04 |
| F3 | Bell hip centre within 9.5 mm of the rig hip | Info | Resolved: no defect | – | No | No | test/landmarks.test.mjs:143 |
| F4 | 24 skeleton landmarks 0.5–5.4 mm off the bone | Low | Accepted limitation (stated in each `approx`) | 3 (proposed) may tighten | No | No | 04; landmarks.ts |
| F5 | Rhinion and knuckles snapped through thin plates | Low | Resolved | – | No | No | test/landmarks.test.mjs:57 ("lie on the bone surface"), :66 (outward normals) |
| F6 | Knee landmarks high on the femur (mid-patella +2.5 to +3.7 SD) | High | Open | 3 (proposed) | No | Phase 4 (template fit uses them); release | 04 knee |
| F7 | C7 about 3.5 cm low (−2.2 to −3.1 SD) | Medium | Open | 3 (proposed) | No | Phase 4; release | 04; 06 (cervicale) |
| F8 | Head scales with stature only; heads large | Medium | Open | 5 (variation) | No | Phase 5; release | test/fit.test.mjs (z-scores) |
| F9 | Lateral epicondyle 2.8 cm above radiale (1–1.5 cm expected) | Medium | Open | 3 (proposed) | No | Phase 4; release | 04 |
| F10 | Side plank hand 11 mm into the trunk on a fitted 1.80 m woman | Low | Open (capped in test) | 7 (devices and motions refit) | No | Phase 7 | test/fit.test.mjs |
| F11 | Bench dip overextends the shoulder 28° (baseline), fitted +1.8° | Low | Open (pre-existing; capped at 31°) | 7 | No | Phase 7 | test/fit.test.mjs |
| F11b | Solver lets symmetric device fits slide sideways (cm) when a device is mm-infeasible | Medium | Open (found 2026-12-15 during F1/F2; worked around per device) | 7 (devices and motions refit) | No | Phase 7 | phase3/f1-f2-joint-centres.md |
| F11a | Reference body's arms short; fixed on fitted bodies only | Medium | Resolved on fitted bodies; accepted limitation for `bodyOf({})` | 7 (retire the reference proportions) | No | Phase 7 | test/fit.test.mjs:28 (wrist height within 0.5 SD unfitted) |
| F12 | DESIGN §3.1 layer order is the reverse of schema.ts | Low | Open (records follow schema.ts) | DESIGN revision 3 | No | No | schema.ts |
| F13 | Muscle record deviations from §3.1, on purpose | Info | **Accepted limitation** (your decision, 2026-11-13) | 3 | No | No | records; 03 |
| F14 | 35 of 69 parts await numbers (shoulder, chest, back) | Medium | Open | 3 | No | Phase 3 gate | test/muscles.test.mjs (report) |
| F15 | Rajagopal licence unverified | High (legal) | **Resolved 2026-12-24**: MIT licence read, credited, block cleared (§6) | You (licence) | No | No | NOTICE.md; test/muscles.test.mjs |
| F16 | Rib cage front thin, lumbar transverse processes short, shallow supraspinous fossa | Medium | Open | 3 (proposed) | No | Phase 3 (attachments); release | 03 |
| F17 | Anconeus with the arm, pectineus medial | Info | **Accepted limitation** (your decision, 2026-11-13) | – | No | No | records; 03 |
| F18 | Rig `hand` is the grip, not the wrist | Info | Accepted limitation (documented convention) | – | No | No | layer.ts |
| F19 | hm08 slim against ANSUR II (wrist −4.5 SD, chest −2.1, bimalleolar −4.1) | Info | Accepted limitation (it is a template; the Phase 4 fit moves it) | **4** (your decision) | No | Phase 4 | 01; map-template.mjs; landmark-review.md |
| F20 | Scapula's inferior angle 29 mm off its line (misattributed: hm08 map, not the skeleton) | Medium | **Resolved** (Phase 3, 2026-12-15): skeleton landmark 0.09–0.42 mm from the drawn scapula on all 4 bodies; hm08 line miss 6.3 mm after E35 (F35) | – | No | No | 04; 06; phase3 GATE.md |
| F21 | On hm08 xiphisternale lies 3 mm above the nipples | Low | Map part resolved by F35 (sternum no longer compressed: 122 mm sternal angle to xiphisternale, ours 130; pubis within 4 cm of the trochanters). One relation still fails, recorded, not loosened | 3 (proposed): the relation's assumption on a body with breasts; skeleton F16 | No | Phase 4 | 06 chest; review relations |
| F22 | hm08 has the mouth's interior and no inframammary fold | Low | Open | **4** (your decision) | No | Phase 4 | 01, 02, 05 |
| F23 | Package "files" omits assets/ and NOTICE.md | High (packaging) | Open: **release-blocked** (§6) | You (package.json) | No | **Release** | test/package.test.mjs (todo) |
| F24 | Face mask from the chin to the hairline, in front of the ears | Low | **Resolved; rechecked after F38:** 3 611 vertices, the jaw line follows the corrected gonion, off the neck and ears | 2 | No | No | 01 head panels (2026-11-13) |
| F25 | Mode 10: trunk cavities read as fat | Low | Open (stated in the key) | 4 (visceral fat, cavity) | No | No | 05 |
| F26 | Coronal section: empty band at the knees | Medium | Open | **4** (your decision) | No | Phase 4 | 05 |
| F27 | Femur medial and anterior at mid-thigh | Low | Open | **3** (your decision) | No | Phase 3 | 05 |
| F28 | midThigh between trochanter and tibiale, by definition | Info | Accepted (by design, as ANSUR places it) | – | No | No | 04 |
| F29 | 541k vertices against the 150k mid-range budget | High (performance) | Open; device runs deferred (§5) | 3–4 replace; 8 gates | No (deferred by you) | **Phase 8 performance gate; release** | bench/baseline.json |
| F30 | Validation library adopted; one test expectation corrected | Info | Resolved | – | No | No | test/validate.test.mjs passes; map regenerated byte-identical |
| F31 | The limb map dropped each bone's roll: epicondyles on the elbow's front and back, radiale proximal, metacarpalHead3 on the palm | High | **Resolved** | 2 | No | No | Evidence E31 below; 07 elbow and hand; placement tests |
| F32 | hm08's upper arm is short: acromion–radiale 250 mm against 319 ± 11 (−6.6 SD; joints 228 mm apart) | Medium | **Accepted provisionally** (template proportion), with documented limitations | **4** (fit safeguards for a large upper-arm stretch, §6.4) | No | Phase 4 | landmark-review.md, ANSUR table; details below |
| F33 | Malleoli read as level on hm08 | Medium | **Resolved**: a world-height artefact of the shin's 9.4° tilt; along the shin the medial is 9.3 mm higher; vertices unchanged. Bimalleolar −4.1 SD stays as F19 | 2 | No | No | E33 below; 07 ankle |
| F34 | Knee cluster on hm08: patella 67 mm above tibiale, the fibular head at the plateau | High | **Resolved** on the map (patella 13 mm above tibiale, fibular head 19 mm below, tuberosity 25 mm below). Our skeleton's own F6 stays open | 2 (map); F6 3 (proposed) | No | No | E34 below; 07 knee |
| F35 | The trunk map scaled depth by stature only | High | **Resolved** | 2 | No | No | E35 below; 06 |
| F36 | Acromion on the deltoid | Medium | **Resolved**: placed on the acromion's lateral edge by shape | 2 | No | No | E36 below; 06 shoulder |
| F37 | The review's tools missed misplaced points; the viewer's magenta showed only the line miss | Low (tooling) | **Resolved**: placement tests (region, adjacency, adjacent region), regressions for every misplacement found by eye; magenta excludes mesh spacing | 2 | No | No | E37 below; test/placement.test.mjs |
| F38 | The head map didn't fit hm08's head: zygion at the ear, gonion on the neck | High | **Resolved** | 2 | No | No | E38 below; 06 face, from behind; 01 head |

Nothing is marked resolved without evidence named in the table. *Resolved:* F3, F5, F24, F30, F31, F33–F38; F11a on fitted bodies only; F21's map part. *Accepted limitations (your decision):* F13, F17; F32 provisionally.

### Details

Recorded during the phase and not fixed here, by design. Each is owned by a later phase or needs your decision.

- **F1 Knee.** The rig's knee joint (shin origin) is 27.5 mm below and 9 mm in front of the femoral epicondyle midpoint (the ISB knee centre). The rig turns the knee about the joint line, not about the condyles' centre. This affects the knee arc in squats and leg curls. Recorded, not changed.
- **F2 Elbow.** The rig's elbow (forearm origin) is 16 mm distal of the humeral epicondyle midpoint. A smaller error, with the same cause.
- **F3 Hip.** Bell 1990's hip centre from the ASISs is 9.5 mm from the rig hip joint, inside Bell's own error. Good.
- **F4 Landmarks off the bone.** 24 of the skeleton's original 34 landmarks sit 0.5–5.4 mm off the bone surface: nasion, menton and inion inside; the femoral epicondyles and sternal notch outside; tragion is a soft-tissue point. Kept as they are, because other tests depend on them, and stated in `approx` where over 2 mm.
- **F5 Rhinion and the knuckles.** Snapped points were at first on the wrong side of thin plates; corrected and checked by hand. The on-bone and outward-normal tests now cover them.
- **F6 Knee landmarks.** On fitted bodies (ANSUR, unfitted), mid-patella height is +2.5 to +3.7 SD (about 4 cm high) and the lateral femoral epicondyle +0.6 to +1.2 SD, while tibiale (fitted) is exact. The patella and condyles sit high on the femur relative to the tibial plateau, consistent with F1. This is the skeleton's shape, not its sizing. On hm08 the knee is now placed by rule from tibiale (F34), so the error no longer carries onto the template.
- **F7 C7.** Cervicale height is −2.2 to −3.1 SD (about 3.5 cm low), with the sternal notch and acromion exact. Either the neck's base sits low on our thorax, or the spine is too kyphotic at C7.
- **F8 Head.** The head scales with stature only. Head length is +0.4 to +2.1 SD and bizygomatic breadth +1.0 to +2.9 SD for women (+1.3 SD for a 1.78 m man), so heads come out large. The head needs its own size from the population (headlength, headcircumference), not the body's scale.
- **F9 Elbow landmarks.** On a fitted body the lateral epicondyle is 2.8 cm above radiale; anatomically it is about 1–1.5 cm. With F2 (rig elbow 16 mm below the epicondyle midpoint), the humerus's epicondyles sit about 1.5 cm too proximal. Radiale, the styloids and wrist height are right.
- **F10 Side plank on narrow-shouldered bodies.** The hand resting on the hip is retargeted with the shoulder's breadth (retarget.ts, `shoulder` offset), not the hip's. On a fitted 1.80 m woman it presses 11 mm into the trunk (the notice threshold is 5 mm). Recorded and capped in test/fit.test.mjs.
- **F11 Bench dip.** It already overextends the shoulder 28° on the reference body (the baseline). Fitted bodies, with relatively longer forearms, add 1.4–1.8° (under the 3° notice). Capped at 31°.
- **F11a Arms.** The reference body's forearm (elbow to grip) is 6 cm short and its upper arm 2–4 cm short of ANSUR. This is fixed only on fitted bodies (`fitSkeleton`): wrist height, not fitted, lands within 0.2 SD on all four test bodies. `bodyOf({})` is unchanged, because the exercises are authored on it.
- **F11b Solver symmetry (Phase 7, with the F10/F11 device refit).** `solveBody` resists lateral pelvis drift only through its seed term (0.02 per metre) and has no symmetry term. When a mirror-symmetric device is infeasible by a millimetre or two, the least-squares optimum buys those millimetres back with a lateral slide of several centimetres: 14 cm mid-return on the dip machine for a fitted body before its handles were moved during F1/F2 ([f1-f2-joint-centres.md](../phase3/f1-f2-joint-centres.md)). F1/F2 fixed the affected devices by making them feasible; the systemic guard (a symmetry term for mirror-symmetric devices) would shift the whole audit baseline, so it is deferred to the Phase 7 device refit and must be done there.
- **F12 Layer convention.** DESIGN.md §3.1 says layer 0 is the most superficial within a compartment; schema.ts, and every record, says 0 is the deepest. Records follow schema.ts: a muscle's `layer` is its rank in its compartment, 1 being the deepest (0 is bone). DESIGN.md is to be corrected at its next revision.
- **F13 Deliberate deviations from §3.1 in the muscle records.**
  - Numbers are optional, and come only from sources in hand.
  - `fma` is empty everywhere: no FMA ids are filled in yet.
  - Places off any landmark are written as reference bone-frame points (`{p}`), not as normalised `uvw` boxes.
- **F14 Muscle numbers.**
  - Hip and thigh come from Rajagopal 2016 (measured, in hand). Adductor magnus's three adductor bundles are pooled, so those numbers are derived.
  - Biceps, brachialis and triceps come from Arm26 (CC BY 3.0).
  - Shoulder, chest and back have none (holzbaur2007 and langenderfer2004 are not in hand): 35 of 69 parts await numbers.
  - PCSA and volume are stored for none: both models give force, not the specific tension it came from.
- **F15 Rajagopal licence.** See §6: unverified, and its numbers are release-blocked.
- **F16 Reference skeleton gaps found while placing attachments.**
  - The front of the rib cage is thin rods. Costal cartilages are missing between x 3 and 9 cm, and rays at many heights hit nothing until the back ribs.
  - The lumbar spine has short transverse processes. QL and psoas attachments snap to x ≈ 2 cm, where anatomy has 4–5 cm.
  - The supraspinous fossa is shallow.
  - 2 of 277 points stay more than 8 mm off the bone. Both are aponeuroses on soft tissue: pectoralis major's abdominal part on the rectus sheath, and gluteus maximus on the sacrotuberous ligament.
- **F17 Anconeus and pectineus.** Gray's puts anconeus in the forearm's posterior compartment, DESIGN.md §4.4 in the arm's; it is kept with the arm, and noted on the record. Pectineus sits at the anterior/medial boundary; it is kept medial.
- **F18 Hand frame.** The rig's `hand` point is the grip (palm centre), not the wrist. Anything placed "at the wrist" must be placed from the styloids, not from `sk.hand`.
- **F19 hm08 is slim against ANSUR II.** Given its stature, against women its wrist girth is −4.5 SD, its chest −2.1 and its neck −1.6, the rest −0.9 to −1.4 SD. Against men, the wrist is −5.4, the neck −3.2 and the chest −2.8. The wrist loop may also sit low on the hand; check it when fitting. hm08 is a template, not a body: the template fit (Phase 4, §12) moves it to the population, so its proportions say nothing about a fitted body.
- **F20 Scapula.** In the reference skeleton, the inferior angle landmark sits 29 mm off the line it is placed on: the medial border's lower end runs further lateral than drawn.
  - **Resolved in Phase 3 (2026-12-15): misattributed.** The 29 mm was the hm08 template map's line miss before E35, not the skeleton. Re-measured after F1/F2, the skeleton landmark lies 0.14 / 0.09 / 0.29 / 0.42 mm from the drawn scapula (reference / male / female / varied), and hm08's miss is 6.3 mm after E35 ([landmark-review.md](landmark-review.md), F35).
- **F21 Template trunk map.** First review: the sternum compressed (xiphisternale 1215 mm, above the nipples at 1194) and the pubis 60 mm above the trochanters. After F35: xiphisternale at 1197 mm, sternal angle to xiphisternale 122 mm (ours 130), the pubis within 4 cm of the trochanters. One relation still fails: xiphisternale lies 3 mm above the nipples. hm08's nipples sit at 0.717 of stature, which is normal; the relation assumes a flat chest, and on a body with breasts the nipples sit lower. Recorded, not loosened; to revisit with the rib cage (F16).
- **F22 hm08's mouth and fold.** hm08 includes the mouth's interior, which shows in sections through the head. It has no inframammary fold: a shape to add with the breast in Phase 4 (fat and skin). The contact pair is already reserved in the map.
- **F23 Package contents.** See §6.
- **F24 Face mask hairline.** hm08 is bald, so the face's top edge is an estimate, 6 cm above nasion. Fixed in map-template.mjs together with the mask's lower edge, the jaw line from menton to gonion; the mask had been spilling onto the scalp and ears. The jaw line's slope comes from gonion; **rechecked after F38** (2026-11-13): the mask now has 3 611 vertices, follows the jaw to the corrected gonion, and stays off the neck and ears (01 head panels).
- **F25 Mode 10 (section).** With no organs yet, the trunk's cavities fill as "fat": inside the skin, outside muscle and bone. The key says so. Visceral fat or a cavity layer comes with Phase 4.
- **F26 Coronal section.** There is an empty band across both knees at y ≈ 0.52: the procedural skin's section is empty there, because the skin is open or folds into itself. The fitted hm08 replaces the procedural skin in Phase 4; check that the band goes with it.
- **F27 Mid-thigh section.** The femur sits medial and anterior of where cross-section atlases put it, closer to the centre. Review it when the thigh's muscles are built (Phase 3, quadriceps first).
- **F28 Constructed landmarks.** They render where they are defined. midThigh lies between the greater trochanter and tibiale laterale by definition, as ANSUR places it.
- **F29 Benchmark baseline**, pre-tier, on the Phase 1 procedural anatomy.
  - All layers draw 541k vertices and 1.08M triangles in 122 draw calls: skeleton 215k vertices in 19 calls, muscles 214k in 102, skin 112k in 1.
  - Cold build 7.6 s, cached 0.12 s.
  - On this Mac (Metal), CPU per frame is 1.2–1.7 ms (curl: solve 0.35, rig 0.08, render 1.22). The GPU takes 4.9–5.3 ms, held at 60 fps by vsync.
  - No vertex buffer is rewritten per frame; 4.5 kB of bone textures and 1.9 kB of uniforms go up.
  - An earlier software-GL (SwiftShader) run gave meaningless GPU numbers and is not kept.

  These numbers are a same-machine regression reference. The device runs and the 150k budget belong to the Phase 8 gate (§5).
- **F30 Validation library** (src/anatomy/validate/). map-template.mjs now takes its sections from it and regenerates a byte-identical map; template.test.mjs uses its mesh checks. One test expectation was wrong, not the library: a fin on two cube edges counts as two non-manifold edges.
- **F32 hm08's upper arm is short. Accepted provisionally (your decision).**
  - **Measured:** acromion–radiale is 250 mm against ANSUR's 319 ± 11 at hm08's stature (−6.6 SD women, −6.3 men); 197 mm before the fixes, of which the misplaced acromion and radiale made up the rest. hm08's shoulder and elbow joints are 228 mm apart: the remaining gap is the template's own proportion. The forearm is short too (radiale–stylion 214 mm, −3.0 SD).
  - **Documented limitations:** hm08's arm landmarks mark hm08's own elbow correctly (07, placement tests), but its arm proportions are not a population's. Nothing in Phase 2 or 3 reads hm08's arm lengths.
  - **Future ownership: Phase 4.** The template fit must stretch the upper arm by about 25–40% and needs §6.4's safeguards against distortion there (edge-length and quad-angle limits on the arm, checked on the fitted sheets). Phase 4's gate re-measures acromion–radiale on fitted bodies.

### Resolution evidence (F31–F38)

All numbers are hm08's, left side, from [landmark-review.json](landmark-review.json) as the first review measured them (before) and as regenerated now (after). "Along the shin" means along hm08's ankle-to-knee axis.

- **E31, limb roll (F31).**
  - **Fix:** `limbMap` carries each bone's roll from hm08's own hinge plane (upper arm and forearm; thigh and shin; forearm and hand), not a minimal swing.
  - **Numbers:** the epicondyle axis is 10° off the elbow's hinge (was 58°; limit 30°). Radiale lies 19 mm distal of the lateral epicondyle (was 16 mm proximal; anatomy 1–2 cm). metacarpalHead3's normal is (0.94, 0.28, −0.20), facing away from the palm (was (−0.74, −0.67, −0.11), on it). Radiale's line miss is 1.0 mm (was 4.8).
  - **Visual (07):** the medial epicondyle on the inside of the elbow, the lateral and radiale outside, the olecranon behind; metacarpalHead3 on the back of the third knuckle, absent from the palm panel.
  - **Tests:** the placement regressions for the old elbow trio (10047, 10460, 10013) and metacarpalHead3 8997 (facing the palm; on the palm mask) fail on the old vertices and pass on the new.
- **E33, ankle (F33).**
  - **Cause:** a measurement artefact. hm08's shins tilt 9.4° out in its A-pose; in world height that lowers the medial malleolus against the lateral by about 16% of their separation. The vertices were right.
  - **Fix:** the relation and the placement check measure height along the shin.
  - **Numbers:** the medial malleolus is 9.3 mm higher along the shin (anatomy about 1 cm); vertices 12943 and 12988, unchanged. Bimalleolar breadth 56 mm (−4.1 SD) is hm08's slim ankle, F19.
  - **Visual (07 ankle):** the medial malleolus inside and higher, the lateral outside.
- **E34, knee (F34).**
  - **Fix:** a new **rule** method. Mid-patella is cast again 16 mm above tibiale along the shin (ANSUR II: 12–20 mm), the fibular head 15 mm below it (Gray's); each takes the crossed quad's corner nearest that level. Tibiale and the tuberosity are re-cast by the roll fix.
  - **Numbers, along the shin:** mid-patella 13 mm above tibiale (was 67); the fibular head 19 mm below (was 2); the tuberosity 25 mm below (was 21). Patella height z −1.6 / −1.2 (was +2.4 / +2.5).
  - **Visual (07 knee):** the patella on the kneecap, tibiale on the medial plateau, the tuberosity below on the shin's front, the fibular head posterolateral below the plateau.
  - **Tests:** the old patella 11192 is caught ("at the knee joint's level, not up on the thigh"); swapping the fibular head and tuberosity is caught.
  - **Not resolved here:** our own skeleton's high patella (F6), owned by Phase 3 (proposed).
- **E35, trunk depth (F35).**
  - **Fix:** `trunkXf` keeps each point's fraction of the way from the back skin to the front skin, measured on each body at that place (`zExtent`, our skin from `envelopeOf`). The cast prefers skin ahead of the carried point.
  - **Numbers:** carried-point depth to hm08's skin, against ours of 6–25 mm: cervicale +4 mm (was −50), sternal angle +20 (+57), xiphisternale +11 (+50), scapula +12 (−57), pubis +43 (+89). The scapulae go from magenta (29.2 mm line miss) to 6.3 mm. Iliocristale height z −1.1 (was −2.2). The pubis lies within 4 cm of the trochanters (was 60 mm above).
  - **Visual (06):** cervicale at the neck's base; the scapulae's tips at the lower shoulder blades; the sternum's two points in order on the sternum; the crests, ASIS, PSIS, pubis and trochanters where they belong.
  - **Remaining:** the pubis still reads 43 mm deeper than ours (hm08's lower abdomen is fuller); the trochanters' 16 mm line miss is mesh spacing (a crossed-quad corner); the ASIS sits somewhat lateral (inter-ASIS 294 mm). Recorded as qualifications in landmark-review.md.
- **E36, acromion (F36).**
  - **Fix:** placed from hm08's shape: of the top-facing vertices (normal ≥ 0.8 up) above and lateral of the shoulder joint, within 2 cm of its coronal plane, the most lateral. That is the bony edge where the shoulder's flat top turns down, not the deltoid's curve.
  - **Numbers:** (188, 1381, −6) mm, was (209, 1361, −7). Biacromial breadth 376 mm, z +0.3 women / −1.6 men (was 419 mm, +3.1 / +1.0). The point the old cast gave is 29 mm away, on the deltoid.
  - **Visual (06 shoulder, left and front):** on the top of the shoulder at its lateral edge, above the joint.
  - **Tests:** the old vertex 8276 is caught ("above the shoulder joint and lateral of it, within 45° of vertical"); the acromion moved to the neck or into the armpit is caught.
- **E37, the review's tools (F37).** Checks that don't rely on distance thresholds, in `test/placement.mjs`, run by `test/placement.test.mjs` (14 tests):
  - **Anatomical region mismatch:** each landmark's region must contain the hm08 bone segment nearest its vertex (hm08's own skeleton). Caught: gonion on the neck (old 7541); ASIS moved to the thigh, the heel to the shin, metacarpalHead3 to the forearm, zygion and acromion to the neck.
  - **Implausible spatial relations to adjacent landmarks**, in local frames (the ear, the elbow's hinge, the palm, the shin): zygion in front of the ear, between the mouth's corner and the eye, lateral of gonion; gonion below the ear, in front of its back edge, behind the mouth's corner, above menton, facing out; the acromion over the joint, facing up; the epicondyles across the hinge, the olecranon behind, radiale distal; metacarpalHead3 facing away from the palm, distal of the wrist; mid-patella, tibiale and tuberosity in order along the shin; the fibular head below tibiale, lateral of and behind the tuberosity; the malleoli; the heel facing straight back between the malleoli; the first metatarsal head medial and in front of the ankle; the trunk's front and back points. Caught: every misplacement found by eye (old vertex ids), and swapped neighbours (malleoli, epicondyles, fibular head and tuberosity, zygion and gonion).
  - **A landmark on the adjacent region:** not in the elbow or knee crease, on the palm or sole, in the armpit; gonion not on the neck; zygion not on the ear. Caught: the patella, olecranon, medial malleolus, acromion and metacarpalHead3 moved onto those masks.
  - **Result:** 0 failures on the corrected map, 20 on the pre-fix map. During the visual check of the corrections they caught a new regression: the roll fix had moved the heel onto its lateral flank (vertex 12915). The heel is now placed as pternion, and 12915 is kept as a regression case.
  - **Viewer and map:** magenta excludes a far miss whose vertex is a corner of the quad the line crosses (`spacing` in the map); `test/template.test.mjs` requires every miss over 12 mm to be listed there.
- **E38, head (F38).**
  - **Cause:** the head shares the trunk's map (`trunkXf`), so the stature-only depth (F35) pushed zygion back to the ear and gonion onto the neck.
  - **Fix:** the F35 depth fix; both are re-cast through it.
  - **Numbers:** zygion (70, 1535, 70) mm, in front of the ear's front edge (z 34) and between the mouth's corner and the eye; line miss 2.6 mm (was 5.3), no flag. Gonion (49, 1472, 48) mm, below the ear, behind the mouth's corner, facing out; line miss 0.5 mm. Bizygomatic breadth 139 mm (z +0.9 / −0.4).
  - **Visual (06 face front and left; from behind):** zygion on the cheekbone, gonion at the jaw's angle; the gonia no longer show on the back of the neck. 01: the face mask follows the new jaw line (F24).
  - **Tests:** the old gonion 7541 is caught three ways (region, adjacency, adjacent); the old zygion 7581 by adjacency.

## 8. Blockers

### Phase 2 checkpoint blockers

None. Your final approval of this gate, the landmark review (§4) and the checkpoint commit's contents (§9) was given on 2026-11-13, and the 65 landmark names are in `reviewed` in the map.

Everything else you asked for before the checkpoint is done: F31, F33–F38 resolved with evidence (§7); F13, F17 and F32 recorded as accepted limitations; owners changed (F19, F22, F26 → Phase 4; F27 → Phase 3). Not a checkpoint blocker, by your decision: the phone benchmarks (§5).

### Commit and push hygiene

**2026-12-24:** the two Rajagopal rules below are lifted (§6). They stay as the record.

- **No push of the Rajagopal numbers.** The repository is public. `src/anatomy/reference/muscles/build.ts` holds the 28 hip and thigh parts' numbers from Rajagopal 2016 (F15). A local checkpoint commit may include them, but no branch containing them is pushed to GitHub until redistribution rights are verified. The blocking mechanism stays: `blocked` in `sources.ts`, `releaseBlockers()`, NOTICE.md, and the tests in `test/muscles.test.mjs`.
- **History must be rewritten before any push (2026-12-15).** Since F15 the working tree holds no Rajagopal number (the hip and thigh numbers come from Miller 2024 and Ward 2009), but the local commits `0142c45` (Phase 2 checkpoint) and `d7a085c` (Phase 3 checkpoint) still contain them. Before any branch is pushed to a remote, those commits must be squashed or rewritten so that no pushed commit contains a Rajagopal-derived number, and the pushed history must be checked for them. Until redistribution rights are verified, a branch that still contains either commit as-is is never pushed.
- **`package.json` is not modified and not included** in the checkpoint commit.

### Later release and performance blockers

These must be cleared before a release ships, or before the gate named.
- **F15:** Rajagopal's licence verified, or its numbers replaced. The todo test in test/muscles.test.mjs must pass. Until then, nothing containing the numbers is pushed.
- **F23:** `assets/` and `NOTICE.md` in the published package. The todo test in test/package.test.mjs, which packs the real archive, must pass.
- **Phase 8 performance gate (F29):** device runs on the three classes (§5); at most 150k vertices with all layers on the mid-range class; 541k today.
- **Before Phase 4's template fit:** the skeleton corrections that feed the map (F6, F7, F20; F21's relation), and F32's fit safeguards.
- **Before a release of the new body (Phase 7):** every *Open* High or Medium finding in §7 closed or accepted at its owner's gate.

## 9. Sign-off

| | |
|---|---|
| Landmark decisions A–G carried out and visually verified (§4) | ☑ done; ☑ approved 2026-11-13 |
| Map fixes F31, F33–F36, F38 and placement tests F37, before the checkpoint (§7) | ☑ done; ☑ approved 2026-11-13 |
| F13, F17 accepted limitations; F32 accepted provisionally, Phase 4 (§7) | ☑ your decision |
| Owners: F19, F22, F26 → Phase 4; F27 → Phase 3 (§7) | ☑ your decision |
| Renders (01, 02, 06, 07 re-rendered; 03–05 unchanged) and findings F1–F38 accepted (§3, §7) | ☑ approved 2026-11-13 |
| Phone benchmarks deferred to the Phase 8 performance gate (§5) | ☑ your instruction |
| Rajagopal's numbers release-blocked and not pushed until verified (§6, §8) | ☑ your instruction; cleared by you 2026-12-24 ☑ |
| Package contents requirement (F23) kept as a release blocker, with its test (§6) | ☑ your instruction; meeting it is ☐ |
| Phase 2 checkpoint commit (excludes `package.json`; not pushed while it holds Rajagopal's numbers) | ☑ approved 2026-11-13; local only |
