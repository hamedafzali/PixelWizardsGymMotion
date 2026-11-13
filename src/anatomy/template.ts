import type { V3 } from "../types.js";

// The skin template (DESIGN.md §0, §6.1): the body of MakeHuman's base mesh
// hm08 (CC0), converted once by scripts/anatomy/import-template.mjs into
// assets/anatomy/hm08-body.bin. This reads that file; it doesn't fetch it, so
// it runs anywhere bytes can be had (fs in node, fetch in the browser).
//
// File layout, little-endian:
//   "HM08"  u32 format  u32 header bytes  header (UTF-8 JSON)  padding to 4
//   positions  f32 × 3 × vertices   metres, Y up, +Z front, +X the figure's left
//   quads      u16 × 4 × quads      vertex ids, counter-clockwise seen from outside
//   uvs        f32 × 2 × uvs
//   quadUvs    u16 × 4 × quads      uv ids, corner for corner with `quads`

export const TEMPLATE_FORMAT = 1;

export interface TemplateHeader {
  format: number;
  source: { repo: string; tag: string; file: string; sha256: string; licence: string; notice: string };
  vertices: number;
  quads: number;
  uvs: number;
  /** What the conversion did to the source's coordinates. */
  transform: { scale: number; translate: V3 };
  /** Joint centres from the source's `joint-*` helper groups, converted like the vertices. */
  joints: Record<string, V3>;
}

export interface Template {
  header: TemplateHeader;
  positions: Float32Array;
  quads: Uint16Array;
  uvs: Float32Array;
  quadUvs: Uint16Array;
}

const MAGIC = 0x38304d48; // "HM08"

/** Read a converted template file. Throws on a wrong magic, format or size. */
export function parseTemplate(bytes: Uint8Array): Template {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) throw new Error("not an hm08 template file");
  const format = view.getUint32(4, true);
  if (format !== TEMPLATE_FORMAT) throw new Error(`template format ${format}, expected ${TEMPLATE_FORMAT}`);
  const hlen = view.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + hlen))) as TemplateHeader;
  let at = (12 + hlen + 3) & ~3;
  const take = <T>(make: (buf: ArrayBuffer, off: number, n: number) => T, n: number, size: number): T => {
    const end = at + n * size;
    if (end > bytes.byteLength) throw new Error("template file truncated");
    // Copy so the arrays are aligned and own their memory. (Uint8Array's slice,
    // explicitly: a node Buffer's slice is a view into a shared pool.)
    const out = make(Uint8Array.prototype.slice.call(bytes, at, end).buffer, 0, n);
    at = end;
    return out;
  };
  const positions = take((b, o, n) => new Float32Array(b, o, n), header.vertices * 3, 4);
  const quads = take((b, o, n) => new Uint16Array(b, o, n), header.quads * 4, 2);
  at = (at + 3) & ~3;
  const uvs = take((b, o, n) => new Float32Array(b, o, n), header.uvs * 2, 4);
  const quadUvs = take((b, o, n) => new Uint16Array(b, o, n), header.quads * 4, 2);
  if (at !== bytes.byteLength) throw new Error(`template file has ${bytes.byteLength - at} bytes left over`);
  return { header, positions, quads, uvs, quadUvs };
}

/** Write a template file (the import script's last step). */
export function encodeTemplate(t: Template): Uint8Array {
  const head = new TextEncoder().encode(JSON.stringify(t.header));
  const pad4 = (n: number) => (n + 3) & ~3;
  const posAt = pad4(12 + head.length);
  const quadAt = posAt + t.positions.byteLength;
  const uvAt = pad4(quadAt + t.quads.byteLength);
  const quvAt = uvAt + t.uvs.byteLength;
  const out = new Uint8Array(quvAt + t.quadUvs.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, TEMPLATE_FORMAT, true);
  view.setUint32(8, head.length, true);
  out.set(head, 12);
  out.set(new Uint8Array(t.positions.buffer, t.positions.byteOffset, t.positions.byteLength), posAt);
  out.set(new Uint8Array(t.quads.buffer, t.quads.byteOffset, t.quads.byteLength), quadAt);
  out.set(new Uint8Array(t.uvs.buffer, t.uvs.byteOffset, t.uvs.byteLength), uvAt);
  out.set(new Uint8Array(t.quadUvs.buffer, t.quadUvs.byteOffset, t.quadUvs.byteLength), quvAt);
  return out;
}

/** Vertex `i` of a position array. */
export const vertexAt = (positions: Float32Array, i: number): V3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];

/** Area-weighted vertex normals of a quad mesh, unit length. */
export function quadNormals(positions: Float32Array, quads: Uint16Array): Float32Array {
  const n = new Float32Array(positions.length);
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]];
    // The quad's normal from its diagonals (twice its vector area).
    const ux = positions[3 * c] - positions[3 * a], uy = positions[3 * c + 1] - positions[3 * a + 1], uz = positions[3 * c + 2] - positions[3 * a + 2];
    const vx = positions[3 * d] - positions[3 * b], vy = positions[3 * d + 1] - positions[3 * b + 1], vz = positions[3 * d + 2] - positions[3 * b + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c, d]) { n[3 * v] += nx; n[3 * v + 1] += ny; n[3 * v + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

/** Each vertex's neighbours along quad edges. */
export function quadNeighbours(vertices: number, quads: Uint16Array): number[][] {
  const out: Set<number>[] = Array.from({ length: vertices }, () => new Set());
  for (let q = 0; q < quads.length; q += 4)
    for (let k = 0; k < 4; k++) {
      const a = quads[q + k], b = quads[q + ((k + 1) & 3)];
      out[a].add(b); out[b].add(a);
    }
  return out.map((s) => [...s]);
}

/** Two triangles per quad, for drawing. */
export function quadTriangles(quads: Uint16Array): Uint16Array {
  const t = new Uint16Array((quads.length / 4) * 6);
  for (let q = 0, i = 0; q < quads.length; q += 4, i += 6) t.set([quads[q], quads[q + 1], quads[q + 2], quads[q], quads[q + 2], quads[q + 3]], i);
  return t;
}
