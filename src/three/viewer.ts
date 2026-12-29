import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import type { Body } from "../body.js";
import { motionSpecFor } from "../catalog.js";
import { highlightFor, type Highlight } from "../muscles.js";
import { musclesFor } from "../targets.js";
import { Spring } from "../spring.js";
import { cycleLength, type Frame } from "../timeline.js";
import type { ExerciseInput, MotionSpec } from "../types.js";
import { PALETTE } from "./equipment.js";
import { layeredFigure, type LayeredFigureMaker } from "../layered/figure.js";
import { preloadBody, preloaded } from "../layered/preload.js";
import { dualQuaternionSkinning, type FigureMaker } from "./figure.js";
import { LEVELS, Pace } from "./pace.js";
import { GymScene } from "./scene.js";
import { floorTexture } from "./textures.js";

// A ready-made viewer: renderer, studio lighting, floor and camera around a
// GymScene, rendering only while it is on screen and something moves.

export type View = "front" | "angle" | "side";

export interface ExerciseWithMuscles extends ExerciseInput {
  secondaryMuscles?: readonly string[];
}

export interface GymViewerOptions {
  /** What to show: an exercise (its movement is looked up or inferred) … */
  exercise?: ExerciseWithMuscles;
  /** … or a motion spec directly. */
  spec?: MotionSpec;
  /** Who does it (see `bodyOf`): the figure, the motion and any device are fitted to them. Default the figure's own body if it has one, else the reference figure. */
  body?: Body;
  /** Muscles to colour. Defaults to the exercise's primary and secondary muscles. */
  highlight?: Highlight;
  /** Defaults to true, or false when the user prefers reduced motion. */
  playing?: boolean;
  speed?: number;
  /** A named view, or a yaw in degrees (0 = facing the figure). */
  view?: View | number;
  /** Canvas clear colour. */
  background?: string;
  /** Drag sideways to turn the camera. Default true. */
  interactive?: boolean;
  shadows?: boolean;
  /**
   * "high" adds ambient occlusion and multisampled post-processing, so
   * contact areas (armpits, under the bench, between plates) darken the way
   * they do under studio light. "standard" renders straight to the canvas,
   * cheaper on low-end phones. "auto" starts as "high" and gives up
   * sharpness, then occlusion, only while frames are slow. Default "high".
   */
  quality?: "high" | "standard" | "auto";
  /** Upper bound for devicePixelRatio. Default 2. */
  maxPixelRatio?: number;
  /** Accessible description of the canvas. */
  label?: string;
  /** The coaching cue changed, e.g. "Press". */
  onCue?(cue: string): void;
  /** Makes the figure (default a `layeredFigure` of the body `preloadBody` fetches). With one given, the default body is not fetched. */
  figure?: FigureMaker;
  /** Every rendered frame. */
  onFrame?(frame: Frame): void;
}

const FOV = 30;
const DEFAULT_YAW = 50;
const YAW_SPRING = { freq: 1.4, damping: 1 };

/** Where the camera looks before the first exercise is shown: a standing figure's height. */
const EMPTY_FRAMING = { centre: new THREE.Vector3(0, 0.9, 0), radius: 1.1, box: new THREE.Box3(new THREE.Vector3(-0.45, 0, -0.4), new THREE.Vector3(0.45, 1.85, 0.4)) };
// Khronos PBR Neutral keeps skin and powder-coat hues as lit, where ACES
// shifts and desaturates them; three.js added it in r162.
const NEUTRAL = "NeutralToneMapping" in THREE;
const EXPOSURE = NEUTRAL ? 1.6 : 1.15;

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class GymViewer {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);
  readonly three = new THREE.Scene();
  /** The exercise on show. Undefined until `ready` resolves when the body was still on its way. */
  scene?: GymScene;
  /** Resolves once the figure is on screen: the first viewer waits for the body to download. Rejects if that fails. */
  readonly ready: Promise<void>;

  private opts: GymViewerOptions;
  private playing: boolean;
  private speed: number;
  private view: View | number;
  private yawTarget = DEFAULT_YAW;
  private yaw = new Spring(YAW_SPRING, DEFAULT_YAW);
  private visible = true;
  private raf = 0;
  private last = 0;
  private dirty = true;
  private cue = "";
  private drag: { x: number; yaw: number; id: number } | null = null;
  private cleanups: (() => void)[] = [];
  private key!: THREE.DirectionalLight;
  private fill!: THREE.DirectionalLight;
  private fit = { key: "", d: 0 };
  private fog!: THREE.Fog;
  private floor!: THREE.Texture;
  private composer: EffectComposer | null = null;
  private ao: GTAOPass | null = null;
  private pace: Pace | null = null;
  private level = 0;
  private running = false;
  private figure: FigureMaker | undefined;
  /** The default figure, made for this viewer when it was given none. */
  private own: LayeredFigureMaker | undefined;
  private waiting: Parameters<GymViewer["setContent"]>[0] | null = null;
  private disposed = false;

  constructor(
    readonly container: HTMLElement,
    options: GymViewerOptions = {},
  ) {
    this.opts = options;
    this.speed = options.speed ?? 1;
    this.view = options.view ?? "angle";
    this.playing = options.playing ?? !reducedMotion();

    this.canvas = document.createElement("canvas");
    this.canvas.setAttribute("role", "img");
    Object.assign(this.canvas.style, { display: "block", width: "100%", height: "100%", touchAction: "pan-y" });
    container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "low-power" });
    this.renderer.setClearColor(options.background ?? PALETTE.background);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = NEUTRAL ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = EXPOSURE;
    this.renderer.shadowMap.enabled = options.shadows ?? true;
    // Plain PCF honours shadow.radius, so shadows get a soft penumbra.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.lights();
    // Occlusion draws the scene a second time; the shadows from the first still hold (see `render`).
    this.renderer.shadowMap.autoUpdate = false;
    if (options.quality === "standard") this.plain();
    else this.postProcessing();
    if (options.quality === "auto") this.pace = new Pace();
    const here = preloaded();
    if (options.figure || here) {
      this.setContent({ ...options, figure: options.figure ?? (this.own = layeredFigure(here!)) });
      this.ready = Promise.resolve();
    } else {
      // Show the empty studio while the body is on its way.
      if (!options.spec && !options.exercise) throw new Error("GymViewer: pass an `exercise` or a `spec`.");
      this.waiting = options;
      this.ready = preloadBody().then(
        (data) => {
          const next = this.waiting;
          this.waiting = null;
          if (this.disposed || !next) return;
          this.setContent({ ...next, figure: (this.own = layeredFigure(data)) });
        },
        (e) => {
          // It does not matter if there is a figure to show by now, or nothing to show it in.
          if (this.waiting && !this.disposed) throw e;
        },
      );
    }

    this.observe();
    if (options.interactive ?? true) this.dragging();
    this.resize();
    this.wake();
  }

  // ── Public controls ──────────────────────────────────────────────────────

  /** Show another exercise, spec, body or figure. Keeps the play state and view; a body or figure stays until another is given. */
  setContent(content: Pick<GymViewerOptions, "exercise" | "spec" | "body" | "highlight" | "label" | "figure">): void {
    if (this.waiting) {
      // The body is still on its way: show this instead once it is here, or now if this brings a figure.
      const { spec, exercise, body } = this.waiting;
      content = { ...content, ...(content.spec || content.exercise ? {} : { spec, exercise }), body: content.body ?? content.figure?.body ?? body };
      this.waiting = content.figure ? null : content;
      if (this.waiting) return;
    }
    const { exercise, spec, highlight, label } = content;
    const figure = content.figure ?? this.figure;
    const body = content.body ?? content.figure?.body ?? this.scene?.body;
    const s = spec ?? (exercise ? motionSpecFor(exercise) : this.scene?.spec);
    if (!s) throw new Error("GymViewer: pass an `exercise` or a `spec`.");
    const t = exercise?.primaryMuscle ? { primary: exercise.primaryMuscle, secondary: exercise.secondaryMuscles ?? [] } : musclesFor(s);
    const h = highlight ?? highlightFor(t.primary, t.secondary);
    const first = !this.scene;
    this.scene?.dispose();
    this.scene = new GymScene({ spec: s, body, highlight: h, figure });
    // With reduced motion the first exercise is held at the working end of the rep.
    if (first && this.opts.playing === undefined && reducedMotion()) this.scene.seek(this.scene.peakTime);
    this.figure = figure;
    this.three.add(this.scene.root);
    const name = exercise?.name ?? "the exercise";
    this.canvas.setAttribute(
      "aria-label",
      label ?? `Animated 3D guide showing how to do ${name}${s.device ? ` on the ${s.device.toLowerCase()}` : ""}.`,
    );
    this.fitShadow();
    this.setView(this.view, true);
    this.cue = "";
    this.wake();
  }

  play(): void {
    this.playing = true;
    this.wake();
  }
  pause(): void {
    this.playing = false;
  }
  toggle(): boolean {
    if (this.playing) this.pause();
    else this.play();
    return this.playing;
  }
  get isPlaying(): boolean {
    return this.playing;
  }
  setSpeed(speed: number): void {
    this.speed = speed;
  }
  /** Turn the camera to a named view or a yaw in degrees. `instant` skips the ease. */
  setView(view: View | number, instant = false): void {
    this.view = view;
    const angle = this.scene?.spec.camera?.yaw ?? DEFAULT_YAW;
    this.yawTarget = typeof view === "number" ? view : view === "front" ? 0 : view === "side" ? 90 : angle;
    if (instant) this.yaw.snap(this.yawTarget);
    this.wake();
  }
  /** Jump to a time in seconds. */
  seek(time: number): void {
    this.scene?.seek(time);
    this.wake();
  }
  /** Seconds per rep, or null for loops and holds. */
  get repSeconds(): number | null {
    const m = this.scene?.motion;
    if (!m || m.kind !== "rep") return null;
    return cycleLength(m);
  }

  /** Re-measure the container. Called automatically on resize. */
  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, this.opts.maxPixelRatio ?? 2, LEVELS[this.level].pixelRatio));
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.wake();
  }

  /** Draw one frame now, whether or not the loop is running. */
  render(): void {
    this.placeCamera();
    // A walk goes forwards on the spot; the floor passes back under it.
    if (this.scene) this.floor.offset.y = -(this.scene.frame.travelled % 1);
    this.renderer.shadowMap.needsUpdate = true;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.three, this.camera);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const c of this.cleanups) c();
    this.scene?.dispose();
    this.own?.free();
    this.plain();
    this.three.environment?.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }

  // ── Internals ────────────────────────────────────────────────────────────

  private lights() {
    const s = this.three;
    const bg = this.opts.background ?? PALETTE.background;
    s.add(new THREE.HemisphereLight("#E4E8FF", "#2A3050", 0.4));
    const key = new THREE.DirectionalLight("#FFF8F0", 2.1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 4;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.01;
    this.key = key;
    // Fill from the other front side lifts the key's shadow side, so faces
    // and the far arm read instead of going black.
    const fill = new THREE.DirectionalLight("#FFEFE4", 0.55);
    this.fill = fill;
    const rim = new THREE.DirectionalLight("#B8C4FF", 0.8);
    rim.position.set(2.8, 2.2, -2.6);
    s.add(key, key.target, fill, fill.target, rim);

    // Rubber tile floor that fades into the background instead of ending.
    const tex = floorTexture();
    // A metre to a tile.
    tex.repeat.set(16, 16);
    this.floor = tex;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0, envMapIntensity: 0.4 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    // Its colour depends on how the picture is drawn: see `postProcessing` and `plain`.
    this.fog = new THREE.Fog(bg, 4, 10);
    s.fog = this.fog;
    this.cleanups.push(() => {
      tex.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
    });

    // Studio reflections: softbox strips overhead and a key panel, so the
    // body, chrome and powder coat read as rounded, not flat.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const studio = studioScene();
    s.environment = pmrem.fromScene(studio, 0.03).texture;
    s.environmentIntensity = 0.7;
    studio.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    pmrem.dispose();
  }

  /**
   * Scene → multisampled half-float target → ground-truth ambient occlusion
   * (GTAO, denoised) → tone mapping and sRGB output.
   */
  private postProcessing() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, target);
    composer.addPass(new RenderPass(this.three, this.camera));
    const ao = new GTAOPass(this.three, this.camera, 1, 1);
    ao.updateGtaoMaterial({ radius: 0.18, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 16 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    ao.blendIntensity = 0.9;
    // Its normal pass overrides every material; skin it like the figure.
    ao.normalMaterial.onBeforeCompile = dualQuaternionSkinning;
    ao.normalMaterial.customProgramCacheKey = () => "pwgm-normal-dq";
    composer.addPass(ao);
    composer.addPass(new OutputPass());
    // Here fog is tone mapped like every lit surface; pre-invert the curve so
    // the floor fades into exactly the requested background colour.
    this.fog.color.copy(untoneMapped(this.background(), EXPOSURE));
    // Through the composer the clear colour would be encoded twice; draw the
    // background as a scene colour, tone mapped along with the fog.
    this.three.background = this.fog.color.clone();
    this.composer = composer;
    this.ao = ao;
  }

  /** Back to drawing straight to the canvas. */
  private plain() {
    this.ao?.dispose();
    this.composer?.dispose();
    this.ao = this.composer = null;
    this.three.background = null;
    // Straight to the canvas, three.js mixes fog in after tone mapping.
    this.fog.color.copy(this.background());
  }

  private background() {
    return new THREE.Color(this.opts.background ?? PALETTE.background);
  }

  /** Draws at one of the `LEVELS` from now on. */
  private drawAt(level: number) {
    this.level = level;
    const { occlusion, shadowMap } = LEVELS[level];
    if (!occlusion && this.composer) this.plain();
    else if (occlusion && !this.composer) this.postProcessing();
    const { shadow } = this.key;
    if (shadow.mapSize.x !== shadowMap) {
      shadow.mapSize.set(shadowMap, shadowMap);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.resize();
  }

  /** Aims the key and fill at the exercise and keeps the key's shadow tight round it. */
  private fitShadow() {
    if (!this.scene) return;
    const { centre, radius } = this.scene.framing;
    const r = radius + 0.7;
    this.key.target.position.copy(centre);
    // High, as a studio key: shadows pool under the body rather than streak away.
    this.key.position.copy(centre).add(new THREE.Vector3(-1.8, 6, 2));
    this.fill.target.position.copy(centre);
    this.fill.position.copy(centre).add(new THREE.Vector3(3, 1.4, 3.2));
    Object.assign(this.key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 12 });
    this.key.shadow.camera.updateProjectionMatrix();
  }

  private placeCamera() {
    const framing = this.scene?.framing ?? EMPTY_FRAMING;
    const { centre, radius } = framing;
    const cam = this.scene?.spec.camera;
    const pitch = THREE.MathUtils.degToRad(cam?.pitch ?? 14);
    const y = THREE.MathUtils.degToRad(this.yaw.value);
    // The fit only changes with the framing, pitch or shape of the view.
    const key = `${framing.box.min.toArray()}${framing.box.max.toArray()}${pitch}${this.camera.aspect}`;
    if (this.fit.key !== key) this.fit = { key, d: fitDistance(framing.box, centre, pitch, this.camera.aspect) };
    const d = this.fit.d * (cam?.zoom ?? 1);
    this.camera.position.set(
      centre.x + d * Math.sin(y) * Math.cos(pitch),
      centre.y + d * Math.sin(pitch),
      centre.z + d * Math.cos(y) * Math.cos(pitch),
    );
    this.camera.lookAt(centre);
    // The floor fades out a little beyond the exercise.
    this.fog.near = d + radius * 0.6;
    this.fog.far = d + radius * 0.6 + 6;
  }

  private wake() {
    this.dirty = true;
    if (!this.raf && this.visible && typeof requestAnimationFrame === "function") {
      this.last = performance.now();
      this.running = false;
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.pace && this.running) {
      const level = this.pace.frame(now - this.last);
      if (level !== this.level) this.drawAt(level);
    }
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (!this.drag) this.yaw.step(this.yawTarget, dt);
    if (!this.scene) {
      this.render();
      return;
    }
    const f = this.playing ? this.scene.step(dt, this.speed) : this.scene.step(0);
    if (f.cue !== this.cue) {
      this.cue = f.cue;
      this.opts.onCue?.(f.cue);
    }
    this.render();
    this.opts.onFrame?.(f);
    this.dirty = false;
    // Keep going while something moves; a paused, settled view costs nothing.
    const moving = this.playing || !!this.drag || !this.yaw.settled(this.yawTarget, 0.02);
    // Only a frame that follows another tells how long one takes.
    this.running = this.visible && moving;
    if (this.visible && (moving || this.dirty)) this.raf = requestAnimationFrame(this.tick);
  };

  private observe() {
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.resize());
      ro.observe(this.container);
      this.cleanups.push(() => ro.disconnect());
    }
    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        ([e]) => {
          this.visible = !!e?.isIntersecting;
          if (this.visible) this.wake();
          else {
            cancelAnimationFrame(this.raf);
            this.raf = 0;
          }
        },
        { rootMargin: "100px" },
      );
      io.observe(this.container);
      this.cleanups.push(() => io.disconnect());
    }
  }

  /** Horizontal drags orbit; vertical drags still scroll the page. */
  private dragging() {
    const c = this.canvas;
    c.style.cursor = "grab";
    const down = (e: PointerEvent) => {
      this.drag = { x: e.clientX, yaw: this.yaw.value, id: e.pointerId };
      c.setPointerCapture?.(e.pointerId);
      c.style.cursor = "grabbing";
      this.wake();
    };
    const move = (e: PointerEvent) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const yaw = this.drag.yaw - (e.clientX - this.drag.x) * 0.5;
      this.yaw.snap(yaw);
      this.yawTarget = yaw;
      this.view = yaw;
      this.wake();
    };
    const up = () => {
      this.drag = null;
      c.style.cursor = "grab";
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    this.cleanups.push(() => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    });
  }
}

/** A dim room lit by softboxes, for image-based lighting. */
function studioScene() {
  const scene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 14), new THREE.MeshBasicMaterial({ color: "#1A1F28", side: THREE.BackSide }));
  room.position.y = 3.5;
  scene.add(room);
  const panel = (w: number, h: number, at: [number, number, number], power: number, tint = "#ffffff") => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    scene.add(m);
  };
  for (const x of [-2, 0, 2]) panel(0.5, 6, [x, 6.8, 0], 3); // overhead strips
  panel(3, 2.4, [-5, 3, 4], 6); // key softbox
  panel(1, 4, [5.5, 2.6, -3.5], 4, "#C4CEFF"); // cool rim strip
  panel(6, 1.2, [0, 1.2, -6.8], 0.8); // faint back wall bounce
  return scene;
}

// ACES filmic as three.js applies it (exposure / 0.6, input matrix, RRT+ODT
// fit, output matrix), in linear RGB.
function aces([r, g, b]: number[], exposure: number) {
  const k = exposure / 0.6;
  [r, g, b] = [r * k, g * k, b * k];
  const i = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b];
  const f = i.map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081));
  return [
    1.60475 * f[0] - 0.53108 * f[1] - 0.07367 * f[2],
    -0.10208 * f[0] + 1.10813 * f[1] - 0.00605 * f[2],
    -0.00327 * f[0] - 0.07276 * f[1] + 1.07602 * f[2],
  ].map((v) => Math.min(1, Math.max(0, v)));
}

// Khronos PBR Neutral as three.js applies it, in linear RGB.
const NEUTRAL_START = 0.76;
function neutral(rgb: number[], exposure: number) {
  let c = rgb.map((v) => v * exposure);
  const x = Math.min(...c);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c = c.map((v) => v - offset);
  const peak = Math.max(...c);
  if (peak < NEUTRAL_START) return c;
  const d = 1 - NEUTRAL_START;
  const top = 1 - (d * d) / (peak + d - NEUTRAL_START);
  const g = 1 - 1 / (0.15 * (peak - top) + 1);
  return c.map((v) => (v * top) / peak).map((v) => v + (top - v) * g);
}

/** The linear colour that the renderer's tone mapping maps onto `target`. */
function untoneMapped(target: THREE.Color, exposure: number) {
  const t = [target.r, target.g, target.b];
  // Below its shoulder Neutral only shifts every channel by the darkest one's
  // offset, so it inverts exactly; elsewhere, fixed-point iteration.
  if (NEUTRAL && Math.max(...t) < NEUTRAL_START) {
    const lo = Math.min(...t);
    const x = lo < 0.04 ? Math.sqrt(lo / 6.25) : lo + 0.04;
    return new THREE.Color(...t.map((v) => (v + x - lo) / exposure));
  }
  const [curve, rate] = NEUTRAL ? [neutral, 0.9 / exposure] : [aces, 1.5];
  let c = [...t];
  for (let n = 0; n < 60; n++) {
    const m = curve(c, exposure);
    c = c.map((v, j) => Math.max(1e-6, v + (t[j] - m[j]) * rate));
  }
  return new THREE.Color(c[0], c[1], c[2]);
}

/**
 * Camera distance at which every corner of `box` is in view from any yaw at
 * this pitch: tighter than its bounding sphere, and steady as the view orbits.
 */
function fitDistance(box: THREE.Box3, centre: THREE.Vector3, pitch: number, aspect: number) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const tanH = tanV * aspect;
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) =>
    new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).sub(centre),
  );
  const back = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  let d = 0;
  for (let k = 0; k < 24; k++) {
    const yaw = (k / 24) * Math.PI * 2;
    back.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    up.crossVectors(back, right);
    for (const c of corners) d = Math.max(d, c.dot(back) + (Math.abs(c.dot(right)) * 1.03) / tanH, c.dot(back) + (Math.abs(c.dot(up)) * 1.03) / tanV);
  }
  return d;
}
