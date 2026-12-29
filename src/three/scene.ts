import * as THREE from "three";
import type { Body } from "../body.js";
import { resolveMotion } from "../catalog.js";
import type { Highlight } from "../muscles.js";
import { BODY, solve, type Skeleton } from "../rig.js";
import { Spring, type SpringSpec } from "../spring.js";
import { peakTime, sample, type Frame } from "../timeline.js";
import type { Motion, MotionSpec, Part } from "../types.js";
import { measureContacts, type ContactGap, type ContactMark } from "./contact.js";
import { buildPart, type Built } from "./equipment.js";
import type { Figure, FigureMaker, Grips } from "./figure.js";

// One exercise as a three.js group: the figure, its equipment, and a clock.
// It needs no renderer, so it can be stepped and inspected anywhere (tests,
// offline rendering, your own render loop).

export interface GymSceneOptions {
  spec: MotionSpec;
  /** Who does it (see `bodyOf`). Devices, motion and figure are fitted to them. Default the figure's own body if it has one, else the reference figure. */
  body?: Body;
  /** Muscles to colour on the figure. */
  highlight?: Highlight;
  /** How weight stacks follow the rep. A little underdamped so they settle. */
  loadSpring?: SpringSpec;
  /** Makes the figure: `layeredFigure(await loadBody("reference"))`, say. Without one the scene moves and draws only the equipment. */
  figure?: FigureMaker;
}

export interface Framing {
  centre: THREE.Vector3;
  /** Radius of a sphere holding every key pose, in metres. */
  radius: number;
  /** The box the sphere holds, for a tighter fit. */
  box: THREE.Box3;
}

const LOAD_SPRING: SpringSpec = { freq: 3.2, damping: 0.72 };

/** Centre, radius and box that contain every key pose, for framing a camera. */
export function framingOf(m: Motion, body: Body = BODY): Framing {
  const box = new THREE.Box3();
  const p = new THREE.Vector3();
  for (const k of m.keys) {
    const sk = solve(k, body);
    for (const q of [sk.head, sk.pelvis, ...sk.hand, ...sk.elbow, ...sk.knee, ...sk.toe, ...sk.ankle]) box.expandByPoint(p.set(q[0], q[1], q[2]));
  }
  box.expandByPoint(p.set(box.min.x, 0, box.min.z)); // keep the floor contact in view
  box.expandByScalar(0.16);
  return { centre: box.getCenter(new THREE.Vector3()), radius: Math.max(box.getSize(p).length() / 2, 0.6), box };
}

/**
 * Grows a framing to show the equipment around the body, up to 0.45 m
 * past the poses: the bench and handles in full, a rack or pulley tower
 * cropped rather than shrinking the body to fit it.
 */
function withEquipment(f: Framing, parts: Built[]): Framing {
  const box = f.box.clone();
  const reach = box.clone().expandByScalar(0.45);
  const eq = new THREE.Box3();
  for (const p of parts) {
    p.object.updateMatrixWorld(true);
    eq.expandByObject(p.object);
  }
  if (eq.isEmpty()) return f;
  box.union(eq.intersect(reach));
  const size = box.getSize(new THREE.Vector3());
  return { centre: box.getCenter(new THREE.Vector3()), radius: Math.max(f.radius, size.length() / 2), box };
}

export class GymScene {
  readonly root = new THREE.Group();
  readonly spec: MotionSpec;
  readonly body: Body;
  readonly motion: Motion;
  readonly equipment: Part[];
  framing: Framing;
  /** Seconds into the animation. */
  time = 0;
  /** The last sampled frame and skeleton. */
  frame!: Frame;
  skeleton!: Skeleton;

  private figure: Figure | undefined;
  private parts: Built[];
  private load: Spring;

  constructor({ spec, figure, body = figure?.body ?? BODY, highlight = {}, loadSpring = LOAD_SPRING }: GymSceneOptions) {
    this.spec = spec;
    this.body = body;
    const { motion, equipment } = resolveMotion(spec, body);
    this.motion = motion;
    this.equipment = equipment;
    this.framing = framingOf(motion, body);
    this.figure = figure?.(highlight, body, spec);
    this.parts = equipment.map(buildPart);
    this.load = new Spring(loadSpring);
    if (this.figure) this.root.add(this.figure.group);
    for (const p of this.parts) this.root.add(p.object);
    this.seek(0);
    this.framing = withEquipment(this.framing, this.parts);
  }

  /** Advance the clock by `dt` seconds (scaled by `speed`) and pose everything. */
  step(dt: number, speed = 1): Frame {
    const h = Math.min(Math.max(dt, 0), 0.1);
    this.time += h * speed;
    return this.pose(h);
  }

  /** Jump to `time` seconds with springs at rest: scrubbing, reduced motion. */
  seek(time: number): Frame {
    this.time = time;
    const f = this.pose(0);
    this.load.snap(f.load);
    return this.pose(0);
  }

  /** Time of the working end of the rep: a good still frame. */
  get peakTime(): number {
    return peakTime(this.motion);
  }

  private pose(dt: number): Frame {
    const f = sample(this.motion, this.time);
    const sk = solve(f.pose, this.body);
    this.frame = f;
    this.skeleton = sk;
    const ctx = { load: dt > 0 ? this.load.step(f.load, dt) : this.load.value };
    for (const p of this.parts) p.update?.(sk, ctx);
    this.figure?.update(sk, f.pulse, this.grips(sk));
    return f;
  }

  private rods?: [THREE.Mesh, number, number][];

  /** Every cylinder thin enough to close a hand round, with its ends along y. */
  private slimRods(): [THREE.Mesh, number, number][] {
    const list: [THREE.Mesh, number, number][] = [];
    const x = new THREE.Vector3();
    for (const p of this.parts)
      p.object.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || m.geometry.type !== "CylinderGeometry") return;
        m.geometry.computeBoundingBox();
        const box = m.geometry.boundingBox!;
        m.updateWorldMatrix(true, false);
        if (x.setFromMatrixColumn(m.matrixWorld, 0).length() * box.max.x <= 0.023) list.push([m, box.min.y, box.max.y]);
      });
    return list;
  }

  /** The way each hand's handle runs this frame (unit, either sense), or null with nothing to hold within a hand's reach. */
  private grips(sk: Skeleton): Grips {
    const out: Grips = [null, null];
    const near = [0.05, 0.05];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const h = new THREE.Vector3();
    for (const p of this.parts)
      p.object.traverse((o) => {
        const rope = o.userData.holds as "handL" | "handR" | undefined;
        if (rope) {
          o.updateWorldMatrix(true, false);
          b.setFromMatrixColumn(o.matrixWorld, 1).normalize();
          out[rope === "handL" ? 0 : 1] = [b.x, b.y, b.z];
        }
        const marks = o.userData.contacts as ContactMark[] | undefined;
        if (!marks) return;
        for (const i of [0, 1] as const)
          for (const m of marks) {
            if (m.box || !m.limbs.includes(i ? "handR" : "handL")) continue;
            o.updateWorldMatrix(true, false);
            a.set(...m.a).applyMatrix4(o.matrixWorld);
            b.set(...m.b).applyMatrix4(o.matrixWorld);
            h.set(...sk.hand[i]);
            b.sub(a);
            const l = b.length();
            if (l < 1e-4) continue;
            const t = Math.min(l, Math.max(0, h.clone().sub(a).dot(b) / l));
            const d = h.sub(a).addScaledVector(b, -t / l).length();
            if (d < near[i]) {
              near[i] = d;
              out[i] = [b.x / l, b.y / l, b.z / l];
            }
          }
      });
    // Handles a machine draws without marking them: any slim rod in the hand.
    if (!out[0] || !out[1]) {
      this.rods ??= this.slimRods();
      for (const [o, y0, y1] of this.rods) {
        o.updateWorldMatrix(true, false);
        for (const i of [0, 1] as const) {
          if (out[i] && near[i] === 0.05) continue; // a rope, held already
          a.set(0, y0, 0).applyMatrix4(o.matrixWorld);
          b.set(0, y1, 0).applyMatrix4(o.matrixWorld).sub(a);
          h.set(...sk.hand[i]).sub(a);
          const l = b.length();
          if (l < 1e-4) continue;
          const d = h.addScaledVector(b, -Math.min(1, Math.max(0, h.dot(b) / (l * l)))).length();
          if (d < 0.035 && d < near[i]) {
            near[i] = d;
            out[i] = [b.x / l, b.y / l, b.z / l];
          }
        }
      }
    }
    return out;
  }

  /**
   * Where equipment meets the body this frame: every grip, pedal, pad and
   * seat a part marks, with the gap to the body surface it belongs against.
   */
  contacts(): (ContactGap & { part: string })[] {
    return this.parts.flatMap((p, i) => {
      const e = this.equipment[i]!;
      const part = e.kind === "station" ? `station:${e.type}` : e.kind;
      return measureContacts(p.object, this.skeleton).map((c) => ({ ...c, part }));
    });
  }

  /** Frees the figure's geometry and material. Equipment shares cached geometry. */
  dispose(): void {
    this.figure?.dispose();
    this.root.removeFromParent();
  }
}
