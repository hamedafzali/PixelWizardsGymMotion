// The layered body as the viewer's figure: bones, muscles, fat and dressed skin on one set of bones.
import * as T from "three";
import {dualQuaternionSkinning} from "../dist/three/index.js";
import {MUSCLES} from "../dist/muscles.js";
import {twistFrames,hands} from "./frames.mjs";import {rester,onMat,MAT,ELBOWS} from "./floor.mjs";import {styled,colours} from "./styles.mjs";
export const LAYERS=["bones","muscles","fat","skin"];
export const COL={bones:0xe8dcc4,muscles:0x9c3f35,fat:0xe9c46a,skin:0xd0a07c};
const UNDER=new Set(["e-curl","e-bbcurl","e-ezcurl","e-preacher","e-cablecurl","e-curlm","e-chinup","e-wristcurl","e-cablerow"]);
/** Bare hands on the floor, and what the feet stand on when it is not the floor (metres; the machines' own heights). */
const FLOOR=new Set(["e-pushup","e-burpee","e-mountain","e-plank","e-sideplank"]),GROUND={"e-calfraise":.109,"e-seatcalf":.109,"e-treadmill":.17};
const NEUTRAL=new Set(["e-cablefly","e-pecdeck","e-row","e-closepulldown","e-trapdeadlift","e-elliptical","e-rotary","e-gobletsquat","e-hammercurl","e-farmer","e-lunge","e-splitsquat","e-stepup","e-shrug","e-legpress","e-legcurl","e-legext","e-hacksquat","e-adduct","e-abduct","e-glutekick","e-kneeraise"]);
/** Hands that come down to the floor turn flat on the way (from this height, metres; TUNED). */
const LAND={"e-burpee":.4};
export const hold0=id=>hands(UNDER.has(id)?"under":NEUTRAL.has(id)?"neutral":"over",FLOOR.has(id)?ground(id):null,LAND[id],ELBOWS.has(id)),ground=id=>GROUND[id]??(onMat(id)?MAT:0);
export async function loadBody(which,base="/demo/data/"){
  const r=await fetch(`${base}${which}.bin`);if(!r.ok)throw Error(`${which}: ${r.status}`);return Object.assign(readBody(await r.arrayBuffer()),{which})}
export function readBody(buf){
  const n=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),at=4+n,arr=(A,p)=>p&&new A(buf,at+p[0],p[1]),layers={};
  for(const[k,l]of Object.entries(head.layers))layers[k]={position:arr(Float32Array,l.position),index:arr(Uint32Array,l.index),skinIndex:arr(Uint8Array,l.skinIndex),skinWeight:arr(Float32Array,l.skinWeight),tint:arr(Uint8Array,l.tint),open:arr(Float32Array,l.open),group:arr(Uint8Array,l.group),bind:l.bind};
  return{body:head.body,place:head.place,layers}}
export const basis=(f,m)=>m.set(f.x[0],f.y[0],f.z[0],f.o[0],f.x[1],f.y[1],f.z[1],f.o[1],f.x[2],f.y[2],f.z[2],f.o[2],0,0,0,1);
/** Each frame's neighbour towards the chest, in the order to visit them. */
const PARENT=[[17,0],[18,0],[1,0],[2,1],[16,0],[15,16],[23,17],[24,18],[25,23],[26,24],[3,25],[4,26],[5,3],[6,4],[19,5],[20,6],[21,19],[22,20],[7,21],[8,22],[9,15],[10,15],[11,9],[12,10],[13,11],[14,12],[27,13],[28,14]];
const m0=new T.Matrix4(),q0=new T.Quaternion(),t0=new T.Quaternion();
/** The frames' moves from rest as dual quaternions, 16 numbers a frame (real, dual, spare). Each turns the short way from its
 *  neighbour, settled here once for the body, so points that share frames never disagree about the way round. */
export function moves(F,inv,out){F.forEach((f,i)=>{m0.multiplyMatrices(basis(f,m0),inv[i]);q0.setFromRotationMatrix(m0);const e=m0.elements;t0.set(e[12]/2,e[13]/2,e[14]/2,0).multiply(q0);out.set([q0.x,q0.y,q0.z,q0.w,t0.x,t0.y,t0.z,t0.w,0,0,0,0,0,0,0,0],16*i)});
  for(const[c,p]of PARENT){let d=0;for(let k=0;k<4;k++)d+=out[16*c+k]*out[16*p+k];if(d<0)for(let k=0;k<8;k++)out[16*c+k]*=-1}return out}
/** `show` is read every frame: {bones,muscles,fat,skin: on or off, opacity: the skin's}; its style and beard when the figure is made. */
export function layeredFigure(data,show,idOf){
  return(highlight,who,spec)=>{const group=new T.Group(),id=idOf?.(spec),rest=rester(data.layers.skin,hold0(id),id,ground(id)),parts=[],pulse={value:0};
    const lady=data.which==="female";for(const name of LAYERS){let l=data.layers[name];if(!l)continue;if(name==="skin")l=styled(l,data.place,show.style,lady,show.beard);const g=new T.BufferGeometry();
      g.setAttribute("position",new T.BufferAttribute(l.position,3));g.setIndex(new T.BufferAttribute(l.index,1));
      g.computeVertexNormals();const closed=g.attributes.normal;let open=null;
      if(l.open){g.setAttribute("position",new T.BufferAttribute(l.open,3));g.deleteAttribute("normal");g.computeVertexNormals();open=[g.attributes.position,g.attributes.normal];g.setAttribute("position",new T.BufferAttribute(l.position,3));g.setAttribute("normal",closed)}
      const shut=[g.attributes.position,closed];
      g.setAttribute("skinIndex",new T.BufferAttribute(l.skinIndex,4));g.setAttribute("skinWeight",new T.BufferAttribute(l.skinWeight,4));
      const n=l.position.length/3,c=new Float32Array(3*n),base=new T.Color(COL[name]);let glow=null;
      if(l.tint){const q=colours(show.style,lady);if(name!=="skin")q[0]=base;l.tint.forEach((t,v)=>q[t].toArray(c,3*v))}
      else if(l.group){glow=new Float32Array(n);const lit=[base,new T.Color(0xc8b23a),new T.Color(0xcdf542)],ten=new T.Color(0xd8d2c4);l.group.forEach((x,v)=>{const t=x>=100&&x<255,k=t?x-100:x,h=highlight[MUSCLES[k]]??0;(t?ten:lit[h]).toArray(c,3*v);glow[v]=h===2&&!t?1:0})}
      else for(let v=0;v<n;v++)base.toArray(c,3*v);
      g.setAttribute("color",new T.BufferAttribute(c,3));
      const m=new T.MeshStandardMaterial({vertexColors:true,roughness:name==="skin"?.62:.5,side:name==="skin"?T.DoubleSide:T.FrontSide});m.onBeforeCompile=dualQuaternionSkinning;m.customProgramCacheKey=()=>"layered-dq";
      const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});d.onBeforeCompile=dualQuaternionSkinning;d.customProgramCacheKey=()=>"layered-depth-dq";
      const bones=Array.from({length:l.bind.length},()=>{const b=new T.Bone();b.matrixAutoUpdate=false;group.add(b);return b}),mesh=new T.SkinnedMesh(g,m);
      const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));skeleton.update=function(){if(this.boneTexture)this.boneTexture.needsUpdate=true};mesh.bind(skeleton,new T.Matrix4());mesh.customDepthMaterial=d;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.name=name;group.add(mesh);
      parts.push({name,rest:Object.assign([...l.bind],{floor:ground(id),turns:[],eased:[],toes:[]}),mesh,bones,g,m,d,shut,open,inv:l.bind.map(f=>basis(f,new T.Matrix4()).invert())})}
    
    return{group,update(sk0,p,grips){const{sk,held}=rest(sk0,grips);
        for(const q of parts){const on=q.name==="skin"||q.name==="fat"||true;q.mesh.visible=!!show[q.name]&&on;
          if(!q.mesh.visible)continue;
          if(q.open){const w=grips&&(grips[0]||grips[1])?q.shut:q.open;if(q.g.attributes.position!==w[0]){q.g.setAttribute("position",w[0]);q.g.setAttribute("normal",w[1])}}
          if(q.name==="skin"){const o=show.opacity??1,t=o<1;if(q.m.transparent!==t||q.m.opacity!==o){q.m.transparent=t;q.m.opacity=o;q.m.depthWrite=!t;q.m.needsUpdate=true}q.mesh.castShadow=true}
          moves(twistFrames(sk,held,q.rest),q.inv,q.mesh.skeleton.boneMatrices)}},
      dispose(){for(const q of parts){q.g.dispose();q.m.dispose();q.d.dispose()}}}}}
