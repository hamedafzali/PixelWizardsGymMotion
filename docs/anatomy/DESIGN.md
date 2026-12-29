# Anatomy engine — architecture for Phase 2 onwards (approved 2026-11-07, revision 2)

> **Status, 2026-12-25.** The generated muscles (§3, §4), compartments and fascia (§4.4) and the checks written for them were built, then removed at the owner's request. The body uses one set of muscles, `src/anatomy/muscles.ts`. Those sections stay as a record of the design; the code is in git at 102221b.

This document turns the [Phase 1 audit](AUDIT.md) and the decisions below into an architecture. Revision 1 was reviewed. This revision adds the requested refinements A–F, the answers to the open points (D4–D7) and an extensibility section (§13). Phase 2 is a foundation phase: data, landmarks, populations, the template and validation, but **no new muscle geometry**.

## 0. Decisions and requirements

| # | Decision (2026-11-07) | Consequence in this design |
|---|---|---|
| D1 | Skin: a **template mesh**, topology from MakeHuman, fitted to our own skeleton, landmarks, compartments, fat and measurements, with vertex correspondence kept | §6. The MakeHuman shape targets aren't used to define bodies. |
| D2 | Anatomical sources are **reference only**: no meshes redistributed without separate approval, and every important number traceable | §9 source registry; tests enforce it |
| D3 | **Desktop and mobile**, with high, medium and low quality from the same anatomical model. The desktop budgets are initial objectives, and mobile is benchmarked before targets are set. | §10 |
| R4 | Genuine 3D muscle architecture per muscle (fusiform … circular), with fascicles, fibre length, pennation, PCSA, tendons and aponeuroses. Special care for the deltoid, pectoralis major, latissimus dorsi and quadriceps. | §3 data model, §4 generators |
| R5 | An explicit anatomical landmark system that constrains the surface and the structures. ANSUR alone doesn't define the topology. | §5 |
| R6 | Anatomy, hypertrophy, adiposity, skin morphology and dynamic deformation are separate systems that interact. No global scaling, and female isn't male plus hips. | §7, §8 |
| D4 | Groin: a modest, non-explicit adult form, with appropriate male and female differences, suitable for a general fitness application | §8.4: a separate soft-tissue structure |
| D5 | Mobile: lower-end Android, mid-range Android and a modern iPhone, measured on real devices; no mobile limits until the results are in | §10.3 |
| D6 | Dynamic fat jiggle is deferred, with the architecture ready for it. Compression, postural settling and contact deformation are required now. | §7.3, §7.7 |
| D7 | Age range 18–60, with age-related tissue properties kept apart from sex, muscle size and adiposity | §8.6 |
| A | Fitting safeguards: no inverted faces, self-intersections or excessive distortion; topology, correspondence and landmarks preserved | §6.4 |
| B | Compartments: 3D continuity, collision and boundary validation, especially at joints and attachments | §4.5 |
| C | Tissue-specific deformation with shared constraints; volume preserved where appropriate; no penetration without inflating the skin | §7.2–7.4 |
| D | ANSUR is a reference, not the population; correlated measures preserved; muscularity and adiposity independent | §8.1–8.3 |
| E | Measure the whole rendered anatomy (all layers, draw calls, collisions, deformation); natural movement at every tier | §10.1–10.2 |
| F | Geometric, anthropometric, anatomical, visual and biomechanical validation kept separate; numbers never replace visual review against references | §11 |
| X | Extensibility: ageing, soft-tissue dynamics, hypertrophy, regional development, populations, new structures | §13 |

### Template provenance (D1 condition, checked)

- **Source:** `makehumancommunity/makehuman`, tag **v1.3.0** (2024-05-15), file `makehuman/data/3dobjs/base.obj`, basemesh **hm08**.
  - The same mesh has been used since MakeHuman 1.1. MakeHuman 2 uses a different, triangulated mesh, which is *not* the one chosen here.
- **Licence:** the file header reads *"This asset was explicitly released as CC0 in september 2020"*.
  - Copyright holders at release: Data Collection AB, Joel Palmius, Jonas Hauquier.
  - The repository's LICENSE.md puts the base mesh, targets, textures and poses under CC0 1.0. The code and UI images are under AGPL, and we take none of them.
  - The target files trace back to Manuel Bastioni (2014), with copyright transferred to the team in 2016 before the CC0 release.
- **Content, verified locally:**
  - 19,158 vertices and 21,334 UVs, with 172 groups and all faces quads;
  - the `body` group: **13,380 vertices (indices 0–13,379) and 13,378 quads**;
  - the rest is helper geometry (eyes, teeth, tongue, tights, hair) and `joint-*` groups marking joint centres;
  - units are decimetres, Y is up.
- **What we take:** the body group's connectivity, its UVs, the face groups, and the joint helper centroids, which are used only to align the template. Nothing else.
- **Pinning:** the import script fetches by tag and checks a SHA-256. The converted asset carries the CC0 notice, and the source is recorded in the registry.

## 1. Principles

1. **One anatomy, many bodies.** The muscle inventory, the attachments, the layer order, the compartments and the template topology are the same for every body. Bodies differ in parameters: proportions, bone breadths, muscle volumes, fat depots and skin.
2. **Each system owns one thing.**
   - The skeleton owns the frames.
   - Muscles own their own volume and shape.
   - Compartments own adjacency.
   - Fascia owns the deep surface.
   - Fat owns the thickness between fascia and skin.
   - The skin owns topology and appearance.
   - Each system only *reads* from the layer beneath it.
3. **Data before geometry.** Records state what the anatomy is, with sources. Generators turn records into geometry. Nothing anatomical is hand-placed in generator code.
4. **Traceable or flagged.** Every number carries a source and a basis (measured, derived or estimated). Estimates are allowed and visible.
5. **Fixed topology everywhere it moves.** Muscles and skin are parametric meshes with stable vertex identity, so deformation, morphing, correctives and tests can address them. Implicit fields (SDF) remain for bones, for fitting targets and for validation.
6. **Tiers change the representation, never the anatomy.**
7. **The motion engine is a client.** `bodyOf`, the solver, devices, retargeting, the catalog and the motion audit keep their APIs. The anatomy engine derives `Body` segments and reads poses.

## 2. Module architecture

```
src/anatomy/
  reference/            DATA ONLY: no geometry code
    sources.ts          source registry (§9)
    landmarks.ts        landmark definitions (§5)
    muscles/*.ts        muscle records by region: shoulder, arm, forearm, hand, trunk, back, hip, thigh, leg, foot, head-neck
    compartments.ts     compartments, septa and fascia sheets (§4.4)
    fat.ts              fat depots, visceral fat, fat pads, with material fields (§7.5)
    populations/*.ts    population models: ANSUR II first; means and covariances per sex, derived offline (§8.2)
    dimorphism.ts       sex-specific skeletal and soft-tissue parameters with sources (§8.4)
    ageing.ts           tissue-age modifiers (§8.6)
  skeleton/             current skeleton.ts split: bone shapes + landmark placement + per-body bone sizing
  muscle/
    fascicles.ts        record + skeleton → fascicle field (one generator per architecture)
    mesh.ts             fascicle field → fixed-topology muscle mesh (+ fibre lines, tendon/aponeurosis masks)
    pack.ts             compartment cross-section partition (no gaps, no overlaps)
  fascia.ts             compartment hulls → fascia surface (deep fascia, septa, sheaths)
  fat.ts                depot thickness field on the fascia surface
  skin/
    template.ts         loads the converted hm08 asset (topology, UVs, groups, landmark vertex ids, loops)
    fit.ts              template → fitted body skin (§6)
    weights.ts          one shared weight field for every layer
  variation.ts          body parameters → coherent ANSUR measures → skeleton, muscle volumes, fat (§8)
  deform/
    muscle.ts           per pose: attachments → length → shape (volume, pennation, activation)
    skin.ts             DQS/LBS + pose correctives + fascia/fat projection + contact compression
    bake.ts             offline: high-tier simulation → pose correctives for medium and low
  tiers.ts              quality levels (§10)
  validate/             measurements (girths, sections), quality checks; shared by tests, viewer, scripts
  index.ts              public API
assets/anatomy/         generated, committed: hm08 skin template (CC0), baked correctives, preset fits
scripts/anatomy/        import-template.mjs, bake.mjs, shots.mjs, measure.mjs, bench.mjs
```

**Data flow** for building a body. Every step is pure and cacheable, keyed by a hash of the inputs:

```
BodyParams ─▶ population ─▶ skeleton ─▶ landmarks ─▶ muscles ─▶ pack + 3D checks ─▶ fascia ─▶ fat ─▶ skin fit
 (sex, stature,  (conditional    (bone sizes;   (bony +      (records ×      (§4.4–4.5)                   (depots,   (template,
  proportions)    on sex +        sex shape)     surface)     lean mass ×                                  visceral,  safeguards
                  stature)                                    muscularity)                                 pads)      §6.4)
 muscularity ──────────────────────────────────────────────────▲
 adiposity, age ───────────────────────────────────────────────────────────────────────────────────────────▲
```

**Per frame:**

```
pose ─▶ skeleton frames ─▶ attachments ─▶ muscle deform ─▶ [pack, high] ─▶ fascia ─▶ fat compression ─▶ skin deform
```

**Public API**, additive only:

- `bodyOf(spec)`: accepts the new optional fields `sex`, `mass`, `muscularity`, `adiposity` and `preset`, and still returns `Body`.
- `anatomyOf(body, { tier })`: returns a handle with `bind()` and `pose(skeleton, effort?, contacts?)`.
- `presets` and `measure(anatomy)`.

`layerOf` and `envelopeOf` stay until Phase 7, so the current viewer keeps working, and are then retired.

**Threads and caching:**

- Fitting and building run in the existing worker pool.
- Results go into the existing IndexedDB cache under a schema-versioned key.
- Per-frame deformation runs on the main thread (medium and low tiers) or in one worker with SharedArrayBuffer where it is available (high tier); see §10.

## 3. Muscle architecture data model

### 3.1 Records

```ts
/** A number with where it came from. */
interface Q { v: number; unit: "m" | "m2" | "m3" | "deg" | "ratio"; sd?: number; n?: number; cite: Cite[] }
interface Cite { src: SourceId; where?: string; basis: "measured" | "derived" | "estimated"; note?: string }

/** A place on a bone, given against landmarks so it moves with every body. */
type At =
  | { lm: LandmarkId; off?: V3 }                                   // at a landmark (+ offset in the bone's frame, as a fraction of bone size)
  | { between: [LandmarkId, LandmarkId]; t: number; off?: V3 }     // along a line between landmarks
  | { bone: BoneName; uvw: V3 };                                   // in the bone's normalised box, when no landmark is near

/** Where a muscle attaches: a point (cord tendon), a line (linea aspera, iliac crest) or an area (scapular fossa). */
interface Attachment { kind: "point" | "line" | "area"; bone: BoneName; at: At[]; tissue: "fleshy" | "tendon" | "aponeurosis"; cite: Cite[] }

interface MuscleRecord {
  id: MuscleId;                   // "deltoid", "pectoralis-major", "vastus-lateralis"…
  fma: number;                    // Foundational Model of Anatomy id
  region: Region; compartment: CompartmentId; layer: number;  // 0 = most superficial within the compartment
  parts: MusclePart[];            // anatomical parts that differ in attachment or architecture
  relations: Relation[];          // e.g. { kind: "deep-to", of: "biceps-brachii" }, { kind: "shares-tendon", with: "vastus-medialis" }
  activation: { group: Muscle; actions: { joint: JointId; dof: Dof; sign: 1 | -1 }[] };  // links to the motion engine's muscle groups
  cite: Cite[]; approx?: string;  // set when the record is partly estimated, with what is estimated
}

interface MusclePart {
  id: string;                                  // "acromial", "sternocostal", "straight-head"…
  origin: Attachment[]; insertion: Attachment[];
  via?: { at: At; bone: BoneName }[];           // path points (OpenSim-style)
  wrap?: { kind: "cylinder" | "sphere" | "ellipsoid"; bone: BoneName; at: At; r: Q }[];  // e.g. the quadriceps over the femoral condyles
  arch: Architecture;
  fibreLength: Q; pennation: Q; pcsa: Q; volume?: Q;   // at the record's reference length
  restPose?: Partial<Record<JointId, number>>;          // joint angles the architecture data refers to
  tendon: { proximal?: Tendon; distal?: Tendon };
  aponeuroses?: Aponeurosis[];
}

interface Tendon { length: Q; csa: Q; shape: "cord" | "band" | "sheet"; inside?: number /* fraction running into the belly */ }
interface Aponeurosis { side: "superficial" | "deep" | "central"; from: number; to: number /* along the belly, 0–1 */; width: number /* fraction of belly width */ }

type Architecture =
  | { type: "fusiform"; peakAt: number; aspect: number }                           // spindle; cross-section aspect ratio
  | { type: "unipennate"; tendonSide: "superficial" | "deep" | "medial" | "lateral" }
  | { type: "bipennate"; septum: { from: number; to: number } }                   // central tendon sheet along the belly
  | { type: "multipennate"; septa: { from: "origin" | "insertion"; at: number[]; reach: number }[] }
  | { type: "convergent"; twist?: { deg: number; about: "insertion" }; laminae?: { parts: string[]; order: "anterior" | "posterior" }[] }
  | { type: "flat"; zones: { u: [number, number]; v: [number, number]; tissue: "fleshy" | "aponeurosis" }[]; intersections?: number[] }
  | { type: "circular"; around: LandmarkId[]; sphincter: boolean };
```

**Why this shape:**

- Attachments are *regions given against landmarks*, so they follow every body without re-authoring.
- `parts` lets one muscle have parts with different architecture: the deltoid's clavicular and spinal parts are near-fusiform, while its acromial part is multipennate.
- `relations` and `layer` give the packer its constraints.
- `activation` connects the record to the existing motion-level groups (`"shoulders"`, `"quads"`…) and to exercise effort.

### 3.2 Volume, fibre length and PCSA

For each part and each body:

- **Volume:** `V = PCSA · L_f / cos θ` (Lieber & Ward). The record's reference values are scaled by the body's muscle-volume model (§8). Volume is the conserved quantity during deformation.
- **Fibre length** scales with segment length, not with muscle volume. Hypertrophy adds cross-section, not length.
- **Pennation:** the fixed-thickness model, `L_f · sin θ = const`, gives θ for each fibre length. Hypertrophy increases θ, as measured in trained subjects.

### 3.3 Inventory

The inventory is about 120 records per side, so far more than the current 53. Phase 3 covers the regions in bold first.

| Region | Muscles |
|---|---|
| **Shoulder** | deltoid (3 parts), supraspinatus, infraspinatus, teres minor, teres major, subscapularis |
| **Chest and girdle** | pectoralis major (clavicular, sternocostal, abdominal), pectoralis minor, serratus anterior (digitations), subclavius |
| **Back** | trapezius (descending, transverse, ascending), latissimus dorsi, rhomboids, levator scapulae, erector spinae (iliocostalis, longissimus, spinalis), multifidus, quadratus lumborum |
| **Arm** | biceps brachii (long and short heads), brachialis, coracobrachialis, triceps (long, lateral and medial heads), anconeus |
| Forearm | brachioradialis, ECRL, ECRB, EDC, EDM, ECU, supinator, APL, EPB, EPL, EIP, pronator teres, FCR, PL, FCU, FDS, FDP, FPL, pronator quadratus |
| Hand | thenar (3), hypothenar (3), adductor pollicis, interossei, lumbricals; may be grouped at the low tier |
| Abdomen | rectus abdominis (with tendinous intersections), external oblique, internal oblique, transversus abdominis, pyramidalis; rectus sheath and linea alba as fascia |
| **Hip** | gluteus maximus, gluteus medius, gluteus minimus, TFL, piriformis and deep rotators (grouped), iliopsoas |
| **Thigh** | quadriceps (rectus femoris, vastus lateralis, vastus medialis including its oblique part, vastus intermedius), sartorius, gracilis, adductors (longus, brevis, magnus), pectineus, hamstrings (biceps femoris long and short heads, semitendinosus, semimembranosus) |
| Leg | tibialis anterior, EDL, EHL, fibularis longus and brevis (separate), fibularis tertius, gastrocnemius (2 heads), soleus, plantaris, popliteus, tibialis posterior, FDL, FHL |
| Foot | extensor digitorum brevis, abductor hallucis, flexor digitorum brevis, abductor digiti minimi; deep foot muscles grouped |
| Head and neck | SCM, scalenes, platysma, suprahyoid and infrahyoid groups, masseter, temporalis (fan under its fascia), facial mimetic muscles (orbicularis oculi and oris, frontalis, zygomatici, levators, depressors, buccinator, mentalis) |

## 4. Muscle generators, compartments and fascia

### 4.1 From record to fascicle field

A *fascicle field* is the set of fascicle curves `γ(u, w; s)`:

- `u` runs across the muscle's width, from one end of the origin region to the other;
- `w` runs through its thickness;
- `s` runs from 0 at the origin to 1 at the insertion.

Each generator builds the field from the attachment regions, via points and wraps (all placed on the posed skeleton) and its architecture:

| Architecture | Field construction |
|---|---|
| fusiform | Fascicles leave the origin tendon's end, spread to fill a spindle whose cross-section peaks at `peakAt`, and gather into the distal tendon. Cross-section areas are solved so the volume matches. |
| unipennate | One aponeurosis sheet runs along one side, and the other side is the fleshy origin region. Fascicles run between them at θ. The tendon continues from the aponeurosis. |
| bipennate | A central septum sheet; fascicles from both outer surfaces run to it at ±θ. |
| multipennate | Alternating septa from the origin and the insertion, interdigitating with each other; fascicles run between neighbouring septa at θ. |
| convergent | A long origin line fans to a short insertion. The `laminae` order and `twist` control how fibres from different parts fold over each other at the tendon. |
| flat | A sheet over the underlying surface (the rib cage, the deeper layer) with fleshy and aponeurotic zones and optional tendinous intersections; thickness comes from volume ÷ area. |
| circular | Concentric loops around landmarks (orbit, mouth), each with a thickness profile. |

**Paths:** where a muscle crosses a joint, fascicles and tendons follow via points and wrap surfaces. That keeps the quadriceps tendon over the femoral condyles and the patella, and the pectoralis tendon under the anterior axillary fold.

### 4.2 The muscles that get special attention

Each of these four gets a dedicated test and shot sheet.

**Deltoid** (three parts, record `deltoid`)

- **Clavicular (anterior) part:** from the lateral third of the clavicle. Near-parallel fascicles.
- **Acromial (middle) part:** from the acromion. **Multipennate**: Gray's describes about 4 tendinous septa descending from the acromion, interdigitating with about 3 that ascend from the deltoid tuberosity. Short fascicles at a steep angle, which give the rounded lateral contour.
- **Spinal (posterior) part:** from the scapular spine. Near-parallel fascicles.
- **Common insertion:** the deltoid tuberosity, about half-way down the humerus, through a V-shaped tendon whose limbs embrace the brachialis origin.
- **Wraps:** wrap surfaces over the greater tubercle and the humeral head keep the muscle on the bone at every abduction angle. Its deep surface lies over the rotator cuff and the subacromial bursa, so the cuff muscles are in its compartment's lower layer.

**Pectoralis major** (record `pectoralis-major`)

- **Parts:** clavicular (medial half of the clavicle), sternocostal (sternum and costal cartilages 1–6) and abdominal (the aponeurosis of the external oblique).
- **Convergent**, onto the lateral lip of the intertubercular groove through a **bilaminar tendon**:
  - the clavicular and upper sternal fibres form the anterior lamina and insert lowest;
  - the lower sternocostal and abdominal fibres twist beneath them, form the posterior lamina, and insert highest;
  - the laminae are joined at the bottom into a U.
  - Encoded as `laminae: [{ parts: ["clavicular", "sternocostal-upper"], order: "anterior" }, { parts: ["sternocostal-lower", "abdominal"], order: "posterior" }], twist`.
- **The twist forms the anterior axillary fold.** The generator must keep it rounded and thick from 0° to 180° of abduction.

**Latissimus dorsi** (record `latissimus-dorsi`)

- **Origin:** a long line across the spinous processes of T7–T12, the thoracolumbar fascia (aponeurotic), the posterior iliac crest, ribs 9/10–12 (digitations interleaved with the external oblique) and often the inferior angle of the scapula.
- **Convergent and flat**, with a broad aponeurotic zone low down.
- **Insertion:** the floor of the intertubercular groove, after **spiralling about 180° around teres major**, so the lowest fibres insert highest.
- The `relations` include `{ kind: "wraps", of: "teres-major" }`. Together they form the posterior axillary fold.
- In pulling exercises the fold must stay continuous; this is checked in shots of pull-downs and rows.

**Quadriceps** (four records sharing one tendon)

- **Rectus femoris:**
  - straight head from the AIIS; reflected head from the groove above the acetabulum;
  - **bipennate**: a proximal aponeurosis on the anterior surface runs into a central septum, with a distal aponeurosis on the posterior surface;
  - two-joint, so its length depends on both hip and knee.
- **Vastus lateralis:** from the intertrochanteric line, the greater trochanter and the lateral lip of the linea aspera. **Unipennate**, with the largest volume of the four, and a broad deep aponeurosis.
- **Vastus medialis:** from the medial lip of the linea aspera. **Unipennate**, with a distal oblique part (VMO) whose fibres run at about 50–55° to the femur, which forms the teardrop above the medial knee.
- **Vastus intermedius:** from the anterior and lateral femoral shaft. Deep, against the bone.
- **Shared insertion:** a trilaminar quadriceps tendon (RF superficial, VL/VM middle, VI deep) onto the **patella**. The patella is a sesamoid bone that tracks along the femoral groove with knee angle. The patellar ligament runs to the tibial tuberosity, with the medial and lateral retinacula alongside.
- **Fixes:** this is what removes the audit's "white blocks" (M6) and the "no patella" defect (K7).

### 4.3 Fixed-topology muscle mesh

- **Shape:** each part's field is sampled on a fixed grid of `(across × along)` stations, and the cross-section contour at each station is a closed curve with a fixed number of points.
  - High tier: 24 points × 32 stations per spindle part.
  - Medium tier: 12 × 16.
  - Flat sheets: an `(across × along)` grid with front and back faces.
- **Tendons and aponeuroses:** per-vertex tissue masks taken from the field, so the colour and shading come from the anatomy, not from ribbon rows.
- **Fibre lines:** about 60 fascicle polylines per muscle for the fibre display, plus a per-vertex fibre direction for the grain texture.
- **Thin tendons:** finger and foot tendons are explicit tubes, so they're no longer below a voxel grid's resolution (R6).
- **Topology:** the same for every body and pose, so deformation is a re-evaluation of the field, not a re-meshing.
- **Size:** the full inventory at the high tier is about 60k muscle vertices, against 614k marching vertices today.

### 4.4 Compartments and fascia

Compartments are *data* (`reference/compartments.ts`): the member muscles, the bounding bones, the septa (each a sheet between two attachments), the enveloping fascia and the layer order.

| Region | Compartments | Fascia and septa |
|---|---|---|
| Thigh | anterior (quadriceps, sartorius), medial (adductors, gracilis, pectineus), posterior (hamstrings) | fascia lata with iliotibial tract; lateral, medial and posterior intermuscular septa |
| Leg | anterior, lateral (fibulares), superficial posterior (gastrocnemius, soleus, plantaris), deep posterior | crural fascia, interosseous membrane, anterior and posterior crural septa |
| Arm | anterior (biceps, brachialis, coracobrachialis), posterior (triceps, anconeus) | brachial fascia; medial and lateral intermuscular septa |
| Forearm | anterior (superficial, intermediate and deep layers), posterior (superficial and deep), lateral "mobile wad" (BR, ECRL, ECRB) | antebrachial fascia, interosseous membrane, flexor and extensor retinacula |
| Gluteal | superficial (gluteus maximus), intermediate (gluteus medius, TFL), deep (gluteus minimus, rotators) | gluteal aponeurosis, continuous with the fascia lata |
| Abdominal wall | external oblique, internal oblique and transversus layers; rectus in its sheath | rectus sheath (anterior and posterior laminae, arcuate line), linea alba, linea semilunaris |
| Back | erector spinae and transversospinales, inside the thoracolumbar fascia | thoracolumbar fascia, posterior and middle layers |
| Shoulder and chest | pectoral (pectoralis major), clavipectoral (pectoralis minor, subclavius), deltoid, rotator cuff fossae | pectoral fascia, deltoid fascia, supraspinous and infraspinous fasciae, axillary fascia |
| Neck | investing layer (SCM, trapezius), pretracheal (infrahyoids), prevertebral | the three cervical fascial layers |

**Packing by cross-section partition** fixes the gaps and overlaps (R2, M2). Along each limb segment and the trunk, the generator takes cross-section planes at fixed stations. At each station:

1. **Hull:** the compartment's outline is built around its bones and septa. Its shape parameters (aspect ratio, centroid offset from the bone) are measured from reference cross-sections. The Visible Human and BodyParts3D are used only to derive these numbers; none of their geometry is stored.
2. **Partition:** the outline is divided among the member muscles that are present at that station. This is an *area-constrained power diagram*: a weighted Voronoi diagram whose weights are iterated until each cell's area equals the muscle's cross-section at that station. Cells are seeded from each record's position and kept in its layer order, and cell boundaries are smoothed. The cells tile the compartment, so there are no gaps and no overlaps by construction, and the deep-to-superficial order holds.
3. **Contours:** each muscle's contour at that station is its cell, rounded at the corners by a fascial gap of about 0.5–1 mm, so borders read as grooves.
4. **Sheets:** layered sheets (the abdominal wall, the back) are stacked as offsets, each with its own thickness, instead of being partitioned.

The **fascia surface** is the outer boundary of each compartment's union, joined across a region. It is drawable as its own layer, and it is the deep surface that fat sits on (§7).

### 4.5 3D continuity, collision and boundaries (refinement B)

Partitioning each cross-section's area only guarantees that the sections are filled. It doesn't make the 3D muscle system continuous: muscles can twist between stations, start and end between them, and leave compartments at joints, where the partition doesn't apply. So the partition is only the first step, followed by these:

1. **Lofting with consistent parameters.**
   - Contours are lofted between stations with matching point order, so a muscle can't twist or swap neighbours between stations.
   - Stations are spaced more densely near joints and attachments, where shape changes fastest.
   - A muscle that starts or ends inside a compartment tapers into its tendon or attachment. It never pops in or out at a station.
2. **Joint zones.** Muscles cross joints outside any single compartment: the hip, the knee and the popliteal fossa, the shoulder and axilla, the elbow and its fossa. In these zones a 3D pass resolves collisions between muscles, and between muscles and bones. It is a position-based, volume-preserving push along the distance gradient. Wraps keep the tendons on bone.
3. **Anatomical spaces are structures, not gaps.** Spaces that real anatomy leaves get explicit fat-pad records (§7.5): the infrapatellar (Hoffa's) pad, the popliteal fossa, the axilla, the ischioanal fossa, the buccal pads and the suprapatellar pad. So any remaining void is a defect, not an expected gap.
4. **Validation**, run at build time per body and at sampled poses in tests, with heat maps in the viewer:
   - **Overlap:** the overlap volume and depth for every pair of muscles in a region, sampled on a 2 mm grid in joint zones and attachment regions. No overlap over 1 mm.
   - **Gaps:** voids between the compartment boundary, the bones and the union of muscles and fat pads. None thicker than 1 mm.
   - **Boundaries:** each muscle stays inside its compartment's fascia, except where its record says it crosses. Bone penetration stays at or below 0.5 mm.
   - **Attachments:** each muscle's ends reach their bone regions (≤ 1 mm). The covered attachment area matches the record. Tendons don't pass through bone.
   - **Continuity:** for each muscle along its length, the cross-section area and centroid change smoothly (bounded second difference), with no pinches or jumps.

## 5. Anatomical landmark system

Landmarks are the link between bones, muscles, skin and measurements. Every attachment, every skin constraint and every measurement is defined against them.

### 5.1 Three kinds

| Kind | Defined as | Used for |
|---|---|---|
| **Bony** | a point on a bone in the bone's frame, with an ISAK-style definition | muscle attachments, skeleton sizing, device contact |
| **Surface** | a bony landmark projected along a direction, plus a **soft-tissue depth** depending on sex, adiposity and muscularity | skin fitting constraints, palpation validation |
| **Constructed** | derived from others: a midpoint, an intersection, or a level (nipple, omphalion, mid-thigh, cervicale level) | ANSUR measurement planes, regional weights |

```ts
interface LandmarkDef {
  id: LandmarkId; kind: "bony" | "surface" | "constructed"; sided: boolean;
  bone?: BoneName; p?: V3;                       // bony: in the bone's frame, scaled with bone size
  of?: LandmarkId; dir?: V3; depth?: DepthModel; // surface: bony landmark + direction + soft-tissue depth
  rule?: Construction;                           // constructed
  definition: string;                            // the palpation / anthropometric definition, in words
  tolerance: number;                             // metres: how far the generated body may be from its target
  cite: Cite[];
}
type DepthModel = { base: Q; perAdiposity: number; perMuscularity?: number; female?: number };
```

### 5.2 The set

There are 34 today. The target is about 90, which goes beyond what you listed.

| Region | Landmarks |
|---|---|
| Head | vertex, glabella, nasion, opisthocranion, inion, tragion, orbitale, zygion, gonion, menton, pronasale, subnasale, stomion, cheilion |
| Neck and trunk | cervicale (C7), sternal notch (suprasternale), sternal angle, xiphoid (xiphisternale), costal margin (10th rib), T12, L4, iliac crest (iliocristale), **ASIS**, **PSIS**, pubic symphysis, nipple (thelion; surface), omphalion (surface) |
| Shoulder | **acromion** (acromiale), coracoid, clavicle midpoint, sternoclavicular joint, AC joint, scapular spine root, inferior angle, superior angle |
| Arm and forearm | greater tubercle, deltoid tuberosity, lateral and medial epicondyles, olecranon, radiale (radial head), radial styloid, ulnar styloid, pisiform |
| Hand | metacarpal heads 1–5, phalangeal joints (for the hand template fit), dactylion |
| Hip and thigh | **greater trochanter** (trochanterion), ischial tuberosity, AIIS, femoral condyles, adductor tubercle |
| Knee | **patella** (superior pole, apex, centre), tibial tuberosity, tibial plateau (tibiale), fibular head |
| Leg and foot | **lateral and medial malleoli**, calcaneus (pternion), navicular tuberosity, metatarsal heads 1 and 5, acropodion |

### 5.3 How landmarks constrain

1. **The skeleton fits landmarks to anthropometric targets.**
   - Heights (acromion, iliocristale, trochanterion, tibiale, sphyrion) come from ANSUR for the body's stature and sex.
   - Breadths (biacromial, bi-iliac, bitrochanteric) also come from ANSUR.
   - Bone sizes are solved so the bony landmarks meet them, which also fixes B1 (arms about 7 cm short).
2. **Muscles attach against landmarks** (§3.1), so attachments follow every skeleton.
3. **The skin fit is pinned at surface landmarks** (§6). That rule applies everywhere fat is thin, where palpable bone shows through: the acromion, the clavicle, the sternal notch, the ASIS, the PSIS dimples, the patella, the malleoli and the olecranon.
4. **Measurements are taken at constructed landmarks**, so a waist girth is always "at omphalion", never "at 1.02 m".
5. **Validation:** each landmark has a tolerance. Tests check the generated landmarks against targets for every preset. The viewer draws them, with their soft-tissue depth, in the landmark mode.

**Sources:**

- Landmark definitions: ISAK (International Standards for Anthropometric Assessment) and the ANSUR II measurer's handbook.
- Soft-tissue depths over the face: the T-Table meta-analysis (Stephan & Simpson).
- Soft-tissue depths over the trunk and limbs: ultrasound subcutaneous-fat studies.
- Each source is registered when it is used (§9).

## 6. Skin-template fitting algorithm

### 6.1 One-off preparation of the template (offline, committed)

`scripts/anatomy/import-template.mjs` builds the template asset in five steps:

1. **Fetch and verify:** fetches hm08 by tag and checks its SHA-256.
2. **Extract:** keeps the `body` group, with 13,380 vertices, 13,378 quads and their UVs.
3. **Convert:** metres, our axes and a centred pose.
4. **Joint centres:** computes them from the `joint-*` helper groups.
5. **Write** `assets/anatomy/hm08-body.bin`, about 0.5 MB, with a CC0 notice.

Alongside it, a hand-reviewed `assets/anatomy/hm08-map.json` stores:

- **landmark vertices:** the vertex ids of each surface landmark, picked once in the viewer and reviewed visually;
- **measurement loops:** vertex loops for each girth (neck, chest, waist, hip, thigh, calf, upper arm, wrist, ankle);
- **region masks:** face, hands, feet, palms and soles, the genital area, nipples and areolae, joint creases;
- **seam and symmetry pairs:** the left and right vertex pairing, so the fit can enforce symmetry;
- **contact pairs:** the facing surfaces of natural folds (crotch, axillae, between fingers and toes, under the breast, behind the knee, inside the elbow), used to prevent and to resolve self-contact.

The template's own groin is neutral. The sex-specific, modest, non-explicit form is a separate structure fitted on top (§8.4), which removes the "male form on the female body" defect.

### 6.2 Per body (cached)

**Inputs:**

- the fitted skeleton and its joints;
- surface landmark targets `L`;
- the **target surface** `S`: the fascia surface (§4.4) offset outward by the fat thickness field (§7.5) plus the skin thickness. It is represented as a signed distance on a coarse grid, plus exact distances near the template;
- girth targets `G`, as soft constraints only.

**Steps:**

1. **Skeletal alignment.**
   - The template is bound to *its own* joint centres, with weights from our weight solver (§6.3).
   - Each template bone is mapped to our bone with a per-bone similarity transform (rotation, translation and scale along the bone), and the template is deformed by DQS.
   - This puts every limb in roughly the right place and length.
2. **Landmark warp.** The remaining landmark residuals are interpolated with a thin-plate radial-basis warp, regularised so the warp stays smooth.
3. **Non-rigid surface fit.** Minimise over vertex positions `x`:

   ```
   E(x) = w_s Σ_i a_i (n_i · (x_i − Π_S(x_i)))²          point-to-plane distance to S
        + w_l Σ_l |x_l − L_l|²                            surface landmarks
        + w_r Σ_i |Δx_i − R_i Δx̂_i|²                      detail: as-rigid-as-possible Laplacian against the aligned template
        + w_g Σ_g (len(loop_g(x)) − G_g)²                 girths (soft, low weight)
        + w_m Σ_(i,i') |x_i − M(x_i')|²                    left/right symmetry (unless asymmetry is wanted)
   ```

   - `a_i` is a region weight. It is high on the trunk and limbs, where the anatomy defines the surface, and low on the face, ears, hands, palms, soles and genital area. There the template's detail is kept and placed by landmarks and the skeleton, because our anatomy doesn't resolve those forms.
   - The solve is iterative, alternating the closest-point projection with a sparse linear solve: conjugate gradients on the 13,380 × 3 system, implemented in-repo with no new dependency.
   - It runs coarse to fine, with `w_r` decreasing over 3 levels and 5–8 iterations per level.
4. **Clean-up.**
   - Tangential relaxation keeps the quads even. Each vertex slides along the surface toward its neighbours' centroid, then is re-projected.
   - The fit checks that no face is flipped, that edge stretch stays below 2× the template's, and that there is no self-intersection at the crotch, the axillae or between the fingers.
   - Failures are reported per region.
5. **Outputs:** positions in the same 13,380-vertex order; normals; weights from §6.3; the landmark vertex positions; and the measured girths, for validation.

**Muscle relief** isn't painted on. It appears because `S` follows the fascia, and the fascia follows the muscles wherever the fat field is thin: deltoid borders, the VMO teardrop, the serratus digitations on lean bodies. Heavier depots smooth it out naturally.

The **high tier** subdivides the fitted cage once with Catmull–Clark, to about 53k vertices, and projects the new vertices onto `S` to restore detail. Correspondence is preserved because subdivision is deterministic.

### 6.3 One weight field for every layer

`skin/weights.ts` solves smooth bone weights once per body on a volumetric field: bounded biharmonic weights on a coarse tetrahedral or voxel grid around the skeleton. Every layer samples the same field: muscle attachments, fascia, fat and skin. Layers can't disagree about which bone moves a point, which removes the source of the audit's poke-through (K10).

### 6.4 Fitting safeguards (refinement A)

These safeguards are part of the solver, not checks added afterwards:

- **Topology is never edited.**
  - The index buffer, the vertex count and the vertex order are asserted byte-identical to the template after every fit.
  - Subdivision, at the high tier, is a deterministic function of that template.
- **No inverted faces.**
  - Each face's Jacobian is measured in its tangent frame against the template. A barrier term grows without bound as its determinant approaches zero.
  - Every solver step is line-searched: a step that would invert any face is halved until it doesn't.
  - An inverted face can therefore never be accepted, not merely penalised.
- **Bounded local distortion.**
  - Per-face stretch (the singular values against the template) has region limits: area change at most 2× and anisotropy at most 3:1 on the trunk and limbs; tighter on the face, hands and feet.
  - Where a limit is approached, the detail term's weight rises locally and that region is re-solved.
  - The final distortion is reported as a heat map.
- **No self-intersections.**
  - After each resolution level, a bounding-volume-hierarchy triangle test runs over the whole mesh.
  - The contact pairs (§6.1) also get a separation constraint during the solve, so folds stay apart by at least the skin thickness.
  - Any intersection found is resolved by separating along the contact pair's mid-surface, then the level is re-run.
- **Landmarks preserved.**
  - Landmark vertices become hard constraints in the final level.
  - Afterwards each landmark vertex must still sit at its anatomical feature: for example, the acromion vertex is the most lateral point of the shoulder's top, and the patella's centre vertex is the most anterior point of the knee.
- **Correspondence preserved.**
  - Tangential relaxation can only even out stretch inside each vertex's own one-ring neighbourhood.
  - Each vertex's position relative to its nearest landmarks (geodesic coordinates) has a drift budget, so a vertex can't slide into a neighbouring anatomical region.
  - Region labels and UVs are unchanged by construction.
- **Fail closed.** If a safeguard still fails after the full schedule, the fit returns its last valid state with a per-region report. An invalid mesh is never cached or shown, and tests run the fit for every preset.

## 7. Tissue system and deformation hierarchy

### 7.1 The layers and what each owns

| Layer | Owns | Changes with body | Changes per pose |
|---|---|---|---|
| Skeleton | bone shapes, frames, landmarks; the patella and scapula as tracked bones | lengths and breadths, sex-specific shape | rigid transforms (solver) |
| Tendon / aponeurosis | the force path from belly to bone | length with segment length; cross-section with muscle size | bends at wraps; length almost fixed |
| Muscle belly | fascicle field, volume | volume by muscle (muscularity, regional development), fibre length with segment length | length → thickness and pennation; activation |
| Compartment / fascia | adjacency, the deep surface | follows the muscles | follows the muscles; re-partitioned at the high tier |
| Fat | depot thickness over the fascia, visceral volume, fat pads | adiposity, sex pattern, age modifier | compression, postural settling, contact deformation |
| Skin | topology, UVs, creases, appearance | fitted per body (§6); thickness and elasticity by region and age | skinning + correctives + constraints (§7.4) |

### 7.2 Each tissue deforms differently (refinement C)

Tissues share the anatomical constraints: attachments, compartment membership, the one weight field and contact. Each tissue has its *own* deformation model and parameters, stored per tissue (and per depot or muscle where it varies). These are not shared settings.

| Tissue | Model | Volume | Limits | Coupling to its neighbours |
|---|---|---|---|---|
| Bone | rigid | — | — | carries attachments and wraps |
| Tendon, aponeurosis | inextensible cord or sheet that bends over wrap surfaces | constant cross-section | strain ≤ 4% | fixed to bone at the insertion; fixed to the belly along its aponeurosis |
| Muscle belly | incompressible fascicle field (§3.2): shortening thickens it, and pennation rises with the fixed-thickness model | conserved, ±3% | activation bulge ≤ 8% thickness | slides along its neighbours and septa; there are no shared vertices between muscles |
| Fascia | membrane over the compartment, limited in stretch | — | area increase ≤ 10%; above that, a bulging muscle spreads along the compartment instead of outward | slides over the muscle; holds the compartment together |
| Fat | soft, nearly incompressible layer between fascia and skin | conserved per depot, ±5% | thickness compresses to a per-depot minimum (30–50%; thin areas 1–2 mm); compression moves volume sideways | settles toward gravity per posture (static); compresses at contacts |
| Skin | thin elastic membrane with a rest thickness | — | local area change ≤ 30%, then a crease forms on the template's crease loops; never offset outward beyond its rest thickness | slides over the fat where the anatomy allows: axilla, elbow, knee, groin, the dorsum of the hand |

### 7.3 Per-frame order (high tier)

1. **Skeleton:** the solver's pose gives bone frames. The patella slides along the femoral groove as a function of knee angle, and the scapula comes from `rig.scapula`.
2. **Tendons and attachments:** each attachment region rides on its bone. Tendons follow their via points and wraps at nearly constant length.
3. **Muscles:** each fascicle field is re-evaluated.
   - **Fibre length** follows from the muscle-tendon length minus the tendon's length.
   - **Pennation** follows from the fixed-thickness model.
   - **Thickness** is solved for constant volume.
   - **Activation** comes from the motion engine's per-group effort (`Highlight` / phase effort).
4. **Collisions:** joint-zone collision resolution between muscles, and between muscles and bones (§4.5). It runs volume-preserving, every frame at the high tier and every N frames below that.
5. **Compartments and fascia:** stations are re-partitioned at the high tier, or warped from the previous partition otherwise, then the fascia membrane is updated within its stretch limit.
6. **Fat:**
   - the depot thickness field rides on the fascia;
   - postural settling: a static offset of each depot toward gravity, scaled by its softness and thickness;
   - contact compression from device contacts (`contact.ts`: a seat, a bench, a pad), with the displaced volume spread sideways (§7.4).
7. **Soft-tissue dynamics slot** (§7.7): a no-op now.
8. **Skin:** dual-quaternion skinning from the shared weights → pose correctives → constraints (§7.4) → limited tangential sliding.

### 7.4 No penetration without inflating the skin

The space between fascia and skin is the fat layer, and that layer is what absorbs change. The skin isn't pushed out to clear the muscles.

1. **A muscle bulging or shortening** moves the fascia. The fat over it first *compresses* toward the depot's minimum thickness, and its displaced volume diffuses sideways within the same depot, so the depot's volume is conserved.
2. **The skin moves outward only by the part the fat can't absorb**, that is where `fascia + minimum compressed fat + skin thickness` would exceed the skin's current position. There is no global offset, and no margin added "just in case".
3. **Folds and self-contact** (the elbow and knee in deep flexion, the groin in a squat, the axilla with the arm down, the abdomen in a seated flexion): skin meets skin. That is handled by a contact pass between the two sides of the fold along precomputed **contact pairs** from the template map. The two sides flatten against each other at a contact plane, instead of the whole region expanding.
4. **Checks** (§11.5):
   - skin–fascia penetration under 1 mm;
   - fat volume per depot within ±5% over each joint's range;
   - **skin-enclosed volume per region** changes by no more than the muscle volume change plus 2%. This catches artificial inflation.

### 7.5 Fat (adiposity is separate from anatomy)

Fat lives in `reference/fat.ts` as three kinds of structure:

- **Subcutaneous depots.** Each depot has:
  - a region on the fascia surface, given by landmarks;
  - a thickness profile across the region;
  - the thickness at a reference adiposity, per sex;
  - how fast it grows with adiposity, since depots grow at different rates;
  - its material: softness, minimum compressed thickness, settling coefficient, and density and damping (reserved for dynamics, §7.7).
- **Visceral fat:** a volume behind the abdominal wall that pushes the wall outward and changes the waist's depth more than its breadth. Without it, heavy bodies come out with the wrong abdominal shape.
- **Anatomical fat pads:** filler structures, not adiposity. They occupy the spaces anatomy really does leave: the infrapatellar (Hoffa's) pad, the popliteal fossa, the axilla, the buccal pads, the ischioanal fossa, the suprapatellar pad. They're what keeps those spaces from becoming gaps or pits (§4.5).

The subcutaneous depots:

- abdominal, split into periumbilical and lower;
- flank / suprailiac, and subscapular;
- the gluteal and gluteofemoral (trochanteric) depots, where women carry more;
- breast, for women: a separate structure (§8.4);
- posterior arm (triceps), medial thigh, medial knee pad and calf;
- submental (neck), and the face (cheek pads), which is thin and grows slowly;
- **thin areas**: the backs of the hands and feet, the shin, the patella, the olecranon, the malleoli, the sternum and the scalp. These are capped, so bony landmarks stay visible on every body.

Thicknesses are calibrated against skinfold and ultrasound site data (NHANES skinfolds, Durnin–Womersley, standardized-ultrasound studies), with each number registered. The total fat volume is checked against the body's fat percentage.

The skin layer itself is thin (1–3 mm by region). It carries creases (the inguinal fold, the gluteal fold, the antecubital crease) as template-loop features, not as fat.

### 7.6 Correctives: baked from the full model

`deform/bake.ts` runs the high-tier hierarchy offline over sampled ranges of motion for each joint (shoulder, elbow, wrist, hip, knee, ankle, spine, neck), on each preset. It fits **linear pose-space correctives**: per-vertex offsets that are linear in each joint's rotation features, solved by least squares in-repo. The medium and low tiers apply these as morph targets on the GPU. This gives them most of the high tier's shape at a fraction of the cost, from the *same* anatomical model.

### 7.7 Room for soft-tissue dynamics (jiggle deferred)

Secondary motion is not built now, but nothing in the data model or the pipeline blocks it:

- **Materials:** every fat depot and muscle record carries material fields now (density, stiffness, damping), with estimated values flagged as such.
- **State:** the fat layer keeps per-vertex state on the fascia parameterisation: offset now, velocity reserved.
- **Pipeline:** stage 7 of §7.3 is an interface, `SoftTissue.step(state, frame, dt)`. Today's settling and contact compression are its *static* solution. Adding dynamics means integrating the same forces over time, which needs the bone accelerations. The pose API passes the previous frame, which the timeline already has.

## 8. Body variation and morphing

### 8.1 Parameters: independent axes

```ts
interface BodyParams {
  sex: "female" | "male";
  population?: PopulationId;                         // default "ansur2"; others plug in (§8.2)
  stature: number;
  proportions?: Partial<Record<MeasureId, number>>;  // z-scores within the population, overriding its conditional means
  muscularity: number;                               // lean-mass percentile for sex and stature
  adiposity: number;                                 // body-fat percentile for sex
  regional?: Partial<Record<Region | MuscleId | `${MuscleId}/${string}`, number>>;  // regional development, down to a muscle part (e.g. "pectoralis-major/clavicular")
  fatPattern?: Partial<Record<DepotId, number>>;     // regional fat distribution, on top of adiposity
  age?: number;                                      // 18–60 supported; drives the tissue-age modifiers only (§8.6)
}
```

**Mass is an output:** skeleton + lean tissue + fat. A requested mass is met by solving for adiposity, or for muscularity if that is the one left free. So muscularity and adiposity stay two separate inputs and never collapse into one "size" axis.

### 8.2 Populations: ANSUR is a reference, not the human population (refinement D)

```ts
interface Population {
  id: PopulationId; source: SourceId[]; sexes: Sex[]; ageRange: [number, number];
  measures: MeasureId[];
  /** Mean and covariance of the remaining measures given the known ones (Gaussian conditioning). */
  conditional(sex: Sex, known: Partial<Record<MeasureId, number>>): { mean: Record<MeasureId, number>; cov: number[][] };
  /** Who the sample is, and what it is not representative of. */
  caveats: string[];
}
```

- **ANSUR II** (US Army, 2010–12, 4,082 men and 1,986 women, 93 measures) is the most carefully measured source we have. It is also a military, fitness-screened sample:
  - its BMI range is truncated, and it has few heavy or older subjects;
  - its age range is roughly 17 to the late 50s;
  - it has a particular ethnic mix.
  - **It is used for skeletal proportions and their correlations.** Its soft-tissue girths validate average and fit bodies. They don't define heavy or untrained bodies.
- **More populations are data, not code:**
  - **NHANES** body measures (US civilian, public) are the first addition. They cover wide age and BMI ranges with stature, weight, waist, arm, thigh and calf girths and skinfolds, and are used to calibrate adiposity beyond ANSUR's range.
  - Other national surveys can follow, after a licence check.
  - Percentiles in `BodyParams` are always relative to the chosen population.
- **Correlated measures are preserved** by conditioning on the population's covariance. Changing stature moves arm length, biacromial breadth and the rest consistently.
- **The skeleton is conditioned on sex, stature and proportions only.** Muscularity and adiposity can never move a bone.
- **Soft-tissue girths are outputs.** They are compared with the population conditional on the skeleton (and on mass or fat where the data has it) as *validation*, not used as construction targets.

### 8.3 From parameters to anatomy (separate systems)

1. **Skeleton (proportions):** population conditional → landmark targets → bone sizes (§5.3).
2. **Muscle (size):** each muscle's reference volume is scaled by stature × **lean mass**, so fat never enlarges muscle.
   - Sources: Handsfield et al. 2014 give the height × mass relation for 35 lower-limb muscles, refitted here on lean mass; Holzbaur 2007 gives the upper-limb volumes.
   - The result is then scaled by `muscularity` and `regional`, which grow cross-section, not length, and raise pennation (§3.2).
   - Attachments, layers and compartments never change.
3. **Fat (adiposity):** depot thicknesses and visceral volume come from adiposity × sex pattern × `fatPattern` × the age modifier (§7.5). The head and the thin areas barely change, which fixes V1.
4. **Skin:** fitted per body (§6), on the same topology; thickness and elasticity by region and age.

**Independence is tested:**

- changing `adiposity` leaves the skeleton and every muscle volume identical;
- changing `muscularity` leaves the skeleton and the fat thickness field identical;
- changing `age` changes only the age modifiers.

### 8.4 Sex is anatomy, not a fat pattern (fixes V2)

`reference/dimorphism.ts` holds the female-specific parameters, each with a source:

- **Pelvis:** wider; larger subpubic angle and pelvic inlet; more lateral acetabula, giving a larger Q-angle.
- **Upper body:** narrower biacromial breadth relative to stature; smaller rib cage.
- **Skull and neck:** smaller mastoids and brow ridges; no prominent thyroid cartilage.
- **Arms:** a carrying angle about 5° larger.
- **Muscle:** a lower reference volume, distributed differently (upper body proportionally less).
- **Breast:** an anatomical structure, not a fat bump.
  - It sits on the pectoral fascia between about the 2nd and 6th ribs, from the sternal edge to the mid-axillary line, with an axillary tail.
  - Volume is a parameter, from adiposity plus an independent size term.
  - It settles with posture and compresses at contacts like other soft tissue (§7.2).
  - The template's nipple and areola mask places it, and the surface stays smooth and non-explicit.
- **Fat distribution:** a gluteofemoral pattern, with depots per §7.5.
- **Groin:** a modest, non-explicit adult form, comparable to the body seen under fitted sports clothing.
  - Male: a smooth, low-relief form over the pubic region.
  - Female: a smooth mons pubis.
  - In both, no further detail.
  - It is a separate soft-tissue structure on the pubic region, placed by landmarks and with its own parameters. It isn't baked into the template, so it can be adjusted or replaced without refitting.

### 8.5 Presets and morphing

**The eight presets** are points in parameter space (percentiles in the default population), not scalings:

| | lean | average | muscular | heavy |
|---|---|---|---|---|
| muscularity percentile | 0.35 | 0.5 | 0.9 | 0.55 |
| adiposity percentile | 0.1 | 0.5 | 0.25 | 0.9 |

Each is applied with the median stature for each sex. The values will be tuned so each preset's measures fall within ±1 SD of the population conditional. The heavy presets are validated against NHANES, because ANSUR under-represents them.

**Morphing:** all bodies share the skin topology and muscle topology, so:

- **Live sliders** interpolate between cached nearby bodies vertex by vertex (skin, muscles, landmarks), then rebuild exactly when the slider is released.
- **Low tier on mobile** never fits on the device for a preset: the eight preset fits are shipped as data. Custom bodies use the nearest-preset blend until a worker fit arrives.

### 8.6 Age (separate from sex, muscle size and fat)

`reference/ageing.ts` holds **tissue-age modifiers**, kept apart from sex, muscularity and adiposity:

- skin thickness and elasticity (crease and stretch limits);
- the fat distribution shift (more trunk and visceral fat with age);
- muscle quality (the reference for the muscularity percentile, so a percentile keeps its meaning at every age);
- postural changes, deferred.

Over the supported range of 18–60 they are mild, but they exist as their own system from the start, with sources. Advanced ageing beyond 60 extends the same modifiers.

## 9. Licensing and reference-data registry

### 9.1 The registry

```ts
interface Source {
  id: SourceId;                       // "ansur2", "ward2009", "makehuman-hm08"…
  citation: string; url: string; doi?: string;
  licence: string;                    // "CC0-1.0", "public", "MIT Use Agreement", "CC-BY-SA-2.1-JP", "proprietary"…
  use: "ship-asset" | "ship-numbers" | "reference-only" | "view-only";
  retrieved: string;                  // ISO date
  pinned?: { version: string; sha256?: string };
  notes?: string;
}
```

**Rules,** each enforced by a test:

1. Every muscle record, attachment, landmark, depot and dimorphism parameter has at least one `Cite`, and each cited `src` exists in the registry.
2. `estimated` values are allowed, but counted and listed per record. A coverage report in the viewer shows what is still estimated.
3. Only `ship-asset` sources may have files under `assets/`, and each must be `pinned` with a checksum.
4. `reference-only` sources (BodyParts3D, Z-Anatomy, Visible Human) are only used by local validation scripts that read from a git-ignored `reference/` cache. Tests that need them skip when it's absent. Their meshes and images are never committed, so the comparison renders stay local.
5. `NOTICE.md` lists the shipped assets and data with their licences: MakeHuman CC0 (credited even though CC0 doesn't require it) and the OpenSim MIT Use Agreement attribution.

### 9.2 Initial registry

| id | Use | Status |
|---|---|---|
| ansur2: ANSUR II public data, men and women | ship-numbers | in hand; caveats recorded (§8.2) |
| nhanes-bmx: NHANES body measures (US civilian; wide age and BMI ranges) | ship-numbers | to obtain; public data |
| makehuman-hm08: base.obj at v1.3.0, CC0 | ship-asset | **verified** (§0) |
| opensim-rajagopal2016: full-body model, MIT Use Agreement | ship-numbers (attachments, via points) | licence seen; data to extract |
| ward2009, arnold2010: lower-limb architecture | ship-numbers | papers in hand |
| holzbaur2005 / langenderfer2004 / holzbaur2007: upper limb, shoulder and elbow architecture and volumes | ship-numbers | to obtain and verify |
| handsfield2014: lower-limb muscle volume vs height × mass | ship-numbers | to obtain and verify |
| mobl-arms (Saul 2015) | ship-numbers if the licence allows | **licence to verify** |
| isak, ansur2-handbook: landmark definitions | ship-numbers (definitions) | to obtain |
| stephan-ttable: facial soft-tissue depth | ship-numbers | to obtain and verify |
| skinfold / ultrasound fat studies (NHANES, Durnin–Womersley, standardized-ultrasound papers) | ship-numbers | to select and verify |
| bodyparts3d (CC-BY-SA 2.1 JP), z-anatomy (CC-BY-SA 4.0, some NC) | reference-only | licences recorded in the audit |
| visible-human (NLM agreement) | reference-only | agreement to check before download |
| gray's anatomy, other atlases | ship-numbers (facts), cited | — |
| complete-anatomy, visible-body | view-only | proprietary |

## 10. Performance strategy: desktop and mobile

### 10.1 Measure the whole rendered anatomy (refinement E)

Benchmarks cover everything that is drawn and computed, not the skin mesh alone. Each measurement is taken per tier and per view: skin only, skin over translucent muscles, muscles, skeleton, and all layers.

| What | Measured as |
|---|---|
| Geometry | vertices and triangles drawn, per layer and in total |
| Draw calls | draw calls, material and shader switches, per layer |
| Deformation CPU | per-frame time per stage of §7.3: skeleton, tendons, muscles, collisions, compartments and fascia, fat and contact, skin constraints |
| Collision | vertices tested, contact pairs active, time |
| GPU | frame time (timer queries where available) and frame rate during exercises |
| Uploads | vertex-buffer bytes updated per frame |
| Memory | JS heap, GPU buffer size, cache size |
| Build | cold and cached, per stage of the build pipeline (§2) |

### 10.2 Quality tiers, all from the same anatomy

**Lower tiers drop detail, never the quality of movement.** Every tier has:

- the same skeleton and solver motion at full frame rate;
- volume-aware muscle shape change with joint angle;
- skin correctives at the main joints (shoulder, elbow, hip, knee, spine);
- no visible penetration.

What lower tiers give up:

- subdivision and contour resolution;
- packing updates;
- the number of correctives;
- shading complexity;
- work on hidden layers: muscles under opaque skin aren't deformed, because the skin's baked correctives already carry their effect.

| | High | Medium | Low |
|---|---|---|---|
| Intended for | desktop anatomy view, close-ups | desktop gym scenes, recent phones | lower-end phones, many figures on screen |
| Skin | fitted hm08 + 1 Catmull–Clark level (≈ 53k vertices) | fitted hm08 (13.4k) | fitted hm08 (13.4k), simpler shading |
| Muscles, when shown | all records, 24 × 32 contours (≈ 60k vertices) | 12 × 16 contours (≈ 18k) | superficial muscles, 8 × 10 contours |
| Skeleton, when shown | baked bone meshes (high) | baked meshes (decimated) | baked meshes (coarse) |
| Muscle deformation | full fascicle re-evaluation, volume-preserving, activation | contour scaling per station from length and activation, volume-preserving | contour scaling from length, volume-preserving, fewer stations |
| Collisions | every frame, all joint zones | every N frames, major joints | baked into correctives |
| Skin deformation | DQS + correctives + constraints (§7.4) + sliding | DQS + baked correctives (GPU morph targets) + contact compression | DQS + fewer baked correctives (GPU) + contact compression |
| Body build | fit on device in workers, cached | fit in a worker, or nearest preset first | shipped preset fits; custom bodies are blends |

Bones are *baked*: the SDF meshing that takes 3.3 s today runs at build time per reference skeleton. The meshes are shipped and adapted per body by per-bone affine scaling.

### 10.3 Budgets

**Desktop (initial objectives, for the whole rendered anatomy at the medium tier in a gym scene):**

- first build under 2 s, cached load under 0.2 s;
- under 150k vertices drawn for all visible anatomy layers;
- under 3 ms CPU per frame for all deformation stages, collisions included, measured on the curl, squat and press.

The high-tier anatomy view gets its own measured numbers rather than a fixed budget.

**Mobile:** no limits until there are measurements. `examples/bench.html` reports every row of §10.1 and is run on three reference classes:

| Class | Representative of |
|---|---|
| Lower-end Android | 3–4 GB RAM, entry-level GPU (Mali-G52 class) |
| Mid-range Android | Pixel 6a / Galaxy A5x class |
| Modern iPhone | iPhone 13 or newer |

Final measurements are taken on physical devices. Emulators and remote browsers are only used during development. You'll choose the exact devices. Mobile limits are set from those results and recorded here.

### 10.4 Techniques

- **Fixed topology everywhere.** Nothing is re-meshed at runtime.
- **Correctives baked offline** from the full model, applied on the GPU as morph targets plus skinning.
- **Cheap collisions.** Collision volumes are coarse signed distance fields per bone segment, carried rigidly with the bone and corrected locally. Only vertices in contact zones are tested, found with spatial hashing.
- **Workers.** The existing pool handles fitting and builds. High-tier deformation runs in one worker with SharedArrayBuffer when cross-origin isolation allows it, otherwise on the main thread.
- **Caching.** Everything per body is cached in IndexedDB under a parameter hash and a schema version.
- **Regression.** Benchmarks are part of every gate, and a regression of more than 20% fails it.

## 11. Validation and acceptance (refinement F)

Validation has five separate categories. A gate passes only if **all five** pass. Numerical checks never stand in for looking at the body next to anatomical references.

### 11.1 Geometric validation

Is every mesh valid?

- no inverted, degenerate or non-manifold faces;
- no self-intersections, checked in narrow regions (crotch, axillae, fingers, toes, under the breast, ears);
- distortion against the template within the region limits of §6.4;
- topology byte-identical to the template, with correspondence drift within budget;
- landmark vertices still at their anatomical features;
- symmetry within 2 mm;
- muscle meshes closed, with fixed topology across bodies and poses.

### 11.2 Anthropometric validation

Do the measurements match the population?

- bony landmark heights and breadths within tolerance of the population conditional;
- girths, breadths and depths within ±1 SD, for each preset and against the stated population (ANSUR for proportions; NHANES for heavy bodies);
- independence tests (§8.3).

### 11.3 Anatomical validation

Is each structure where and what anatomy says?

- every record has its attachments on the right bony features and has sources (registry rules, §9.1);
- in local runs against reference-only data (BodyParts3D, Z-Anatomy): the distance from each attachment region to the reference attachment, and the angle of fibre direction against the reference;
- pennation (±3°) and fibre length (±10%) against literature at the rest pose;
- each muscle's share of segment volume against published volume distributions;
- layer order and compartment membership;
- tissue composition of cross-sections at standard levels (mid-arm, mid-thigh, mid-calf, L3) against reference sections, run locally;
- 3D continuity, collision and boundary checks (§4.5).

### 11.4 Visual validation

Does it look like a human body, next to references?

- **The shot sheet**: every region in five views, in the relevant modes. It covers the 8 presets and 6 exercise frames: bind, curl at the top, squat at the bottom, press start and lockout, and pull-down at the bottom.
- **A/B comparison** against the previous gate, and side by side with local reference renders (reference-only, uncommitted).
- **A per-region checklist** in the gate notes:
  - contour (silhouette against reference);
  - landmarks visible where they should be (clavicle, ASIS, patella, malleoli on lean bodies);
  - folds (axillary, gluteal, inguinal);
  - muscle borders (deltoid–pectoral groove, VMO, gastrocnemius heads);
  - no artefacts (steps, ripples, pits, poke-through);
  - believable motion (no candy-wrapping, no collapse).
- **Your sign-off on the sheet** before the checkpoint commit.

### 11.5 Biomechanical validation

Does the anatomy behave correctly in motion?

- muscle-tendon length and moment arm against joint angle, compared with OpenSim for the muscles it models;
- tendon strain within limits;
- muscle volume conserved within ±3% over each joint's range;
- fat volume per depot within ±5%;
- the skin's regional volume rule (§7.4), so there is no inflation;
- skin–fascia penetration under 1 mm at sampled frames of every catalog exercise;
- plausible contact compression on seats, benches and pads;
- the existing 600 tests and the 7-body motion audit unchanged.

### 11.6 Viewer modes

These go in `examples/anatomy.html`:

1. skin
2. skin translucent over muscles
3. muscles by tissue (fibre and tendon)
4. muscles coloured by architecture type
5. fascicle lines
6. attachments (origin and insertion regions)
7. compartments and fascia
8. fat-thickness heat map
9. skeleton with landmarks and their soft-tissue depths
10. a clipping plane, giving a cross-section of every layer
11. diagnostics: penetration, volume change, stretch, fit distortion and continuity heat maps
12. wireframe/topology, plus an **A/B split** against any stored baseline

**Cameras:** front, back, left, right and 3/4. There are 12 region presets: head, neck, shoulder, chest, back, abdomen, arm, forearm and hand, pelvis and glutes, thigh, knee, and leg and foot. You can also isolate a single muscle or compartment.

**Shots:** `scripts/anatomy/shots.mjs` renders the sheet into `docs/anatomy/gates/<phase>/`.

## 12. Phases

| Phase | Builds | Gate |
|---|---|---|
| **2 Foundations** | source registry; landmark system (about 90 landmarks, definitions, soft-tissue depths); population model (ANSUR II) with conditioning; skeleton fitted to landmark targets (fixes the arm length); muscle records for the **shoulder, chest, back, arm, hip and thigh** (data only), with compartments; template import and map (landmark vertices, loops, masks, contact pairs); validation library for the five categories (§11); viewer modes 6, 9 and 10; `bench.html` | registry rules pass; landmark and population tests pass; template verified and mapped; benchmark baseline on the three mobile classes; **no new muscle geometry** |
| 3 Muscle architecture | the seven generators, fixed-topology meshes, cross-section packing with 3D continuity and collision (§4.5); the deltoid, pectoralis major, latissimus and quadriceps first; then the remaining records | §11.1–11.5 for muscles; the audit's M1–M9 closed on the sheets |
| 4 Fascia, fat and skin | fascia surface, depots, visceral fat, fat pads, template fit with safeguards (§6.4), shared weights | the audit's K1–K9 closed; anthropometry within ±1 SD for the reference body |
| 5 Variation | populations, variation model, dimorphism, groin structure, age modifiers, eight presets | every preset validated; V1–V3 closed; independence tests |
| 6 Deformation | tissue-specific deformation, collisions, contact and settling, baked correctives | §11.5 on every catalog exercise; K10–K11 and M10 closed |
| 7 Integration | the new body in GymViewer/GymScene; `three/body.ts` and the envelope retired; devices refit | motion audit unchanged; devices fit every preset |
| 8 Tiers and regression | high, medium and low tuned; mobile budgets set from the measurements and met | all budgets; full regression |

## 13. Extensibility

These additions aren't built now, but each has a place to plug in that already exists in the Phase 2 data model:

| Future addition | Where it plugs in | Already in place |
|---|---|---|
| Age-related tissue changes | `reference/ageing.ts` modifiers, read by fat, skin and the muscle reference | `age` parameter; skin and fat material fields; modifiers kept apart from sex, muscularity and adiposity (§8.6) |
| Dynamic fat and soft tissue | `SoftTissue.step` in stage 7 of §7.3 | material fields on depots and muscles; per-vertex state with a reserved velocity; previous-frame access (§7.7) |
| Muscle hypertrophy | per-muscle volume scale with pennation rising (§3.2) | reference volumes with SD in each record; cross-section grows, length doesn't |
| Regional muscle development | `regional` keyed by region, muscle or muscle part | parts are first-class in the records (e.g. `pectoralis-major/clavicular`) |
| More diverse populations | new `Population` data files | the `Population` interface; percentiles relative to a chosen population; caveats per population |
| Additional anatomical structures | new records of an existing kind, or a new structure kind | shared `StructureRecord` base (below); the layer registry; schema versioning |

**Shared base:** every record kind (muscle, landmark, depot, fat pad, compartment, ligament, and later vessels or organs) extends:

```ts
interface StructureRecord { id: string; kind: StructureKind; fma?: number; region: Region; layer: number; cite: Cite[]; approx?: string; since: SchemaVersion }
```

**Layer registry:** a layer (skeleton, tendon, muscle, fascia, fat, skin, and later others) registers its builder, its per-frame deformer, its viewer modes and its validators. A new structure appears in the viewer, the deformation pipeline and validation without edits elsewhere.

**Versioning:**

- The data schema is versioned, and the cache key includes the schema version.
- Records keep stable ids (FMA where one exists), so adding structures never renumbers existing ones.
- Vertex correspondence with the template is fixed, so new skin-level features are added as masks, loops or morphs, never as topology changes.
