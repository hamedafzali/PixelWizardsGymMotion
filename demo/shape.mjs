// A trained body: which muscles are fuller than average, how lean it is, and a waist drawn in under the ribs. AUTHORED, by eye.
const st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
const FULL={m:{"pectoralis major":1.45,deltoid:1.3,"posterior deltoid":1.3,"latissimus dorsi":1.5,trapezius:1.2,"biceps brachii":1.25,brachialis:1.15,"triceps brachii":1.25,brachioradialis:1.15,"wrist flexors":1.1,"wrist extensors":1.1,"rectus abdominis":1.15,"gluteus maximus":1.1,"rectus femoris":1.12,"vastus lateralis":1.15,"vastus medialis":1.15,gastrocnemius:1.15},
  f:{"pectoralis major":.8,deltoid:.85,"posterior deltoid":.85,"latissimus dorsi":.9,trapezius:.7,"biceps brachii":.85,brachialis:.85,"triceps brachii":.85,"gluteus maximus":1.15,"gluteus medius":1.05,"rectus femoris":1,"vastus lateralis":1,"vastus medialis":1,gastrocnemius:1}};
export const LEAN={m:{fat:.5,close:.02},f:{fat:.62,close:.022}};
export const trained=(A,parts,f)=>parts.map(p=>{const k=(f?FULL.f:FULL.m)[p.name]??(f?.82:1);return A.builtLike([p],k,k)[0]});
/** The waist's place: moves every soft layer alike, so they stay nested. */
export function waist(sk,f){const H=sk.pelvis[1],k=(sk.neck[1]-H)/.58,cy=H+(f?.15:.135)*k,cz=sk.pelvis[2]-.03;
  return p=>{const[x,y,z]=p,d=(y-cy)/k,w=Math.exp(-((d/(d>0?.115:.085))**2))*(1-st(.19,.215,Math.abs(x)));if(w<.002)return p;
    return[x*(1-(f?.13:.085)*w),y,z>cz?cz+(z-cz)*(1-(f?.13:.15)*w):cz+(z-cz)*(1-.05*w)]}}
export const warp=(P,g)=>{const o=Float32Array.from(P);for(let v=0;v<o.length;v+=3){const q=g([P[v],P[v+1],P[v+2]]);o[v]=q[0];o[v+1]=q[1];o[v+2]=q[2]}return o};
