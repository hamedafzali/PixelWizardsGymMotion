# §2 Attachment rows and end caps following the bone (builder prototype, nothing adopted)

Status: **experiment in the sheet builder only.** Records, landmarks, the template and the simplified bones are unchanged. It covers the trapezius, latissimus and gluteus maximus.

## What the prototype does

With `boneRows`, each end row of a sheet is rebuilt from its record points.

- Between two adjacent record points, the row is subdivided every 2 mm (`rowStep`, authored). Each new point is projected onto the local bone surface, so the row follows the bone's curve instead of a straight chord.
- The record points stay exactly where they are. The pins stay on them, and nothing is straightened.
- The end cap is drawn through the densified row.
- `rowOff` would lift the new row points off the surface. It is set to 0 here; §4 tests it.

There are four variants, so that the effect of more paths can be told apart from the effect of following the bone:

| Variant | Paths | Bone-following rows |
|---|---|---|
| base | 13 | no |
| nu25 | 25 | no |
| rows13 | 13 | yes |
| rows25 | 25 | yes |

## Record displacement and bone penetration, measured separately

- **Record displacement (pins and attachment reach):**
  - unchanged in every variant;
  - pins are 0.000 mm off their record point on all 20 runs;
  - trapezius reach is 0.000 mm and latissimus reach 0.051 mm.
  - The gluteus maximus reach failure (about 330 mm, failing on all 20 runs) is pre-existing and unchanged.
- **Bone penetration:** in the table below, against the deepest record point of each muscle (record depths from [tables/recdepth.txt](tables/recdepth.txt)).

Medians over 20 runs, with the p90 in brackets for bone:

| Muscle | Variant | Bone mm (p90) | Deepest record point mm | selfX | Fold stations | Fails out of 20: overlap / continuity |
|---|---|---|---|---|---|---|
| trapezius | base | 18.16 (18.32) | 7.57 (head) | 891 | 33 | 7 / 20 |
| | nu25 | **7.55** (7.57) | | 863 | 32 | 2 / 20 |
| | rows13 | **7.55** (7.57) | | 599 | 33 | 2 / 20 |
| | rows25 | **7.55** (7.57) | | 823 | 33 | 3 / 20 |
| latissimus | base | 8.94 (12.77) | 2.72 (humerus) | 21 | 8 | 15 / 18 |
| | nu25 | 9.83 (10.72) | | 52 | 8 | 10 / 19 |
| | rows13 | 12.60 (12.77) | | 90 | 10 | 8 / 20 |
| | rows25 | 12.81 (13.20) | | 306 | 9 | 10 / 20 |
| gluteus maximus | base | 5.83 (9.57) | 0.69 (pelvis) | 77 | 14 | 4 / 8 |
| | nu25 | 9.57 (10.40) | | 393 | 20 | 3 / 20 |
| | rows13 | 6.00 (**6.57**) | | 54 | 12 | 6 / 2 |
| | rows25 | 9.43 (10.71) | | 460 | 20 | 6 / 20 |

Whole body, against base:

| Variant | Fails total (median) | New fails | Fixed fails |
|---|---|---|---|
| nu25 | 185 | 82 | 78 |
| rows13 | 185 | 95 | 77 |
| rows25 | 189 | 131 | 78 |

The noise floor is about 40 new and 40 fixed.

## Findings

1. **Trapezius:** the 18 mm chord through the head and neck goes away with any finer row: 25 paths alone, or 13 bone-following paths. What remains is exactly the depth of record point `descending.origin[0].1` inside the simplified skull, 7.55–7.57 mm on all 4 bodies. This is a §4 limitation, not a mesh defect.
2. **Latissimus:** worse with every variant. Its worst bone point is on the humerus (the "upper" bone), at 9–13 mm, far deeper than its deepest record point (2.72 mm). So the latissimus failure comes from where the belly is draped and its direction, not from the rows. Denser rows make it worse, because the fan converges onto the narrow insertion: selfX rises 21 → 90–306.
3. **Gluteus maximus:**
   - **rows13** helps the tail: bone p90 drops 9.57 → 6.57 mm, continuity failures fall from 8/20 to 2/20, and selfX is lower.
   - The median bone (6.0 mm) is still 5 mm deeper than any record point.
   - 25 paths make it clearly worse: continuity fails on 20/20 runs, which is 12 new continuity failures, and folds rise.
4. **Whole body:** rows25 adds 131 new failures against 78 fixed, so it is rejected. rows13 and nu25 are slightly above the noise floor.

**Verdict:**
- No variant is adoptable as it stands. Bone-following rows with 13 paths are the only construction that improves the trapezius and the gluteus maximus without adding paths, but they worsen the latissimus.
- A follow-up could restrict rows13 to the trapezius and the gluteus maximus. It has not been run, because §2 asked for all three muscles together.

Screenshots of the rendered geometry (scratch build): [08-rows.jpg](08-rows.jpg).
