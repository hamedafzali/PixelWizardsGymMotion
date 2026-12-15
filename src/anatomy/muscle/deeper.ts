// Phase 3 (experimental, sheet builder only): each sheet muscle's deeper neighbours, the muscles it lies on, each with
// the reason. The sheet builder lays a sheet over the bones and these muscles' actual geometry, nothing else
// (GATE.md §0.63, eighth-pass decision 4: not bones only, not every muscle built before it).
//
// Source: authored from the muscles' relations as standard anatomy texts describe them (e.g. Gray's Anatomy,
// 42nd ed., back, pectoral region and gluteal region); the pairs are not checked against a page here, so each is
// labelled "authored". Only muscles the records model are named: what lies deeper and is not modelled (the
// intercostals, splenius, serratus posterior, the external oblique) is listed in `unmodelled`, so the gap is
// visible rather than silently left to the bones.
//
// Checked against Gray's Anatomy (1918, 20th ed., public domain; archive.org text) in the eleventh pass (GATE.md
// §0.79). That edition gives no "relations" paragraphs, so most pairs are not stated there; each line below is marked
// "Gray 1918 pp." where the text states the pair (quoted in the gate), "partly" where it states an adjacency but not
// the covering, and "not stated" where it is still authored only. The lists and `source` are unchanged by the check.
//
// The baseline builder does not use this: its order (buildOrder) and its obstacles are unchanged.
import type { MuscleRecord } from "../reference/muscles/index.js";

export interface DeeperNeighbour {
  /** The record it lies on. */
  id: string;
  /** Where and why. */
  why: string;
}
export interface SheetDeps {
  deeper: readonly DeeperNeighbour[];
  /** Deeper structures the records do not model (the sheet lies on the bones there). */
  unmodelled: readonly string[];
  source: "authored";
}

export const DEEPER: Record<string, SheetDeps> = {
  trapezius: {
    deeper: [
      // not stated
      { id: "levator-scapulae", why: "upper part: covers it in the posterior neck down to the scapula's superior angle" },
      // partly: pp. 434–435, triangle of auscultation, bounded above by trapezius, floor partly rhomboid major
      { id: "rhomboids", why: "middle and lower parts: cover the rhomboids between the spine and the scapula's medial border" },
      // partly: pp. 932–933, suprascapular nerve runs beneath the trapezius into the supraspinous fossa
      { id: "supraspinatus", why: "middle part: lies over the supraspinous fossa medial to the acromion" },
      // not stated
      { id: "erector-spinae", why: "all parts: lie over the paravertebral muscles along the cervical and thoracic spine" },
      // not stated
      { id: "latissimus-dorsi", why: "lower part: covers the upper medial border of latissimus dorsi (T7 to T12)" },
    ],
    unmodelled: ["splenius capitis and cervicis", "semispinalis capitis", "serratus posterior superior"],
    source: "authored",
  },
  "latissimus-dorsi": {
    deeper: [
      // partly: p. 434, iliac origin "lateral to the margin of the Sacrospinalis"
      { id: "erector-spinae", why: "its thoracolumbar origin lies over the erector spinae" },
      // Gray 1918 pp. 434–435: "curves around the lower border of the Teres major"
      { id: "teres-major", why: "near its insertion it wraps the inferior border of teres major (they share the insertion region)" },
      // not stated
      { id: "serratus-anterior", why: "its anterior border covers the lower digitations of serratus anterior" },
    ],
    unmodelled: ["serratus posterior inferior", "external oblique (its costal slips interdigitate)", "lower ribs' intercostals"],
    source: "authored",
  },
  "pectoralis-major": {
    deeper: [
      // Gray 1918 pp. 438–439: "beneath the Pectoralis major"
      { id: "pectoralis-minor", why: "sternocostal part: covers pectoralis minor over ribs 3 to 5" },
      // not stated
      { id: "subclavius", why: "clavicular part: covers subclavius beneath the clavicle" },
      // not stated
      { id: "serratus-anterior", why: "lower lateral border: over the upper digitations of serratus anterior at the axilla" },
      // not stated
      { id: "coracobrachialis", why: "insertion: crosses in front of coracobrachialis near the humerus" },
      // not stated
      { id: "biceps-brachii", why: "insertion: crosses in front of the short head of biceps near the humerus" },
    ],
    unmodelled: ["intercostals over ribs 2 to 6"],
    source: "authored",
  },
  "serratus-anterior": {
    deeper: [],
    unmodelled: ["external intercostals (it lies on ribs 1 to 9 and their intercostal spaces)"],
    source: "authored",
  },
  "gluteus-maximus": {
    deeper: [
      // Gray 1918 pp. 474–475: "Its posterior third is covered by the Glutaeus maximus"
      { id: "gluteus-medius", why: "upper part: covers the posterior gluteus medius below the iliac crest" },
      // not stated
      { id: "piriformis", why: "covers piriformis from the sacrum to the greater trochanter" },
      // not stated
      { id: "short-rotators", why: "covers the gemelli, obturator internus and quadratus femoris" },
      // partly: pp. 474–475, a bursa of its deep surface "on the tuberosity of the ischium"
      { id: "biceps-femoris", why: "lower part: covers the hamstrings' origin on the ischial tuberosity" },
      // partly: as biceps femoris
      { id: "semitendinosus", why: "lower part: covers the hamstrings' origin on the ischial tuberosity" },
      // partly: as biceps femoris
      { id: "semimembranosus", why: "lower part: covers the hamstrings' origin on the ischial tuberosity" },
      // Gray 1918 pp. 474–475: deeper fibres inserted "between the Vastus lateralis and Adductor magnus"
      { id: "adductor-magnus", why: "lower part: covers the posterior adductor magnus near the ischial tuberosity" },
      // Gray 1918 pp. 474–475: a bursa "between the tendon of the muscle and that of the Vastus lateralis"
      { id: "vastus-lateralis", why: "insertion: lies over the upper vastus lateralis at the gluteal tuberosity" },
    ],
    unmodelled: ["sacrotuberous ligament", "coccygeus"],
    source: "authored",
  },
};

/** A cycle among the deeper-neighbour lists, as ids from a sheet back to itself; null if none. */
export function deeperCycle(deps: Record<string, SheetDeps> = DEEPER): string[] | null {
  const state = new Map<string, 1 | 2>();
  const path: string[] = [];
  const visit = (id: string): string[] | null => {
    if (state.get(id) === 2) return null;
    if (state.get(id) === 1) return [...path.slice(path.indexOf(id)), id];
    state.set(id, 1);
    path.push(id);
    for (const d of deps[id]?.deeper ?? []) {
      const c = visit(d.id);
      if (c) return c;
    }
    path.pop();
    state.set(id, 2);
    return null;
  };
  for (const id of Object.keys(deps).sort()) {
    const c = visit(id);
    if (c) return c;
  }
  return null;
}

/**
 * The sheet builder's order: `order` (buildOrder's), changed only where a sheet would come before one of its
 * deeper neighbours. A stable topological sort: of the records free to go next, the earliest in `order` goes,
 * so with no constraint broken the order is `order` itself. Throws on a cycle or on a neighbour no record has.
 */
export function sheetOrder(order: readonly MuscleRecord[], deps: Record<string, SheetDeps> = DEEPER): MuscleRecord[] {
  const cycle = deeperCycle(deps);
  if (cycle) throw new Error(`deeper-neighbour cycle: ${cycle.join(" → ")}`);
  const known = new Set(order.map((r) => r.id));
  for (const [id, d] of Object.entries(deps))
    for (const n of d.deeper) if (!known.has(n.id) && known.has(id)) throw new Error(`${id}: deeper neighbour ${n.id} is not built`);
  const index = new Map(order.map((r, i) => [r.id, i]));
  const waiting = new Map(order.map((r) => [r.id, (deps[r.id]?.deeper ?? []).filter((n) => known.has(n.id)).length]));
  const after = new Map<string, string[]>();
  for (const r of order) for (const n of deps[r.id]?.deeper ?? []) if (known.has(n.id)) after.set(n.id, [...(after.get(n.id) ?? []), r.id]);
  const out: MuscleRecord[] = [];
  const ready = order.filter((r) => waiting.get(r.id) === 0);
  while (ready.length) {
    ready.sort((a, b) => index.get(a.id)! - index.get(b.id)!);
    const r = ready.shift()!;
    out.push(r);
    for (const id of after.get(r.id) ?? []) {
      waiting.set(id, waiting.get(id)! - 1);
      if (waiting.get(id) === 0) ready.push(order[index.get(id)!]);
    }
  }
  return out;
}
