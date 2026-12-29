// node demo/build.mjs <reference|male|female>: bones, muscles, fat and skin of one body, fat and skin in gym clothes, into assets/bodies/<body>.<layer>.bin
import {worked} from "./worked.mjs";
import fs from "node:fs";fs.mkdirSync(new URL("../assets/bodies/",import.meta.url),{recursive:true});import {dress} from "./clothes.mjs";import {grip} from "./hands.mjs";import {COLS,wide,moving,sampler,handOnly,kneecap,onKneecap,kneeTendons} from "./moving.mjs";import {placeHead,withHead,finishHead} from "./head.mjs";import {LEAN,trained,waist,warp} from "./shape.mjs";
const R=new URL("..",import.meta.url).pathname;
const {primDist}=await import(R+"dist/sdf.js"),{MUSCLES}=await import(R+"dist/muscles.js");
const {bodyOf,solve,meshField}=await import(R+"dist/index.js"),A=await import(R+"dist/anatomy/index.js");
const T=A.parseTemplate(fs.readFileSync(R+"assets/anatomy/hm08-body.bin")),MAP=JSON.parse(fs.readFileSync(R+"assets/anatomy/hm08-map.json","utf8"));
const which=process.argv[2]??"reference",f=which==="female",body=which==="reference"?bodyOf({}):A.fitSkeleton({sex:f?"female":"male",stature:f?1.63:1.756}).body;
const sk=solve(A.fittingPose(body),body),muscles=trained(A,A.MUSCULATURE,f),slim=waist(sk,f),lean=LEAN[f?"f":"m"],head=placeHead(T,MAP,A.landmarkPositions(sk,body));
const {place:placeParts}=await import(R+"dist/anatomy/layer.js"),field=A.weightFieldOf(sk),sampled=sampler(field,sk);
const e=A.envelopeOf(sk,{...lean,muscles,female:f?1:0});e.position=warp(e.position,slim);
const r=A.fitTemplate(T,MAP,sk,new A.MeshTarget(e.position,e.normal,e.index),{weightField:field,pins:false,levels:[1000,300,100,40],iterations:4,stepCap:.03});
const ix=[];for(let k=0;k<T.quads.length;k+=4){const[a,b,c,d]=T.quads.slice(k,k+4);ix.push(a,b,c,a,c,d)}
r.positions=withHead(T,r.positions,head,f);
const t=r.report;console.log(which,Object.entries(t.toTarget).map(([k,v])=>`${k} ${v.mean.toFixed(1)}`).join(", "),"| inverted",t.inverted,"| over",t.stages.at(-1).overLimit,"| failures",t.failures.join());

// The same body to move: every layer carries bone weights, and the hands are closed round a handle.
await moving(sk,which,body,{s:head.s,o:head.o},{
  bones:()=>{const l=A.layerOf("skeleton",sk),cap=kneecap(sk),rest=l.prims.filter(s=>!cap(s)),m=meshField(rest,.006),k=A.skinOf(l,rest,m,.004),W=wide(k.index,k.weight,4);
    // The lower ribs are drawn in with the waist, or they come through the muscles over them.
    const p=warp(m.position,slim);for(let v=0;v<p.length/3;v++)if(W[v*COLS]>.5)m.position.set(p.subarray(3*v,3*v+3),3*v);
    // The kneecaps are bones of their own: they glide as the knee bends.
    const c=meshField(l.prims.filter(cap),.004),C=new Float64Array(c.position.length/3*COLS);onKneecap(C,c.position,sk);return join({...m,W},{...c,W:C})},
  // Flat muscles are drawn at least 8 mm thick, and the thinner female ones on a finer grid, or they come out full of pinholes.
  muscles:()=>{const l=placeParts(muscles,sk);for(const s of l.prims)if(s.kind===3&&!s.sub)s.t=s.t.map(t=>Math.max(t,.004));const m=meshField(l.prims,f?.005:.006),group=groups(l,m);m.position=warp(m.position,slim);const W=sampled(m.position);kneeTendons(W,m.position,sk);return{...m,W,group}},
  fat:()=>{const p=Float32Array.from(e.position,(v,i)=>v-e.normal[i]*.0015),W=sampled(p),d=dress(sk,p,e.index,W,COLS);return{...d,W:d.carried}},
  skin:()=>{const g=grip(T,MAP,r.positions,sk),W=sampled(r.positions);handOnly(W,MAP);const d=finishHead(dress(sk,g.positions,ix,W,COLS),head,f,COLS),o=finishHead(dress(sk,r.positions,ix),head,f);if(o.position.length!==d.position.length)throw Error('open and closed hands differ');return{...d,W:d.carried,hands:g.frames,open:o.position}},
});
await worked(which);
/** Per vertex, the muscle group of the nearest muscle (its place in MUSCLES, 255 none), plus 100 where it is mostly tendon. Red fibre takes the group of the nearest fibre, not of a tendon lying beside it. */
function groups(l,m){const sinew=A.sinewOf(l,l.prims,m),p=m.position;return settle(Array.from({length:p.length/3},(_,v)=>{let best=1e9,g=255;for(const i of m.near(v)){const s=l.prims[i];if(s.sub)continue;const d=primDist(s,p[3*v],p[3*v+1],p[3*v+2])+(sinew[v]<=.5&&l.sinew[s.tag]>.5?1:0);if(d<best){best=d;const n=l.parts[l.part[s.tag]]?.group;g=n?MUSCLES.indexOf(n):99}}return g+(sinew[v]>.5?100:0)}),m.index)}
/** The groups with their specks and frayed borders gone: a few times over, each vertex takes the group most of its neighbours have, tendon and fibre each among their own. */
function settle(g,index){const near=g.map(()=>new Set());for(let k=0;k<index.length;k+=3)for(const[a,b]of[[0,1],[1,2],[2,0]]){near[index[k+a]].add(index[k+b]);near[index[k+b]].add(index[k+a])}
  for(let n=0;n<4;n++)g=g.map((x,v)=>{const c=new Map([[x,1.5]]);for(const u of near[v])if((g[u]>99)===(x>99))c.set(g[u],(c.get(g[u])??0)+1);let best=x;for(const[y,k]of c)if(k>c.get(best))best=y;return best});
  // An island inside one other muscle takes that muscle's group, as long as its own muscle shows elsewhere: up to 600 vertices of fibre, 60 of tendon.
  const at=new Int32Array(g.length).fill(-1),all=[],most=new Map();
  for(let v=0;v<g.length;v++){if(at[v]>=0)continue;const own=[v],rim=new Map();at[v]=all.length;for(const x of own)for(const u of near[x])if(g[u]!==g[v])rim.set(g[u],(rim.get(g[u])??0)+1);else if(at[u]<0){at[u]=all.length;own.push(u)}
    all.push([own,rim]);most.set(g[v],Math.max(most.get(g[v])??0,own.length))}
  const out=g.slice();
  for(const[own,rim]of all){const x=g[own[0]];if(!rim.size||own.length>(x>99?60:600)||own.length*4>most.get(x))continue;
    const[y,k]=[...rim].sort((p,q)=>q[1]-p[1])[0];if(y>98||k<.9*[...rim.values()].reduce((p,q)=>p+q))continue;if(process.env.ISLANDS)console.log("island",x,"in",y,own.length);for(const v of own)out[v]=y}
  return out}
/** Two meshes as one. */
function join(a,b){const n=a.position.length/3;return{position:Float32Array.from([...a.position,...b.position]),index:Uint32Array.from([...a.index,...Array.from(b.index,i=>i+n)]),W:Float64Array.from([...a.W,...b.W])}}
