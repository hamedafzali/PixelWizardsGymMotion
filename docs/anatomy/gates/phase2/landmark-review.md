# Phase 2: template landmark review (hm08)

**Status: approved on 2026-11-13; all 65 landmarks are marked reviewed.** Your decisions on groups A–G were carried out. Every landmark was re-placed or kept as you decided, then checked by eye in the close-ups (06, 07) and by the placement tests (`test/placement.test.mjs`). On your approval, all 65 names went into `reviewed` in the map `assets/anatomy/hm08-map.json` (SHA-256 `7eccacdb…c762c`), which now says `"status": "reviewed"`. Its vertices are the ones verified: against the map before the marking (`3dc4fd56…46dba`), only `status` and `reviewed` differ. Regeneration keeps a reviewed vertex, and warns if the rules would now propose another.

Every number below comes from `node scripts/anatomy/map-template.mjs --review`, which writes [landmark-review.json](landmark-review.json) and leaves the map unchanged. The close-ups come from `node scripts/anatomy/shots.mjs --phase phase2 --only 06-landmarks-head-trunk` and `--only 07-landmarks-limbs`, both re-rendered on 2026-11-13 from the corrected map.

## What changed since the first review

| Fix | In `scripts/anatomy/map-template.mjs` | Landmarks moved |
|---|---|---|
| **F31 Limb roll.** Each limb bone is carried with its roll: hm08's own hinge plane (upper arm and forearm; thigh and shin; forearm and hand) sets the frame, not a minimal swing between bone directions. | `LIMB` frames | epicondyles, olecranon, radiale, styloids, metacarpalHead3, knee and foot points |
| **F35 Trunk depth.** Depth is scaled by each body's own trunk depth at that height and side (`envelopeOf`, `zExtent`, `trunkXf`), not by stature. The cast prefers skin ahead of the carried point. | trunk map, `cast` | cervicale, sternum, scapulae, pelvis, pubis, trochanters |
| **F36 Acromion.** Placed from hm08's shape: of the top-facing vertices (normal ≥ 0.8 up) above and lateral of the shoulder joint, within 2 cm of its coronal plane, the most lateral. The bony edge, where the flat top turns down into the deltoid. | `FROM_SHAPE` | acromion L, R |
| **F34 Knee.** Mid-patella and the fibular head are cast again at a level set from tibiale along hm08's shin (ANSUR II: mid-patella 12–20 mm above tibiale; Gray's: fibular head about 15 mm below). New method **rule**. | `KNEE_RULES` | patella, fibularHead L, R |
| **F33 Ankle.** No vertex moved. The relation now measures height along the shin, not the world: hm08's A-pose tilts its shins 9.4° out, which lowers a medial point against a lateral one. Along the shin the medial malleolus is 9.3 mm higher, as it should be. | relations | none |
| **F38 Head.** The head shares the trunk's map (`trunkXf`), so it had the same fault: depth scaled by stature, which pushed zygion back to the ear and gonion onto the neck. With each body's own front-to-back extent at that place (the F35 fix), zygion lands on the cheekbone in front of the ear and gonion at the jaw's angle. The face mask's jaw line follows (F24 rechecked: 3 611 vertices, off the neck and ears). | `trunkXf`, `zExtent` | zygion, gonion L, R |
| **Heel** (found at the visual check of the corrections). The roll fix moved the heel onto its lateral flank (normal 0.47 outward). Pternion is by definition the most posterior point of the heel, so it is now placed from hm08's shape: the most posterior vertex of the foot below the ankle joint. | `FROM_SHAPE` | heel L, R |
| **F37 Spacing.** A line miss over 12 mm is not magenta when the vertex is a corner of the quad the line crosses: the miss is hm08's mesh spacing, not the placement. Listed in the map's `spacing`. | `crossedQuad` | (greaterTrochanter L, R: 16 mm, spacing) |

## How to read it

**Methods.** 65 landmark vertices, placed in four ways:
- **cast (42 points)**: our bony landmark on the reference skeleton is carried onto hm08 (limbs along their bones, with roll; the trunk by height, breadth and its own depth), then cast outward along its mapped normal; the nearest hm08 vertex to that line is chosen.
- **rule (4)**: cast again at a level set from a neighbouring landmark (patella and fibular head, from tibiale).
- **shape (11)**: found from hm08's own geometry: the head's midline points, the acromion and the heel.
- **feature (8)**: points only the skin has: the nose, the mouth, the nipples and the navel.

Shape and feature points have no line, so they have no line miss and no depth.

**Columns.**
- **Line miss:** how far the cast line passes from the chosen vertex.
- **Depth ours / hm08:** the skin depth over the bony point on our body, then the distance along the line from the carried bony point out to hm08's skin. A negative hm08 depth means the carried point already lies outside hm08's skin.
- **Tol.:** the landmark's own tolerance from `landmarks.ts`, 3 to 10 mm.

**The checks behind the status.**
1. **far:** the line miss is over 12 mm, and the vertex is not a corner of the crossed quad (magenta).
2. **tolerance:** the line miss is over the landmark's own tolerance.
3. **spacing:** over 12 mm, but a corner of the crossed quad (shown as a check, not magenta).
4. **depth:** the two depths differ by more than 20 mm.
5. **population:** an ANSUR II measure between template landmarks lies more than 2 SD from its mean for both sexes, at hm08's stature (1.666 m).
6. **relation:** an anatomical relation between landmarks fails.

**Placement tests (F37), not distance thresholds.** `test/placement.mjs` checks every landmark three ways:
- **region:** the vertex lies on its own body region, by hm08's own skeleton (the nearest bone segment: cranium, face, neck, trunk, upper arm, forearm, hand, thigh, shin, foot);
- **adjacency:** its position relative to its neighbours, in the local anatomical frame (the elbow's hinge, the shin's axis, the ear, the palm): for example zygion in front of the ear, gonion below the ear and behind the mouth's corner, facing outward, the epicondyles across the hinge, metacarpalHead3 facing away from the palm, along the shin mid-patella > tibiale > tuberosity, the heel facing straight back between the malleoli;
- **adjacent:** not on the region next door (the elbow and knee creases, the palm, the sole, the armpit, the neck under the jaw, the ear).

The first review's misplacements are kept as regression cases by their old vertex ids, and each is caught again by the named kind of check. The pre-fix map fails 20 placement checks; the corrected map fails none.

**Sides.** Left and right are mirrored. ANSUR lengths are measured on the left only, so a left point can carry a population flag its right partner lacks.

**Counts:** 34 no flag, 31 check, 0 magenta (first review: 20, 43, 2).

## The close-ups

Dots are coloured by method (red cast, yellow rule, orange shape, cyan feature); labels by status (white no flag, amber check, magenta).

[06-landmarks-head-trunk](06-landmarks-head-trunk.jpg): the face (front and left), the left shoulder, the shoulders and chest, the neck and back, the trunk from the left, and the pelvis (front, left and behind).

![head and trunk](06-landmarks-head-trunk.jpg)

[07-landmarks-limbs](07-landmarks-limbs.jpg): the left limbs (the right mirror them): the elbow (front, outside, behind), the wrist and hand (front, outside), the palm side, the knee (inside, front, outside, behind) and the ankle and foot (front, outside, behind).

![limbs](07-landmarks-limbs.jpg)

## Decisions, carried out and visually verified

| Group | Your decision | Landmarks | Done | Visual check (2026-11-13) |
|---|---|---|---|---|
| **A** | Accept after visual confirmation | vertex, glabella, nasion, rhinion, pogonion, menton, opisthocranion; pronasale, subnasale, stomion, cheilion L/R; omphalion; ulnarStyloid L/R; heel L/R; radialStyloid L/R; thelion L/R (21) | Head and feature points unchanged. The roll fix moved the styloids (radial 430→419 mm out, ulnar 1040→1052 mm high) and the heel; the heel then went to its lateral flank, so it is now placed by shape (pternion), vertex 12442 at (220, 26, −66) mm, normal facing back (−0.12, 0.09, −0.99). | 06 face: the midline in order; cheilia beside stomion. 06 chest: the thelia on the nipples. 06 pelvis: omphalion in the navel. 07 wrist: radial styloid on the thumb side of the wrist, ulnar styloid on the little-finger side. 07 ankle behind and outside: the heel centred on the back of the heel. **Confirmed.** |
| **B** | Re-place after fixing F31 | lateralEpicondyle, medialEpicondyle, olecranon, radiale, metacarpalHead3 (L/R) (10) | Re-placed by the roll-aware limb map. | 07 elbow: the medial epicondyle on the inside, the lateral and radiale on the outside, radiale just distal, the olecranon behind. 07 hand: metacarpalHead3 on the third knuckle, back of the hand; absent from the palm panel. **Confirmed.** |
| **C** | Re-place after fixing F33/F34 | patella, tibialeMediale, tibialTuberosity, fibularHead, medialMalleolus, lateralMalleolus (L/R) (12) | Patella and fibular head by the knee rule; tuberosity and tibiale re-cast (roll fix); malleoli unchanged (the relation was a world-height artefact). | 07 knee: patella on the kneecap's front, tibiale on the medial plateau, tuberosity below the patella on the shin's front, fibular head posterolateral below the plateau. 07 ankle: medial malleolus inside, lateral outside and lower. **Confirmed.** |
| **D** | Re-place after fixing F35 | cervicale, sternalAngle, xiphisternale, scapulaInferiorAngle, pubicSymphysis, iliacCrest, asis, psis, greaterTrochanter (L/R as sided) (14) | Re-cast with the trunk's own depth. | 06 back: cervicale at the base of the neck; the scapulae's tips at the lower shoulder blades, 79 mm out from the midline (was 86, magenta). 06 chest: sternal angle at the upper sternum, xiphisternale at its lower end. 06 pelvis: crests at the waist's sides, ASIS at the front of the hip, PSIS over the sacral dimples, the pubis above the mons, the trochanters at the hips' widest point. **Confirmed**, with two notes below (xiphisternale relation; ASIS slightly lateral). |
| **E** | Verify against the bony feature, not the deltoid | acromion L/R (2) | Placed by shape on the acromion's lateral edge. | 06 shoulder left and front: the pin on the flat top of the shoulder at its lateral edge, above the joint, not on the deltoid's curve. **Confirmed.** |
| **F** | Accept with a documented qualification | firstMetatarsalHead L/R (2) | Re-cast by the roll fix: vertex 12386 at (179, 8, 121) mm, on the medial side of the ball of the foot (was 12593 at x 223, by the first toe web). | 07 foot front: on the medial edge of the big toe's base. **Qualification:** the line misses by 4.5 mm (tolerance 4); the point sits near the toe's base, on the ball's medial edge, at hm08's vertex spacing there. |
| **G** | Re-place after fixing F38 | zygion L/R, gonion L/R (4) | Re-cast through the head's corrected depth map (F35/F38). | 06 face front and left: zygion on the cheekbone, in front of the ear (z 70 against the ear's front edge at 34 mm). Gonion at the jaw's angle, below the ear and behind the mouth's corner. 06 from behind: the gonia no longer show on the back of the neck. 01 head: the face mask ends at the jaw line. **Confirmed.** |

In all: 65 points, every one placed and visually verified. **Approved on 2026-11-13: all 65 names are in `reviewed`** (A 21, B 10, C 12, D 14, E 2, F 2 with its qualification, G 4).

**Remaining flags, and why they do not block acceptance.**
- **tolerance (most of the 31 checks):** line misses of 4.4–11.6 mm against tolerances of 4–8 mm. Over the limbs and pelvis hm08's quads are 1–2 cm across, so the nearest vertex is often a few mm off the line. Each is confirmed by eye and by the placement tests. The patella's 11.6 mm (L) is the knee rule's corner pick: the vertex nearest the target level on the crossed quad.
- **spacing:** greaterTrochanter L/R, 16 mm, a corner of the crossed quad. Its depth flag comes from hm08's narrower hips (F19): the carried point lies 8 mm outside hm08's skin.
- **depth:** metacarpalHead3 L/R: the carried bony point lies 26 mm inside hm08's skin. hm08's hand is broader in depth at the knuckles than ours; the vertex is on the knuckle (07).
- **population:** acromion L and radiale L (acromion–radiale 250 mm, −6.6 SD) is hm08's short upper arm, F32, accepted provisionally; radiale–stylion 214 mm (−3.0 SD) is the forearm, the same template proportion; bimalleolar breadth 56 mm (−4.1 SD) is hm08's slim ankle (F19).
- **relation:** xiphisternale (1197 mm) lies 3 mm above the nipples (1194). hm08's nipples sit at 0.717 of stature, which is normal; its sternum is no longer compressed (sternal angle to xiphisternale 122 mm, ours 130). The relation assumes a flat chest; on a body with breasts the nipples sit lower. Recorded under F21, not loosened.
- **ASIS** (check, tolerance): at x ±147 mm (inter-ASIS 294 mm) it is somewhat lateral for hm08's pelvis. Recorded as a qualification; the Phase 4 fit pins it to our pelvis.

## All 65 landmarks

Positions are hm08's (Y up, +Z front, +X the figure's left), in millimetres.

| # | Landmark | Vertex | Method | Region | Anatomical target | Position (x, y, z mm) | Tol. mm | Line miss mm | Depth ours / hm08 mm | Status | Flags |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | vertexSkin | 881 | shape | head | Highest point of the skull in the midline, the head in the Frankfurt plane. | 0, 1666, 55 | 3 | – | – | no flag | – |
| 2 | glabellaSkin | 237 | shape | head | Most anterior point of the frontal bone between the brow ridges, in the midline. | 0, 1573, 139 | 3 | – | – | no flag | – |
| 3 | nasionSkin | 132 | shape | head | Midpoint of the frontonasal suture, at the root of the nose. | 0, 1549, 136 | 3 | – | – | no flag | – |
| 4 | rhinionSkin | 164 | shape | head | Lower end of the internasal suture, the tip of the nasal bones. | 0, 1527, 144 | 3 | – | – | no flag | – |
| 5 | zygionSkinL | 11845 | cast | head | Most lateral point of the zygomatic arch. | 70, 1535, 70 | 3 | 2.6 | 7 / 6 | no flag | – |
| 6 | zygionSkinR | 5236 | cast | head | Most lateral point of the zygomatic arch. | -70, 1535, 70 | 3 | 2.2 | 7 / 6 | no flag | – |
| 7 | gonionSkinL | 7465 | cast | head | Most lateral, inferior and posterior point of the angle of the mandible. | 49, 1472, 48 | 4 | 0.5 | 16 / 7 | no flag | – |
| 8 | gonionSkinR | 745 | cast | head | Most lateral, inferior and posterior point of the angle of the mandible. | -49, 1472, 48 | 4 | 1.6 | 16 / 8 | no flag | – |
| 9 | pogonionSkin | 5171 | shape | head | Most anterior point of the bony chin in the midline. | 0, 1439, 131 | 4 | – | – | no flag | – |
| 10 | mentonSkin | 991 | shape | head | Lowest point of the mandible in the midline. | 0, 1432, 109 | 4 | – | – | no flag | – |
| 11 | opisthocranionSkin | 5389 | shape | head | Most posterior point of the skull in the midline, measured from glabella. | 0, 1561, -54 | 3 | – | – | no flag | – |
| 12 | cervicaleSkin | 858 | cast | neck | Tip of the spinous process of the seventh cervical vertebra. | 0, 1411, -38 | 4 | 5.0 | 6 / 4 | check | tolerance |
| 13 | sternalAngleSkin | 1399 | cast | chest | The manubriosternal joint (angle of Louis), level with the second costal cartilages. | 0, 1319, 88 | 4 | 3.4 | 6 / 20 | no flag | – |
| 14 | xiphisternaleSkin | 1892 | cast | chest | The xiphisternal joint, where the xiphoid process meets the body of the sternum. | 0, 1197, 135 | 4 | 2.1 | 10 / 11 | check | relation |
| 15 | acromionSkinL | 8236 | shape | shoulder | Acromiale: the most superior point of the lateral border of the acromion. | 188, 1381, -6 | 4 | – | – | check | population |
| 16 | acromionSkinR | 1558 | shape | shoulder | Acromiale: the most superior point of the lateral border of the acromion. | -188, 1381, -6 | 4 | – | – | no flag | – |
| 17 | scapulaInferiorAngleSkinL | 10592 | cast | back | Subscapulare: the lowest point of the inferior angle of the scapula. | 79, 1225, -52 | 4 | 6.3 | 10 / 12 | check | tolerance |
| 18 | scapulaInferiorAngleSkinR | 3927 | cast | back | Subscapulare: the lowest point of the inferior angle of the scapula. | -79, 1225, -52 | 4 | 6.5 | 10 / 13 | check | tolerance |
| 19 | iliacCrestSkinL | 10808 | cast | pelvis | Iliocristale: the top of the iliac crest in the mid-axillary line. | 147, 1000, 19 | 8 | 7.9 | 15 / -5 | no flag | – |
| 20 | iliacCrestSkinR | 4167 | cast | pelvis | Iliocristale: the top of the iliac crest in the mid-axillary line. | -147, 1000, 19 | 8 | 8.2 | 15 / -5 | check | tolerance, depth |
| 21 | asisSkinL | 10904 | cast | pelvis | Iliospinale: the tip of the anterior superior iliac spine. | 147, 949, 76 | 6 | 8.0 | 12 / 24 | check | tolerance |
| 22 | asisSkinR | 4274 | cast | pelvis | Iliospinale: the tip of the anterior superior iliac spine. | -147, 949, 76 | 6 | 8.0 | 12 / 24 | check | tolerance |
| 23 | psisSkinL | 10839 | cast | pelvis | The posterior superior iliac spine, beneath the sacral dimple. | 48, 931, -94 | 6 | 10.1 | 15 / 27 | check | tolerance |
| 24 | psisSkinR | 4201 | cast | pelvis | The posterior superior iliac spine, beneath the sacral dimple. | -48, 931, -94 | 6 | 10.1 | 15 / 29 | check | tolerance |
| 25 | pubicSymphysisSkin | 4323 | cast | pelvis | Symphysion: the upper border of the pubic symphysis, in the midline. | 0, 878, 124 | 8 | 11.0 | 25 / 43 | check | tolerance |
| 26 | lateralEpicondyleSkinL | 10022 | cast | arm | Most lateral point of the lateral epicondyle of the humerus. | 327, 1196, -2 | 4 | 7.0 | 5 / 0 | check | tolerance |
| 27 | lateralEpicondyleSkinR | 3354 | cast | arm | Most lateral point of the lateral epicondyle of the humerus. | -326, 1196, -2 | 4 | 7.0 | 5 / 0 | check | tolerance |
| 28 | medialEpicondyleSkinL | 10045 | cast | arm | Most medial point of the medial epicondyle of the humerus. | 274, 1156, -4 | 4 | 2.2 | 5 / -4 | no flag | – |
| 29 | medialEpicondyleSkinR | 3377 | cast | arm | Most medial point of the medial epicondyle of the humerus. | -274, 1156, -4 | 4 | 2.2 | 5 / -4 | no flag | – |
| 30 | olecranonSkinL | 10046 | cast | forearm | Most posterior point of the olecranon of the ulna, the point of the elbow. | 307, 1160, -27 | 4 | 3.1 | 4 / -2 | no flag | – |
| 31 | olecranonSkinR | 3378 | cast | forearm | Most posterior point of the olecranon of the ulna, the point of the elbow. | -307, 1160, -27 | 4 | 3.1 | 4 / -2 | no flag | – |
| 32 | radialeSkinL | 10056 | cast | forearm | Radiale: the most proximal and lateral point of the head of the radius. | 339, 1183, 6 | 4 | 1.0 | 6 / 5 | check | population, population |
| 33 | radialeSkinR | 3388 | cast | forearm | Radiale: the most proximal and lateral point of the head of the radius. | -339, 1183, 6 | 4 | 1.0 | 6 / 5 | no flag | – |
| 34 | radialStyloidSkinL | 10562 | cast | forearm | Stylion: the most distal point of the styloid process of the radius. | 419, 1075, 173 | 4 | 2.0 | 4 / -5 | check | population |
| 35 | radialStyloidSkinR | 3897 | cast | forearm | Stylion: the most distal point of the styloid process of the radius. | -419, 1075, 173 | 4 | 2.0 | 4 / -5 | no flag | – |
| 36 | ulnarStyloidSkinL | 10554 | cast | forearm | Most distal point of the styloid process of the ulna. | 441, 1052, 144 | 4 | 3.3 | 4 / -5 | no flag | – |
| 37 | ulnarStyloidSkinR | 3889 | cast | forearm | Most distal point of the styloid process of the ulna. | -441, 1052, 144 | 4 | 3.3 | 4 / -5 | no flag | – |
| 38 | metacarpalHead3SkinL | 9015 | cast | hand | Dorsal point of the head of the third metacarpal: the knuckle. | 485, 990, 225 | 4 | 0.5 | 4 / 30 | check | depth |
| 39 | metacarpalHead3SkinR | 2347 | cast | hand | Dorsal point of the head of the third metacarpal: the knuckle. | -485, 990, 225 | 4 | 0.5 | 4 / 30 | check | depth |
| 40 | greaterTrochanterSkinL | 10926 | cast | hip | Most lateral point of the greater trochanter of the femur (trochanterion is its top). | 173, 849, 0 | 10 | 16.0 | 25 / -8 | check | spacing, depth |
| 41 | greaterTrochanterSkinR | 4296 | cast | hip | Most lateral point of the greater trochanter of the femur (trochanterion is its top). | -173, 849, 0 | 10 | 16.0 | 25 / -8 | check | spacing, depth |
| 42 | patellaSkinL | 11242 | rule | knee | Centre of the anterior surface of the patella. | 155, 440, 70 | 4 | 11.6 | 5 / 16 | check | tolerance |
| 43 | patellaSkinR | 4624 | rule | knee | Centre of the anterior surface of the patella. | -154, 440, 70 | 4 | 6.8 | 5 / 18 | check | tolerance |
| 44 | tibialTuberositySkinL | 11280 | cast | leg | Most anterior point of the tibial tuberosity, where the patellar ligament inserts. | 163, 404, 57 | 4 | 2.5 | 5 / 17 | no flag | – |
| 45 | tibialTuberositySkinR | 4662 | cast | leg | Most anterior point of the tibial tuberosity, where the patellar ligament inserts. | -163, 404, 57 | 4 | 2.5 | 5 / 17 | no flag | – |
| 46 | fibularHeadSkinL | 11286 | rule | leg | Most lateral point of the head of the fibula. | 211, 422, -3 | 4 | 4.6 | 6 / 7 | check | tolerance |
| 47 | fibularHeadSkinR | 4668 | rule | leg | Most lateral point of the head of the fibula. | -211, 422, -3 | 4 | 5.8 | 6 / 5 | check | tolerance |
| 48 | tibialeMedialeSkinL | 13003 | cast | knee | Tibiale mediale: the most superior point of the medial border of the tibia's head. | 110, 424, 13 | 4 | 0.7 | 6 / 14 | no flag | – |
| 49 | tibialeMedialeSkinR | 6406 | cast | knee | Tibiale mediale: the most superior point of the medial border of the tibia's head. | -110, 424, 13 | 4 | 0.7 | 6 / 14 | no flag | – |
| 50 | lateralMalleolusSkinL | 12988 | cast | leg | Most lateral point of the lateral malleolus. | 250, 69, -33 | 4 | 4.4 | 5 / -2 | check | tolerance, population |
| 51 | lateralMalleolusSkinR | 6391 | cast | leg | Most lateral point of the lateral malleolus. | -250, 69, -33 | 4 | 4.4 | 5 / -2 | check | tolerance |
| 52 | medialMalleolusSkinL | 12943 | cast | leg | Most medial point of the medial malleolus. | 194, 68, -17 | 4 | 5.2 | 4 / -4 | check | tolerance, population |
| 53 | medialMalleolusSkinR | 6346 | cast | leg | Most medial point of the medial malleolus. | -194, 68, -17 | 4 | 5.2 | 4 / -4 | check | tolerance |
| 54 | heelSkinL | 12442 | shape | foot | Pternion: the most posterior point of the heel. | 220, 26, -66 | 4 | – | – | no flag | – |
| 55 | heelSkinR | 5845 | shape | foot | Pternion: the most posterior point of the heel. | -220, 26, -66 | 4 | – | – | no flag | – |
| 56 | firstMetatarsalHeadSkinL | 12386 | cast | foot | Most medial point of the head of the first metatarsal. | 179, 8, 121 | 4 | 4.5 | 6 / 10 | check | tolerance |
| 57 | firstMetatarsalHeadSkinR | 5789 | cast | foot | Most medial point of the head of the first metatarsal. | -179, 8, 121 | 4 | 4.5 | 6 / 12 | check | tolerance |
| 58 | pronasale | 297 | feature | head | Most anterior point of the nose's tip. | 0, 1508, 154 | 8 | – | – | no flag | – |
| 59 | subnasale | 5072 | feature | head | Where the nasal septum meets the upper lip, in the midline. | 0, 1494, 141 | 8 | – | – | no flag | – |
| 60 | stomion | 493 | feature | head | Midpoint of the line where the lips meet. | 0, 1477, 140 | 8 | – | – | no flag | – |
| 61 | cheilionL | 10373 | feature | head | Corner of the mouth. | 24, 1477, 128 | 8 | – | – | no flag | – |
| 62 | cheilionR | 3705 | feature | head | Corner of the mouth. | -24, 1477, 128 | 8 | – | – | no flag | – |
| 63 | thelionL | 8471 | feature | chest | Centre of the nipple. | 70, 1194, 145 | 8 | – | – | check | relation |
| 64 | thelionR | 1799 | feature | chest | Centre of the nipple. | -70, 1194, 145 | 8 | – | – | check | relation |
| 65 | omphalion | 4121 | feature | abdomen | Centre of the navel. | 0, 1001, 122 | 8 | – | – | no flag | – |

## Before and after, by finding

| Finding | Measure | First review | Corrected |
|---|---|---|---|
| F31 | Epicondyle axis off the elbow's hinge | 58° | 10° |
| F31 | Radiale along the forearm from the lateral epicondyle | 16 mm proximal | 19 mm distal (anatomy 1–2 cm) |
| F31 | metacarpalHead3 normal | (−0.74, −0.67, −0.11), toward the palm | (0.94, 0.28, −0.20), back of the hand |
| F34 | Mid-patella above tibiale, along the shin | 67 mm | 13 mm (ANSUR 12–20) |
| F34 | Fibular head below tibiale, along the shin | 2 mm | 19 mm |
| F34 | Tibial tuberosity below tibiale, along the shin | 21 mm | 25 mm |
| F34 | kneeheightmidpatella z (women / men) | +2.4 / +2.5 | −1.6 / −1.2 |
| F33 | Medial malleolus above the lateral, along the shin | 9.3 mm (read as −1 mm in world height) | 9.3 mm, vertices unchanged |
| F35 | Carried-point depth to hm08's skin: cervicale, sternal angle, xiphisternale, scapula, pubis | −50, +57, +50, −57, +89 mm | +4, +20, +11, +12, +43 mm |
| F35 | Scapula's inferior angle | magenta, 29.2 mm line miss | check, 6.3 mm |
| F35 | iliocristaleheight z (women) | −2.2 | −1.1 |
| F36 | Acromion position | (209, 1361, −7) mm, on the deltoid | (188, 1381, −6) mm, the acromion's edge |
| F36 | biacromialbreadth z (women / men) | +3.1 / +1.0 | +0.3 / −1.6 |
| F36 / F32 | acromionradialelength z (women) | −11.7 | −6.6 |
| F38 | Zygion | (67, 1532, 19), at the ear's back edge | (70, 1535, 70), the cheekbone in front of the ear |
| F38 | Gonion | (45, 1470, −4), on the neck | (49, 1472, 48), the jaw's angle |
| F37 | Placement checks failed (region, adjacency, adjacent) | 20 | 0 |
| – | Status counts (no flag / check / magenta) | 20 / 43 / 2 | 34 / 31 / 0 |

## ANSUR II, measured between template landmarks

Means and SDs are conditioned on hm08's stature (1.666 m), for women and men.

| Measure | Landmarks | hm08 (mm) | Women: mean ± SD | z | Men: mean ± SD | z | Taken as |
|---|---|---|---|---|---|---|---|
| cervicaleheight | cervicaleSkin | 1411 | 1430 ± 11 | -1.79 | 1435 ± 11 | -2.17 | height |
| acromialheight | acromionSkinL, acromionSkinR | 1381 | 1368 ± 14 | 0.98 | 1360 ± 16 | 1.32 | height (A-pose raises it slightly) |
| biacromialbreadth | acromionSkinL, acromionSkinR | 376 | 371 ± 15 | 0.3 | 402 ± 16 | -1.63 | left–right |
| iliocristaleheight | iliacCrestSkinL, iliacCrestSkinR | 1000 | 1022 ± 20 | -1.1 | 999 ± 22 | 0.04 | height |
| bicristalbreadth | iliacCrestSkinL, iliacCrestSkinR | 295 | 278 ± 21 | 0.8 | 264 ± 15 | 2.05 | left–right (ANSUR takes the widest crest points) |
| trochanterionheight | greaterTrochanterSkinL, greaterTrochanterSkinR | 849 | 868 ± 23 | -0.82 | 846 ± 26 | 0.12 | height |
| kneeheightmidpatella | patellaSkinL, patellaSkinR | 440 | 462 ± 14 | -1.58 | 458 ± 16 | -1.15 | height |
| tibialheight | tibialeMedialeSkinL, tibialeMedialeSkinR | 424 | 450 ± 13 | -1.99 | 438 ± 14 | -1.02 | height |
| lateralmalleolusheight | lateralMalleolusSkinL, lateralMalleolusSkinR | 69 | 64 ± 5 | 1.05 | 69 ± 5 | -0.12 | height |
| bimalleolarbreadth | lateralMalleolusSkinL, medialMalleolusSkinL | 56 | 68 ± 3 | -4.14 | 72 ± 4 | -4.54 | medial–lateral, one ankle |
| waistheightomphalion | omphalion | 1001 | 1007 ± 21 | -0.28 | 994 ± 22 | 0.31 | height |
| acromionradialelength | acromionSkinL, radialeSkinL | 250 | 319 ± 11 | -6.63 | 317 ± 11 | -6.33 | straight line |
| radialestylionlength | radialeSkinL, radialStyloidSkinL | 214 | 247 ± 11 | -2.98 | 253 ± 11 | -3.61 | straight line |
| headlength | glabellaSkin, opisthocranionSkin | 193 | 191 ± 7 | 0.22 | 196 ± 7 | -0.49 | straight line |
| mentonsellionlength | mentonSkin, nasionSkin | 120 | 114 ± 6 | 1 | 120 ± 6 | 0 | straight line (sellion taken as skin nasion) |
| bizygomaticbreadth | zygionSkinL, zygionSkinR | 139 | 134 ± 6 | 0.89 | 141 ± 6 | -0.35 | left–right |

hm08 is slim, with a short upper arm and forearm (F19, F32). A template proportion shows up here even when its vertex is right; the Phase 4 fit moves hm08 to the population.

## Relations

| Relation | Left | Right |
|---|---|---|
| Radiale lies distal of the lateral epicondyle along the forearm (1–2 cm) | holds (19 mm) | holds |
| The epicondyles lie along the elbow's hinge axis (within 30°) | holds (10°) | holds |
| The medial malleolus is higher than the lateral along the shin (about 1 cm) | holds (9.3 mm) | holds |
| Mid-patella 0–30 mm above tibiale along the shin (ANSUR II: 12–20 mm) | holds (13 mm) | holds |
| The fibular head lies 5–30 mm below tibiale along the shin | holds (19 mm) | holds |
| The tibial tuberosity lies 2–5 cm below tibiale along the shin | holds (25 mm) | holds |
| Mid-patella above the tuberosity, on the knee's front | holds | holds |
| The pubic symphysis lies near the trochanters' height (within 4 cm) | holds | holds |
| Xiphisternale lies below the nipples | fails (3 mm above; see F21) | fails |
| Sternal angle, xiphisternale, navel and pubis in order down the front | holds | |
| The face's midline points in order from the crown down | holds | |
| The mouth's corners level with stomion (within 8 mm) and behind it | holds | |

## Reproduce

```sh
npx tsc -p .
node scripts/anatomy/map-template.mjs              # regenerate the map (keeps names listed in `reviewed`)
node scripts/anatomy/map-template.mjs --review     # landmark-review.json; the map is left as it is
node --test test/placement.test.mjs                # region, adjacency and adjacent checks
PLAYWRIGHT=<path to playwright/index.mjs> node scripts/anatomy/shots.mjs --phase phase2 --only 06-landmarks-head-trunk
PLAYWRIGHT=<path to playwright/index.mjs> node scripts/anatomy/shots.mjs --phase phase2 --only 07-landmarks-limbs
```

To accept landmarks, add their names to `reviewed` in `assets/anatomy/hm08-map.json`; regeneration keeps them. The viewer, `examples/anatomy.html?mode=template`, colours each vertex by method and flags magenta only a far line miss that is not mesh spacing; hovering shows its name and line miss.
