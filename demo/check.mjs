// SHAPE='{"height":1.6,"fat":1}' node demo/check.mjs <body> <samples> [ids]
// Runs every exercise with the layered body and measures the skin: floor, stretch, turned-over triangles, handles.
import fs from "node:fs";import * as T from "three";import {moves,readBody,basis,hold0,ground} from "./figure.mjs";import {twistFrames} from "./frames.mjs";import {rester} from "./floor.mjs";import {resize} from "./factors.mjs";
import {GymScene} from "../dist/three/index.js";import {EXERCISE_IDS,MOTIONS,DEVICE} from "../dist/index.js";
const which=process.argv[2]??"reference",N=+(process.argv[3]??8),raw=fs.readFileSync(new URL(`data/${which}.bin`,import.meta.url)),data=resize(Object.assign(readBody(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),{which}),JSON.parse(process.env.SHAPE??"{}")),only=process.argv.slice(4);
const L=data.layers.skin,n=L.position.length/3,inv=L.bind.map(f=>basis(f,new T.Matrix4()).invert());
const M=new Float32Array(16*29);export function pose(pos,F){moves(F,inv,M);
  const out=new Float32Array(3*n),r=new T.Quaternion(),d=new T.Quaternion(),v=new T.Vector3();
  for(let i=0;i<n;i++){const s=[0,0,0,0,0,0,0,0];for(let j=0;j<4;j++){const w=L.skinWeight[4*i+j];if(!w)continue;const b=16*L.skinIndex[4*i+j];for(let k=0;k<8;k++)s[k]+=w*M[b+k]}
    const l=Math.hypot(s[0],s[1],s[2],s[3]);for(let k=0;k<8;k++)s[k]/=l;r.set(s[0],s[1],s[2],s[3]);d.set(s[4],s[5],s[6],s[7]).multiply(r.clone().conjugate());v.set(pos[3*i],pos[3*i+1],pos[3*i+2]).applyQuaternion(r);out[3*i]=v.x+2*d.x;out[3*i+1]=v.y+2*d.y;out[3*i+2]=v.z+2*d.z}return out}
const E=new Map();for(let t=0;t<L.index.length;t+=3)for(let k=0;k<3;k++){const a=L.index[t+k],b=L.index[t+(k+1)%3];E.set(a<b?a*n+b:b*n+a,0)}
const edges=[...E.keys()].map(k=>[Math.floor(k/n),k%n]),len=(P,a,b)=>Math.hypot(P[3*a]-P[3*b],P[3*a+1]-P[3*b+1],P[3*a+2]-P[3*b+2]);
const main=i=>{let m=0,q=0;for(let j=0;j<4;j++)if(L.skinWeight[4*i+j]>m)m=L.skinWeight[4*i+j],q=L.skinIndex[4*i+j];return q};
const NAME=["torso","neck","head","arm","arm","fore","fore","hand","hand","thigh","thigh","shin","shin","foot","foot","pelvis","lumbar","scap","scap","fore","fore","fore","fore","arm","arm","arm","arm","toes","toes"];
const rows=[];
for(const id of only.length?only:EXERCISE_IDS){let g=null;const down=rester(L,hold0(id),id,ground(id)),rest=Object.assign([...L.bind],{floor:ground(id),turns:[],eased:[],toes:[]}),row={id,floor:1,long:1,at:"",big:0,none:0,low:""};
  const fig=()=>({group:new T.Group(),dispose(){},update(sk,p,gr){g=[sk,gr]}}),S=new GymScene({spec:{...MOTIONS[id],device:DEVICE[id]},body:data.body,figure:fig}),rep=S.motion.keys.at(-1)?.t??4,per=S.peakTime*2||4;
  for(let k=0;k<N;k++){S.seek(per*k/N);const[sk0,gr]=g,{sk,held}=down(sk0,gr),F=twistFrames(sk,held,rest),src=gr[0]||gr[1]?L.position:L.open,P=pose(src,F);row.none+=(!gr[0])+(!gr[1]);
    for(let i=0;i<n;i++)if(P[3*i+1]<row.floor)row.floor=P[3*i+1],row.low=NAME[main(i)];let c=0;
    for(const[a,b]of edges){const r0=len(src,a,b);if(r0<.004)continue;const r=len(P,a,b)/r0;if(r>2.2)c++;if(r>row.long)row.long=r,row.at=NAME[main(a)]+"/"+NAME[main(b)]}row.big=Math.max(row.big,c)}
  rows.push(row)}
for(const r of rows)console.log(r.id.padEnd(18),"floor mm",(1e3*r.floor).toFixed(0).padStart(5),r.low.padEnd(7),"stretch x"+r.long.toFixed(1),r.at.padEnd(14),"edges>2.2",String(r.big).padStart(4),"empty hands",r.none+"/"+2*N);
