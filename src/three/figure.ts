import type * as THREE from "three";
import type { Body } from "../body.js";
import type { Highlight } from "../muscles.js";
import type { Skeleton } from "../rig.js";
import type { MotionSpec, V3 } from "../types.js";

// What a scene needs of a figure, and the skinning figures are drawn with.
// The body itself is in `../layered`.

export type { Highlight };

/** The way the handle in each hand runs (left, right), or null for an empty hand. */
export type Grips = [V3 | null, V3 | null];

export interface Figure {
  group: THREE.Group;
  update(sk: Skeleton, pulse: number, grips?: Grips): void;
  dispose(): void;
}

/** Makes a figure of `who` for an exercise: pass one to `GymScene` or `GymViewer` to show another body. */
export interface FigureMaker {
  (highlight: Highlight, who: Body, spec: MotionSpec): Figure;
  /** The body it is made for, when it is made for just one: scenes and viewers then use it unless told otherwise. */
  readonly body?: Body;
}

// ── Skinning ───────────────────────────────────────────────────────────────

// Dual-quaternion skinning: every bone transform is rigid, so each becomes a
// unit dual quaternion, and blending those keeps the skin's volume where
// linear blending would pinch it (a bent elbow, a twisted forearm).
const DQ_PARS = /* glsl */ `
#ifdef USE_SKINNING
vec4 dqQuat(mat4 m) {
  float t = m[0][0] + m[1][1] + m[2][2];
  float s;
  if (t > 0.0) {
    s = sqrt(t + 1.0) * 2.0;
    return vec4(m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0], 0.25 * s * s) / s;
  }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    s = sqrt(1.0 + m[0][0] - m[1][1] - m[2][2]) * 2.0;
    return vec4(0.25 * s * s, m[1][0] + m[0][1], m[2][0] + m[0][2], m[1][2] - m[2][1]) / s;
  }
  if (m[1][1] > m[2][2]) {
    s = sqrt(1.0 + m[1][1] - m[0][0] - m[2][2]) * 2.0;
    return vec4(m[1][0] + m[0][1], 0.25 * s * s, m[2][1] + m[1][2], m[2][0] - m[0][2]) / s;
  }
  s = sqrt(1.0 + m[2][2] - m[0][0] - m[1][1]) * 2.0;
  return vec4(m[2][0] + m[0][2], m[2][1] + m[1][2], 0.25 * s * s, m[0][1] - m[1][0]) / s;
}
vec4 dqMul(vec4 a, vec4 b) {
  return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}
vec3 dqRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
void dqAdd(mat4 m, float w, vec4 r0, inout vec4 real, inout vec4 dual) {
  // A bone may hold its move as a dual quaternion (real, dual, zeros), its sense already settled against its neighbours.
  if (m[3][3] == 0.0) {
    real += w * m[0];
    dual += w * m[1];
    return;
  }
  vec4 r = dqQuat(m);
  if (dot(r, r0) < 0.0) w = -w;
  real += w * r;
  dual += w * 0.5 * dqMul(vec4(m[3].xyz, 0.0), r);
}
#endif
`;

const DQ_BASE = /* glsl */ `
#include <skinbase_vertex>
#ifdef USE_SKINNING
  vec4 dqReal = vec4(0.0);
  vec4 dqDual = vec4(0.0);
  vec4 dqR0 = dqQuat(boneMatX);
  dqAdd(boneMatX, skinWeight.x, dqR0, dqReal, dqDual);
  dqAdd(boneMatY, skinWeight.y, dqR0, dqReal, dqDual);
  dqAdd(boneMatZ, skinWeight.z, dqR0, dqReal, dqDual);
  dqAdd(boneMatW, skinWeight.w, dqR0, dqReal, dqDual);
  float dqLen = length(dqReal);
  dqReal /= dqLen;
  dqDual /= dqLen;
  vec3 dqMove = 2.0 * (dqReal.w * dqDual.xyz - dqDual.w * dqReal.xyz + cross(dqReal.xyz, dqDual.xyz));
#endif
`;

const DQ_NORMAL = /* glsl */ `
#ifdef USE_SKINNING
  objectNormal = dqRotate(dqReal, objectNormal);
  #ifdef USE_TANGENT
    objectTangent = dqRotate(dqReal, objectTangent);
  #endif
#endif
`;

const DQ_POSITION = /* glsl */ `
#ifdef USE_SKINNING
  transformed = dqRotate(dqReal, transformed) + dqMove;
#endif
`;

type Shader = { vertexShader: string; uniforms: Record<string, { value: unknown }> };

/** Swaps three's linear blend skinning for dual quaternions. */
export function dualQuaternionSkinning(shader: Shader) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <skinning_pars_vertex>", "#include <skinning_pars_vertex>\n" + DQ_PARS)
    .replace("#include <skinbase_vertex>", DQ_BASE)
    .replace("#include <skinnormal_vertex>", DQ_NORMAL)
    .replace("#include <skinning_vertex>", DQ_POSITION);
}
