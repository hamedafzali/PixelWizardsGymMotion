// The body put down on what it is on: a lying back, the feet and bare hands rest on the floor or the mat, whatever this body's shape.
// The poses are written for a slimmer figure, so the layered one would lie, stand and lean a little way into the floor.
import {boneFrames} from "../dist/frames.js";
import {feet} from "./frames.mjs";
/** How high a body rests on the mat (metres; the mat is 12 mm thick and gives a little: AUTHORED). */
export const MAT=.01;
/** On the mat; lying on their backs or sitting on it; and up on planted toes. */
const ON=new Set(["e-glutebridge","e-pushup","e-cablecrunch","e-crunch","e-russiantwist","e-plank","e-sideplank","e-hollow","e-deadbug","e-mountain","e-burpee"]);
const LIE=new Set(["e-crunch","e-deadbug","e-hollow","e-russiantwist","e-glutebridge"]),TOES=new Set(["e-plank","e-sideplank","e-pushup"]);
/** Palms that stay down, and forearms that carry the body. */
const PALMS=new Set([...TOES,"e-mountain","e-burpee","e-glutebridge"]);
export const ELBOWS=new Set(["e-plank","e-sideplank"]);
/** Heels that are meant to drop below the step they stand on. */
const HEELS=new Set(["e-calfraise","e-seatcalf"]);
/** A folded seat is flatter than its skin points say: how much lower it sits (metres; TUNED). */
const SEAT={"e-russiantwist":.01};
/** How much of a change in a correction is taken up each frame: quicker out of the floor than back (TUNED at 60 a second). */
const RISE=.6,PACE=.3;
/** The most a part is moved (metres; AUTHORED). */
const MOST=.07;
export const onMat=id=>ON.has(id);
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a);
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},up=(p,d)=>[p[0],p[1]+d,p[2]];
const TRUNK=[0,15,16,17,18],PARTS={trunk:TRUNK,foot0:[13,27],foot1:[14,28],hand0:[7],hand1:[8],fore0:[3,5],fore1:[4,6]};
/** The skin's outermost points on each part, held in the frames that move them. A hand is measured open, as it is on the floor. */
const known=new WeakMap();
function soles(L){if(known.has(L))return known.get(L);const n=L.position.length/3,D=[];
  for(let i=0;i<48;i++){const y=1-2*(i+.5)/48,r=Math.sqrt(1-y*y),a=i*2.39996;D.push([r*Math.cos(a),y,r*Math.sin(a)])}
  const out={};for(const[part,bones]of Object.entries(PARTS)){const best=new Map(),P=part.startsWith("hand")&&L.open||L.position;
    for(const b of bones){const top=D.map(()=>-1e9),at=D.map(()=>-1);
      for(let v=0;v<n;v++){let w=0;for(let j=0;j<4;j++)if(L.skinIndex[4*v+j]===b)w+=L.skinWeight[4*v+j];if(w<.5)continue;
        const x=P[3*v],y=P[3*v+1],z=P[3*v+2];for(let k=0;k<48;k++){const d=x*D[k][0]+y*D[k][1]+z*D[k][2];if(d>top[k])top[k]=d,at[k]=v}}
      for(const v of at)if(v>=0)best.set(v,1)}
    out[part]=[...best.keys()].map(v=>{const p=[0,1,2].map(c=>P[3*v+c]),in_=[];let sum=0;
      for(let j=0;j<4;j++){const b=L.skinIndex[4*v+j],w=L.skinWeight[4*v+j];if(!w||!bones.includes(b))continue;const f=L.bind[b],d=sub(p,f.o);sum+=w;in_.push([b,w,[dot(d,f.x),dot(d,f.y),dot(d,f.z)]])}
      for(const q of in_)q[1]/=sum;return in_})}
  known.set(L,out);return out}
const lowest=(points,F)=>{let low=1e9;for(const p of points){let y=0;for(const[b,w,l]of p){const f=F[b];y+=w*(f.o[1]+f.x[1]*l[0]+f.y[1]*l[1]+f.z[1]*l[2])}if(y<low)low=y}return low};
/** A limb's middle joint again, after its ends have moved: same bones, bent the same way. The far end comes in when it is out of reach. */
function bend(a,j,e,a1,e1){const p=len(sub(j,a)),q=len(sub(e,j));let d=sub(e1,a1),l=len(d);const most=(p+q)*.9995;if(l>most)e1=add(a1,mul(d,most/l)),d=sub(e1,a1),l=most;
  const u=mul(d,1/l),old=sub(e,a),t=mul(old,1/(len(old)||1));let side=sub(j,add(a,mul(t,dot(sub(j,a),t))));side=sub(side,mul(u,dot(side,u)));const s=len(side)||1,x=(p*p-q*q+l*l)/(2*l);
  return[add(add(a1,mul(u,x)),mul(side,Math.sqrt(Math.max(0,p*p-x*x))/s)),e1]}
/** The upper body moved up by `d` over planted toes, the hips part of the way; the hands go by `hand(i)`. */
function lean(sk,d,hand){for(const k of["chest","neck","head"])sk[k]=up(sk[k],d);sk.pelvis=up(sk.pelvis,d*.6);
  const sh=sk.shoulder,hp=sk.hip;sk.shoulder=sh.map(p=>up(p,d));sk.hip=hp.map(p=>up(p,d*.6));
  for(const i of[0,1]){[sk.elbow[i],sk.hand[i]]=bend(sh[i],sk.elbow[i],sk.hand[i],sk.shoulder[i],up(sk.hand[i],hand(i)));[sk.knee[i],sk.ankle[i]]=bend(hp[i],sk.knee[i],sk.ankle[i],sk.hip[i],sk.ankle[i])}}
const cap=x=>Math.max(-MOST,Math.min(MOST,x));
/** Part of the way down for a part a little over the floor, all the way when it is all but on it. */
const settle=d=>d<0?d*ease((.05+d)/.03):d;
/** A figure's own: takes a skeleton and its grips, and returns the skeleton as this body holds it with its hand frames. */
export function rester(L,hold,id,floor=0){const points=L&&soles(L),toes=[],kept={};
  // A correction comes and goes over a few frames, so that no joint snaps.
  const slow=(part,d)=>kept[part]=part in kept?kept[part]+(d-kept[part])*(d>kept[part]?RISE:PACE):d;
  return(sk,grips)=>points?rested(sk,grips,hold,points,id,floor,toes,slow):{sk,held:hold(sk,grips)}}
function rested(sk,grips,hold,points,id,floor,toes,slow){
  sk={...sk,ankle:[...sk.ankle],toe:[...sk.toe],knee:[...sk.knee],hand:[...sk.hand],elbow:[...sk.elbow]};
  if(LIE.has(id)){const d=cap(floor-(SEAT[id]??0)-lowest(points.trunk,boneFrames(sk))),old={hip:sk.hip,shoulder:sk.shoulder};
    for(const k of["pelvis","chest","neck","head"])sk[k]=up(sk[k],d);sk.hip=sk.hip.map(p=>up(p,d));sk.shoulder=sk.shoulder.map(p=>up(p,d));
    // Feet and hands in the air go with the body; those on the floor stay.
    for(const i of[0,1]){const f=d*ease((sk.ankle[i][1]-.12)/.1),h=d*ease((sk.hand[i][1]-.06)/.08),a=sk.ankle[i];
      [sk.knee[i],sk.ankle[i]]=bend(old.hip[i],sk.knee[i],a,sk.hip[i],up(a,f));sk.toe[i]=add(sk.toe[i],sub(sk.ankle[i],a));
      [sk.elbow[i],sk.hand[i]]=bend(old.shoulder[i],sk.elbow[i],sk.hand[i],sk.shoulder[i],up(sk.hand[i],h))}}
  const was=[...toes];
  if(!HEELS.has(id))for(const i of[0,1]){const h=sk.hip[i],k=sk.knee[i],a=sk.ankle[i],t=sk.toe[i];let all=0;
    const put=d=>{[sk.knee[i],sk.ankle[i]]=bend(h,k,a,h,up(a,d));sk.toe[i]=add(t,sub(sk.ankle[i],a))};
    for(let n=0;n<3;n++){const F=boneFrames(sk),m=[...was];feet(F,i,sk.body.scale,{floor,toes:m});toes[i]=m[i];let d=floor-lowest(points["foot"+i],F);
      if(d<0)d=TOES.has(id)?settle(d):Math.max(d,-all);if(Math.abs(d)<5e-4)break;put(all=cap(all+d))}
    put(slow("foot"+i,all))}
  const held=hold(sk,grips);
  const hand=[0,1].map(i=>{if(grips?.[i])return 0;let d=cap(floor-lowest(points["hand"+i],{7:held[0],8:held[1]}));if(d<0)d=PALMS.has(id)?settle(d):0;return slow("hand"+i,d)});
  for(const i of[0,1])if(hand[i])held[i]={...held[i],o:up(held[i].o,hand[i])};
  // Straight arms cannot reach for the floor: in a push-up the body comes with its hands.
  if(id==="e-pushup")lean(sk,(hand[0]+hand[1])/2,i=>hand[i]);
  else for(const i of[0,1])if(hand[i])[sk.elbow[i],sk.hand[i]]=bend(sk.shoulder[i],sk.elbow[i],sk.hand[i],sk.shoulder[i],up(sk.hand[i],hand[i]));
  // A forearm on the floor carries the shoulder over it, and the trunk turns about the toes.
  if(ELBOWS.has(id))for(let n=0;n<6;n++){const F=boneFrames(sk),d=cap(floor-Math.min(...(id==="e-plank"?[0,1]:[0,1].sort((a,b)=>sk.elbow[a][1]-sk.elbow[b][1]).slice(0,1)).map(i=>lowest(points["fore"+i],F))));if(Math.abs(d)<5e-4)break;
    const high=sk.elbow.map(e=>e[1]>=.2);lean(sk,d,i=>high[i]?d*.6:0)}
  return{sk,held}}
