# Latissimus `endNearest`: the three failing runs (thirteenth pass, §0.92)

Diagnostic switches exist only in a scratch build. Variants:

| Variant | Meaning |
|---|---|
| base | baseline builder |
| en | `endNearest` (the twelfth-pass candidate) |
| enF | en, end rows frozen through the drape |
| enT | en, teres major removed from the latissimus's neighbours (diagnostic only) |
| enS | en, pushOut's interior exit shortened to the nearer face (±n, shorter) |
| enN | en, interior exit marches to the nearest surface point (3 mm step) |
| bS / bN / bT | the same switches without `endNearest` |

Runs: the 3 failing runs (ref-1, female-2, varied-4) and 3 passing runs on the same bodies (ref-0, female-1, varied-3).

| run | variant | raw selfX | raw twist ° | final selfX | fold st. | twist ° | bone mm (where) | attach mm | overlap mm | vol ratio | other sheets changed | final fails |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| female-1 | base | 2 | 20.7 | 21 | 9 | 18.0 | 8.5 (upper) | 0.05 | 1.13 | 1.000 | 0 | folds+bone+continuity+overlap |
| female-1 | en | 1 | 24.2 | 13 | 7 | 15.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | enF | 1 | 24.2 | 13 | 7 | 15.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | enT | 6 | 14.2 | 67 | 10 | 14.9 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | enS | 0 | 13.2 | 29 | 5 | 14.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | enN | 0 | 13.2 | 33 | 5 | 14.9 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | bS | 0 | 13.2 | 21 | 3 | 15.1 | 6.6 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-1 | bN | 0 | 13.2 | 33 | 5 | 14.9 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | bT | 1 | 18.1 | 24 | 9 | 17.8 | 8.2 (upper) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| female-2 | base | 1 | 20.9 | 21 | 9 | 18.7 | 8.6 (upper) | 0.05 | 0.00 | 1.000 | 0 | folds+bone+continuity |
| female-2 | en | 271 | 46.5 | 374 | 11 | 11.2 | 10.0 (upper) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | enF | 271 | 46.5 | 374 | 11 | 11.2 | 10.0 (upper) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | enT | 0 | 13.0 | 19 | 7 | 14.3 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | enS | 0 | 13.3 | 29 | 7 | 14.0 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | enN | 0 | 13.3 | 28 | 7 | 13.8 | 7.5 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | bS | 0 | 13.2 | 32 | 5 | 14.1 | 6.4 (pelvis) | 0.05 | 0.00 | 1.000 | 28 | folds+bone+continuity |
| female-2 | bN | 0 | 13.3 | 28 | 7 | 13.8 | 7.5 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | bT | 1 | 19.2 | 26 | 10 | 18.3 | 7.8 (upper) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| ref-0 | base | 2 | 16.9 | 13 | 4 | 12.0 | 12.8 (lumbar) | 0.05 | 2.38 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-0 | en | 0 | 16.5 | 14 | 5 | 12.8 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-0 | enF | 0 | 16.5 | 14 | 5 | 12.8 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-0 | enT | 0 | 14.5 | 13 | 4 | 13.9 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| ref-0 | enS | 0 | 14.4 | 24 | 4 | 15.3 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-0 | enN | 0 | 13.6 | 20 | 3 | 15.3 | 12.8 (lumbar) | 0.05 | 1.10 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-0 | bS | 0 | 14.5 | 20 | 3 | 15.3 | 12.8 (lumbar) | 0.05 | 1.39 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-0 | bN | 0 | 13.6 | 20 | 3 | 15.3 | 12.8 (lumbar) | 0.05 | 1.10 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-0 | bT | 2 | 13.9 | 21 | 6 | 12.7 | 12.8 (lumbar) | 0.05 | 1.32 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-1 | base | 2 | 17.0 | 15 | 5 | 13.0 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-1 | en | 265 | 41.6 | 283 | 5 | 13.5 | 12.8 (lumbar) | 0.05 | 1.32 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-1 | enF | 265 | 41.6 | 283 | 5 | 13.5 | 12.8 (lumbar) | 0.05 | 1.32 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-1 | enT | 0 | 14.5 | 17 | 5 | 14.1 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| ref-1 | enS | 0 | 14.4 | 25 | 5 | 15.9 | 12.8 (lumbar) | 0.05 | 1.24 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-1 | enN | 0 | 14.5 | 13 | 4 | 15.5 | 12.8 (lumbar) | 0.05 | 1.18 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-1 | bS | 0 | 14.4 | 24 | 5 | 15.9 | 12.8 (lumbar) | 0.05 | 1.39 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-1 | bN | 0 | 14.5 | 13 | 4 | 15.5 | 12.8 (lumbar) | 0.05 | 1.18 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-1 | bT | 2 | 13.9 | 18 | 6 | 13.8 | 12.8 (lumbar) | 0.05 | 2.43 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-3 | base | 1 | 16.3 | 12 | 10 | 15.7 | 8.7 (upper) | 0.05 | 1.65 | 1.000 | 0 | folds+bone+continuity+overlap |
| varied-3 | en | 0 | 19.5 | 9 | 7 | 15.5 | 8.1 (pelvis) | 0.05 | 1.26 | 1.000 | 27 | folds+bone+continuity+overlap |
| varied-3 | enF | 0 | 19.5 | 9 | 7 | 15.5 | 8.1 (pelvis) | 0.05 | 1.26 | 1.000 | 27 | folds+bone+continuity+overlap |
| varied-3 | enT | 0 | 17.9 | 11 | 8 | 16.9 | 8.1 (pelvis) | 0.05 | 1.09 | 1.000 | 27 | folds+bone+continuity+overlap |
| varied-3 | enS | 0 | 13.3 | 27 | 6 | 12.1 | 8.1 (pelvis) | 0.05 | 1.03 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-3 | enN | 0 | 12.9 | 26 | 6 | 13.8 | 8.1 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| varied-3 | bS | 0 | 13.4 | 38 | 6 | 14.0 | 6.6 (lumbar) | 0.05 | 1.42 | 1.000 | 26 | folds+bone+overlap |
| varied-3 | bN | 0 | 12.9 | 26 | 6 | 13.8 | 8.1 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| varied-3 | bT | 1 | 16.3 | 18 | 10 | 15.7 | 8.8 (upper) | 0.05 | 1.73 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-4 | base | 3 | 17.1 | 13 | 9 | 16.8 | 8.9 (upper) | 0.05 | 1.21 | 1.000 | 0 | folds+bone+overlap |
| varied-4 | en | 280 | 38.4 | 343 | 12 | 36.8 | 10.3 (upper) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| varied-4 | enF | 280 | 38.4 | 343 | 12 | 36.8 | 10.3 (upper) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| varied-4 | enT | 4 | 16.1 | 19 | 8 | 15.7 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| varied-4 | enS | 0 | 13.1 | 26 | 5 | 14.6 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| varied-4 | enN | 103 | 18.6 | 143 | 13 | 19.1 | 8.2 (pelvis) | 0.05 | 1.74 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-4 | bS | 0 | 12.9 | 21 | 4 | 13.7 | 6.6 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| varied-4 | bN | 103 | 18.6 | 143 | 13 | 19.1 | 8.2 (pelvis) | 0.05 | 1.74 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-4 | bT | 1 | 19.1 | 16 | 8 | 18.5 | 8.8 (upper) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |

## `enS` on all 20 runs (4 bodies × seeds 0–4), with base and en

| run | variant | raw selfX | raw twist ° | final selfX | fold st. | twist ° | bone mm (where) | attach mm | overlap mm | vol ratio | other sheets changed | final fails |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ref-0 | base | 2 | 16.9 | 13 | 4 | 12.0 | 12.8 (lumbar) | 0.05 | 2.38 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-0 | en | 0 | 16.5 | 14 | 5 | 12.8 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-0 | enS | 0 | 14.4 | 24 | 4 | 15.3 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-1 | base | 2 | 17.0 | 15 | 5 | 13.0 | 12.8 (lumbar) | 0.05 | 1.56 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-1 | en | 265 | 41.6 | 283 | 5 | 13.5 | 12.8 (lumbar) | 0.05 | 1.32 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-1 | enS | 0 | 14.4 | 25 | 5 | 15.9 | 12.8 (lumbar) | 0.05 | 1.24 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-2 | base | 2 | 16.8 | 17 | 5 | 12.8 | 12.8 (lumbar) | 0.05 | 1.80 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-2 | en | 0 | 18.5 | 13 | 4 | 14.1 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| ref-2 | enS | 0 | 13.5 | 20 | 3 | 14.3 | 12.8 (lumbar) | 0.05 | 1.78 | 1.000 | 56 | folds+bone+continuity+overlap |
| ref-3 | base | 2 | 16.7 | 17 | 5 | 12.8 | 12.8 (lumbar) | 0.05 | 1.05 | 1.000 | 0 | folds+bone+continuity+overlap |
| ref-3 | en | 0 | 16.5 | 22 | 6 | 16.5 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| ref-3 | enS | 0 | 13.3 | 36 | 5 | 14.2 | 12.8 (lumbar) | 0.05 | 1.08 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-4 | base | 2 | 17.2 | 27 | 6 | 13.1 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 0 | folds+bone+continuity |
| ref-4 | en | 0 | 16.0 | 17 | 5 | 13.2 | 12.8 (lumbar) | 0.05 | 1.34 | 1.000 | 26 | folds+bone+continuity+overlap |
| ref-4 | enS | 0 | 14.3 | 24 | 3 | 15.3 | 12.8 (lumbar) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| male-0 | base | 4 | 18.2 | 16 | 8 | 18.5 | 9.1 (upper) | 0.05 | 3.43 | 1.000 | 0 | folds+bone+continuity+overlap |
| male-0 | en | 0 | 16.6 | 35 | 9 | 16.8 | 8.0 (pelvis) | 0.05 | 3.48 | 1.000 | 26 | folds+bone+continuity+overlap |
| male-0 | enS | 4 | 18.5 | 38 | 4 | 19.6 | 8.0 (pelvis) | 0.05 | 3.49 | 1.000 | 26 | folds+bone+continuity+overlap |
| male-1 | base | 3 | 17.1 | 22 | 10 | 16.8 | 9.2 (upper) | 0.05 | 3.33 | 1.000 | 0 | folds+bone+continuity+overlap |
| male-1 | en | 2 | 14.0 | 31 | 9 | 14.3 | 8.0 (pelvis) | 0.05 | 3.30 | 1.000 | 55 | folds+bone+continuity+overlap |
| male-1 | enS | 4 | 16.4 | 40 | 6 | 17.5 | 7.9 (pelvis) | 0.05 | 3.26 | 1.000 | 26 | folds+bone+continuity+overlap |
| male-2 | base | 2 | 20.9 | 26 | 8 | 20.9 | 9.3 (upper) | 0.05 | 3.04 | 1.000 | 0 | folds+bone+continuity+overlap |
| male-2 | en | 1 | 13.4 | 31 | 9 | 14.0 | 7.8 (pelvis) | 0.05 | 3.02 | 1.000 | 28 | folds+bone+continuity+overlap |
| male-2 | enS | 4 | 16.8 | 36 | 4 | 17.7 | 7.8 (pelvis) | 0.05 | 2.94 | 1.000 | 28 | folds+bone+continuity+overlap |
| male-3 | base | 2 | 17.9 | 23 | 9 | 17.9 | 9.2 (upper) | 0.05 | 3.01 | 1.000 | 0 | folds+bone+continuity+overlap |
| male-3 | en | 1 | 16.6 | 30 | 9 | 16.8 | 7.9 (lumbar) | 0.05 | 3.09 | 1.000 | 55 | folds+bone+continuity+overlap |
| male-3 | enS | 6 | 18.8 | 49 | 6 | 19.3 | 7.8 (pelvis) | 0.05 | 3.00 | 1.000 | 55 | folds+bone+continuity+overlap |
| male-4 | base | 3 | 17.1 | 22 | 11 | 17.0 | 9.1 (upper) | 0.05 | 1.65 | 1.000 | 0 | folds+bone+continuity+overlap |
| male-4 | en | 1 | 19.0 | 20 | 9 | 16.6 | 8.0 (pelvis) | 0.05 | 2.79 | 1.000 | 26 | folds+bone+continuity+overlap |
| male-4 | enS | 11 | 17.8 | 45 | 6 | 17.9 | 8.0 (pelvis) | 0.05 | 2.92 | 1.000 | 26 | folds+bone+continuity+overlap |
| female-0 | base | 11 | 19.1 | 31 | 11 | 19.1 | 8.4 (upper) | 0.05 | 1.01 | 1.000 | 0 | folds+bone+continuity+overlap |
| female-0 | en | 2 | 18.7 | 15 | 8 | 15.7 | 7.6 (pelvis) | 0.05 | 1.01 | 1.000 | 27 | folds+bone+continuity+overlap |
| female-0 | enS | 0 | 13.5 | 26 | 3 | 14.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| female-1 | base | 2 | 20.7 | 21 | 9 | 18.0 | 8.5 (upper) | 0.05 | 1.13 | 1.000 | 0 | folds+bone+continuity+overlap |
| female-1 | en | 1 | 24.2 | 13 | 7 | 15.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-1 | enS | 0 | 13.2 | 29 | 5 | 14.5 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| female-2 | base | 1 | 20.9 | 21 | 9 | 18.7 | 8.6 (upper) | 0.05 | 0.00 | 1.000 | 0 | folds+bone+continuity |
| female-2 | en | 271 | 46.5 | 374 | 11 | 11.2 | 10.0 (upper) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-2 | enS | 0 | 13.3 | 29 | 7 | 14.0 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-3 | base | 2 | 21.0 | 24 | 8 | 18.4 | 8.5 (upper) | 0.05 | 1.47 | 1.000 | 0 | folds+bone+continuity+overlap |
| female-3 | en | 1 | 17.1 | 36 | 9 | 17.2 | 7.5 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| female-3 | enS | 0 | 13.2 | 24 | 4 | 13.6 | 7.6 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
| female-4 | base | 7 | 20.1 | 14 | 8 | 18.8 | 8.4 (upper) | 0.05 | 0.00 | 1.000 | 0 | folds+bone+continuity |
| female-4 | en | 2 | 14.2 | 45 | 9 | 13.7 | 7.7 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| female-4 | enS | 0 | 13.4 | 35 | 8 | 15.5 | 7.7 (pelvis) | 0.05 | 0.00 | 1.000 | 55 | folds+bone+continuity |
| varied-0 | base | 4 | 17.5 | 17 | 8 | 16.8 | 8.9 (upper) | 0.05 | 1.22 | 1.000 | 0 | folds+bone+continuity+overlap |
| varied-0 | en | 5 | 15.9 | 18 | 9 | 14.9 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| varied-0 | enS | 0 | 12.9 | 34 | 6 | 13.4 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 25 | folds+bone |
| varied-1 | base | 9 | 16.0 | 24 | 9 | 16.0 | 8.8 (upper) | 0.05 | 0.00 | 1.000 | 0 | folds+bone |
| varied-1 | en | 6 | 17.1 | 12 | 8 | 16.2 | 8.1 (pelvis) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| varied-1 | enS | 0 | 12.8 | 38 | 5 | 13.8 | 8.1 (pelvis) | 0.05 | 0.00 | 1.000 | 25 | folds+bone+continuity |
| varied-2 | base | 1 | 17.5 | 22 | 9 | 17.0 | 8.8 (upper) | 0.05 | 0.00 | 1.000 | 0 | folds+bone+continuity |
| varied-2 | en | 2 | 15.3 | 19 | 8 | 14.9 | 8.2 (pelvis) | 0.05 | 1.16 | 1.000 | 55 | folds+bone+continuity+overlap |
| varied-2 | enS | 0 | 13.4 | 30 | 4 | 13.9 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone |
| varied-3 | base | 1 | 16.3 | 12 | 10 | 15.7 | 8.7 (upper) | 0.05 | 1.65 | 1.000 | 0 | folds+bone+continuity+overlap |
| varied-3 | en | 0 | 19.5 | 9 | 7 | 15.5 | 8.1 (pelvis) | 0.05 | 1.26 | 1.000 | 27 | folds+bone+continuity+overlap |
| varied-3 | enS | 0 | 13.3 | 27 | 6 | 12.1 | 8.1 (pelvis) | 0.05 | 1.03 | 1.000 | 26 | folds+bone+continuity+overlap |
| varied-4 | base | 3 | 17.1 | 13 | 9 | 16.8 | 8.9 (upper) | 0.05 | 1.21 | 1.000 | 0 | folds+bone+overlap |
| varied-4 | en | 280 | 38.4 | 343 | 12 | 36.8 | 10.3 (upper) | 0.05 | 0.00 | 1.000 | 27 | folds+bone+continuity |
| varied-4 | enS | 0 | 13.1 | 26 | 5 | 14.6 | 8.2 (pelvis) | 0.05 | 0.00 | 1.000 | 26 | folds+bone+continuity |
