
### Whole body (final stage; per-check numbers are failing muscles per run, median / p90 / max; new and fixed are summed over runs against base:-)

| variant | runs | fails total | bone | attachment | volume | overlap | folds | continuity | new fails | fixed fails | body selfX | body worst overlap mm | muscles off volume |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 20 | 186 / 191 / 193 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 30 / 34 | 56 / 57 / 57 | 53 / 54 / 54 | — | — | 74610 / 77674 / 81099 | 5.47 / 6.75 / 7.55 | 0 / 0 / 1 |
| base:trapGap0.1 | 20 | 186 / 191 / 195 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 30 / 36 | 57 / 57 / 57 | 53 / 54 / 55 | 33 | 27 | 74404 / 77916 / 80521 | 5.34 / 6.75 / 7.55 | 0 / 0 / 1 |
| base:trapGap0.2 | 20 | 186 / 193 / 197 | 50 / 50 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 26 / 34 / 34 | 57 / 57 / 57 | 53 / 54 / 55 | 43 | 28 | 74402 / 77785 / 80608 | 5.38 / 6.75 / 7.55 | 0 / 0 / 1 |
| base:trapGap0.3 | 20 | 185 / 190 / 195 | 50 / 51 / 52 | 1 / 1 / 1 | 0 / 0 / 1 | 25 / 29 / 36 | 56 / 57 / 57 | 52 / 54 / 55 | 32 | 33 | 74445 / 76527 / 77582 | 5.47 / 6.75 / 7.55 | 0 / 0 / 1 |

### latissimus-dorsi (median / p90 / max over runs; "fails" = runs failing each check)

| variant | selfX | crossed | inverted | fold st. | bone mm | worst bone (mode) | attach reach mm | pin mm | overlap mm | |vol−1| % | pinches | fails: bone / attach / vol / overlap / folds / continuity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 21 / 26 / 31 | 1 / 3 / 4 | 0 / 0 / 0 | 8 / 10 / 11 | 8.94 / 12.77 / 12.77 | upper 15, lumbar 5 | 0.051 / 0.051 / 0.051 | 0.000 / 0.000 / 0.000 | 1.22 / 3.04 / 3.43 | 0.01 / 0.02 / 0.03 | 1 / 2 / 2 | 20 / 0 / 0 / 15 / 20 / 18 |
| base:trapGap0.1 | 21 / 26 / 28 | 1 / 3 / 4 | 0 / 0 / 0 | 8 / 10 / 11 | 8.94 / 12.77 / 12.77 | upper 15, lumbar 5 | 0.051 / 0.051 / 0.051 | 0.000 / 0.000 / 0.000 | 1.19 / 3.04 / 3.43 | 0.00 / 0.02 / 0.02 | 1 / 2 / 2 | 20 / 0 / 0 / 13 / 20 / 19 |
| base:trapGap0.2 | 20 / 24 / 30 | 1 / 3 / 4 | 0 / 0 / 0 | 8 / 10 / 10 | 8.93 / 12.77 / 12.77 | upper 15, lumbar 5 | 0.051 / 0.051 / 0.051 | 0.000 / 0.000 / 0.000 | 1.46 / 3.17 / 4.15 | 0.00 / 0.01 / 0.03 | 1 / 2 / 2 | 20 / 0 / 0 / 15 / 20 / 19 |
| base:trapGap0.3 | 21 / 28 / 39 | 1 / 3 / 4 | 0 / 0 / 0 | 8 / 10 / 11 | 8.95 / 12.77 / 12.77 | upper 15, lumbar 5 | 0.051 / 0.051 / 0.051 | 0.000 / 0.000 / 0.000 | 1.18 / 3.04 / 3.43 | 0.01 / 0.01 / 0.02 | 1 / 2 / 2 | 20 / 0 / 0 / 12 / 20 / 19 |

### trapezius (median / p90 / max over runs; "fails" = runs failing each check)

| variant | selfX | crossed | inverted | fold st. | bone mm | worst bone (mode) | attach reach mm | pin mm | overlap mm | |vol−1| % | pinches | fails: bone / attach / vol / overlap / folds / continuity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 891 / 1114 / 1721 | 31 / 32 / 33 | 0 / 1 / 1 | 33 / 33 / 33 | 18.16 / 18.32 / 18.32 | head 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 1.37 / 2.42 | 0.01 / 0.06 / 0.25 | 2 / 3 / 3 | 20 / 0 / 0 / 7 / 20 / 20 |
| base:trapGap0.1 | 990 / 1429 / 1680 | 30 / 33 / 33 | 0 / 2 / 2 | 33 / 33 / 33 | 17.22 / 18.32 / 18.32 | head 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 1.52 / 1.94 | 0.02 / 0.09 / 0.40 | 2 / 3 / 5 | 20 / 0 / 0 / 9 / 20 / 20 |
| base:trapGap0.2 | 811 / 1326 / 1501 | 29 / 33 / 33 | 0 / 1 / 1 | 32 / 33 / 33 | 17.22 / 18.32 / 18.32 | head 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 1.54 / 1.96 | 0.03 / 0.08 / 0.22 | 2 / 3 / 4 | 20 / 0 / 0 / 6 / 20 / 20 |
| base:trapGap0.3 | 655 / 910 / 1003 | 31 / 33 / 33 | 0 / 0 / 0 | 33 / 33 / 33 | 18.16 / 18.32 / 18.32 | head 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 2.65 / 3.58 | 0.01 / 0.03 / 0.07 | 1 / 2 / 3 | 20 / 0 / 0 / 7 / 20 / 20 |

### gluteus-maximus (median / p90 / max over runs; "fails" = runs failing each check)

| variant | selfX | crossed | inverted | fold st. | bone mm | worst bone (mode) | attach reach mm | pin mm | overlap mm | |vol−1| % | pinches | fails: bone / attach / vol / overlap / folds / continuity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 77 / 262 / 453 | 1 / 4 / 5 | 0 / 0 / 0 | 14 / 21 / 24 | 5.83 / 9.57 / 9.68 | pelvis 20 | 329.734 / 341.173 / 343.393 | 0.000 / 0.000 / 0.000 | 0.00 / 1.25 / 1.64 | 0.00 / 0.01 / 0.30 | 0 / 0 / 0 | 20 / 20 / 0 / 4 / 20 / 8 |
| base:trapGap0.1 | 77 / 262 / 453 | 1 / 4 / 5 | 0 / 0 / 0 | 14 / 21 / 24 | 5.83 / 9.57 / 9.68 | pelvis 20 | 329.734 / 341.173 / 343.393 | 0.000 / 0.000 / 0.000 | 0.00 / 1.25 / 1.64 | 0.00 / 0.01 / 0.30 | 0 / 0 / 0 | 20 / 20 / 0 / 4 / 20 / 8 |
| base:trapGap0.2 | 77 / 262 / 453 | 1 / 4 / 5 | 0 / 0 / 0 | 14 / 21 / 24 | 5.83 / 9.57 / 9.68 | pelvis 20 | 329.734 / 341.173 / 343.393 | 0.000 / 0.000 / 0.000 | 0.00 / 1.25 / 1.64 | 0.00 / 0.01 / 0.30 | 0 / 0 / 0 | 20 / 20 / 0 / 4 / 20 / 8 |
| base:trapGap0.3 | 77 / 262 / 453 | 1 / 4 / 5 | 0 / 0 / 0 | 14 / 21 / 24 | 5.83 / 9.55 / 9.68 | pelvis 20 | 329.734 / 341.173 / 343.393 | 0.000 / 0.000 / 0.000 | 0.00 / 1.33 / 1.64 | 0.00 / 0.01 / 0.30 | 0 / 0 / 0 | 20 / 20 / 0 / 5 / 20 / 8 |

### pectoralis-major (median / p90 / max over runs; "fails" = runs failing each check)

| variant | selfX | crossed | inverted | fold st. | bone mm | worst bone (mode) | attach reach mm | pin mm | overlap mm | |vol−1| % | pinches | fails: bone / attach / vol / overlap / folds / continuity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base:- | 16 / 55 / 74 | 6 / 8 / 9 | 0 / 0 / 0 | 9 / 11 / 11 | 3.93 / 4.48 / 4.54 | torso 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1 / 2 / 3 | 20 / 0 / 0 / 0 / 20 / 20 |
| base:trapGap0.1 | 16 / 55 / 74 | 6 / 8 / 9 | 0 / 0 / 0 | 9 / 11 / 11 | 3.93 / 4.48 / 4.54 | torso 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1 / 2 / 3 | 20 / 0 / 0 / 0 / 20 / 20 |
| base:trapGap0.2 | 16 / 55 / 74 | 6 / 8 / 9 | 0 / 0 / 0 | 9 / 10 / 11 | 3.93 / 4.48 / 4.54 | torso 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1 / 2 / 3 | 20 / 0 / 0 / 0 / 20 / 20 |
| base:trapGap0.3 | 16 / 55 / 74 | 6 / 8 / 9 | 0 / 0 / 0 | 9 / 11 / 11 | 3.92 / 4.48 / 4.54 | torso 20 | 0.000 / 0.000 / 0.000 | 0.000 / 0.000 / 0.000 | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1 / 2 / 3 | 20 / 0 / 0 / 0 / 20 / 20 |

### New muscle × check failures against base:- (runs where it fails in the variant but not in the reference)

- **base:trapGap0.1**: rhomboids/major folds (7); erector-spinae/spinalis overlap (6); erector-spinae/spinalis continuity (5); trapezius/trapezius overlap (5); teres-major/teres-major overlap (2); quadratus-lumborum/quadratus-lumborum overlap (2); serratus-anterior/inferior overlap (1); rectus-femoris/rectus-femoris overlap (1); teres-minor/teres-minor overlap (1); latissimus-dorsi/latissimus-dorsi overlap (1); coracobrachialis/coracobrachialis overlap (1); latissimus-dorsi/latissimus-dorsi continuity (1)
- **base:trapGap0.2**: rhomboids/major folds (8); erector-spinae/spinalis continuity (5); multifidus/lumbar overlap (4); latissimus-dorsi/latissimus-dorsi overlap (4); coracobrachialis/coracobrachialis overlap (4); erector-spinae/spinalis overlap (3); trapezius/trapezius overlap (3); supraspinatus/supraspinatus overlap (2); serratus-anterior/superior overlap (2); teres-major/teres-major overlap (1); serratus-anterior/inferior overlap (1); rectus-femoris/rectus-femoris overlap (1); quadratus-lumborum/quadratus-lumborum overlap (1); triceps-brachii/medial-head overlap (1); subscapularis/subscapularis overlap (1); erector-spinae/longissimus continuity (1); latissimus-dorsi/latissimus-dorsi continuity (1)
- **base:trapGap0.3**: erector-spinae/spinalis overlap (4); trapezius/trapezius overlap (4); rhomboids/major folds (4); teres-major/teres-major overlap (2); serratus-anterior/inferior overlap (2); latissimus-dorsi/latissimus-dorsi overlap (2); coracobrachialis/coracobrachialis overlap (2); erector-spinae/spinalis continuity (2); multifidus/lumbar overlap (2); rectus-femoris/rectus-femoris overlap (1); biceps-brachii/short-head bone (1); triceps-brachii/medial-head overlap (1); biceps-brachii/short-head overlap (1); quadratus-lumborum/quadratus-lumborum overlap (1); gluteus-maximus/gluteus-maximus overlap (1); erector-spinae/longissimus continuity (1); latissimus-dorsi/latissimus-dorsi continuity (1)
