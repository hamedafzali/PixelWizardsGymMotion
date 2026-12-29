// The body's frames for skinning: those of boneFrames, then the forearms' twist frames (left 1/3, right 1/3, left 2/3, right 2/3),
// the upper arms' and the toes'. `rest` is the layer's bind frames; without it the frames are the rest pose's own.
import * as T from "three";
import {boneFrames} from "../dist/frames.js";
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mix=(a,b,p,q)=>[0,1,2].map(i=>a[i]*p+b[i]*q);
/** An angle on the turn a joint can reach: up to `top`, or up to half a radian past either end while a movement carries it there (`rest.turns`). */
function wind(a,top,rest,k){if(a>top)a-=2*Math.PI;else if(a<top-2*Math.PI)a+=2*Math.PI;const m=rest?.turns;if(!m)return a;const p=m[k];if(p!==undefined)for(const b of[a-2*Math.PI,a+2*Math.PI])if(b<top+.5&&b>top-2*Math.PI-.5&&Math.abs(b-p)<Math.abs(a-p))a=b;return m[k]=a}
/** The furthest the upper arm turns one way since rest, before it is counted the other way round (radians; the exercises use -1.5 to 3, MEASURED, and this
 *  puts the wrap in the middle of what they do not). */
const TOP=3.9;
/** `hands`: the layer's own hand frames, when its hands are not where the skeleton's are. */
export function twistFrames(sk,hands,rest){
  const F=boneFrames(sk);if(hands)F[7]=hands[0],F[8]=hands[1];
  // The upper arm's turn about its own length since the rest pose, taken out at the shoulder and by half: 23, 24 (none of it), 25, 26 (half).
  for(const i of[0,1]){const s=i?1:-1;let u=F[3+i],a=0;
    if(rest){const c=F[0],r=rest[0],r0=rest[3+i],go=x=>[0,1,2].map(k=>dot(x,r.x)*c.x[k]+dot(x,r.y)*c.y[k]+dot(x,r.z)*c.z[k]),y0=go(r0.y),z0=go(r0.z),v=cross(y0,u.y),q=1+dot(y0,u.y),z=z0.map((x,k)=>x*(q-1)+cross(v,z0)[k]+v[k]*dot(v,z0)/Math.max(q,1e-3));
      a=s*Math.atan2(dot(cross(z,u.z),u.y),dot(z,u.z));a=wind(a,TOP,rest,2+i);
      // A straight arm's elbow can swap the way it faces in a moment: the arm rolls there at a joint's pace.
      const m=rest.eased;if(m){const q=m[i];if(q!==undefined&&Math.abs(a-q)>ROLL){const e=q+Math.sign(a-q)*ROLL;u=F[3+i]=roll(u,e-a);F[5+i]=roll(F[5+i],e-a);a=m[i]=e}else m[i]=a}}
    F[23+i]=roll(u,-a);F[25+i]=roll(u,-a/2)}
  for(const i of[0,1]){const f=F[5+i],h=F[7+i];
    // The palm's turn from the inside of the elbow (0, supinated) through the body's midline (-90, thumb up) to pronated (-180).
    let a=Math.atan2(dot(h.z,f.x),dot(h.z,f.z));a=wind(a,1.4,rest,i);
    for(const k of[1,2])F[19+i+2*(k-1)]=roll(f,a*k/3)}
  for(const i of[0,1])feet(F,i,sk.body.scale,rest);
  return F}
/** A limb's frame turned about its own length (radians, towards x on both sides). */
const roll=(f,a)=>{const c=Math.cos(a),s=Math.sin(a);return{o:f.o,x:mix(f.x,f.z,c,-s),y:f.y,z:mix(f.x,f.z,s,c)}};
/** A foot tipped about its x: positive lifts the heel's end of y, lowering the toes. */
const tip=(f,a,o=f.o)=>{const c=Math.cos(a),s=Math.sin(a);return{o,x:f.x,y:mix(f.y,f.z,c,-s),z:mix(f.y,f.z,s,c)}};
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
/** The ball of the foot in the foot's frame, and the toes' length past it (metres on the reference figure; MEASURED on the template). */
export const BALL={y:.145,z:-.058,sole:.076,toes:.073};
/** A standing foot lies flat, and toes bend up where the floor stops them: frames 27, 28. `feet.floor` is what it stands on. */
export function feet(F,i,k,rest){let f=F[13+i];const h=(rest&&rest.floor)||0;let a=Math.asin(Math.max(-1,Math.min(1,-f.y[1])));
  if(rest){const w=ease((.42-Math.abs(a))/.16)*ease((.135*k+h-f.o[1])/.03);if(w>0&&f.z[1]>0){F[13+i]=f=tip(f,-a*w);a-=a*w}}
  const o=[0,1,2].map(c=>f.o[c]+BALL.y*k*f.y[c]+BALL.z*k*f.z[c]);let b=0;
  if(rest&&a>0&&f.z[1]>0){const low=o[1]-(BALL.sole+BALL.z)*k*f.z[1]-h,s=Math.max(0,Math.min(1,low/(BALL.toes*k)));b=Math.max(0,Math.min(1.15,a-Math.asin(s)));}
  const m=rest?.toes;if(m){const q=m[i];if(q!==undefined)b=Math.max(q-ROLL,Math.min(q+ROLL,b));m[i]=b}
  F[27+i]=tip(f,-b,o)}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
/** How far the wrist bends sideways to line the hand up with its handle (radians; AUTHORED, within the wrist's range). */
const TILT=.5;
/** How high over the floor a bare hand is put down on it, unless told to turn flat from higher up (metres; TUNED). */
const NEAR=.09;
/** Where the grip's centre is over a flat hand's floor and ahead of the wrist (metres on the reference figure; TUNED). */
export const FLAT={up:.03,ahead:.02};
/** Which way up a hand takes a handle: the palm's turn it is nearest to (radians; 0 palm to the inside of the elbow, -90 deg thumb up, -180 deg palm away). */
export const STYLE={over:-2.6,neutral:-1.57,under:-.2};
/** A hand frame maker: holds the handle it is given, palm turned as `style` has it, and never flips over within a movement. */
/** The most a hand rolls on its wrist, and slides, from one frame to the next (radians, metres; TUNED at 60 a second). */
const ROLL=.11,SLIDE=.012;
const quat=f=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(f.x[0],f.y[0],f.z[0],0,f.x[1],f.y[1],f.z[1],0,f.x[2],f.y[2],f.z[2],0,0,0,0,1));
/** As `aim`, eased: a hand moves to where it is wanted at a wrist's pace, measured on the forearm it hangs from. */
export function hands(style,floor,near=NEAR,along=false){const want=aim(style,floor,near,along),was=[null,null];
  return(sk,grips)=>{const F=boneFrames(sk);return want(sk,grips).map((h,i)=>{const s=i?1:-1,flip=f=>({...f,x:f.x.map(v=>v*s)}),f=quat(flip(F[5+i])),off=h.o.map((v,c)=>v-sk.hand[i][c]);let q=f.clone().invert().multiply(quat(flip(h)));const p=was[i];
    if(p){q=p.q.clone().rotateTowards(q,ROLL);const d=off.map((v,c)=>v-p.off[c]),l=Math.hypot(...d);if(l>SLIDE)off.forEach((_,c)=>off[c]=p.off[c]+d[c]*SLIDE/l)}
    was[i]={q,off};const w=f.multiply(q),e=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(w).toArray();return{o:sk.hand[i].map((v,c)=>v+off[c]),x:e(s,0,0),y:e(0,1,0),z:e(0,0,1)}})}}
function aim(style="over",floor=null,near=NEAR,along=false){const last=[null,null];
  return(sk,grips)=>{const F=boneFrames(sk);return[0,1].map(i=>{const f=F[5+i],s=i?-1:1,o=sk.hand[i],y0=unit(o.map((x,c)=>x-sk.elbow[i][c]));
    const off=a=>{let d=a-(last[i]??STYLE[style]);d-=2*Math.PI*Math.round(d/(2*Math.PI));return Math.abs(d)},turn=z=>Math.atan2(dot(z,f.x),dot(z,f.z));
    // A bare hand on the floor lies flat: palm down, fingers ahead of the head, or on along a forearm that lies there too.
    if(floor!==null&&!grips?.[i]&&o[1]<floor+near){const e=along?y0:sk.frame.up,y=unit([e[0],0,e[2]]);return{o:[o[0],o[1]<floor+NEAR?floor+FLAT.up*sk.body.scale:o[1],o[2]].map((x,c)=>x+y[c]*FLAT.ahead*sk.body.scale),x:cross([0,-1,0],y).map(v=>v*s),y,z:[0,-1,0]}}
    const g=grips?.[i];let y=y0,z;
    if(g){let q=unit(g.map((x,c)=>x-y0[c]*dot(g,y0))),lean=Math.asin(Math.max(-1,Math.min(1,dot(g,y0)))),t=Math.max(-TILT,Math.min(TILT,lean));if(Math.abs(lean)<1.2){y=unit(mix(y0,q,Math.cos(t),-Math.sin(t)));q=unit(mix(q,y0,Math.cos(t),Math.sin(t)));z=unit(cross(q,y));const m=z.map(x=>-x);if(off(turn(m))<off(turn(z)))z=m}}
    if(!z){const a=last[i]??STYLE[style==="over"?"neutral":style];z=unit(mix(f.z,f.x,Math.cos(a),Math.sin(a)));z=unit(z.map((x,c)=>x-y[c]*dot(z,y)))}
    last[i]=turn(z);const x=cross(z,y).map(v=>v*s);return{o,x,y,z}})}}
