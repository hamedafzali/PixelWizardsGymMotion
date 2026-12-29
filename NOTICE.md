# Third-party data and assets

PixelWizards Gym Motion is licensed under the PolyForm Noncommercial License 1.0.0 (see LICENSE). It also ships data derived from the sources below. Every source the anatomy uses is registered with its licence and permitted use in `src/anatomy/reference/sources.ts`. The tests check that every shipped source is listed here.

## Data

- **ansur2**: ANSUR II, the 2012 Anthropometric Survey of U.S. Army Personnel. Gordon CC, Blackwell CL, Bradtmiller B, et al., Technical Report NATICK/TR-15/007, 2014. The public data files are a U.S. Government work in the public domain, distributed by the Open Design Lab, Penn State (https://www.openlab.psu.edu/ansur2/). We ship derived statistics: per-sex means, standard deviations and correlations (`src/anatomy/reference/populations/ansur2.data.ts`). The survey's records are not redistributed.
- **miller2024**: mean unilateral volumes of the hip and thigh muscles of the male sprinters (n = 31), and that cohort's mean stature, from Miller R, Balshaw TG, Massey GJ, Maeo S, Lanza MB, Haug B, Johnston M, Allen SJ, Folland JP, "Sex differences in muscle morphology between male and female sprinters", J Appl Physiol 2024, doi:10.1152/japplphysiol.00009.2023 (PMC11365543), licensed under Creative Commons Attribution 4.0 (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Published by the American Physiological Society. The current version ships no number from it. Earlier commits in this repository's history hold numbers from its Tables 1 and 2; there, psoas and iliacus share its iliopsoas volume by Ward 2009's mass ratio, and the adductor longus and brevis volumes are our estimates scaled from its adductor magnus. Changes were made: values were converted and combined as described.
- **ward2009**: normalised fibre length and pennation of the hip and thigh muscles, and mass ratios, from Ward SR, Eng CM, Smallwood LH, Lieber RL, "Are current measurements of lower extremity muscle architecture accurate?", Clin Orthop Relat Res 2009;467(4):1074–1082, doi:10.1007/s11999-008-0594-8, Table 3. The current version ships no number from it; earlier commits do. Facts cited; no text or table is reproduced.
- **opensim-arm26**: maximum isometric force, optimal fibre length and pennation of the biceps, brachialis and triceps, read from the OpenSim Arm26 model (arm26.osim, opensim-org/opensim-models, commit d9b05d4), CC BY 3.0, adapted from Holzbaur KRS, Murray WM, Delp SL, Ann Biomed Eng 2005;33(6):829–840. The current version ships no number from it; earlier commits hold these numbers. The model file was never included.
- **opensim-rajagopal2016**: the full-body musculoskeletal model by Rajagopal A, Dembia CL, DeMers MS, Delp DD, Hicks JL, Delp SL, "Full-body musculoskeletal model for muscle-driven simulation of human gait", IEEE Trans Biomed Eng 2016;63(10):2068–2079, doi:10.1109/TBME.2016.2586891 (https://simtk.org/projects/full_body). The current version ships no number from it. Earlier commits in this repository's history hold the maximum isometric force, optimal fibre length and pennation of 28 hip and thigh muscle parts, read from the copy in opensim-org/opensim-models (commit d9b05d4). The model file was never included. Its licence:

  > Copyright (c) 2015, Stanford University
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
  > SOFTWARE.

## Assets

- **makehuman-hm08**: the MakeHuman 1.3.0 base mesh hm08, by the MakeHuman Community, released under CC0 1.0 (https://github.com/makehumancommunity/makehuman). We use only its topology, as a template, fitted to our own anatomy. The skin in `assets/bodies/` is that fitted template; the other layers there are generated from our own anatomy. CC0 doesn't require credit, but we give it.

## Used for validation only, never redistributed

BodyParts3D (CC BY-SA 2.1 JP), Z-Anatomy (CC BY-SA 4.0), the Visible Human Project (NLM agreement), Complete Anatomy and Visible Body (proprietary) are used only for local comparison, or for a person to look at. Nothing from them is in this repository.
