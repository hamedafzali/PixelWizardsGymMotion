import type { Body } from "../body.js";
import type { BoneFrame } from "../frames.js";
import { unpack, type HeadPlace, type LayerMesh } from "./pack.js";

// The ready-built bodies: bones, muscles, fat and dressed skin, each layer a
// file of its own that is fetched when it is wanted.

export const BODY_LAYERS = ["bones", "muscles", "fat", "skin"] as const;
export type BodyLayer = (typeof BODY_LAYERS)[number];
export type LayeredBodyName = "reference" | "male" | "female";

/** A layer's mesh with the frames it was bound in. */
export interface BodyLayerMesh extends LayerMesh {
  bind: BoneFrame[];
}

export interface LayeredBody {
  name: LayeredBodyName;
  /** Its size, for the movement and the machines. */
  body: Body;
  /** The layers fetched so far. */
  layers: Partial<Record<BodyLayer, BodyLayerMesh>>;
  place: HeadPlace;
  /** Fetches more layers into this body. Those already here cost nothing. */
  load(layers: readonly BodyLayer[]): Promise<void>;
}

export interface LoadBodyOptions {
  /** Layers to fetch now. The skin always comes too: grips and floor contact are worked out from it. Default just the skin. */
  layers?: readonly BodyLayer[];
  /** Folder that holds the body files, when they are not served from inside the package. */
  base?: string | URL;
  /** Reads one file, e.g. "male.skin.bin", in place of `fetch`: in Node, say, or from a cache. */
  read?(file: string): BlobPart | Promise<BlobPart>;
}

// Spelled out one by one, so that a bundler can find each file and ship it.
const FILES: Record<LayeredBodyName, Record<BodyLayer, () => URL>> = {
  reference: {
    bones: () => new URL("../../assets/bodies/reference.bones.bin", import.meta.url),
    muscles: () => new URL("../../assets/bodies/reference.muscles.bin", import.meta.url),
    fat: () => new URL("../../assets/bodies/reference.fat.bin", import.meta.url),
    skin: () => new URL("../../assets/bodies/reference.skin.bin", import.meta.url),
  },
  male: {
    bones: () => new URL("../../assets/bodies/male.bones.bin", import.meta.url),
    muscles: () => new URL("../../assets/bodies/male.muscles.bin", import.meta.url),
    fat: () => new URL("../../assets/bodies/male.fat.bin", import.meta.url),
    skin: () => new URL("../../assets/bodies/male.skin.bin", import.meta.url),
  },
  female: {
    bones: () => new URL("../../assets/bodies/female.bones.bin", import.meta.url),
    muscles: () => new URL("../../assets/bodies/female.muscles.bin", import.meta.url),
    fat: () => new URL("../../assets/bodies/female.fat.bin", import.meta.url),
    skin: () => new URL("../../assets/bodies/female.skin.bin", import.meta.url),
  },
};

export const BODY_NAMES = Object.keys(FILES) as LayeredBodyName[];

async function fetchLayer(name: LayeredBodyName, layer: BodyLayer, base?: string | URL): Promise<ArrayBuffer> {
  const file = `${name}.${layer}.bin`;
  const url = base === undefined ? FILES[name][layer]() : `${String(base).replace(/\/?$/, "/")}${file}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  // Many servers answer a wrong address with the app's own page.
  if (r.headers.get("content-type")?.startsWith("text/html")) throw new Error(`${file}: ${url} is a web page, not the body file. With Vite's dev server, add the package to \`optimizeDeps.exclude\`; elsewhere, copy the package's assets/bodies to your site and pass its address as \`base\`.`);
  return r.arrayBuffer();
}

/** Fetches a ready-built body, 0.4 to 1.7 MB a layer. Show it with `layeredFigure`. */
export async function loadBody(name: LayeredBodyName, { layers = [], base, read }: LoadBodyOptions = {}): Promise<LayeredBody> {
  if (!FILES[name]) throw new Error(`loadBody: no body "${name}"; there are ${BODY_NAMES.join(", ")}.`);
  const asked: Partial<Record<BodyLayer, Promise<void>>> = {};
  const meshes: LayeredBody["layers"] = {};
  const fetched = async (layer: BodyLayer) => {
    const { head, layer: mesh } = await unpack(await (read ? read(`${name}.${layer}.bin`) : fetchLayer(name, layer, base)));
    meshes[layer] = { ...mesh, bind: head.bind };
    return head;
  };
  const skin = fetched("skin");
  asked.skin = skin.then(() => undefined);
  // A failure is reported once, by the wait at the end.
  asked.skin.catch(() => {});
  const load = async (more: readonly BodyLayer[]) => {
    await Promise.all(
      more.map(
        (l) =>
          (asked[l] ??= fetched(l).then(
            () => undefined,
            (e) => {
              // A download that failed can be asked for again.
              delete asked[l];
              throw e;
            },
          )),
      ),
    );
  };
  const [{ body, place }] = await Promise.all([skin, load(layers)]);
  return { name, body, place, layers: meshes, load };
}
