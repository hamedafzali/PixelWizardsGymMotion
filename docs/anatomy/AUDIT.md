# Anatomy audit — Phase 1 baseline (2026-11-07)

This is the starting point for rebuilding the anatomy as an anatomically grounded body engine. It records what the current layers look like, why they look that way, how far they are from human measurements, and the architecture changes proposed before any of it is rewritten.

Nothing in `src/anatomy/` is production-ready. The motion engine (`bodyOf`, `solver.ts`, `device.ts`, `retarget.ts`, the catalog, the audit) is not affected by this report and is preserved by the plan.

**Verdict:** the skeleton is a usable base. The muscles and skin read as a procedural mannequin, not a human. The cause is the architecture, not tuning: every muscle is the same ribbon primitive, muscles are authored independently of their neighbours, and the skin is a blurred offset of whatever lies underneath. Each defect below traces back to one of the seven root causes in [§3](#3-root-causes).

## 1. Baseline

All images were rendered from `examples/anatomy.html` (reference body, 1.78 m, bind pose unless stated), with landmarks hidden. Panels are labelled row letter + column number, so `04 C2` means sheet 04, row C, column 2.

| Sheet | Content |
|---|---|
| [01-skin-views](audit/01-skin-views.jpg) | skin: front, 3/4, left, back, 3/4 back, right |
| [02-muscle-views](audit/02-muscle-views.jpg) | muscles, same views |
| [03-skeleton-views](audit/03-skeleton-views.jpg) | skeleton: front, left, back |
| [04-skin-regions](audit/04-skin-regions.jpg) | skin: head, torso, pelvis, arm, hand, knee, foot |
| [05-muscle-regions](audit/05-muscle-regions.jpg) | muscles: same regions |
| [06-variants](audit/06-variants.jpg) | fat 0.4, fat 2.2, female fat pattern |
| [07-squat](audit/07-squat.jpg) | skin in the squat (e-squat, t = 0.5 s) |
| [08-press-curl](audit/08-press-curl.jpg) | seated shoulder press; curl with muscles drawn under the skin |

![skin views](audit/01-skin-views.jpg)
![muscle views](audit/02-muscle-views.jpg)

## 2. Visual and anatomical defects

Severity: **S1** means it doesn't read as human, **S2** is a clearly wrong anatomical form, and **S3** is a detail. The root-cause numbers refer to §3.

### Muscles

| # | Defect | Evidence | Cause | Sev |
|---|---|---|---|---|
| M1 | Every muscle is a smooth, lens-shaped ribbon, the "flat bread" look. The pectoralis major is a round shield, and the gluteus maximus a vertical leaf. | 05 B1, 05 C3 | R1 | S1 |
| M2 | Black background shows between neighbouring muscles (thigh, calf, forearm, around the hips), so muscles float instead of packing into compartments. | 02 A1–B3, 05 C3 | R2 | S1 |
| M3 | Fibres always run along the ribbon's length, so pennation can't be shown: the deltoid isn't multipennate and the rectus femoris isn't bipennate. The fibre texture shows parallel stripes everywhere. | `layer.ts` `sheet()`, where fibre = row direction | R1 | S1 |
| M4 | The pectoralis major doesn't converge onto the humerus or form the anterior axillary fold. The latissimus doesn't form the posterior fold. The deltoid sits apart from the arm as a ball. | 05 B1, 05 B3, 02 A1 | R1, R2 | S1 |
| M5 | The abdominal wall reads as white with red stripes. The rectus sheath and oblique aponeuroses are coloured as tendon over the whole front, and the external oblique's muscular flank is drawn white. | 05 B1, 02 A1 | R1 (one tissue per ribbon), R7 | S2 |
| M6 | The knee is built from rectangular white blocks (quadriceps and patellar tendons), with loose tubes for the pes anserinus tendons. | 05 D1, 05 D2 | R1 | S2 |
| M7 | Foot and wrist tendons break into fragments. Cords 3.5–4.5 mm thick are meshed at h = 3 mm. | 05 D3, 02 A1 (feet) | R6 | S2 |
| M8 | The temporalis stands up like a horn, and there are no facial muscles (orbicularis oculi and oris, zygomatics, frontalis, platysma). | 05 A1, 05 A2 | R7 | S2 |
| M9 | Muscles are missing or lumped together. Forearm: "wrist extensors" and "wrist flexors" each stand in for 5–8 muscles. There are no hand or foot intrinsics, gluteus minimus, subscapularis, infrahyoids, quadratus lumborum, popliteus or plantaris. Fibularis longus and brevis are one muscle. | `MUSCULATURE`: 53 named muscles, 102 instances | R7 | S2 |
| M10 | Muscles don't change shape with joint angle. A curl shows no bulging biceps or stretched triceps; each muscle is skinned rigidly to 2 bones. | 08 C1–C3 | R5 | S1 |

### Skin and surface

| # | Defect | Evidence | Cause | Sev |
|---|---|---|---|---|
| K1 | The trunk is a box: 1.54× as wide as it is deep at nipple height (ANSUR men 1.14). There's no pectoral mass, inferior pectoral line, axillary folds, navel or rib-cage taper into the waist. | 01 A1, 04 B1 | R3, R4 | S1 |
| K2 | The face is soft and stair-stepped: voxel steps along the jaw, no eyelids, faint lips, crumpled ears and a deep shadow under the chin. | 04 A1–A3 | R4, R6 | S1 |
| K3 | The neck is thick: 48–51 cm vs ANSUR 40.3 cm (≈ +3 SD). | §2.1 | R3 | S1 |
| K4 | The crotch is 6.3 cm too low and sits 13.6 cm below the greater trochanters (about 7.5 cm in ANSUR). The groin and pubic region are lumpy with pits. | 04 C1, 07 C3 | R3 (soft "groin" forms + closing) | S1 |
| K5 | The buttocks overhang like a shelf, with a hard horizontal fold and bulges on the outer hip. | 04 C2, 04 C3, 01 B1 | R2, R3 | S2 |
| K6 | The back and flanks show a horizontal washboard ripple, like ribs and serratus seen through fat. | 04 B2, 08 A3 | R3, R4 | S2 |
| K7 | The knee has no patella: a pit above it and lumps at the sides. | 04 E1, 04 E2, 07 B2 | R2, R4 | S2 |
| K8 | The hands are claws with sausage fingers: no thenar or hypothenar eminences, no knuckle detail, and the wrist is thin (14.6–15.6 cm vs 17.8 cm, about −3 SD). | 04 D3 | R6, R7 | S2 |
| K9 | The toes are jagged and the sole is flat. | 04 E3 | R6 | S3 |
| K10 | Muscle pokes through the skin in a pose: the deltoid at the shoulder and the wrist tendons in the curl. | 08 C1–C3 | R5 | S1 |
| K11 | Joints deform poorly. The seated hips pinch and the thighs fuse into the groin. The armpit creases sharply. In the squat the groin form hangs down and the knee is a featureless blob. | 08 A1–B2, 07 A1, 07 C2 | R5 | S1 |

### Body variety

| # | Defect | Evidence | Cause | Sev |
|---|---|---|---|---|
| V1 | Fat inflates everything evenly, the head included. A heavy body is the same body made bigger. | 06 B1–B3 | R3 | S1 |
| V2 | "Female" is the male skeleton and muscles with fatter hips. There are no breasts, no narrower shoulders, and the male genital form is still there. | 06 C1–C3 | R3, R8 | S1 |
| V3 | Lean (fat 0.4) barely differs from average. | 06 A1–A3 | R3 | S2 |

### Skeleton (minor)

| # | Defect | Evidence | Sev |
|---|---|---|---|
| B1 | Arms are about 7 cm short against the reference body, and cervicale is 3.8 cm low. Both are known and deferred. | `test/anatomy.test.mjs` todo | S2 |
| B2 | The clavicles lie nearly horizontal and the rib cage looks narrow under the shoulders. Neither has been checked against references yet. | 03 A1 | S3 |

### 2.1 Measured against ANSUR II (men, n = 4082, scaled to stature)

These are tape (convex-hull) girths from cross-sections of the skin mesh at ANSUR landmark heights, with fat = 1. The script lives in the session scratchpad and becomes a test in Phase 2.

| Measure | Model (cm) | ANSUR mean (cm) | z | |
|---|---|---|---|---|
| Chest girth | 110.0 | 107.4 | +0.3 | ok |
| Waist girth (omphalion) | 95.6 | 95.4 | 0.0 | ok |
| Buttock girth | 106.0 | 103.4 | +0.3 | ok |
| Thigh girth (1–4 cm below crotch) | 55.6–56.3 | 63.4 | −1.3 | thin |
| Calf girth | 39.6 | 39.8 | 0.0 | ok |
| Upper arm (relaxed vs ANSUR flexed) | 36.3 | 36.3 | — | slightly large when relaxed |
| Wrist | 14.6–15.6 | 17.8 | about −3 | **thin** |
| Neck (perpendicular to neck axis) | 47.7–51 | 40.3 | about +3 | **thick** |
| Head | 58.4 | 58.2 | 0.0 | ok |
| Crotch height | 79.5 | 85.8 | −1.3 | **low** |
| Hip breadth | 38.3 | 35.1 | +1.3 | wide |
| Chest breadth/depth ratio | 1.54 | 1.14 | — | **boxy** |
| Waist breadth / depth | 34.0 / 24.5 | 33.1 / 24.1 | ≈ 0 | ok |

Girths that match ANSUR don't make a shape correct. The chest girth is right while the section is the wrong shape, which is K1.

## 3. Root causes

**R1: one generic muscle primitive.** 44 of the 53 muscles are built with `F()`: a ribbon five points wide swept along one path, with an elliptical thickness profile. The fibre direction is the ribbon's row direction, and tissue is muscle or tendon per ribbon cell (`layer.ts` `place()`, the `belly` branch). The construction has no idea of an origin area, an insertion area, an aponeurosis, a central tendon or a fan. The only thing that varies between muscles is the path and the widths.

**R2: no relations between muscles.** Each muscle is authored on its own in one bone's frame. Nothing makes neighbours share a boundary, fill a compartment, or keep the order of deep and superficial layers. That leaves gaps (M2), and overlaps that are then blended or blurred away.

**R3: the skin is a closed, blurred offset of everything beneath.** `envelopeOf` grows the union of muscle and bone shapes by a fat thickness taken from the *nearest shape*. It then closes the result morphologically by 3–25 mm, blurs it, and re-sharpens only the face, hands and feet. Fat therefore follows muscle names rather than fat depots. Closing fills the neck, the crotch and the spaces between thighs, and the blur removes landmarks. Female and heavy bodies are the same field with bigger numbers.

**R4: a fixed 5 mm voxel grid and an unstructured triangle soup.** The face, hands and toes are below what the grid can resolve, which is where the steps in the face come from. Surface nets give no edge loops at joints, eyelids or lips, so the surface can't hold creases or deform cleanly.

**R5: linear-blend skinning on every layer, with weights that don't agree.** Each muscle is skinned to the 2 nearest bone frames. The skin uses 4 frames from the nearest shape, ring-smoothed 10 times. Because the layers deform independently they pass through each other (K10). Volume isn't preserved, and nothing contracts or slides.

**R6: thin structures meshed at the global grid size.** Tendons, fingers, toes, eyelids and ears all need a finer grid locally or explicit geometry.

**R7: incomplete inventory, with no reference data behind it.** Origins, insertions and dimensions are hand-placed in code from memory. There is no per-muscle record of sources, architecture, compartment or neighbours, so there is nothing to validate against.

**R8: no anthropometric model.** `Body` varies segment lengths and a girth scale, and fat is a single scalar. Sex changes the fat table only.

## 4. References and licensing

The package is MIT. Anything shipped must be compatible with that, while anything used only to look at or validate against can be under any terms.

| Source | What it gives | Licence | Use |
|---|---|---|---|
| **ANSUR II** (US Army, 2012; 4,082 men, 1,986 women, 93 measures) | girths, breadths, heights; correlations | public data | **ship**: proportion targets, variation, tests |
| **MakeHuman 1.2 system assets** (base mesh, targets) | a quad skin topology with face and hand detail; morph targets for sex, weight, muscle and proportions | **CC0** since 2020 (code is AGPL; assets are separate) | **candidate to ship**: skin topology and variation (see §5.4) |
| **OpenSim full-body model** (Rajagopal et al. 2016) | origins, insertions, via points and wrap surfaces for 80 lower-limb and trunk muscle units, in bone frames; built from 21 cadavers and 24 MRI subjects | MIT Use Agreement | **ship** attachment data for the legs and trunk, with attribution |
| **Muscle architecture**: Ward et al. 2009 (lower limb, 21 cadavers); Lieber & Fridén; arm data from Holzbaur 2005 and Langenderfer 2004 | fascicle length, pennation angle, PCSA, muscle volume | published facts, cited | **ship** as numbers with citations |
| **MoBL-ARMS** upper-limb model (Saul et al. 2015) | arm and shoulder attachments | licence to be confirmed | check before use |
| **BodyParts3D / Z-Anatomy** | 3D meshes of each muscle and bone (one male) | CC-BY-SA 2.1 JP / 4.0, with some NC parts | **reference only**: silhouettes and cross-sections to validate against, never shipped in MIT code |
| **NIH Visible Human** | cross-sections of a real body | NLM licence agreement | reference only (check cross-sections) |
| **Complete Anatomy, Visible Body** | atlas views | proprietary | to look at only; no geometry taken |
| **Skinfold and ultrasound fat studies** (e.g. Durnin–Womersley sites, NHANES skinfolds) | subcutaneous thickness by site, sex and adiposity | published facts | **ship** as fat-depot parameters |

Every muscle record will carry a `sources` field. Where no measured geometry exists, the record is marked `approx` instead of claiming validation.

## 5. Proposed architecture

What stays: `sdf.ts` (still useful for bones and for validation fields), `place()` frames, the worker pool, the IndexedDB cache, the demo, and every motion and device module.

```
src/anatomy/
  reference/      data only: muscle records, fat depots, ANSUR stats, sources
  architecture.ts records → fascicle fields (one generator per architecture type)
  muscle-mesh.ts  fascicle fields → explicit parametric meshes (fixed topology)
  compartments.ts groups, fascia hulls, packing (no gaps, no overlaps)
  fat.ts          depot model: thickness field by region, sex, adiposity
  skin.ts         template skin fitted to anatomy + fat (replaces envelope.ts)
  deform.ts       per-pose: muscle shape from attachments, skin correctives
  variety.ts      ANSUR-driven body parameters → skeleton, muscle scale, fat
  validate/       measurements (girths, sections), checks used by tests and the viewer
```

### 5.1 Reference data (fixes R7)

A typed record per muscle:

```ts
{ name, fma, side, layer: "superficial" | "intermediate" | "deep", compartment,
  architecture: "fusiform" | "unipennate" | "bipennate" | "multipennate" | "convergent" | "flat" | "circular",
  heads: [{ origin: Region, insertion: Region, via?: Pt[], wrap?: Wrap }],
  pennation, fibreLength, pcsa, volume, tendon: { proximal, distal }, aponeurosis?,
  neighbours: string[], landmarks: string[], sources: Source[], approx?: string }
```

Origins and insertions become *regions* on bone surfaces (polylines or patches given relative to bone landmarks), not single points. Records are filled region by region, superficial muscles first, from the sources in §4.

### 5.2 Architecture-specific generators (fixes R1, M1–M6)

Each architecture type maps origin and insertion regions to a **fascicle field**: a set of fibre curves, plus the tendon and aponeurosis surfaces they attach to.

| Type | Construction | First muscles |
|---|---|---|
| fusiform | parallel fascicles gathered into round tendons at both ends | biceps, brachialis, brachioradialis |
| unipennate | fascicles run at the pennation angle from a broad origin onto one side of a tendon sheet | EDL, tibialis posterior, semimembranosus |
| bipennate | a central tendon with fascicles from both sides | rectus femoris, gastrocnemius heads |
| multipennate | several intramuscular septa (the deltoid's acromial part) | deltoid |
| convergent | a fan from a long origin line onto a narrow insertion, with the twist where it is anatomical (pectoralis major's clavicular and sternal parts cross; the latissimus rolls into the axilla) | pectoralis major, latissimus dorsi, trapezius, temporalis |
| flat / layered | sheets with muscular and aponeurotic zones, in layers | external oblique, internal oblique, transversus, rectus with its tendinous intersections and sheath |
| circular | a ring around an opening | orbicularis oris and oculi |

The muscle's volume comes from PCSA × fibre length (scaled to the body). Each fascicle field becomes an **explicit mesh with fixed topology**: a parametric grid over (across, along, through), so it can be re-evaluated every frame without re-meshing. That replaces about 614k marching vertices (7.6 s single-thread CPU) with about 30–60k parametric vertices. Fibre direction and tendon/aponeurosis colour come straight from the field, not from ribbon rows.

### 5.3 Compartments and relations (fixes R2, M2, M4)

Muscles are grouped into anatomical compartments: anterior, medial and posterior thigh; anterior, lateral and posterior leg; anterior and posterior arm; flexor and extensor forearm; the abdominal wall layers; the shoulder girdle. A packing pass runs on the fascicle fields. Muscles push each other and the bones apart, using SDF distances, until each compartment fills its fascia hull without gaps or overlaps, keeping the deep-to-superficial order from the records. The fascia hulls (fascia lata, crural fascia, thoracolumbar fascia, rectus sheath) become a drawable layer. Explicit relations come from the records too, e.g. "brachialis under biceps", "pectoralis forms the anterior axillary fold with its tendon folding beneath it".

### 5.4 Fat and skin (fixes R3, R4, R6; K1–K9; V1–V3)

**Fat as depots, not offsets.** Named subcutaneous depots:

- abdominal, flank, gluteofemoral, breast, submental, subscapular;
- posterior arm, medial thigh, medial knee pad, calf;
- the thin areas (dorsum of hand and foot, shin, face).

Each depot has a thickness profile parameterised by sex and adiposity from skinfold and ultrasound data. Fat collects in its depots and is thin elsewhere, so a heavy body changes shape and not just scale.

**Skin as a fitted template.** I recommend this be decided at the start of Phase 4, after a spike. Wrap a quad skin template, such as the CC0 MakeHuman base mesh, onto the target surface (muscles + fascia + fat depots), solved as a smoothness-regularised projection. This gives:

1. one closed surface with designed edge loops at the joints, eyelids and lips;
2. resolution on the face, hands and feet without a finer voxel grid;
3. breasts and other sex-specific forms as targets weighted by the anatomy, not voxels;
4. stable vertex identity across bodies and poses, so the measurements, deformation correctives and textures carry over.

The muscle relief shows through as fat thins: the fitted surface follows the muscle more closely where depots are thin.

The alternative is to keep the voxel envelope with adaptive resolution and depot fat. That is cheaper to start, but it keeps R4: no edge loops, no stable topology, and every body and pose is re-meshed.

### 5.5 Deformation (fixes R5; M10, K10, K11)

- **Muscles:** each muscle's attachment regions are carried by their bones every frame and its fascicle field is re-evaluated. As a muscle shortens it thickens to keep its volume, with a mild, non-bodybuilding activation bulge from the motion's `effort`. This is cheap because the topology is fixed.
- **Skin:** dual-quaternion or linear-blend skinning on the template, plus pose-driven correctives. Each skin vertex is projected back to stay at least the fat thickness outside the deformed muscle and fascia surface. That rules out penetration by construction, and the armpit, groin and knee keep their shape.
- **Shared weights:** every layer takes its weights from one weight field, so the layers can't disagree.

### 5.6 Variety (fixes R8, V1–V3)

`variety.ts` maps (sex, stature, mass, muscularity, adiposity) to a coherent set of ANSUR measures, via regression or principal components on ANSUR II per sex, so measures stay correlated. From those it derives:

- segment lengths and bone breadths (shoulder, pelvis), so a woman's skeleton differs, not only her fat;
- a muscle volume scale per region, from lean mass;
- fat depot thicknesses, from adiposity and sex.

The eight presets in the brief (lean, average, muscular and heavy, for each sex) are percentile points in that space, not separate scalings. `bodyOf` keeps its signature; the new fields are optional.

### 5.7 Validation viewer (brief §9)

Extend `examples/anatomy.html`:

- layer toggles for skeleton, each muscle group, all muscles, fascia, fat and skin;
- skin opacity, and a clipping plane for cross-sections;
- origin and insertion markers, and fibre lines;
- isolating a single muscle;
- an A/B split against a stored baseline.

`scripts/anatomy-shots.mjs` renders a fixed sheet for each of the 12 regions × 5 views at every checkpoint, and a measurement test turns §2.1 into assertions.

## 6. Phases and gates

At each gate: tests pass, the sheets are re-rendered and compared with the previous gate, defects are recorded in this file, critical ones are fixed, and the checkpoint is committed.

| Phase | Deliverable | Gate (in addition to the existing 600 tests) |
|---|---|---|
| 1 Audit | this report and the baseline sheets | ✅ |
| 2 Reference & topology | muscle records for all current muscles plus the missing superficial ones, with sources; compartments; the measurement test; the viewer additions | every record has origin and insertion regions and sources; viewer shows attachments |
| 3 Muscle architecture | the seven generators, explicit meshes, compartment packing; arm, shoulder and thigh first, then the trunk, leg and forearm | M1–M7 closed on the sheets; no gaps or overlaps above 2 mm inside a compartment; fibre directions match the records |
| 4 Fascia, fat & skin | depot fat; a template-skin spike, then the chosen skin; fascia layer | K1–K9 closed; the §2.1 measures within ±1 SD; crotch and neck fixed |
| 5 Diversity | variety.ts and the eight presets | each preset within ±1 SD of its ANSUR targets; female skeleton, breasts and fat distinct |
| 6 Deformation | deform.ts | no penetration above 1 mm on every catalog exercise at sampled frames; biceps, triceps, deltoid, pectoralis, quadriceps, hamstrings and calf visibly change shape |
| 7 Viewer integration | new body in GymViewer/GymScene, replacing `three/body.ts` | motion audit unchanged; devices refit; arm length fixed |
| 8 Regression & performance | full tests, audit on the 7 bodies, benchmarks | budgets below met |

## 7. Performance baseline

Measured in Node on this Mac, single thread, reference body:

| Stage | Now |
|---|---|
| Skeleton: `layerOf` / meshing | 15 ms / 3.3 s, 313k vertices |
| Muscles: `layerOf` / meshing | 37 ms / 7.6 s, 614k vertices, 1.23M triangles |
| Skin: `envelopeOf` | 3.5–4.2 s, 112k vertices, 8.5 MB of arrays |
| Demo, first load (8 workers) / cached | ≈ 3.4 s / ≈ 0.1 s |
| Deformation | GPU linear-blend skinning (three.js SkinnedMesh), close to zero CPU |
| Node RSS after building everything | 672 MB |

Proposed budgets for the new body:

- first build under 2 s and cached load under 0.2 s on a desktop;
- under 150k vertices drawn in total;
- per-frame deformation under 3 ms CPU for muscles and skin correctives together, measured on the curl, squat and press.

## 8. Decisions (taken 2026-11-07)

1. **Skin:** a fitted template, using MakeHuman hm08 topology, verified CC0, fitted to our own anatomy with vertex correspondence kept.
2. **Reference data:** reference only; no third-party meshes are redistributed; there is a source registry for every number.
3. **Performance:** desktop and mobile, with high, medium and low tiers. The §7 budgets are initial desktop objectives, and mobile is benchmarked first.
4. **Added requirements:** genuine per-muscle architecture, with particular care for the deltoid, pectoralis major, latissimus and quadriceps; an explicit landmark system; and anatomy, hypertrophy, adiposity, skin and deformation as separate systems.

These decisions supersede §5–6. The architecture that follows from them is in [DESIGN.md](DESIGN.md).
