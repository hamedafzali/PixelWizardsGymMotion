# §1 Thin tendon ends: diagnosis and prototypes (nothing adopted)

Status: **prototype only, all rejected.** No collide change is proposed for production.

Matrix: 4 bodies × 5 seeds = 20 runs per variant, final stage. Every variant ran in the same scratch tree. The `base` hashes match the earlier passes (ref-0 `1a628b78…`, female-3 `d896ebe9…`).

## What a self-intersection is counted as

Every self-intersecting triangle pair of every muscle is put in exactly one class. When the two triangles of a pair fall in different classes, the pair takes the higher-ranked class, in this order:

1. **cap:** a cap triangle.
2. **tendonEnd:** a quad in the thin run (2·half < 1.5 mm) that starts at an end row, counted per path.
3. **endRow:** a quad touching stations 0–1 or ns−1–ns that is not thin.
4. **thinBelly:** a thin quad that is not attached to an end.
5. **belly:** everything else.

This separates belly self-intersections from those at end caps and tendon ends, as §1 asked. The classifier is `hitcls15.mjs`; its tables are in [tables/](tables/).

## Where the tendon-end crossings come from

Medians over 20 runs, all muscles:

| Stage | cap | tendonEnd | endRow | thinBelly | belly |
|---|---|---|---|---|---|
| laid (after the builders and packing, before collide) | 330 | 14 700 | 58 | 758 | 21 457 |
| final (after collide) | 516 | 25 576 | 94 | 2 819 | 46 044 |

- About **57 %** of the final tendon-end crossings already exist when the muscles are laid, so the builders create them.
- About **43 %** are added by collide, mostly in muscles that are not sheets: the short rotators, supraspinatus, teres minor, coracobrachialis, subscapularis and others. The latissimus is a small share.
- The `enS` builder and the original builder are equal within noise at both stages. Laid tendonEnd medians are 14 726 and 14 700; final medians are 25 811 and 25 576.

## Mechanism

Traced per collide sub-step on ref-0 (`ct15.mjs`). The crossings appear in two places:

1. **The move step.** A muscle's top and bottom faces are pushed separately. Where the muscle is 0.3–1 mm thick, those pushes differ by more than its thickness. `smoothed` keeps a node's own push wherever that push is larger than its neighbours' average, so a single node can be driven through the opposite face.
2. **refit.** Normals are recomputed from the kinked mid-surface. On a thin end, a kink turns the normal far enough to swap the top and bottom faces locally.

The fourteenth pass's hypothesis H1 was that rigid end rows (`keepEnds`) would remove them. It is rejected: tendon-end crossings are unchanged (tables/c15b-vsum.md).

## Prototypes (applied to every muscle, thin zone only)

| Variant | What it does |
|---|---|
| thinAvg | In the thin zone, replaces the move with the plain 3×3 average, so a node's own push is not kept. |
| thinNormals | After refit and after settle, replaces each thin-zone normal with its normalised 3×3 average, sign-aligned. |
| thinBoth | Both of the above. |

## Results (medians over 20 runs; new and fixed are summed over runs against base)

| Variant | tendonEnd | belly | latissimus selfX | Fails total | Overlap fails | New fails | Fixed fails | Body worst overlap, max (mm) |
|---|---|---|---|---|---|---|---|---|
| base | 25 576 | 46 044 | 21 | 186 | 26 | — | — | 7.55 |
| thinAvg | 23 357 (−9 %) | 45 862 | 7 | 186 | 28 | 92 | 52 | 7.63 |
| thinNormals | 25 255 (−1 %) | 45 673 | 20 | 184 | 24 | 62 | 77 | 9.24 |
| thinBoth | 23 691 (−7 %) | 45 580 | 9 | 189 | 28 | 124 | 61 | 7.97 |

For comparison, the noise floor is `enS` against `base`: about 40 new and 40 fixed failures over 20 runs, from overlap churn alone.

**Verdict:**
- **thinAvg and thinBoth reduce crossings but cause other failures.** Their new failures are about twice their fixes, and well above the noise floor. They are mostly overlap, spread over many muscles: coracobrachialis, multifidus, vastus lateralis, tensor fasciae latae, gluteus maximus, teres major, serratus and others. Under §1 they are not accepted.
- **thinNormals is neutral within noise.** It doesn't reduce crossings, and its worst overlap is higher (9.24 mm against 7.55 mm).
- Volume, attachment reach, pins and bone are unchanged in all three variants.

**Not resolved:** the thin ends need either thickness-aware pushes (one push per node applied to both faces) or a minimum tendon thickness. The second would be a data or authoring question for you. Neither has been tried yet.
