import type { Body } from "../../body.js";
import { boneFrames } from "../../frames.js";
import type { Skeleton } from "../../rig.js";
import type { V3 } from "../../types.js";
import { add, mix } from "../../vec.js";
import { onBone, type BoneName } from "../layer.js";
import { LANDMARKS } from "../reference/landmarks.js";
import type { At, Attachment, MuscleRecord } from "../reference/muscles/types.js";

// Where a muscle record's attachments are on a body. The record gives each
// place against landmarks on the attachment's bone (reference/muscles/types.ts);
// here they become points in that bone's frame, and then world points on a
// solved skeleton, stretched with the bone like the landmarks themselves.

/** What's wrong with a place on `bone`: unknown landmarks, non-bony ones, or ones on another bone. */
export function atProblems(at: At, bone: BoneName, what: string): string[] {
  const ids = "lm" in at ? [at.lm] : "between" in at ? at.between : [];
  const out: string[] = [];
  for (const id of ids) {
    const l = LANDMARKS[id];
    if (!l) out.push(`${what}: unknown landmark "${id}"`);
    else if (l.type !== "bony") out.push(`${what}: "${id}" is a ${l.type} landmark; attachments use bony ones`);
    else if (l.bone !== bone) out.push(`${what}: "${id}" is on the ${l.bone}, not the ${bone}`);
  }
  if ("between" in at && !(at.t >= 0 && at.t <= 1)) out.push(`${what}: t ${at.t} outside 0–1`);
  return out;
}

/** A place in its bone's frame on the reference figure (left side). */
export function refPoint(at: At): V3 {
  const p = (id: string): V3 => {
    const l = LANDMARKS[id];
    if (!l || l.type !== "bony") throw new Error(`no bony landmark "${id}"`);
    return l.p;
  };
  if ("p" in at) return at.p;
  const base = "lm" in at ? p(at.lm) : mix(p(at.between[0]), p(at.between[1]), at.t);
  return at.off ? add(base, at.off) : base;
}

/** Every attachment of a record, labelled `<record>.<part>.<origin|insertion>[i]`. */
export function attachmentsOf(rec: MuscleRecord): { label: string; a: Attachment }[] {
  return rec.parts.flatMap((part) => (["origin", "insertion"] as const).flatMap((end) => part[end].map((a, i) => ({ label: `${rec.id}.${part.id}.${end}[${i}]`, a }))));
}

/** An attachment's points in world space on a solved skeleton: side 0 the figure's left. */
export function attachmentPoints(a: Attachment, sk: Skeleton, side: 0 | 1, body: Body = sk.body): V3[] {
  const frames = boneFrames(sk);
  return a.at.map((at) => onBone(frames, a.bone, side, refPoint(at), body));
}
