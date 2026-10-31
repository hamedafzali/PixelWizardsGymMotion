# Changelog

## 0.1.0 — unreleased

First release.

- Core (no dependencies): 114 exercise motions as plain data, 30+ movement patterns, two-bone IK rig, timeline with cues and lift progress (`Frame.load`), muscle highlight map, damped `Spring`.
- Motion phases: a rep or loop as named parts, each with a target position (number or name), time, cue, effort, breath, ease and optional own keys. `checkPhases`, `phasesOf`, `withTempo`, `peakTime`. The old tempo/cues/effort format still plays.
- The body mesh builds in a Web Worker (`preloadBody`, `bodyReady`, `GymViewer.ready`), so the page no longer freezes for about 2 s while it loads. `GymViewer.scene` is undefined until then.
- `pixelwizards-gym-motion/three`: sculpted figure with muscle highlighting; gym equipment built from data — selectorised weight stacks that rise with each rep, cable towers with pulleys, lever machines mounted to their frames, a leg-press sled, racks, Smith machine, cardio machines; `GymScene` (no renderer needed) and `GymViewer` (renderer, lights, drag-to-orbit, views, reduced motion, renders only when visible and moving).
- Machine detail pass: cable towers have post rails with pop-pin carriages and swivel pulleys, and stacks have side shrouds; a full cable crossover; dedicated stations for the T-bar row, hack squat, standing and seated calf raise, glute kickback, lying leg curl, hyperextension, hip thrust, rotary torso, captain's chair and cable row bench; padded stands and box benches in place of plain boxes; rebuilt treadmill, bike, elliptical and stair climber whose cranks and pedals follow the feet.
- Contacts: parts mark where the body meets them, and `GymScene.contacts()`, `measureContacts`, `limbCapsule`, `touch`, `touchEach` and `settle` measure and enforce them. A test sweeps every exercise over a cycle. Followers (pads, lever rollers, kettlebells) now rest on the limb they press: `offset` gives the side and contact sets the distance. Cable single handles held in both hands are a V-handle. Fixed gaps the sweep found: cable grips out of the hands, lying leg curl handles, kickback forearm pads, cable row and bike seat heights, captain's chair back pad, chest-supported pads, bench dip and split squat benches, the floor glute bridge, the hyperextension pad, and the triceps machine (now two arm pads). The knee never goes through the floor (`KNEE_FLOOR`).
- `pixelwizards-gym-motion/react`: `<GymMotion>` component.
- Naturalness audit: `auditMotion` measures a motion over one cycle for reach misses, joints past their range (`jointAngles`, `RANGES`), the centre of mass outside the support (`centreOfMass`, de Leva segment masses), planted feet and hands that slide, the floor, limbs in the trunk and jolts. `npm run audit` reports every exercise; a test holds each to its recorded baseline. `npm run snapshots` renders stills of every exercise, side by side with an earlier run.
- Lighting: Khronos PBR Neutral tone mapping where three.js has it (r162+), keeping skin hues; a fill light; a higher key, so shadows pool under the body; brighter ambient and reflections. The camera fits the framing box rather than its bounding sphere, and shows at most 0.45 m of equipment past the body, so racks and towers no longer shrink it. `Framing` has a `box`.
- The mountain climber's knee no longer flips behind the foot as it passes under the hip.
- Smoother motion (jolts flagged by the audit: 43 exercises → 4):
  - Soft IK: a limb eases into its last 0.8% of reach instead of snapping straight.
  - The elbow's swing clear of the trunk is continuous, so it no longer hops.
  - Phases hand over at matching speeds.
  - A hand, foot or toe at the same spot in neighbouring keys stays planted and arrives and leaves at rest, rather than the spline overshooting through the floor.
  - Keys without their own spine or toes blend with the rig's natural choice for the pose between them, instead of with a fixed value.
- The rig lifts a toe that would go through the floor about its ankle (`naturalSpine` is now exported).
- Standing poses keep the knees nearly straight (about 10° instead of 30°).
- Fixed poses:
  - The burpee squats with the hips back and keeps the feet planted.
  - The push-up and mountain climber hands stay put.
  - The floor glute bridge sets the feet flat and well in front of the hips, with the chin tucked.
  - The leg curl, leg extension and hip adductor/abductor seats are raised. The adductor and abductor machines have footrests.
- Skeleton v2, a body defined once:
  - `bodyOf` builds a body from its height, with arm, leg, shoulder and hip ratios and any segment set outright. `solve(pose, body)`, `auditMotion(motion, equipment, { body })` and the rig's helpers take any body, and nothing in the solver is tied to the reference figure.
  - `JOINTS` is the joint hierarchy with each joint's range; `RANGES` and the spine and neck ranges come from it.
  - The solver never folds an elbow or knee past its limit. The hack squat, calf raise, ab crunch machine, shoulder presses (and the Arnold's turn) and thruster rack were moved to stay within it.
  - `siteOf` and `sitesOf` give named places on the skin, each with its outward direction, for devices to meet.
- Devices, where the machine leads and the body follows:
  - A `Device` is data: surfaces the body rests on, handles, and a lever turning about a pivot with its pad on body sites.
  - `fitDevice` sets one up for a body: adjustable pads move to meet it, the knees line up with the pivot, and the lever pad finds its place on the shin.
  - `deviceMotion` solves the body at each lever angle, `poseIn` at any one, and `deviceParts` gives what to draw.
  - The leg extension and seated leg curl are now `DEVICES` (`pattern: "machine"`). Each works the knee through a full range on bodies from 1.55 m to 1.95 m.
  - A lever part can rest its roller on sites (`on`), on a rigid arm (`length`).
  - The lying leg curl, hip adductor and hip abductor are `DEVICES` too. A lever can be two arms mirrored across the body (`mirror`), turning about any axis, with long pads the limb slides along (`slide`): the hip machines swing each thigh about 25° on bodies from 1.55 m to 1.95 m, the pelvis centred and the toes turning with the arms.
  - The chest press and seated shoulder press are `DEVICES`. A lever can carry handles (`hands`) that turn with it, and the seat rises or drops so the shoulders sit where the device asks (`shoulders`). The rep ends where the arms straighten, so a short body is not overstretched and a tall one presses to full reach. The seat is drawn where it is set.
  - The lat pulldown and close-grip pulldown are `DEVICES`. A lever's handles can slide along a straight `track`, as a cable's handle does, its path scaled about the hips for each body. Each body takes the handle overhead where its arms straighten and pulls it to the top of the chest; the close grip comes down in front of the face rather than through it.
- A more human head and body:
  - The head is sculpted over its skull: forehead, temples, brow ridge, cheekbones, a jaw that tapers to the chin, eyes with lids, a crease and an iris, a nose with nostrils, lips with a mouth line, and ears.
  - Hair follows a hairline across the forehead, down the sideburns, over the ears and square at the nape. Stubble shades the jaw and upper lip, and a flush warms the cheeks, nose and ears.
  - The eye's white no longer bleeds onto the lids.
  - The back has a groove down the spine and flatter traps, and muscle fills in under the skull.
  - The thigh's muscles meet the knee, so the knee no longer bulges.
  - `scripts/portraits.mjs` renders the head, face, torso, legs and whole body from several sides, side by side with an earlier run.
