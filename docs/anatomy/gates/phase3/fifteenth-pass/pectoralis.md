# §3 Pectoralis major: moving pinned nodes out of the rib cage (prototype, no effect)

Status: **prototype only; it changes nothing measurable.** The strict bone threshold (0.5 mm) is unchanged, and the pectoralis has no exception.

## Anchors, held neighbours and free nodes, told apart (`pecprobe.mjs`, builder output, 4 bodies)

- **Anchor:** a pin node (hold = 1), on its record point.
- **Held:** 0 < hold < 1. These are the neighbours that pins carry along.
- **Free:** hold = 0.

| Body | Anchors > 0.5 mm in bone (worst) | Held > 0.5 mm | Free > 0.5 mm |
|---|---|---|---|
| ref | 4 (4.00 mm) | 0 | 0 |
| male | 4 (3.96 mm) | 0 | 0 |
| female | 4 (3.75 mm) | 0 | 0 |
| varied | 5 (3.91 mm) | 0 | 0 |

Every anchor in bone lies exactly at the depth of its own record point inside the simplified rib-cage shape:

| Record point | ref | male | female | varied |
|---|---|---|---|---|
| sternocostal.origin[1].1 | 4.00 | 3.96 | 3.75 | 3.92 |
| abdominal.origin[0].1 | 2.84 | 2.82 | 2.72 | 2.80 |
| sternocostal.origin[1].0 | 1.95 | 1.89 | 1.94 | 2.15 |
| abdominal.origin[0].0 | 1.35 | 1.31 | 1.28 | 1.44 |

Full listing: [tables/pecprobe.txt](tables/pecprobe.txt).

**Finding:**
- At builder output, the pectoralis bone failure is **only its anchors**, each at its record point's depth.
- No held neighbour or free node is deeper than 0.5 mm.
- Moving an anchor out would move the attachment off its record, which §3 forbids. So this is the §4 limitation (record points inside a simplified bone), not a drape defect.
- The final-stage pectoralis bone median is 3.93 mm (torso), which matches the deepest anchor.

**Correction to the fourteenth pass:** §0.101 described the pectoralis as "a held belly inside the rib-cage shape, about 4 mm deep over about 100 cm²". At node level that is not what the probe finds:
- the 4 mm is the anchor's own depth;
- the neighbours are within 0.5 mm.

The area figure probably counted the faces next to the anchors. It should be read as superseded by this table.

## Prototype `pecOut` (in settle, pectoralis only)

- A node that is in bone, not an anchor, and has 0 < hold < 1 is moved out by its full push instead of its free share.
- The deepest face must come out after each step. If it doesn't, the move is reverted and logged, so the outward direction can never push deeper.
- Anchors are never moved.

Results over 20 runs, against base:

- **Every metric is identical:**
  - whole-body fails 186 / 191 / 193;
  - 0 new and 0 fixed;
  - the pectoralis's bone, reach, overlap, volume, folds and continuity;
  - the other muscles.
- The geometry hash differs (ref-0), so the code path ran. It only touched nodes that were already within the threshold.

**Verdict:** pecOut is not needed. There is no held or free pectoralis node in bone to fix. What remains belongs to §4.
