import * as THREE from "three";
import type { BoneFrame } from "../frames.js";
import type { Body } from "../body.js";
import { MUSCLES, type Highlight } from "../muscles.js";
import { dualQuaternionSkinning, type Figure, type FigureMaker } from "../three/figure.js";
import { BODY_LAYERS, type BodyLayer, type BodyLayerMesh, type LayeredBody } from "./body.js";
import { groundOf } from "./exercises.js";
import { rester } from "./floor.js";
import { twistFrames, type Rest } from "./frames.js";
import { fitted, sameSize } from "./shape.js";
import { colours, DEFAULT_STYLE, styled, STYLES, type BodyStyleName } from "./styles.js";

// The layered body as the viewer's figure: bones, muscles, fat and dressed skin
// on one set of bones.

/** What to show of a layered body. Layers and opacity are read every frame, so change them as you like; style and beard when an exercise is shown. */
export interface LayeredLook {
  /** Which layers are drawn, once they are fetched (`body.load`). Default just the skin. */
  bones?: boolean;
  muscles?: boolean;
  fat?: boolean;
  skin?: boolean;
  /** The skin's opacity, 0 to 1. Default 1. */
  opacity?: number;
  /** Face, skin, hair and eyes. Default "middleeastern". */
  style?: BodyStyleName;
  /** Default the style's own. */
  beard?: boolean;
  /** Light up the worked muscles on the skin and clothes too, not only on the muscles. Default true. Applies when an exercise is shown. */
  worked?: boolean;
}

/** Colour of a layer where nothing else says. */
export const LAYER_COLOURS: Record<BodyLayer, number> = { bones: 0xe8dcc4, muscles: 0x9c3f35, fat: 0xe9c46a, skin: 0xd0a07c };
/** A muscle's colour by highlight level, and tendon. */
const LIT = [LAYER_COLOURS.muscles, 0xc8b23a, 0xcdf542];
const TENDON = 0xd8d2c4;
/** What skin and clothes turn to over a helping and a main muscle, and how far (TUNED by eye). */
const SHOWS: [colour: number, amount: number][] = [
  [0x86a23a, 0.75],
  [0xcdf542, 0.85],
];

/** How much each point of the skin lies over muscles worked at `level`, 0 → 1, fading out over the edge. */
function over(mesh: BodyLayerMesh, highlight: Highlight, level: number): Float32Array {
  const on = Float32Array.from(mesh.group!, (g) => (highlight[MUSCLES[g]] === level ? 1 : 0));
  if (!on.includes(1)) return on;
  const { index } = mesh;
  for (let pass = 0; pass < 2; pass++) {
    const sum = on.slice();
    const n = new Float32Array(on.length).fill(1);
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      const all = on[a] + on[b] + on[c];
      for (const v of [a, b, c]) {
        sum[v] += (all - on[v]) / 2;
        n[v]++;
      }
    }
    // Not onto the face, hands and hair, which lie over none.
    for (let v = 0; v < on.length; v++) on[v] = mesh.group![v] === 255 ? 0 : sum[v] / n[v];
  }
  return on;
}

// ── Frames to dual quaternions ─────────────────────────────────────────────

const basis = (f: BoneFrame, m: THREE.Matrix4) => m.set(f.x[0], f.y[0], f.z[0], f.o[0], f.x[1], f.y[1], f.z[1], f.o[1], f.x[2], f.y[2], f.z[2], f.o[2], 0, 0, 0, 1);

/** The bind frames' inverses, as `moves` takes them. */
export const inverses = (bind: BoneFrame[]): THREE.Matrix4[] => bind.map((f) => basis(f, new THREE.Matrix4()).invert());

/** Each frame's neighbour towards the chest, in the order to visit them. */
const PARENT = [
  [17, 0], [18, 0], [1, 0], [2, 1], [16, 0], [15, 16], [23, 17], [24, 18], [25, 23], [26, 24], [3, 25], [4, 26], [5, 3], [6, 4],
  [19, 5], [20, 6], [21, 19], [22, 20], [7, 21], [8, 22], [9, 15], [10, 15], [11, 9], [12, 10], [13, 11], [14, 12], [27, 13], [28, 14],
];

const m0 = new THREE.Matrix4();
const q0 = new THREE.Quaternion();
const t0 = new THREE.Quaternion();

/**
 * The frames' moves from rest as dual quaternions, 16 numbers a frame (real, dual, spare). Each turns the short way from its
 * neighbour, settled here once for the body, so points that share frames never disagree about the way round.
 */
export function moves(F: BoneFrame[], inverse: THREE.Matrix4[], out: Float32Array): Float32Array {
  F.forEach((f, i) => {
    m0.multiplyMatrices(basis(f, m0), inverse[i]);
    q0.setFromRotationMatrix(m0);
    const e = m0.elements;
    t0.set(e[12] / 2, e[13] / 2, e[14] / 2, 0).multiply(q0);
    out.set([q0.x, q0.y, q0.z, q0.w, t0.x, t0.y, t0.z, t0.w, 0, 0, 0, 0, 0, 0, 0, 0], 16 * i);
  });
  for (const [c, p] of PARENT) {
    let d = 0;
    for (let k = 0; k < 4; k++) d += out[16 * c + k] * out[16 * p + k];
    if (d < 0) for (let k = 0; k < 8; k++) out[16 * c + k] *= -1;
  }
  return out;
}

// ── A layer's shape, kept from one exercise to the next ────────────────────

type PointsAndNormals = [THREE.BufferAttribute, THREE.BufferAttribute];

interface Shape {
  mesh: BodyLayerMesh;
  geometry: THREE.BufferGeometry;
  /** With the hands round a handle, and open. */
  shut: PointsAndNormals;
  open: PointsAndNormals | null;
}

function shapeOfLayer(l: BodyLayerMesh): Shape {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(l.index, 1));
  const withNormals = (P: Float32Array): PointsAndNormals => {
    const position = new THREE.BufferAttribute(P, 3);
    geometry.setAttribute("position", position);
    geometry.deleteAttribute("normal");
    geometry.computeVertexNormals();
    return [position, geometry.getAttribute("normal") as THREE.BufferAttribute];
  };
  const open = l.open ? withNormals(l.open) : null;
  const shut = withNormals(l.position);
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(l.skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(l.skinWeight, 4));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(l.position.length), 3));
  geometry.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(l.position.length / 3), 1));
  return { mesh: l, geometry, shut, open };
}

function paint(name: BodyLayer, { mesh, geometry }: Shape, highlight: Highlight, style: BodyStyleName, female: boolean, worked: boolean): void {
  const colour = geometry.getAttribute("color") as THREE.BufferAttribute;
  const out = colour.array as Float32Array;
  const base = new THREE.Color(LAYER_COLOURS[name]);
  const lit = LIT.map((c) => new THREE.Color(c));
  const glow = geometry.getAttribute("glow") as THREE.BufferAttribute;
  const levelOf = (g: number) => highlight[MUSCLES[g]] ?? 0;
  if (mesh.tint) {
    const palette = colours(style, female);
    if (name !== "skin") palette[0] = base;
    const c = new THREE.Color();
    mesh.tint.forEach((t, v) => palette[t].toArray(out, 3 * v));
    glow.array.fill(0);
    if (worked && mesh.group)
      SHOWS.forEach(([colour, amount], i) => {
        const to = new THREE.Color(colour);
        over(mesh, highlight, i + 1).forEach((x, v) => {
          if (!x) return;
          c.fromArray(out, 3 * v).lerp(to, x * amount).toArray(out, 3 * v);
          glow.array[v] += (x * (i + 1)) / 2;
        });
      });
  } else if (mesh.group) {
    const tendon = new THREE.Color(TENDON);
    mesh.group.forEach((g, v) => {
      const level = levelOf(g);
      (g >= 100 && g < 255 ? tendon : lit[level]).toArray(out, 3 * v);
      glow.array[v] = level / 2;
    });
  } else for (let v = 0; v < out.length; v += 3) base.toArray(out, v);
  colour.needsUpdate = glow.needsUpdate = true;
}

/** Dual quaternion skinning, and worked muscles that brighten with the effort. */
function skinAndGlow(shader: THREE.WebGLProgramParametersWithUniforms, pulse: { value: number }): void {
  dualQuaternionSkinning(shader);
  shader.uniforms.uPulse = pulse;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float glow;\nvarying float vGlow;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vGlow;\nuniform float uPulse;")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * 0.3 * uPulse;");
}

/** A shown layer of one figure. */
class Part {
  readonly mesh: THREE.SkinnedMesh;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly depth: THREE.MeshDepthMaterial;
  private readonly inverse: THREE.Matrix4[];
  private readonly rest: Rest;
  private readonly pulse = { value: 0 };

  constructor(
    readonly name: BodyLayer,
    private readonly shape: Shape,
    group: THREE.Group,
    floor: number,
  ) {
    const { bind } = shape.mesh;
    const skin = name === "skin";
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: skin ? 0.62 : 0.5, side: skin ? THREE.DoubleSide : THREE.FrontSide });
    this.material.onBeforeCompile = (shader) => skinAndGlow(shader, this.pulse);
    this.material.customProgramCacheKey = () => "layered-dq";
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.depth.onBeforeCompile = dualQuaternionSkinning;
    this.depth.customProgramCacheKey = () => "layered-depth-dq";
    const bones = bind.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      group.add(b);
      return b;
    });
    // `pose` writes the dual quaternions where three keeps its bone matrices.
    const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
    skeleton.update = function () {
      if (this.boneTexture) this.boneTexture.needsUpdate = true;
    };
    this.mesh = new THREE.SkinnedMesh(shape.geometry, this.material);
    this.mesh.bind(skeleton, new THREE.Matrix4());
    this.mesh.customDepthMaterial = this.depth;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = name;
    group.add(this.mesh);
    this.inverse = inverses(bind);
    this.rest = { bind, floor, turns: [], eased: [], toes: [] };
  }

  /** Whether the hands hold something, which closes them. */
  close(holding: boolean): void {
    const { geometry, shut, open } = this.shape;
    if (!open) return;
    const [position, normal] = holding ? shut : open;
    if (geometry.getAttribute("position") === position) return;
    geometry.setAttribute("position", position);
    geometry.setAttribute("normal", normal);
  }

  fade(opacity: number): void {
    const m = this.material;
    const transparent = opacity < 1;
    if (m.transparent === transparent && m.opacity === opacity) return;
    m.transparent = transparent;
    m.opacity = opacity;
    m.depthWrite = !transparent;
    m.needsUpdate = true;
  }

  pose(sk: Parameters<typeof twistFrames>[0], held: [BoneFrame, BoneFrame], pulse: number): void {
    this.pulse.value = pulse;
    moves(twistFrames(sk, held, this.rest), this.inverse, this.mesh.skeleton.boneMatrices as Float32Array);
  }

  dispose(): void {
    this.material.dispose();
    this.depth.dispose();
    this.mesh.skeleton.dispose();
  }
}

// ── The figure ─────────────────────────────────────────────────────────────

export interface LayeredFigureMaker extends FigureMaker {
  readonly body: LayeredBody["body"];
  /** Lets go of the shapes kept for the next exercise. Call it when the body is no longer shown. */
  free(): void;
}

/**
 * Makes a layered body the figure: pass the result as `figure` to `GymViewer`, `GymScene` or `<GymMotion>`. A layer is built when it
 * is first shown, and its shape kept for the exercises after it. Asked for another size (`body` in a viewer or scene), it fits the body to that.
 */
export function layeredFigure(data: LayeredBody, look: LayeredLook = {}): LayeredFigureMaker {
  const female = data.name === "female";
  const kept: Partial<Record<BodyLayer, Shape>> = {};
  /** The body in the size last asked for. */
  let worn = data;
  let skinKey = "";
  const drop = (name: BodyLayer) => {
    kept[name]?.geometry.dispose();
    delete kept[name];
  };
  const shapeFor = (name: BodyLayer, l: BodyLayerMesh, style: BodyStyleName, beard: boolean): Shape => {
    if (name !== "skin") return (kept[name] ??= shapeOfLayer(l));
    const key = `${style} ${beard}`;
    if (skinKey !== key) drop("skin");
    skinKey = key;
    return (kept.skin ??= shapeOfLayer(styled(l, worn.place, style, female, beard)));
  };

  const make: FigureMaker = (highlight, who, spec): Figure => {
    if (!sameSize(who, worn.body)) {
      BODY_LAYERS.forEach(drop);
      worn = fitted(data, who);
    }
    const wears = worn;
    const style = look.style ?? DEFAULT_STYLE;
    if (!STYLES[style]) throw new Error(`layeredFigure: no style "${style}"; there are ${Object.keys(STYLES).join(", ")}.`);
    const beard = look.beard ?? STYLES[style].beard;
    const id = spec.id ?? "";
    const group = new THREE.Group();
    const down = rester(wears.layers.skin!, id);
    const parts: Partial<Record<BodyLayer, Part>> = {};
    const partFor = (name: BodyLayer): Part | undefined => {
      const l = wears.layers[name];
      if (parts[name] || !l) return parts[name];
      const shape = shapeFor(name, l, style, beard);
      paint(name, shape, highlight, style, female, look.worked ?? true);
      return (parts[name] = new Part(name, shape, group, groundOf(id)));
    };
    return {
      group,
      update(given, pulse, grips) {
        const { sk, held } = down(given, grips);
        const holding = !!(grips?.[0] || grips?.[1]);
        for (const name of BODY_LAYERS) {
          const shown = look[name] ?? name === "skin";
          const part = shown ? partFor(name) : parts[name];
          if (!part) continue;
          part.mesh.visible = shown;
          if (!shown) continue;
          part.close(holding);
          if (name === "skin") part.fade(look.opacity ?? 1);
          part.pose(sk, held, pulse);
        }
      },
      dispose() {
        for (const p of Object.values(parts)) p.dispose();
      },
    };
  };
  return Object.assign(make, {
    body: data.body,
    free: () => BODY_LAYERS.forEach(drop),
  });
}
