# §5 Trapezius insertion gap: parameterised proposal (NOT applied)

Status: **proposal only.** It is separate from the builder: a scratch hook in the attachment points, off unless an override sets it. No record, landmark or template value has changed, and no fraction is selected. The gap stays an unresolved, documented defect.

## Evidence and its limits

The quotes and their reading are in [../fourteenth-pass/trapezius-gap-proposal.md](../fourteenth-pass/trapezius-gap-proposal.md). In short, from Gray's (1918):

- **Stated:**
  - the middle fibres insert along the superior lip of the spine;
  - the inferior fibres' aponeurosis glides over a smooth triangular surface at the medial end;
  - those fibres insert into a tubercle at the triangle's apex.
- **Not stated:** where the superior-lip insertion stops medially, and how wide the triangle is. The source gives neither a length nor a fraction.
- **Inferred:** the lip insertion runs medially until it meets the triangle, and the triangle is narrow compared with the spine.

So any value below is **authored and unvalidated**.

## Current representation

- The transverse insertion ends at an authored point about 59 % of the way from the acromion to the spine's root.
- The ascending insertion is the tubercle, `scapularSpineRoot` with the template's offset.
- The gap between them is 63.9–73.6 mm, which is 41 % of spine length on all 4 bodies.

## Parameter and its interpretation

- **t** is the width of the bare smooth triangle, as a fraction of spine length L = |acromion − scapularSpineRoot|.
- The prototype appends one insertion point at distance t·L from the tubercle, towards the current medial end.
- That point is projected onto the scapula's surface (Newton iteration on the bone field). After projection it is exactly on the surface: 0.000 mm on all 4 bodies, with a correction of about 2 mm.
- The fraction scales with each body's own spine, so the proposal varies with the body.

Candidates are spread across the plausible range. None was chosen from the mesh:

| t | ref L 177.2 mm | male L 172.9 | female L 155.6 | varied L 168.0 |
|---|---|---|---|---|
| 0.1: bare / extension mm | 17.7 / 55.6 | 17.3 / 54.1 | 15.6 / 48.1 | 16.8 / 52.3 |
| 0.2: bare / extension mm | 35.4 / 38.5 | 34.6 / 37.3 | 31.1 / 33.0 | 33.6 / 36.0 |
| 0.3: bare / extension mm | 53.2 / 20.2 | 51.9 / 19.6 | 46.7 / 17.1 | 50.4 / 18.8 |

Raw output: [tables/trapgap.txt](tables/trapgap.txt).

## Full 20-run validation per candidate (all checks)

Whole body, medians / p90 / max. New and fixed are summed against base; the noise floor is about 40 / 40.

| Candidate | Fails total | Bone | Attach | Volume | Overlap | Folds | Continuity | New | Fixed | Body worst overlap mm |
|---|---|---|---|---|---|---|---|---|---|---|
| base | 186 / 191 / 193 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 30 / 34 | 56 / 57 / 57 | 53 / 54 / 54 | — | — | 5.47 / 6.75 / 7.55 |
| 0.1 | 186 / 191 / 195 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 30 / 36 | 57 / 57 / 57 | 53 / 54 / 55 | 33 | 27 | 5.34 / 6.75 / 7.55 |
| 0.2 | 186 / 193 / 197 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 34 / 34 | 57 / 57 / 57 | 53 / 54 / 55 | 43 | 28 | 5.38 / 6.75 / 7.55 |
| 0.3 | 185 / 190 / 195 | 50 / 51 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 25 / 29 / 36 | 56 / 57 / 57 | 52 / 54 / 55 | 32 | 33 | 5.47 / 6.75 / 7.55 |

The new failures that repeat are:

| t | Repeating new failures (runs) |
|---|---|
| 0.1 | rhomboid major folds (7), spinalis overlap (6) and continuity (5), trapezius overlap (5) |
| 0.2 | rhomboid major folds (8), spinalis continuity (5) |
| 0.3 | spinalis overlap (4), trapezius overlap (4), rhomboid major folds (4) |

### Sensitivity across the 4 bodies: trapezius, 5 seeds each

| Body | t | selfX median | Inverted max | Bone mm | Pin mm | |vol−1| % median | Fails: bone / attach / vol / overlap / folds / continuity |
|---|---|---|---|---|---|---|---|
| ref | base | 726 | 1 | 18.32 | 0 | 0.00 | 5 / 0 / 0 / 1 / 5 / 5 |
| | 0.1 | 1394 | 2 | 18.32 | 0 | 0.09 | 5 / 0 / 0 / 3 / 5 / 5 |
| | 0.2 | 950 | 1 | 18.32 | 0 | 0.04 | 5 / 0 / 0 / 1 / 5 / 5 |
| | 0.3 | 610 | 0 | 18.32 | 0 | 0.00 | 5 / 0 / 0 / 0 / 5 / 5 |
| male | base | 1039 | 1 | 18.16 | 0 | 0.01 | 5 / 0 / 0 / 2 / 5 / 5 |
| | 0.1 | 1294 | 2 | 18.17 | 0 | 0.05 | 5 / 0 / 0 / 4 / 5 / 5 |
| | 0.2 | 849 | 1 | 18.16 | 0 | 0.01 | 5 / 0 / 0 / 0 / 5 / 5 |
| | 0.3 | 642 | 0 | 18.16 | 0 | 0.00 | 5 / 0 / 0 / 2 / 5 / 5 |
| female | base | 924 | 1 | 17.22 | 0 | 0.04 | 5 / 0 / 0 / 2 / 5 / 5 |
| | 0.1 | 829 | 1 | 17.22 | 0 | 0.03 | 5 / 0 / 0 / 2 / 5 / 5 |
| | 0.2 | 753 | 0 | 17.22 | 0 | 0.03 | 5 / 0 / 0 / 2 / 5 / 5 |
| | 0.3 | 816 | 0 | 17.22 | 0 | 0.03 | 5 / 0 / 0 / 2 / 5 / 5 |
| varied | base | 856 | 0 | 18.19 | 0 | 0.04 | 5 / 0 / 0 / 2 / 5 / 5 |
| | 0.1 | 979 | 1 | **7.55** | 0 | 0.01 | 5 / 0 / 0 / 0 / 5 / 5 |
| | 0.2 | 1181 | 1 | **7.55** | 0 | 0.04 | 5 / 0 / 0 / 3 / 5 / 5 |
| | 0.3 | 803 | 0 | 18.19 | 0 | 0.02 | 5 / 0 / 0 / 3 / 5 / 5 |

Full tables: [tables/s15-gap.md](tables/s15-gap.md) and [tables/s15-gap-bodies.md](tables/s15-gap-bodies.md).

## Reading

- **No candidate changes the whole-body picture beyond noise.** 0.3 is the only one whose new and fixed counts balance (32 / 33).
- **The effect depends on the body and isn't monotonic in t.**
  - On the varied body, 0.1 and 0.2 happen to remove the 18 mm end-cap chord, leaving only the 7.55 mm record limitation (§4). 0.3 doesn't.
  - On the reference body, 0.1 nearly doubles the self-intersections.
  - That is mesh behaviour, not anatomy, so under §5 it is no basis for choosing t.
- Attachment, pins and volume hold in every candidate. Bone, folds and continuity fail exactly as in base, from the same pre-existing causes.
- **No fraction is recommended.** Choosing t needs an anatomical source that gives the width of the smooth triangle, or an explicit ruling from you to author one. The 41 % and 70 % values from earlier passes remain rejected.

Screenshots of the rendered geometry (scratch build): [09-trapgap.jpg](09-trapgap.jpg).
