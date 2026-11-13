# Third-party data and assets

PixelWizards Gym Motion is licensed under the PolyForm Noncommercial License 1.0.0 (see LICENSE). It also ships data derived from the sources below. Every source the anatomy uses is registered with its licence and permitted use in `src/anatomy/reference/sources.ts`. The tests check that every shipped source is listed here.

## Data

- **ansur2**: ANSUR II, the 2012 Anthropometric Survey of U.S. Army Personnel. Gordon CC, Blackwell CL, Bradtmiller B, et al., Technical Report NATICK/TR-15/007, 2014. The public data files are a U.S. Government work in the public domain, distributed by the Open Design Lab, Penn State (https://www.openlab.psu.edu/ansur2/). We ship derived statistics: per-sex means, standard deviations and correlations (`src/anatomy/reference/populations/ansur2.data.ts`). The survey's records are not redistributed.
- **opensim-rajagopal2016**: maximum isometric force, optimal fibre length and pennation of the hip and thigh muscles, read from the model file Rajagopal2016.osim (opensim-org/opensim-models, commit d9b05d4). Rajagopal A, Dembia CL, DeMers MS, Delp DD, Hicks JL, Delp SL, IEEE Trans Biomed Eng 2016;63(10):2068–2079, doi:10.1109/TBME.2016.2586891. SimTK labels the model's downloads "MIT Use Agreement"; the agreement's text has not yet been read, and neither the opensim-models repository nor the model file states a licence. These numbers (`src/anatomy/reference/muscles/build.ts`) are therefore release-blocked: no published release ships them until the agreement is confirmed to permit redistributing derived numbers and its attribution terms are met. The model file is never shipped.
- **opensim-arm26**: maximum isometric force, optimal fibre length and pennation of the biceps, brachialis and triceps, read from the OpenSim Arm26 model (arm26.osim, opensim-org/opensim-models, commit d9b05d4), CC BY 3.0, adapted from Holzbaur KRS, Murray WM, Delp SL, Ann Biomed Eng 2005;33(6):829–840. We ship only these numbers, not the model file.

## Assets

- **makehuman-hm08**: the MakeHuman 1.3.0 base mesh hm08, by the MakeHuman Community, released under CC0 1.0 (https://github.com/makehumancommunity/makehuman). We use only its topology, as a template, fitted to our own anatomy. CC0 doesn't require credit, but we give it.

## Used for validation only, never redistributed

BodyParts3D (CC BY-SA 2.1 JP), Z-Anatomy (CC BY-SA 4.0), the Visible Human Project (NLM agreement), Complete Anatomy and Visible Body (proprietary) are used only for local comparison, or for a person to look at. Nothing from them is in this repository.
