# Attachment lines through bone: proposals only (thirteenth pass, §0.95)

**Nothing here is applied.** The attachment data, Phase 2 landmarks, skeleton, template and reference data are unchanged. Every number below comes from a scratch build that lifts attachment points at run time (a hook in a scratch copy of `attachmentPoints`); the repository has no such hook.

## Method

- **Depth:** for each attachment polyline segment (as recorded: landmark or authored point to landmark or point), the deepest point of the straight chord inside the drawn bones, over the 4 bodies (ref, male, female, varied).
- **Source support:** from Gray's *Anatomy* (1918), per attachment. The table gives the kind:
  - *direct line* or *direct area*: a bony attachment;
  - *cartilage*;
  - *aponeurosis on the spinous tips*;
  - *ligament* or *fascia*: a spatial relationship only, with no bony attachment.
- **Proposed path:** the chord is subdivided ("points added"), and each point is lifted out of bone along a direction:
  - **least lift:** whichever of 24 directions needs the least lift, i.e. nearest-surface style. Shown only for comparison. This is the "snap to nearest surface" approach you excluded, and it is not proposed.
  - **source-side lift:** the side Gray's describes the muscle lying on. Spines: posterior. Ribs and costal cartilages: outward. Ilium: posterior-lateral. This is an authored mapping from Gray's descriptions; the sources give no numerical directions.
- **Maximum displacement** is the largest lift of any added point, against the Phase 2 landmarks and authored points. The end landmarks themselves are not moved unless they lie in bone.

## Table

| Attachment | Segment (record points) | What Gray's supports | Depth mm (4 bodies) | In | Least lift mm (any side) | Source-side lift mm | Points added |
|---|---|---|---|---|---|---|---|
| latissimus origin[0] | t7 → t12 | direct (aponeurosis on the spinous tips): spinous processes T7–T12 | 2.8–3.3 | torso | 3.4 | 5.6 | 20 |
| latissimus origin[1] | pt[0,200,-97] → l4 | fascia: thoracolumbar fascia over the lumbar spines and sacrum | 2.3–2.5 | lumbar | 2.0 | 2.6 | 4 |
| latissimus origin[1] | l4 → pt[0,79,-81] | fascia: thoracolumbar fascia over the lumbar spines and sacrum | 11.4–12.6 | lumbar | 3.6 | 12.8 | 8 |
| latissimus origin[2] | psis → btw(psis,iliacCrest,0.45) | direct (line): posterior third of the iliac crest | 6.9–7.5 | pelvis | 10.0 | 15.2 | 7 |
| latissimus origin[3] | pt[125,216,-13] → pt[123,198,0] | direct (area): outer surfaces of the lowest 3–4 ribs | 0.6–0.7 | torso | 0.8 | 1.2 | 4 |
| latissimus insertion[0] | bicipitalGroove → bicipitalGroove | direct (area): floor of the intertubercular sulcus | 2.5–2.6 | upper | 2.8 | 3.0 | 4 |
| trapezius descending origin[0] | inion → inion | direct (line): superior nuchal line, external occipital protuberance | 7.9–8.0 | head | 8.4 | 8.4 | 4 |
| trapezius descending origin[1] | pt[0,150,-45] → pt[0,90,-60] | ligament: ligamentum nuchae, to C7 spine | 3.8–4.8 | neck | 14.6 | 45.4 | 9 |
| trapezius descending origin[1] | pt[0,90,-60] → cervicale | ligament: ligamentum nuchae, to C7 spine | 1.1–1.2 | neck | 1.2 | 1.2 | 4 |
| trapezius transverse origin[0] | pt[0,500,-100] → pt[0,460,-106] | direct + ligament: spinous processes and supraspinous ligaments T1–T3 | 2.9–3.1 | torso | 3.6 | 8.2 | 8 |
| trapezius transverse insertion[0] | acromion → pt[140,494,-93] | direct (line): medial margin of the acromion, upper lip of the scapular spine | 3.6–3.9 | scap | 4.0 | 4.2 | 11 |
| trapezius ascending origin[0] | pt[0,440,-108] → t7 | direct (aponeurosis on the spinous tips): spinous processes T4–T12 | 3.0–3.3 | torso | 3.6 | 7.2 | 8 |
| trapezius ascending origin[0] | t7 → t12 | direct (aponeurosis on the spinous tips): spinous processes T4–T12 | 2.8–3.3 | torso | 3.4 | 5.6 | 20 |
| pectoralis clavicular origin[0] | pt[35,500,52] → clavicleMid | direct (area): anterior surface of the clavicle's medial half | 5.8–6.3 | scap | 6.4 | 7.6 | 6 |
| pectoralis sternocostal origin[0] | mesosternale → pt[3,323,89] | direct (area): anterior surface of the sternum | 2.2–3.2 | torso | 2.6 | 2.6 | 6 |
| pectoralis sternocostal origin[1] | pt[57,450,46] → pt[68,411,50] | direct (cartilage): first six costal cartilages | 3.8–4.0 | torso | 5.4 | 6.2 | 8 |
| pectoralis sternocostal origin[1] | pt[68,411,50] → pt[20,345,77] | direct (cartilage): first six costal cartilages | 3.6–3.9 | torso | 4.6 | 5.8 | 4 |
| pectoralis abdominal origin[0] | pt[30,310,90] → pt[103,285,66] | fascia: external oblique aponeurosis (anterior rectus sheath) | 3.6–4.0 | torso | 4.2 | 6.8 | 6 |
| gluteus superior origin[0] | btw(psis,iliacCrest,0.3) → psis | direct (area): ilium behind the posterior gluteal line, crest above | 6.1–6.6 | pelvis | 9.6 | 10.2 | 5 |
| gluteus inferior origin[0] | pt[20,-30,-96] → coccyx | direct (area): lower sacrum, side of the coccyx | 5.2–6.5 | pelvis | 6.2 | 8.8 | 4 |
| serratus superior origin[0] | pt[89,460,17] → pt[105,429,25] | direct (area): outer surfaces of ribs 1–2 | 1.4–1.5 | torso | 1.6 | 1.6 | 4 |
| serratus intermediate origin[0] | pt[105,423,29] → pt[116,395,30] | direct (area): outer surfaces of ribs 2–3 | 0.8–0.9 | torso | 1.0 | 1.2 | 3 |
| serratus intermediate insertion[0] | superiorAngle → scapularSpineRoot | direct (area): costal surface of the medial border | 2.7–3.0 | scap | 4.8 | 4.8 | 7 |
| serratus inferior origin[0] | pt[146,280,30] → pt[146,250,20] | direct (area): outer surfaces of ribs 4–9 | 1.6–1.8 | torso | 1.8 | 1.8 | 4 |
| serratus inferior insertion[0] | scapulaInferiorAngle → btw(scapulaInferiorAngle,scapularSpineRoot,0.35) | direct (area): costal surface of the inferior angle | 4.6–5.1 | scap | 5.4 | 7.4 | 6 |

## Notes per muscle

- **Latissimus dorsi:**
  - *Bone intersection:* the worst chord, L4 → sacral point, is 11.4–12.6 mm deep in the L5 spinous process. It is the source of the 12.8 mm L5 bone failure.
  - *Source support:* Gray's says the sheet arises through the thoracolumbar fascia from the lumbar and sacral spines. This is a fascial relationship, not a bony line along the chord.
  - *Proposed path:* the source-side lift is 12.8 mm posterior.
  - *Other segments:* the iliac crest segment is 6.9–7.5 mm deep. Its source-side lift is 15.2 mm, larger than its depth, because the chord leaves the ilium on the other side.
- **Trapezius:**
  - *Ligamentum nuchae:* the authored chord pt(0,150,−45) → pt(0,90,−60) is 3.8–4.8 mm in the cervical spines. The ligament is a midline structure behind the spines (spatial relationship only). The posterior lift reaches 45.4 mm because the chord runs down the length of the spinous processes. That is not credible as a correction; the least lift is 14.6 mm.
  - *Inion:* 8 mm.
- **Pectoralis major:**
  - *Bone intersection:* the clavicle chord is 5.8–6.3 mm deep, and the costal and abdominal chords 3.6–4.0 mm.
  - *Source support:* the clavicle and cartilages are direct attachments; the abdominal part is fascial.
- **Gluteus maximus:** the chords are 5.2–6.6 mm deep, with source-side lifts of 8.8–10.2 mm. Its pre-existing attachment failure (333–343 mm reach) is a separate defect and is unaffected.
- **Serratus anterior:**
  - *Ribs:* ≤1.8 mm. These are small, and lifting them gives no measurable benefit.
  - *Scapular insertions:* 2.7–5.1 mm deep, with lifts of 4.8–7.4 mm.

## Results: 4 bodies × seeds 0–4, median / p90 / worst

Each muscle was lifted alone (the other sheets keep the original attachments), then all five together. "base" is the unchanged builder on the same 20 runs.

### latissimus-dorsi lifted alone

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| latissimus-dorsi/latissimus-dorsi | base | 2.00 / 9.00 / 11.0 | 21.0 / 27.0 / 31.0 | 9.00 / 11.0 / 11.0 | 17.0 / 19.1 / 20.9 | 9.07 / 12.8 / 12.8 | lumbar | 0.05 / 0.05 / 0.05 | 1.47 / 3.33 / 3.43 | 0.9997–1.0000 | folds+bone+continuity+overlap |
| latissimus-dorsi/latissimus-dorsi | lift | 1433 / 2019 / 2088 | 1451 / 2132 / 2177 | 20.0 / 23.0 / 23.0 | 144 / 163 / 171 | 10.8 / 13.0 / 13.0 | lumbar | 0.02 / 0.59 / 0.63 | 1.64 / 3.29 / 3.40 | 0.9991–1.1112 | folds+bone+continuity+overlap+volume |

Other sheets' fail categories across the 20 runs: 62 gained, 38 lost (packing propagation moves some either way). Largest gains: multifidus/lumbar:overlap (6); quadratus-lumborum/quadratus-lumborum:overlap (5); erector-spinae/spinalis:continuity (5); teres-major/teres-major:overlap (4); serratus-anterior/inferior:overlap (4); erector-spinae/spinalis:overlap (4).

### trapezius lifted alone

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| trapezius/trapezius | base | 781 / 1014 / 1336 | 894 / 1218 / 1721 | 33.0 / 33.0 / 33.0 | 40.0 / 65.9 / 77.3 | 18.2 / 18.3 / 18.3 | head | 0.00 / 0.00 / 0.00 | 0.00 / 1.53 / 2.42 | 0.9999–1.0025 | folds+bone+continuity+overlap |
| trapezius/trapezius | lift | 1720 / 1933 / 2062 | 1659 / 2126 / 2490 | 33.0 / 33.0 / 33.0 | 100 / 103 / 105 | 18.1 / 18.2 / 18.2 | head | 0.04 / 0.04 / 0.22 | 0.00 / 1.31 / 1.39 | 0.9963–1.0000 | folds+bone+continuity+overlap |

Other sheets' fail categories across the 20 runs: 52 gained, 30 lost (packing propagation moves some either way). Largest gains: rhomboids/major:folds (8); teres-major/teres-major:overlap (5); serratus-anterior/inferior:overlap (4); biceps-brachii/short-head:overlap (4); multifidus/lumbar:overlap (3); erector-spinae/spinalis:overlap (3).

### pectoralis-major lifted alone

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pectoralis-major/pectoralis-major | base | 13.0 / 51.0 / 60.0 | 18.0 / 61.0 / 74.0 | 10.0 / 11.0 / 11.0 | 22.5 / 62.3 / 89.9 | 4.01 / 4.49 / 4.54 | torso | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1.0000–1.0000 | folds+bone+continuity |
| pectoralis-major/pectoralis-major | lift | 473 / 573 / 573 | 456 / 556 / 572 | 17.0 / 19.0 / 19.0 | 21.6 / 55.1 / 60.6 | 7.77 / 11.5 / 11.5 | torso | 0.05 / 2.53 / 2.96 | 0.00 / 2.12 / 2.30 | 0.9923–1.0017 | folds+bone+attachment+continuity+overlap |

Other sheets' fail categories across the 20 runs: 30 gained, 7 lost (packing propagation moves some either way). Largest gains: subclavius/subclavius:overlap (6); latissimus-dorsi/latissimus-dorsi:overlap (4); teres-major/teres-major:overlap (3); serratus-anterior/inferior:overlap (3); coracobrachialis/coracobrachialis:overlap (3); rectus-femoris/rectus-femoris:overlap (1).

### gluteus-maximus lifted alone

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| gluteus-maximus/gluteus-maximus | base | 5.00 / 19.0 / 20.0 | 103 / 283 / 453 | 16.0 / 21.0 / 24.0 | 24.1 / 25.4 / 25.7 | 5.90 / 9.61 / 9.68 | pelvis | 333 / 342 / 343 | 0.00 / 1.42 / 1.64 | 0.9999–1.0030 | folds+bone+attachment+continuity+overlap |
| gluteus-maximus/gluteus-maximus | lift | 59.0 / 98.0 / 105 | 311 / 362 / 540 | 23.0 / 25.0 / 25.0 | 27.4 / 28.5 / 28.6 | 5.30 / 9.15 / 9.78 | pelvis | 333 / 342 / 343 | 0.00 / 1.60 / 1.93 | 0.9985–1.0011 | folds+bone+attachment+continuity+overlap |

Other sheets' fail categories across the 20 runs: 102 gained, 46 lost (packing propagation moves some either way). Largest gains: infraspinatus/infraspinatus:overlap (6); serratus-anterior/intermediate:overlap (6); gluteus-minimus/gluteus-minimus:overlap (6); rhomboids/major:folds (5); coracobrachialis/coracobrachialis:overlap (5); subscapularis/subscapularis:overlap (4).

### serratus-anterior lifted alone

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| serratus-anterior/superior | base | 1.00 / 2.00 / 2.00 | 173 / 550 / 607 | 11.0 / 20.0 / 20.0 | 19.0 / 22.9 / 25.6 | 1.38 / 3.46 / 3.52 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 0.9998–1.0000 | folds+bone+continuity |
| serratus-anterior/superior | lift | 1.00 / 2.00 / 2.00 | 203 / 595 / 697 | 12.0 / 20.0 / 20.0 | 19.7 / 24.9 / 26.1 | 1.26 / 3.48 / 3.48 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 1.17 | 0.9994–1.0000 | folds+bone+continuity+overlap |
| serratus-anterior/intermediate | base | 0.00 / 0.00 / 0.00 | 19.0 / 46.0 / 49.0 | 7.00 / 10.0 / 12.0 | 16.0 / 18.8 / 19.6 | 4.59 / 4.92 / 5.04 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 1.43 / 3.29 | 0.9996–1.0001 | folds+bone+continuity+overlap |
| serratus-anterior/intermediate | lift | 41.0 / 511 / 511 | 67.0 / 697 / 702 | 10.0 / 13.0 / 14.0 | 19.9 / 48.1 / 50.9 | 5.28 / 7.21 / 7.26 | scap | 0.05 / 0.06 / 0.06 | 0.00 / 1.21 / 1.22 | 1.0000–1.0009 | folds+bone+continuity+overlap |
| serratus-anterior/inferior | base | 0.00 / 0.00 / 0.00 | 14.0 / 24.0 / 25.0 | 5.00 / 6.00 / 8.00 | 6.18 / 7.92 / 8.85 | 2.65 / 2.73 / 2.73 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 1.82 / 1.90 | 1.0000–1.0000 | folds+bone+continuity+overlap |
| serratus-anterior/inferior | lift | 232 / 272 / 272 | 275 / 324 / 338 | 9.00 / 11.0 / 11.0 | 30.2 / 32.3 / 33.8 | 5.30 / 5.60 / 5.74 | scap | 0.01 / 0.01 / 0.01 | 0.00 / 1.25 / 1.31 | 0.9998–1.0001 | folds+bone+continuity+overlap |

Other sheets' fail categories across the 20 runs: 47 gained, 45 lost (packing propagation moves some either way). Largest gains: rhomboids/major:folds (8); coracobrachialis/coracobrachialis:overlap (6); teres-major/teres-major:overlap (5); teres-minor/teres-minor:overlap (4); latissimus-dorsi/latissimus-dorsi:overlap (3); infraspinatus/infraspinatus:continuity (2).

### All five lifted together

| sheet | variant | raw selfX | final selfX | fold stations | twist ° | bone mm | bone where (worst run) | attach reach mm | overlap mm | vol ratio min–max | fails (union) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| latissimus-dorsi/latissimus-dorsi | base | 2.00 / 9.00 / 11.0 | 21.0 / 27.0 / 31.0 | 9.00 / 11.0 / 11.0 | 17.0 / 19.1 / 20.9 | 9.07 / 12.8 / 12.8 | lumbar | 0.05 / 0.05 / 0.05 | 1.47 / 3.33 / 3.43 | 0.9997–1.0000 | folds+bone+continuity+overlap |
| latissimus-dorsi/latissimus-dorsi | lift | 1458 / 1985 / 2095 | 1496 / 2164 / 2284 | 21.0 / 23.0 / 23.0 | 144 / 159 / 175 | 10.9 / 13.0 / 13.0 | lumbar | 0.02 / 0.49 / 0.72 | 2.19 / 3.04 / 3.69 | 0.9952–1.1413 | folds+bone+continuity+overlap+volume |
| trapezius/trapezius | base | 781 / 1014 / 1336 | 894 / 1218 / 1721 | 33.0 / 33.0 / 33.0 | 40.0 / 65.9 / 77.3 | 18.2 / 18.3 / 18.3 | head | 0.00 / 0.00 / 0.00 | 0.00 / 1.53 / 2.42 | 0.9999–1.0025 | folds+bone+continuity+overlap |
| trapezius/trapezius | lift | 1701 / 1956 / 2001 | 1772 / 2106 / 2405 | 33.0 / 33.0 / 33.0 | 101 / 104 / 104 | 18.1 / 18.2 / 18.2 | head | 0.04 / 0.39 / 0.43 | 1.13 / 1.71 / 2.65 | 0.9961–0.9996 | folds+bone+continuity+overlap |
| pectoralis-major/pectoralis-major | base | 13.0 / 51.0 / 60.0 | 18.0 / 61.0 / 74.0 | 10.0 / 11.0 / 11.0 | 22.5 / 62.3 / 89.9 | 4.01 / 4.49 / 4.54 | torso | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 1.0000–1.0000 | folds+bone+continuity |
| pectoralis-major/pectoralis-major | lift | 473 / 573 / 573 | 459 / 559 / 609 | 17.0 / 19.0 / 19.0 | 21.6 / 52.2 / 57.0 | 7.81 / 11.6 / 11.7 | torso | 0.05 / 0.70 / 1.39 | 0.00 / 2.17 / 2.31 | 0.9958–1.0021 | folds+bone+continuity+attachment+overlap |
| gluteus-maximus/gluteus-maximus | base | 5.00 / 19.0 / 20.0 | 103 / 283 / 453 | 16.0 / 21.0 / 24.0 | 24.1 / 25.4 / 25.7 | 5.90 / 9.61 / 9.68 | pelvis | 333 / 342 / 343 | 0.00 / 1.42 / 1.64 | 0.9999–1.0030 | folds+bone+attachment+continuity+overlap |
| gluteus-maximus/gluteus-maximus | lift | 59.0 / 98.0 / 105 | 264 / 380 / 592 | 23.0 / 25.0 / 25.0 | 27.4 / 28.5 / 28.8 | 4.77 / 9.27 / 9.79 | pelvis | 332 / 342 / 343 | 0.00 / 1.48 / 1.55 | 0.9999–1.0004 | folds+bone+attachment+continuity+overlap |
| serratus-anterior/superior | base | 1.00 / 2.00 / 2.00 | 173 / 550 / 607 | 11.0 / 20.0 / 20.0 | 19.0 / 22.9 / 25.6 | 1.38 / 3.46 / 3.52 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 0.00 / 0.00 | 0.9998–1.0000 | folds+bone+continuity |
| serratus-anterior/superior | lift | 1.00 / 2.00 / 2.00 | 197 / 590 / 649 | 12.0 / 20.0 / 20.0 | 20.1 / 24.9 / 26.7 | 1.26 / 3.55 / 3.57 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 1.15 / 1.20 | 0.9999–1.0001 | folds+bone+continuity+overlap |
| serratus-anterior/intermediate | base | 0.00 / 0.00 / 0.00 | 19.0 / 46.0 / 49.0 | 7.00 / 10.0 / 12.0 | 16.0 / 18.8 / 19.6 | 4.59 / 4.92 / 5.04 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 1.43 / 3.29 | 0.9996–1.0001 | folds+bone+continuity+overlap |
| serratus-anterior/intermediate | lift | 41.0 / 511 / 511 | 66.0 / 682 / 709 | 9.00 / 13.0 / 15.0 | 19.9 / 48.5 / 50.9 | 5.08 / 7.18 / 7.26 | scap | 0.05 / 0.05 / 0.06 | 0.00 / 1.13 / 2.21 | 1.0000–1.0002 | folds+bone+continuity+overlap |
| serratus-anterior/inferior | base | 0.00 / 0.00 / 0.00 | 14.0 / 24.0 / 25.0 | 5.00 / 6.00 / 8.00 | 6.18 / 7.92 / 8.85 | 2.65 / 2.73 / 2.73 | scap | 0.00 / 0.00 / 0.00 | 0.00 / 1.82 / 1.90 | 1.0000–1.0000 | folds+bone+continuity+overlap |
| serratus-anterior/inferior | lift | 232 / 272 / 272 | 284 / 324 / 337 | 9.00 / 10.0 / 11.0 | 30.4 / 32.3 / 33.8 | 5.29 / 5.57 / 5.78 | scap | 0.01 / 0.01 / 0.01 | 0.00 / 1.96 / 2.11 | 0.9998–1.0001 | folds+bone+continuity+overlap |



## Reading

- **Every lift makes its own sheet worse.** Latissimus raw self-intersections go 2 → 1433 (median), and twist 17 → 144°. Trapezius final self-intersections go 894 → 1659, and twist 40 → 100°. Pectoralis bone gets worse, 4.0 → 7.8 mm, and the sheet gains an attachment failure. Gluteus final self-intersections go 103 → 311. Serratus inferior goes 14 → 275.
- **The sheet's own bone depth does not improve.** The worst bone point stays where it was (latissimus lumbar 12.8 → 13.0; trapezius head 18.2). The chord was not the deepest part of the surface: the surface between the attachment rows still passes through the same bone.
- **Neighbours regress on every run set.** Rhomboid major gains fold failures (latissimus 3, trapezius 8, serratus 8 runs), gluteus maximus gains continuity failures (12 runs), and there are many new overlap failures.
- **None qualifies.** None of the five meets "no candidate that improves one body while introducing hard failures on another"; none improves any body without regressions elsewhere.
