// A built body made taller, broader, longer in the limbs, more muscled or heavier, all four layers alike, as `fitBody` does for the
// sculpted figure: every point follows its bones from the old rest pose to the new, stretched along and across them.
import {bodyOf,solve} from "../dist/index.js";
import {fittingPose} from "../dist/anatomy/fit.js";
import {twistFrames} from "./frames.mjs";
/** The factors: height in metres (0 the body's own), the rest against the body as built. AUTHORED ranges, kept to what still looks and moves well. */
export const FACTORS={
  height:{label:"Height",min:1.5,max:2,step:.01,unit:" m"},
  shoulders:{label:"Shoulders",min:.88,max:1.14,step:.01,at:1},hips:{label:"Hips",min:.88,max:1.14,step:.01,at:1},
  arms:{label:"Arm length",min:.92,max:1.08,step:.01,at:1},legs:{label:"Leg length",min:.92,max:1.08,step:.01,at:1},
  muscle:{label:"Muscle",min:.85,max:1.25,step:.01,at:1},fat:{label:"Body fat",min:0,max:1.6,step:.02,at:0},
};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
/** Which main frame carries each of the 29: the trunk's share one, twists go with their limb, toes with their foot. */
const MAIN=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,0,0,0,0,5,6,5,6,3,4,3,4,13,14];
const LIMB={3:"upperArm",4:"upperArm",5:"forearm",6:"forearm",9:"thigh",10:"thigh",11:"shin",12:"shin"};
const local=(f,p)=>{const d=[p[0]-f.o[0],p[1]-f.o[1],p[2]-f.o[2]];return[dot(d,f.x),dot(d,f.y),dot(d,f.z)]},world=(f,l)=>[0,1,2].map(c=>f.o[c]+f.x[c]*l[0]+f.y[c]*l[1]+f.z[c]*l[2]);
/** The built body's own factors. */
export const own=data=>({height:data.body.height,...Object.fromEntries(Object.entries(FACTORS).filter(([,f])=>f.at!==undefined).map(([k,f])=>[k,f.at]))});
export function resize(data,want){
  const s={...own(data),...want},B=data.body,k=s.height/B.height,lady=data.which==="female",M=s.muscle-1,fat=s.fat;
  if(Object.entries(own(data)).every(([n,v])=>Math.abs(s[n]-v)<1e-6))return data;
  const R={hipHalf:s.hips,shoulderHalf:s.shoulders,upperArm:s.arms,forearm:s.arms,thigh:s.legs,shin:s.legs},segments={};
  for(const n of["hipHalf","shoulderHalf","torso","neck","head","upperArm","forearm","thigh","shin","ankle","foot"])segments[n]=B[n]*k*(R[n]??1);
  const body=bodyOf({height:B.scale*k*1.78,segments}),a=solve(fittingPose(B),B),b=solve(fittingPose(body),body),A=twistFrames(a),Z=twistFrames(b);
  // How much a point `l` of a main frame grows across the bone: [side, front and back].
  const grow=(m,l,name)=>{if(name==="bones")return[1,1];const soft=name!=="muscles",f=soft?fat:0;
    if(m===0){const t=l[1]/B.torso,front=st(-.03,.06,l[2]/B.scale),chest=bell(t,.78,.24),belly=bell(t,.22,lady?.26:.3),seat=bell(t,-.12,.26);
      return[1+M*.45*chest+f*((lady?.13:.2)*belly+(lady?.17:.09)*seat+.08*chest),1+M*.6*chest+f*(front*(lady?.3:.48)*belly+(1-front)*((lady?.2:.13)*seat+.1*belly)+.13*chest)]}
    if(m===1)return[1+.35*M+.16*f,1+.35*M+.16*f];
    const n=LIMB[m];if(!n)return[1,1];const t=l[1]/B[n],x=m<5?.8*bell(t,.5,.38):m<7?.6*bell(t,.3,.35):m<11?.65*bell(t,.4,.42):.65*bell(t,.3,.32),y=m<5?.26*bell(t,.35,.42):m<7?.14*bell(t,.25,.4):m<11?(lady?.24:.17)*bell(t,.1,.5):.13*bell(t,.3,.4),q=1+M*x+f*y;return[q,q]};
  const move=(m,p,F,G,name)=>{const l=local(F[m],p),[gx,gz]=grow(m,l,name);let x=k,y=k,z=k;
    if(m===0){x=k*(s.hips+(s.shoulders-s.hips)*Math.min(1,Math.max(0,l[1]/B.torso)))}else y=k*(R[LIMB[m]]??1);
    return world(G[m],[l[0]*x*gx,l[1]*y,l[2]*z*gz])};
  const layers={};
  for(const[name,l]of Object.entries(data.layers)){
    // Hands that close round a handle have frames of their own, kept as they lie in the skeleton's.
    const hands=[7,8].map(h=>{const f=l.bind[h],o=local(A[h],f.o).map(v=>v*k),turn=v=>{const q=[dot(v,A[h].x),dot(v,A[h].y),dot(v,A[h].z)];return[0,1,2].map(c=>Z[h].x[c]*q[0]+Z[h].y[c]*q[1]+Z[h].z[c]*q[2])};return{o:world(Z[h],o),x:turn(f.x),y:turn(f.y),z:turn(f.z)}});
    const bind=twistFrames(b,hands),shift=P=>{if(!P)return P;const out=new Float32Array(P.length);
      for(let v=0;v<P.length/3;v++){const p=[P[3*v],P[3*v+1],P[3*v+2]],w={};for(let j=0;j<4;j++){const q=l.skinWeight[4*v+j];if(q){const m=MAIN[l.skinIndex[4*v+j]];w[m]=(w[m]??0)+q}}
        for(const m in w){const q=move(+m,p,l.bind,bind,name);for(let c=0;c<3;c++)out[3*v+c]+=w[m]*q[c]}}return out};
    layers[name]={...l,position:shift(l.position),open:shift(l.open),bind}}
  const H=data.place;return{...data,body,layers,place:{s:H.s*k,o:world(Z[2],local(A[2],H.o).map(v=>v*k))}}}
/** Sliders for the factors in `box`; `changed(values)` runs once they rest. Returns {values, reset(data)}. */
export function sliders(box,changed){const values={};let wait;const rows={};
  for(const[k,f]of Object.entries(FACTORS)){const l=document.createElement("label"),i=document.createElement("input"),o=document.createElement("output");Object.assign(i,{type:"range",min:f.min,max:f.max,step:f.step});l.append(f.label+" ",i,o);box.append(l);
    const say=()=>o.textContent=k==="height"?(+i.value).toFixed(2)+" m":k==="fat"?`+${Math.round(i.value*100)}%`:Math.round(i.value*100)+"%";
    i.oninput=()=>{values[k]=+i.value;say();clearTimeout(wait);wait=setTimeout(()=>changed(values),120)};rows[k]=v=>{i.value=v;say()}}
  const set=(data,v={})=>{for(const k in values)delete values[k];Object.assign(values,v);for(const[k,x]of Object.entries({...own(data),...v}))rows[k](x)};
  return{values,set}}
/** Factors to and from a page's address. */
export const read=q=>Object.fromEntries(Object.keys(FACTORS).filter(k=>q.has(k)&&isFinite(+q.get(k))).map(k=>[k,Math.max(FACTORS[k].min,Math.min(FACTORS[k].max,+q.get(k)))]));
export const write=(q,v)=>{for(const k in FACTORS)k in v?q.set(k,v[k]):q.delete(k);return q};
