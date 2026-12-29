// pixelwizards-gym-motion/layered — a body built from bones, muscles, fat and
// skin (in a T-shirt and shorts), as a figure for the three.js viewer.

export { BODY_LAYERS, BODY_NAMES, loadBody, type BodyLayer, type BodyLayerMesh, type LayeredBody, type LayeredBodyName, type LoadBodyOptions } from "./body.js";
export { layeredFigure, type LayeredFigureMaker, type LayeredLook } from "./figure.js";
export { bodyReady, preloadBody, type PreloadOptions } from "./preload.js";
export type { HeadPlace, LayerMesh } from "./pack.js";
export { fitted, reshape, SHAPE_FACTORS, shapeOf, type BodyShape, type ShapeFactor } from "./shape.js";
export { DEFAULT_STYLE, STYLES, type BodyStyle, type BodyStyleName, type FaceShape } from "./styles.js";
