# Trapezius: independent cross-section lines per part (thirteenth pass, §0.93)

Scratch-only source change `partSections`, not in the repository. Variants:

- **base**: the one-chart baseline (production builder settings).
- **P1**: `{ perPart: true, converge: true, partSections: true, only: ["trapezius"] }`.
- **P3**: `{ perPart: true, converge: false, partSections: true, only: ["trapezius"] }`.

4 bodies (ref, male, female, varied) × seeds 0–4 = 20 runs per variant. Attachments unchanged. The floor and thickness columns exist only for the baseline: P1 and P3 were run with the plain report, which does not record them (n/a).

Trapezius, 20 runs each: median / p90 / worst.

| variant | raw selfX | final selfX | crossed | inverted | backward | twist ° | fold stations | vol ratio (min–max) | attach reach mm | bone mm | overlap mm | floor share % | crossing w/o floor | thick p10 mm | thick med mm |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 781 / 1014 / 1336 | 894 / 1218 / 1721 | 31.0 / 33.0 / 33.0 | 0.00 / 1.00 / 1.00 | 11.0 / 18.0 / 19.0 | 40.0 / 65.9 / 77.3 | 33.0 / 33.0 / 33.0 | 0.9999–1.0025 | 0.00 / 0.00 / 0.00 | 18.2 / 18.3 / 18.3 | 0.00 / 1.53 / 2.42 | 68.6 / 79.5 / 96.9 | 43.0 / 49.0 / 61.0 | 0.10 / 0.10 / 0.10 | 2.73 / 5.03 / 5.10 |
| P1 | 394 / 1031 / 1618 | 467 / 1131 / 1799 | 16.0 / 18.0 / 19.0 | 0.00 / 1.00 / 2.00 | 7.00 / 8.00 / 12.0 | 28.0 / 37.9 / 55.5 | 24.0 / 33.0 / 33.0 | 0.9995–1.0003 | 0.00 / 0.00 / 0.00 | 18.2 / 18.3 / 18.3 | 1.52 / 3.20 / 3.47 | n/a | n/a | n/a | n/a |
| P3 | 257 / 424 / 802 | 388 / 534 / 860 | 14.0 / 16.0 / 17.0 | 0.00 / 1.00 / 2.00 | 5.00 / 7.00 / 7.00 | 19.0 / 35.0 / 38.9 | 21.0 / 23.0 / 27.0 | 0.9992–1.0003 | 0.00 / 0.00 / 0.00 | 18.2 / 18.3 / 18.3 | 0.00 / 3.52 / 3.94 | n/a | n/a | n/a | n/a |

Per body (final selfX, worst seed; crossed; inverted worst):

| variant | ref selfX worst | ref inverted worst | male selfX worst | male inverted worst | female selfX worst | female inverted worst | varied selfX worst | varied inverted worst |
|---|---|---|---|---|---|---|---|---|
| base | 1053 | 1 | 1218 | 1 | 1721 | 1 | 1107 | 0 |
| P1 | 506 | 0 | 566 | 1 | 1799 | 2 | 866 | 1 |
| P3 | 429 | 1 | 860 | 1 | 469 | 2 | 534 | 1 |

Regressions against base, per run: new trapezius fail categories, and other sheets whose final selfX or fails changed.

**P1**: 
- ref-0: new [] cleared [overlap] others changed 52 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, …)
- ref-1: new [overlap] cleared [] others changed 18 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- ref-2: new [] cleared [] others changed 19 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- ref-3: new [] cleared [] others changed 22 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- ref-4: new [overlap] cleared [] others changed 21 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- male-0: new [overlap] cleared [] others changed 9 (rhomboids/major, levator-scapulae/levator-scapulae, multifidus/lumbar, triceps-brachii/long-head, …)
- male-1: new [] cleared [] others changed 12 (teres-major/teres-major, subscapularis/subscapularis, serratus-anterior/superior, serratus-anterior/intermediate, …)
- male-2: new [] cleared [overlap] others changed 21 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- male-3: new [] cleared [] others changed 44 (infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- male-4: new [overlap] cleared [] others changed 17 (infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- female-0: new [] cleared [] others changed 20 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- female-1: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- female-2: new [] cleared [] others changed 18 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- female-3: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, …)
- female-4: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- varied-0: new [overlap] cleared [] others changed 17 (supraspinatus/supraspinatus, deltoid/deltoid, subscapularis/subscapularis, serratus-anterior/superior, …)
- varied-1: new [] cleared [] others changed 18 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, serratus-anterior/superior, …)
- varied-2: new [overlap] cleared [] others changed 15 (supraspinatus/supraspinatus, subscapularis/subscapularis, serratus-anterior/intermediate, rhomboids/minor, …)
- varied-3: new [overlap] cleared [] others changed 19 (supraspinatus/supraspinatus, teres-major/teres-major, subscapularis/subscapularis, serratus-anterior/intermediate, …)
- varied-4: new [] cleared [overlap] others changed 15 (teres-major/teres-major, subscapularis/subscapularis, serratus-anterior/intermediate, rhomboids/minor, …)

**P3**: 
- ref-0: new [] cleared [overlap] others changed 48 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-major/teres-major, subscapularis/subscapularis, …)
- ref-1: new [] cleared [] others changed 50 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, …)
- ref-2: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- ref-3: new [] cleared [] others changed 22 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, serratus-anterior/superior, …)
- ref-4: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- male-0: new [overlap] cleared [] others changed 11 (rhomboids/minor, levator-scapulae/levator-scapulae, multifidus/lumbar, coracobrachialis/coracobrachialis, …)
- male-1: new [overlap] cleared [] others changed 47 (infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- male-2: new [] cleared [] others changed 20 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- male-3: new [] cleared [overlap] others changed 42 (infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- male-4: new [] cleared [] others changed 16 (teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, serratus-anterior/intermediate, …)
- female-0: new [] cleared [] others changed 20 (supraspinatus/supraspinatus, teres-minor/teres-minor, teres-major/teres-major, subscapularis/subscapularis, …)
- female-1: new [] cleared [] others changed 21 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- female-2: new [overlap] cleared [] others changed 48 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- female-3: new [] cleared [] others changed 20 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, teres-major/teres-major, …)
- female-4: new [] cleared [overlap] others changed 50 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-minor/teres-minor, deltoid/deltoid, …)
- varied-0: new [overlap] cleared [] others changed 22 (supraspinatus/supraspinatus, deltoid/deltoid, teres-major/teres-major, subscapularis/subscapularis, …)
- varied-1: new [] cleared [overlap] others changed 18 (supraspinatus/supraspinatus, subscapularis/subscapularis, serratus-anterior/superior, serratus-anterior/intermediate, …)
- varied-2: new [overlap] cleared [] others changed 50 (supraspinatus/supraspinatus, teres-minor/teres-minor, deltoid/deltoid, teres-major/teres-major, …)
- varied-3: new [] cleared [] others changed 20 (supraspinatus/supraspinatus, infraspinatus/infraspinatus, teres-major/teres-major, subscapularis/subscapularis, …)
- varied-4: new [] cleared [] others changed 17 (supraspinatus/supraspinatus, teres-major/teres-major, subscapularis/subscapularis, serratus-anterior/superior, …)

