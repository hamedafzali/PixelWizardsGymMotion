// Hash of every final muscle field on the reference body (baseline builder), to compare two builds bit for bit.
const D = process.argv[2];
const { bindPose } = await import(D + "/frames.js"); const { bodyOf, solve } = await import(D + "/index.js");
const A = await import(D + "/anatomy/index.js"); const M = await import(D + "/anatomy/muscle/mesh.js");
const body = bodyOf({}), sk = solve(bindPose(body), body), bones = A.layerOf("skeleton", sk).prims;
const { createHash } = await import("node:crypto"), h = createHash("sha256");
let n = 0;
for (const f of M.fieldsInOrder(sk, bones, 0, {})) { h.update(Buffer.from(f.mid.buffer)); h.update(Buffer.from(f.half.buffer)); h.update(Buffer.from(f.normal.buffer)); n++; }
console.log(n, h.digest("hex"));
