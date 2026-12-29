# pixelwizards-gym-motion

3D gym exercise animations from plain data. A body simulator with inverse
kinematics and muscle highlighting, and the gym machines to go with it: leg
press, lat pulldown, cable stations, chest press, pec deck, Smith machine,
cardio machines and more. It covers 114 exercises.

- **Core** (`pixelwizards-gym-motion`) has no dependencies. It turns an exercise into poses and a skeleton you can draw any way you like.
- **three.js** (`pixelwizards-gym-motion/three`) draws the body and the equipment, and adds a ready-made viewer.
- **React** (`pixelwizards-gym-motion/react`) wraps the viewer in a `<GymMotion>` component.
- **Layered body** (`pixelwizards-gym-motion/layered`) is the body itself, built from bones, muscles, fat and skin: pick who it is, how it looks and which layers show.

```sh
npm install pixelwizards-gym-motion three        # add react for the component
```

## Quick start

### React

```tsx
import { GymMotion } from "pixelwizards-gym-motion/react";

<GymMotion
  exercise={{ id: "e-legpress", name: "Leg press", primaryMuscle: "quads", secondaryMuscles: ["glutes"] }}
  style={{ aspectRatio: "16 / 10" }}
  onCue={(cue) => console.log(cue)}   // "Press", "Lower", …
/>
```

The component draws the canvas and nothing else. Wire your own controls to
`playing`, `speed` and `view` (`"front" | "angle" | "side"` or a yaw in
degrees).

### Plain three.js

```ts
import { GymViewer } from "pixelwizards-gym-motion/three";

const viewer = new GymViewer(document.querySelector("#stage")!, {
  exercise: { id: "custom-1", name: "Incline dumbbell fly", equipment: "dumbbell", primaryMuscle: "chest" },
});
viewer.setView("side");
viewer.toggle();       // pause / play
viewer.dispose();
```

The viewer downloads the body by itself (about 0.8 MB, once for all viewers).
Vite's dev server needs one setting for that, see [Files](#files).

To use your own renderer and loop, give a `GymScene` a figure, add its `root` to your scene and
call `step(dt)` once per frame:

```ts
import { GymScene, preloadBody } from "pixelwizards-gym-motion/three";
import { layeredFigure } from "pixelwizards-gym-motion/layered";

const gymScene = new GymScene({ spec, figure: layeredFigure(await preloadBody()) });
scene.add(gymScene.root);
```

Without a `figure`, a `GymScene` draws only the equipment.

### Core only

```ts
import { motionSpecFor, resolveMotion, sample, solve } from "pixelwizards-gym-motion";

const spec = motionSpecFor({ id: "e-pulldown", name: "Lat pulldown" });
const { motion, equipment } = resolveMotion(spec);
const frame = sample(motion, 1.4);   // { pose, cue, phaseName, working, effort, load, rep, ... }
const skeleton = solve(frame.pose);  // joint positions in metres, Y up, facing +Z
```

`sample` moves through the key poses on a spline, with a minimum-jerk speed
profile. On top of that it adds breathing and a slight sway: the figure
breathes as each phase says and never freezes in a hold. Pass
`{ alive: false }` as the fourth argument to get the bare keys.

`musclesFor(spec)` returns the muscles a movement works, as
`{ primary, secondary }`. The viewer uses it to highlight muscles when you
give it a spec without an exercise.

## The layered body

The body is bones, muscles, fat and skin (in a T-shirt and shorts), all moved
by the same skeleton. The muscles an exercise works light up, through the skin
and clothes too. There are three bodies, `"male"`, `"female"` and
`"reference"`. Viewers show the skin of `"reference"` unless you say otherwise.
To change that for every viewer, call `preloadBody({ name: "female" })` before
the first one. For more say, make the figure yourself:

```ts
import { GymViewer } from "pixelwizards-gym-motion/three";
import { layeredFigure, loadBody } from "pixelwizards-gym-motion/layered";

const body = await loadBody("male");              // fetches the skin
const look = { style: "mediterranean" };
const viewer = new GymViewer(document.querySelector("#stage")!, {
  exercise: { id: "e-pulldown", name: "Lat pulldown" },
  figure: layeredFigure(body, look),
  quality: "auto",
});

// Show the muscles over the bones instead.
await body.load(["bones", "muscles"]);
Object.assign(look, { bones: true, muscles: true, skin: false });
viewer.play();
```

In React, keep the figure in state so that it stays the same object:

```tsx
const [figure, setFigure] = useState<LayeredFigureMaker>();
useEffect(() => {
  loadBody("male").then((body) => setFigure(() => layeredFigure(body)));
}, []);
return figure && <GymMotion exercise={exercise} figure={figure} quality="auto" />;
```

- `look` picks the layers (`bones`, `muscles`, `fat`, `skin`) and the skin's `opacity`, and is read every frame. It also sets the `style` (face, skin, hair and eyes, see `STYLES`) and `beard`, and whether the `worked` muscles light up on the skin (default true); these apply from the next exercise shown.
- A body is fitted to whatever size the viewer or scene asks for (`body`, see [The body](#the-body)).
- `reshape(body, { height: 1.9, muscle: 1.1, fat: 0.4 })` returns the body in another shape. `SHAPE_FACTORS` lists the factors and their ranges. Make a new figure from it and pass it to `viewer.setContent({ figure })`.
- Call `figure.free()` when you stop using a figure.

### Files

Each layer is a file of 0.4 to 1.7 MB in the package's
`assets/bodies`, fetched only when asked for. Production builds with Vite 5
and webpack 5 find and copy the files by themselves. Vite's dev server needs
`optimizeDeps: { exclude: ["pixelwizards-gym-motion"] }`. With other tools, copy
`assets/bodies` to your site and pass its address:
`loadBody("male", { base: "/bodies/" })`, or `preloadBody({ base: "/bodies/" })`
for the body viewers show by default. In Node, pass a reader:
`loadBody("male", { read: (file) => readFile("bodies/" + file) })`.

## Exercises it does not know

`motionSpecFor` takes any `{ id, name, equipment?, primaryMuscle? }`:

- If the id is in `EXERCISE_IDS`, you get that exercise's motion.
- Otherwise it picks a movement from the name (for example "fly", "row" or "pulldown"), then from the primary muscle.
- Free-weight lifts are shown on their machine version when one exists. `spec.device` names the machine, for example "Smith machine".

## Data model

A `MotionSpec` is plain JSON:

- `pattern` and `params` give the movement;
- `equipment` is a list of `Part`s;
- `phases`, `positions`, `tempo` and `camera` are optional.

## Phases

Every motion plays as a list of phases. A phase moves the body along the
pattern's path to a position, or holds still, for a number of seconds:

```ts
const pausedSquat: MotionSpec = {
  pattern: "squat",
  positions: { parallel: 0.8 },
  phases: [
    { name: "sit", to: "parallel", time: 2, cue: "Sit back", breath: "in" },
    { name: "pause", time: 1, cue: "Stay tight", effort: 0.6 },
    { name: "stand", to: "start", time: 1, cue: "Drive up", effort: 1, ease: "explosive" },
  ],
};
```

- `to` is a number from 0 (start of the path) to 1 (far end), or a name: `start`, `mid`, `end`, `rest` (where the load sits), `peak` (the far side from it), plus any you add in `positions`. Leave it out to hold.
- `time` is in seconds. `cue` carries over from the previous phase when left out.
- `effort` (0 → 1, default 0) drives `Frame.working` and the highlight glow.
- `breath` is `"in"`, `"out"` or `"hold"`. By default a rep breathes out on effort, in otherwise, and holds in a pause. A loop breathes freely.
- `ease` is `"linear"` (follow the keys as written), `"smooth"` or `"explosive"`.
- `keys` gives a phase its own poses, for a part that leaves the path.

In a loop, positions only move forwards: going back to 0 finishes the lap.
`checkPhases(motion)` lists any mistakes, and `resolveMotion` throws on them.

Patterns use the standard four phases (`go`, `hold`, `return`, `rest`), so
`spec.tempo` still retimes them. The burpee and thruster have their own parts.
Motions in the old format (`tempo`, two `cues`, `effort: "first" | "second" | "both"`, `period`)
still play, converted to those four phases.

Each `Frame` reports `phaseIndex`, `phaseName`, `phase` (0 → 1 through it),
`effort`, `pulse` and `rep` (completed reps). `working` is false during a
hold unless the hold has effort of its own.

A walk (the farmer's carry) steps on the spot while the floor passes back under
its planted feet: `motion.travel` is the distance covered per cycle, and
`Frame.travelled` the total so far. Use it to move the body or scroll the
floor; `GymViewer` scrolls its floor.

Parts follow body anchors, such as hands, feet or the pelvis, so a lever arm or
a cable always meets the hand. A weight stack rises with `Frame.load`, which
goes from 0 to 1 as the weight is lifted, eased by a spring.

Besides the basic parts (levers, cables, sleds, racks, bars), these kinds model
whole machines:

- `crossover` — a two-tower cable crossover with bridge beams and a pull-up bar.
  A low or wide cable `from` gets an adjustable post rail with a pop-pin
  carriage; a high, central one keeps the lat-tower gooseneck.
- `station` — a dedicated machine by `type`: `tbar`, `hack`, `calf`,
  `seatedCalf`, `kickback`, `legCurl`, `hyper`, `hipThrust`, `rotary`,
  `captain` or `rowBench`. Their moving parts (carriages, yokes, plates) follow
  the body.
- `padStand` — a pad on an adjustable post (preacher and chest-supported pads).
- `benchBox` — a padded box bench.
- Cardio (`treadmill`, `bike`, `elliptical`, `stairs`) drives cranks, pedal arms
  and stepper pedals from the feet.

## Contacts

Every part marks where a body surface belongs on it: a grip in a hand, a pad
on a shin, a saddle under the seat, a deck under the soles. `GymScene.contacts()`
measures each mark against the body this frame and reports the gap (positive
apart, negative pressed in) and whether it holds. The tests sweep every
exercise over a full cycle, so a hand that misses its handle or a pad that
sinks into a limb fails the build instead of shipping.

```ts
for (const c of scene.contacts()) if (!c.ok) console.warn(c.part, c.limb, c.gap);
```

Parts that follow the body rest on it. A pad, lever roller or kettlebell's
`offset` gives the side it sits on; `settle()` then slides it along that
direction until it just touches the limb, so it meets the skin at any body
size or pose. Grips go straight to the hand. Custom parts can declare their
own marks with `touch(object, limbs, { a, b, r })` or a box
(`{ box: halfExtents }`), and `measureContacts` / `limbCapsule` give the raw
numbers. The rig also keeps the knees above the floor (`KNEE_FLOOR`).

## The body

The solver poses a `Body`: segment lengths plus its height. `bodyOf()` is
the 1.78 m reference figure that exercises are written for (`BODY`).
`bodyOf({ height, arms, legs, shoulders, hips, segments })` makes any other.
Every length scales with height, and the ratios lengthen or shorten parts
from there.

```ts
const tall = bodyOf({ height: 1.92, arms: 1.04 });
const skeleton = solve(frame.pose, tall);
```

Joints form one tree from the pelvis (`JOINTS`). Each has its range of
motion, and the solver never folds a hinge (elbow, knee) past its limit.
`siteOf(skeleton, "shinL")` and `sitesOf` give named places on the skin,
for example the soles, shins, calves, knees, the seat and the back. Each
comes with the direction out of the body there, so a device can meet any
body.

Pass a body to the viewer or a scene to show it. The figure is fitted
to its lengths: long legs, broad shoulders or narrow hips, not a uniformly
stretched figure. Devices are set up for it, and the motion is fitted to it:
scaled about where it bears its weight, then each key adjusted so the hips
ride on its own legs, the hands keep their hold on a bar or the floor, and
the arms keep their bend.

```ts
const viewer = new GymViewer(stage, { exercise, body: bodyOf({ height: 1.62 }) });
viewer.setContent({ exercise: next }); // keeps the body; pass `body` to change it
```

## Devices

A machine can lead the body instead of following it. A `Device` is data:
- the surfaces a body rests on (seat, back pad, thigh hold-down), each
  against a site;
- its handles;
- a lever that turns about a pivot, with its pad pressing on sites.

`fitDevice` sets the machine up for a body, as a gym user does. Adjustable
pads move to meet the body, the knees line up with the lever's pivot, and the
lever pad finds its place on the shin. `deviceMotion` then sweeps the lever
through the task and solves the body at each step, so the body's sites stay
on the machine whatever its size.

```ts
const short = bodyOf({ height: 1.55 });
const rep = deviceMotion(DEVICES.legExtension, short); // a Motion, with rep.fit
const parts = deviceParts(rep.fit); // seat, back pad where it was set, a rigid lever
const pose = poseIn(rep.fit, 60); // the body with the lever at 60°
```

The leg extension and seated leg curl in the catalog are driven this way
(`pattern: "machine"`).

## Accessibility and performance

- The canvas has `role="img"` and a descriptive label.
- Users who prefer reduced motion get a paused frame at the working end of the rep.
- Horizontal drags orbit the camera; vertical drags still scroll the page.
- The viewer renders only while it is on screen and something is moving.
- The body is downloaded once per page (about 0.8 MB for the skin; other layers only when shown). The viewer shows the empty studio until it is here, and `viewer.ready` resolves when the figure is on screen, or rejects if the download fails. Call `preloadBody()` from `pixelwizards-gym-motion/three` early, for example on app start, to have it ready before the first viewer.
- `quality: "auto"` draws a little less while frames are slow.

## Demo

```sh
npm run demo        # builds, then opens the layered body on the gym machines
```

While it runs, `/demo/index.html` shows the four layers side by side.

## Website

The site at [motion.trainova.eu.cc](https://motion.trainova.eu.cc) lives in
`site/` and is built with Astro against the package in this repo.

```sh
cd site && npm install && npm run dev
npm run posters -- legpress   # re-render an exercise's still after changing it
```

## License

Free for personal and other noncommercial use, under the [PolyForm Noncommercial License 1.0.0](LICENSE). Commercial use is not allowed without permission; to ask for it, open an [issue](https://github.com/hamedafzali/PixelWizardsGymMotion/issues). Data and assets from others keep their own licences, listed in [NOTICE.md](NOTICE.md).
