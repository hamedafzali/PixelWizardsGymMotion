# The layered body

One body built from bones, muscles, fat and skin (dressed in a T-shirt and shorts), shown layer by layer and working on the gym machines.

```bash
npm run demo                       # builds and opens exercise.html
```

The pages use the package's own `layered` entry point (`src/layered/`), the figure every viewer shows. The bodies come ready-built in `assets/bodies/`. To build them again after changing the anatomy:

```bash
node demo/build.mjs reference      # writes assets/bodies/reference.*.bin
node demo/build.mjs male
node demo/build.mjs female
```

- `index.html`: the four layers side by side or stacked, and an Exercises tab. `exercise.html` is that tab on its own.
- **Body shape** sets height, shoulders, hips, arm and leg length, muscle and body fat (`src/layered/shape.ts`). Every layer changes together, and the machines are set up for the new body.
- **Worked muscles** lights up the muscles an exercise works, through the skin and clothes too. `demo/worked.mjs` marks each point of the skin with the muscle beneath it; the build runs it last.
- **Style** is a ready-made face, skin, hair and eye colour (`src/layered/styles.ts`). Each is one typical face, made by eye, not a measure of a people.
- `node demo/check.mjs <body> <samples> [exercise ids]` runs the exercises without a browser and reports the floor, stretched skin and empty hands. `SHAPE='{"height":1.6,"fat":1}'` in front checks another shape.

Each layer is a small file of its own (0.4 to 1.7 MB, `src/layered/pack.ts`), fetched when it is first shown. `exercise.html` starts with the skin alone. While frames are slow it draws a little less: first a softer picture, then no soft shading in the corners, then smaller shadows.

On a simulated phone (4× slower processor, 20 Mbit/s) the exercise page is ready in about 2.4 s after 1.4 MB. That test drew with a desktop graphics chip, so it says nothing about how smoothly a real phone plays.

Known limits: on the floor exercises the body stays within 5 mm of the floor, except for a moment in the burpee (7 mm). With the shape sliders at their ends that was not measured again, and the hands can miss the weight in the goblet squat, dumbbell hip extension and trap-bar deadlift. There is one haircut for each sex.
