import type { BoneFrame } from "../frames.js";
import type { Body } from "../body.js";
import { FRAME_COUNT } from "./frames.js";

// One layer of a body as a small file, and back. Positions are kept to 1/2^17 m
// (0.008 mm) and bone weights to 1/2^14. Numbers are stored as steps from their
// neighbours, low and high bytes apart, which gzip then shrinks well. Points are
// put in the order the triangles use them.

const STEP = 2 ** 17;
const PART = 2 ** 14;

/** A layer's mesh in its bind pose, four bones to a point. */
export interface LayerMesh {
  position: Float32Array;
  index: Uint32Array;
  skinIndex: Uint8Array;
  skinWeight: Float32Array;
  /** What each point is drawn as: skin, shirt, shorts, hair… (see `colours`). */
  tint?: Uint8Array | null;
  /** The positions with the hands open. */
  open?: Float32Array | null;
  /** Each point's muscle group (its place in `MUSCLES`, 255 none), plus 100 where it is mostly tendon. On the skin, the muscle beneath. */
  group?: Uint8Array | null;
}

/** What goes with a layer: whose it is, where the head stands on the template, and the frames it was bound in. */
export interface LayerHead {
  body: Body;
  place: HeadPlace;
  bind: BoneFrame[];
}

/** The head's own metres to the body's: times `s`, from `o`. */
export interface HeadPlace {
  s: number;
  o: [number, number, number];
}

const zig = (x: number) => (x < 0 ? -2 * x - 1 : 2 * x);
const zag = (x: number) => (x & 1 ? -(x + 1) / 2 : x / 2);

/** Whole numbers of up to 24 bits, as three runs of bytes. */
function split(a: Uint32Array): Uint8Array {
  const n = a.length;
  const b = new Uint8Array(3 * n);
  for (let i = 0; i < n; i++) {
    const x = a[i];
    if (x >= 2 ** 24) throw new Error(`too big to pack: ${x}`);
    b[i] = x;
    b[n + i] = x >> 8;
    b[2 * n + i] = x >> 16;
  }
  return b;
}

function whole(b: Uint8Array): Uint32Array {
  const n = b.length / 3;
  const a = new Uint32Array(n);
  for (let i = 0; i < n; i++) a[i] = b[i] | (b[n + i] << 8) | (b[2 * n + i] << 16);
  return a;
}

const pipe = async (data: Blob, by: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(data.stream().pipeThrough(by)).arrayBuffer());

/** A layer as a file. */
export async function pack(head: LayerHead, l: LayerMesh): Promise<Uint8Array> {
  const n = l.position.length / 3;
  const order = new Uint32Array(n);
  const to = new Int32Array(n).fill(-1);
  let k = 0;
  const visit = (v: number) => {
    if (to[v] >= 0) return;
    to[v] = k;
    order[k++] = v;
  };
  l.index.forEach(visit);
  for (let v = 0; v < n; v++) visit(v);
  // A corner is stored as how far back it is from the newest point so far.
  let top = 0;
  const index = Uint32Array.from(l.index, (v) => {
    const back = top - to[v];
    if (!back) top++;
    return back;
  });
  const steps = (P: Float32Array, from?: Float32Array) => {
    const out = new Uint32Array(3 * n);
    for (let c = 0; c < 3; c++) {
      let was = 0;
      for (let i = 0; i < n; i++) {
        const at = 3 * order[i] + c;
        const q = Math.round(P[at] * STEP);
        out[c * n + i] = zig(from ? q - Math.round(from[at] * STEP) : q - was);
        was = q;
      }
    }
    return out;
  };
  const bone = new Uint8Array(4 * n);
  const weight = new Uint32Array(3 * n);
  const last = new Int32Array(FRAME_COUNT);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const at = 4 * order[i] + j;
      const b = (bone[j * n + i] = l.skinIndex[at]);
      // The fourth weight is what the others leave.
      if (j === 3) continue;
      const w = Math.round(l.skinWeight[at] * PART);
      weight[j * n + i] = zig(w - last[b]);
      last[b] = w;
    }
  const each = (a: Uint8Array) => Uint8Array.from(order, (v) => a[v]);
  const parts: Record<string, Uint8Array> = { index: split(index), position: split(steps(l.position)), bone, weight: split(weight) };
  if (l.open) parts.open = split(steps(l.open, l.position));
  if (l.tint) parts.tint = each(l.tint);
  if (l.group) parts.group = each(l.group);
  const text = new TextEncoder().encode(JSON.stringify({ ...head, n, parts: Object.entries(parts).map(([name, b]) => [name, b.length]) }));
  return pipe(new Blob([Uint32Array.of(text.length), text, ...Object.values(parts)]), new CompressionStream("gzip"));
}

/** What `pack` was given, to the rounding above. */
export async function unpack(file: BlobPart): Promise<{ head: LayerHead; layer: LayerMesh }> {
  const b = await pipe(new Blob([file]), new DecompressionStream("gzip"));
  const size = new DataView(b.buffer).getUint32(0, true);
  const { n, parts, ...head } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + size))) as LayerHead & { n: number; parts: [string, number][] };
  const part: Record<string, Uint8Array | undefined> = {};
  let at = 4 + size;
  for (const [name, length] of parts) {
    part[name] = b.subarray(at, at + length);
    at += length;
  }
  const index = whole(part.index!);
  let top = 0;
  for (let i = 0; i < index.length; i++) {
    const back = index[i];
    index[i] = top - back;
    if (!back) top++;
  }
  const steps = (a: Uint8Array, from?: Float32Array) => {
    const w = whole(a);
    const P = new Float32Array(3 * n);
    for (let c = 0; c < 3; c++) {
      let q = 0;
      for (let i = 0; i < n; i++) {
        const d = zag(w[c * n + i]);
        q = from ? d : q + d;
        P[3 * i + c] = (from ? from[3 * i + c] : 0) + q / STEP;
      }
    }
    return P;
  };
  const position = steps(part.position!);
  const skinIndex = new Uint8Array(4 * n);
  const skinWeight = new Float32Array(4 * n);
  const weight = whole(part.weight!);
  const last = new Int32Array(FRAME_COUNT);
  for (let i = 0; i < n; i++) {
    let left = PART;
    for (let j = 0; j < 4; j++) {
      const bone = (skinIndex[4 * i + j] = part.bone![j * n + i]);
      let w = left;
      if (j < 3) {
        w = last[bone] += zag(weight[j * n + i]);
        left -= w;
      }
      skinWeight[4 * i + j] = Math.max(0, w) / PART;
    }
  }
  // Copies, so the rest of the unpacked file can go.
  const layer = { position, index, skinIndex, skinWeight, tint: part.tint?.slice() ?? null, open: part.open ? steps(part.open, position) : null, group: part.group?.slice() ?? null };
  return { head, layer };
}
