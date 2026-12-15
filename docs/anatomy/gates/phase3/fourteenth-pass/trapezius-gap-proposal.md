# Trapezius insertion gap: a proposal framework (nothing applied)

Status: proposal only. No attachment record, landmark or template value has been changed. The 70 % extension tested in the thirteenth pass is **not** applied and is not recommended. The gap stays documented as an unresolved defect.

## The gap as measured (scratch data, Phase 2 template points, unchanged)

| Body | Gap mm | Spine length mm | Gap ÷ spine | Transverse insertion mm |
|---|---|---|---|---|
| ref | 73.6 | 177.2 | 0.415 | 91.9 |
| male | 71.6 | 172.9 | 0.414 | 90.0 |
| female | 63.9 | 155.6 | 0.411 | 81.9 |
| varied | 69.3 | 168.0 | 0.413 | 87.7 |

"Gap" is the distance from the medial end of the transverse insertion (the authored point 140 mm lateral on the reference body) to the ascending insertion (the tubercle at the spine's root).

## 1. What the source explicitly supports

Gray's *Anatomy* (1918), Trapezius:
- The middle fibres insert "into the medial margin of the acromion, and into the superior lip of the posterior border of the spine of the scapula".
- The inferior fibres "end in an aponeurosis, which glides over the smooth triangular surface on the medial end of the spine, to be inserted into a tubercle at the apex of this smooth triangular surface".

Taken literally, this gives three things:
1. The transverse insertion runs along the superior lip of the spine.
2. A smooth triangular surface exists at the medial end, and the ascending aponeurosis glides over it without attaching.
3. The ascending insertion is a tubercle at that triangle's apex.

The source does **not** give:
- where the superior-lip insertion stops medially;
- the width of the smooth triangle;
- any value as a length or as a fraction of the spine.

## 2. What is inferred from anatomy (not stated by the source)

- That the superior-lip insertion continues medially until it meets the smooth triangle. This is the natural reading, because Gray's names no other boundary. It is an inference, not a quotation.
- That the triangle is narrow compared with the spine. This is general anatomical knowledge; no source in the project's reference set states it as a number.
- That the template's current medial end (about 59 % of the way from the acromion to the root) is short of the anatomical end. This follows from the two points above, and is therefore also an inference.

## 3. What would be an engineering choice

Any of these would be an authored value and must be labelled as such:
- The extent of the extension. The thirteenth pass's 70 % of the gap (which left 19–22 mm for the triangle) was authored. No source supports that number.
- How the extent is parametrised. The options are:
  - a fixed length in mm;
  - a fraction of the gap;
  - a fraction of the spine length;
  - a distance from the tubercle.
- How many points are added to the transverse insertion, and whether the new chord is projected onto the bone surface. The thirteenth-pass chord lay 0.77–0.88 mm inside the scapula, so a projection rule would also be an engineering choice.
- Whether the builder, rather than the attachment data, should bridge the gap (for example, a free aponeurotic edge). That choice changes geometry construction, not anatomy data.

## 4. How the extent varies across body types

- On all four bodies, the gap is a near-constant 41.1–41.5 % of the spine length. It scales with the scapula rather than varying independently, so it comes from how the template places the points, not from one body's shape.
- Any rule that is fixed in mm would therefore leave a different fraction of the spine uncovered on each body:
  - on female, 20 mm is 12.9 % of the spine;
  - on ref, 20 mm is 11.3 %.
- A rule expressed as a fraction of the spine (or of the gap) keeps the bodies consistent, but its value would still be authored.
- No source in the reference set describes how the smooth triangle's width changes with body size or sex. Treating it as proportional is an assumption.

## Evidence so far (thirteenth pass, scratch only)

The 70 % extension was not consistently better. With the single-chart builder it roughly doubled settled self-intersections on ref and varied (493→920 and 387→913), while it improved male (604→556) and female (901→217). Volume, bone and overlap were not measured for it.

## What a future proposal would need before any data change

1. A source that gives the extent, or the triangle's width. Failing that, an explicit decision from you that an authored extent is acceptable, with its parametrisation.
2. The full 20-run matrix (4 bodies × seeds 0–4) comparing it with the experimental baseline on these measures:
   - bone;
   - folds;
   - section crossings;
   - overlap;
   - volume;
   - attachment accuracy;
   - self-intersections.
3. No regression on any of those measures, on any body.

None of this is authorised now. Under §2 of the decisions, no attachment change has been made.
