// node demo/build.mjs <reference|male|female>: bones, muscles, fat and skin of one body, fat and skin in gym clothes, into demo/data/<body>.bin
import fs from "node:fs";fs.mkdirSync(new URL("data/",import.meta.url),{recursive:true});import {dress} from "./clothes.mjs";import {grip} from "./hands.mjs";import {COLS,wide,moving,sampler,handOnly} from "./moving.mjs";import {placeHead,withHead,finishHead} from "./head.mjs";import {LEAN,trained,waist,warp} from "./shape.mjs";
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
moving(sk,which,body,{s:head.s,o:head.o},{
  bones:()=>{const l=A.layerOf("skeleton",sk),m=meshField(l.prims,.006),k=A.skinOf(l,l.prims,m,.004);return{...m,W:wide(k.index,k.weight,4)}},
  muscles:()=>{const l=placeParts(muscles,sk),m=meshField(l.prims,.006),group=groups(l,m);m.position=warp(m.position,slim);return{...m,W:sampled(m.position),group}},
  fat:()=>{const p=Float32Array.from(e.position,(v,i)=>v-e.normal[i]*.0015),W=sampled(p),d=dress(sk,p,e.index,W,COLS);return{...d,W:d.carried}},
  skin:()=>{const g=grip(T,MAP,r.positions,sk),W=sampled(r.positions);handOnly(W,MAP);const d=finishHead(dress(sk,g.positions,ix,W,COLS),head,f,COLS),o=finishHead(dress(sk,r.positions,ix),head,f);if(o.position.length!==d.position.length)throw Error('open and closed hands differ');return{...d,W:d.carried,hands:g.frames,open:o.position}},
});
/** Per vertex, the muscle group of the nearest muscle (its place in MUSCLES, 255 none), plus 100 where it is mostly tendon. */
function groups(l,m){const sinew=A.sinewOf(l,l.prims,m),p=m.position;return Array.from({length:p.length/3},(_,v)=>{let best=1e9,g=255;for(const i of m.near(v)){const s=l.prims[i];if(s.sub)continue;const d=primDist(s,p[3*v],p[3*v+1],p[3*v+2]);if(d<best){best=d;const n=l.parts[l.part[s.tag]]?.group;g=n?MUSCLES.indexOf(n):99}}return g+(sinew[v]>.5?100:0)})}
