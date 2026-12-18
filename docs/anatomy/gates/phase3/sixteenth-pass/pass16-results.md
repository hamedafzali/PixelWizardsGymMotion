# Sixteenth pass: thickness-aware collide and bone-following rows, after F1/F2 (2026-12-15)

**Status: nothing adopted. Phase 3 remains NOT PASSED.** Every variant below is a prototype in the scratch copy. Production and the repository's `src` are unchanged by this pass.

- **Production field hash:** `b16b0176…abcf4c8` (57 fields; the tree after F15 and F1/F2).
- **Hooks:** the scratch hooks are proved inert by that same hash.

## What was asked

After F1/F2:
1. Re-measure the noise floor.
2. Run Pass 16, which has two parts:
   - thickness-aware collide;
   - 13-path bone-following rows on the trapezius and the gluteus maximus.
3. Watch the regression on infraspinatus and on male teres major.

## Method

**Runs:** 4 bodies × 5 seeds = 20 runs per variant. Each run uses the sheet builder, ends at the final stage and is CPU-timed.

**Reference:** `base` (no alternative).

**Noise floor:** `enS` against `base`.

**Default builder:** the test suite uses the default builder, so the collide variants were also run through the 14 muscle-related test files on it.

**Data:** the full tables are in [tables/](tables/).

## Noise floor, after F1/F2

| | F15-era (fifteenth pass) | after F1/F2 |
|---|---|---|
| enS vs base, new / fixed muscle × check failures over 20 runs | 39 / 42 | **46 / 58** |
| base failing muscle × checks, median / p90 / max | — | 180 / 187 / 192 |
| body worst overlap, mm (median / p90 / max) | — | 6.00 / 6.93 / 7.14 |

**New base run hashes:**
- ref-0 `5dc416cd…`;
- female-3 `b308bd28…`;
- female-0 `bb86a71b…`.

## Variants

### Thickness-aware collide
These are the "one push per node applied to both faces" family from [thin-ends.md](../fifteenth-pass/thin-ends.md).

| id | change |
|---|---|
| tA | each node's smoothed move is clamped so its deviation from the 3×3 weighted average is no more than the node's half-thickness |
| vH | volume hold by pressure. When growing, it refills only unpressed nodes; when shrinking, it takes from pressed nodes (α clamped to ±0.25). It falls back to the uniform hold when the free share is ≤ 5 % of the volume, then applies a final uniform correction. |
| tAvH | both |

### Bone-following rows
These are from [rows-and-caps.md](../fifteenth-pass/rows-and-caps.md).

| id | change |
|---|---|
| rows13 | On the trapezius and gluteus maximus only, each end row is densified every 2 mm between adjacent record points and projected onto the bone. Record points stay as the pins. This adds 534 row points on ref-0. |
| rows13b | rows13, but points inside the bone are projected out whatever their depth (no 20 mm reach limit) |
| rows13c | rows13, but densified after the sheet has taken its edge centroids and fibre direction |
| tAvH+rows13 | both |

## Results: whole body, 20 runs

| variant | fails median / p90 / max | overlap fails | new / fixed vs base | body worst overlap mm, median / p90 / max | CPU s per run, median (p90) |
|---|---|---|---|---|---|
| base | 180 / 187 / 192 | 28 / 34 / 39 | — | 6.00 / 6.93 / 7.14 | 45.2 (47.4) |
| enS (noise) | 180 / 184 / 193 | 28 / 32 / 39 | 46 / 58 | 5.99 / 6.93 / 7.34 | — |
| tA | 181 / 190 / 196 | 30 / 36 / 42 | **100 / 71** | 6.11 / **8.52** / 9.66 | 48.2 (49.9) |
| vH | 181 / 183 / 190 | 27 / 33 / 36 | 73 / 101 | 5.96 / 6.90 / 8.72 | 48.4 (52.4) |
| tAvH | 179 / 186 / 188 | 29 / 34 / 36 | 78 / 96 | 6.03 / 7.62 / 9.41 | 47.8 (49.8) |
| rows13 | 182 / 185 / 190 | 30 / 34 / 34 | **94 / 86** | 5.71 / 7.27 / 7.58 | 47.0 (49.1) |
| tAvH+rows13 | 181 / 187 / 187 | 28 / 35 / 36 | 95 / 101 | 5.94 / 7.36 / 9.29 | 52.6 (55.9) |

No variant moves the total failure count beyond the noise. Every variant churns far more than the floor: 73–100 new failures against 46. tA and tAvH also widen the tail of the worst body overlap.

## Results: watched muscles

**Male teres major, overlap check, runs failing out of 5:**

| base | tA | vH | tAvH | tAvH+rows13 |
|---|---|---|---|---|
| 1 | 3 | 3 | 2 | 4 |

All variants regress it.

**Infraspinatus, overlap check, runs failing out of 20:**

| base | enS | tA | vH | tAvH | rows13 |
|---|---|---|---|---|---|
| 6 | 4 | 7 | 7 | 7 | 4 |

All of these are within the noise.

**Trapezius, under rows13:**
- the worst bone crossing goes from 4.72 mm (scapula) to **14.23 mm (head)**, the median over 20 runs;
- on ref-0, 212 nodes lie in the skull;
- pinches drop from a median of 2 to 1, crossed faces from 32 to 29, and self-intersections from 849 to 803;
- continuity still fails in 20 of 20 runs.

**Gluteus maximus, under rows13:**
- bone crossing median 5.66 → 7.78 mm, with p90 10.14 → 9.91;
- self-intersections, median 507 → 798;
- overlap fails in 17 of 20 runs (base 14).

The fifteenth pass's tail gain does not survive F1/F2.

## Why rows13 puts the trapezius in the skull

The 14.7 mm skull crossing on ref-0 is already in the **raw builder output**, before collide:

| ref-0 trapezius | raw | final |
|---|---|---|
| base | 4.90 mm, scapula | 4.89 mm, scapula |
| rows13 | 14.69 mm, head | 14.60 mm, head |

Two possible causes were checked and ruled out:
- **The projection's 20 mm reach.** rows13b removes the limit for points inside the bone, and the run hash is bit-identical to rows13 (`92b07344…`).
- **Densifying before the sheet takes its edge centroids and fibre direction.** rows13c moves the densification after that step. A counting wrapper confirmed the late hook ran (4 calls, 534 points added), and the hash is again bit-identical.

The crossing therefore comes from how the sheet lays its paths from a densified edge, not from where the row points sit. This is not diagnosed further in this pass.

## Default builder, used by the test suite

**Sartorius, left side, volume against target:**

| base | tA | vH | tAvH |
|---|---|---|---|
| 0.938 | 1.0016 | 1.0074 | 0.9962 |

The base value of 0.938 is the regression F1/F2 introduced. On the right side, base is 0.9979.

**Suite, 14 muscle-related files, 600 tests:**

| | base | tA | vH | tAvH |
|---|---|---|---|---|
| pass / fail | 552 / 48 | 551 / 49 | 551 / 49 | 551 / 49 |

In each variant:
- **Fixed:** the 2 sartorius volume tests.
- **Newly failing:** the varied body's "inverted" section, plus the 2 wall-clock budget tests. The budget tests failed while the matrix ran in parallel (7.2 s), so they are contention, not a measured regression.

**Reference body, tA against base:**

| | base | tA |
|---|---|---|
| overlap pairs | 278 | 243 |
| overlap sum, mm | 742.6 | 627.7 |
| strict bone failures | 27 | 24 |

The inversion set changes rather than shrinks under tA, from 7 items to 8:
- **Gone:** inferior gemellus (female, male).
- **New:** obturator internus (male, varied), adductor magnus section 5 (female, varied) and vastus medialis longus (reference).

On the default builder, tA alone looks like a gain on the reference body. On the sheet builder across 20 runs, it is the worst variant for churn, and it regresses male teres major. Adopting it for the sartorius volume alone would trade 2 fixed tests for the inversion churn and the teres major regression, so it is not proposed.

## Decision

- Nothing is adopted.
- The 2 sartorius volume failures from F1/F2 stay open as real failures. They are not loosened.
- The cause is still the collide non-convergence recorded in [f1-f2-joint-centres.md](../f1-f2-joint-centres.md): semimembranosus and inferior gemellus oscillate.
- The next candidate should target that non-convergence directly, not the volume hold.

## Reproduce (scratch tree `pw-scratch16/`, outside the repository)

```
node amatrix.mjs pk c16a "base:-,enS:-,base:tA,base:vH,base:tAvH,base:rows13,base:tAvH+rows13" $(cat c16a/runs.txt)
node vsum.mjs c16a base:- enS:-,base:tA,base:vH,base:tAvH,base:rows13,base:tAvH+rows13 trapezius,gluteus-maximus,sartorius,infraspinatus,teres-major,latissimus-dorsi $(cat c16a/runs.txt)
```

The variants are defined in `patches/p16-alt.mjs`, which is appended to `pk-alt.mjs`. The hooks are in pk's `collide.js` (`__ctVol`) and `sheet.js` (`__rows`, early and late).
