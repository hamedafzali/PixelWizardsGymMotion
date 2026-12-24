# The layered body

One body built from bones, muscles, fat and skin (dressed in a T-shirt and shorts), shown layer by layer and working on the gym machines.

```bash
npm run build                      # the library, into dist/
node demo/build.mjs reference      # each body, into demo/data/ (about 20 MB each, not kept in git)
node demo/build.mjs male
node demo/build.mjs female
node scripts/serve.mjs             # then open /demo/index.html
```

- `index.html`: the four layers side by side or stacked, and an Exercises tab. `exercise.html` is that tab on its own.
- **Body shape** sets height, shoulders, hips, arm and leg length, muscle and body fat (`factors.mjs`). Every layer changes together, and the machines are set up for the new body.
- **Style** is a ready-made face, skin, hair and eye colour (`styles.mjs`). Each is one typical face, made by eye, not a measure of a people.
- `node demo/check.mjs <body> <samples> [exercise ids]` runs the exercises without a browser and reports the floor, stretched skin and empty hands. `SHAPE='{"height":1.6,"fat":1}'` in front checks another shape.

Known limits: on some floor exercises (crunch, dead bug, hollow hold, plank, burpee) the body sinks 2–7 cm into the floor. With the shape sliders at their ends that grows to about 9 cm, and the hands can miss the weight in the goblet squat, dumbbell hip extension and trap-bar deadlift. There is one haircut for each sex. Speed on phones has not been measured.
