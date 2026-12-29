// Bone weights for the moving layers, and the file that holds them. Columns: the 19 frames of boneFrames, then two twist
// frames in each forearm (a third and two thirds of the way from the forearm's turn to the hand's).
import fs from "fs";
import {BALL,twistFrames} from "./frames.mjs";import {BODY} from "../dist/rig.js";
export const COLS=29;
const UP=[3,4],SWING=[23,24],HALF=[25,26],FOOT=[13,14],TOES=[27,28],FORE=[5,6],HAND=[7,8],TW=[[19,21],[20,22]];
let skel=null;
/** Rows of COLS weights from index/weight fours. */
export function wide(index,weight,k){const n=index.length/k,W=new Float64Array(n*COLS);for(let v=0;v<n;v++)for(let j=0;j<k;j++)W[v*COLS+index[v*k+j]]+=weight[v*k+j];return W}
/** Weights of points from the body's one weight field. */
export const sampler=(field)=>pos=>{const n=pos.length/3,I=new Uint16Array(4*n),w=new Float32Array(4*n);for(let v=0;v<n;v++)field.sampleInto(pos[3*v],pos[3*v+1],pos[3*v+2],I,w,v);return wide(I,w,4)};
/** The hands' own vertices follow the forearm and hand only, whatever they hang beside. */
export function handOnly(W,MAP){for(const[S,i]of[["L",0],["R",1]])for(const v of MAP.masks["hand"+S]){for(let j=0;j<COLS;j++)W[v*COLS+j]=0;W[v*COLS+HAND[i]]=1}}
/** Shares the forearm's and hand's weight along the forearm, so the hand's turn is spread from elbow to wrist. */
function spread(W,pos,sk){const n=pos.length/3;for(let v=0;v<n;v++)for(const i of[0,1]){const a=W[v*COLS+FORE[i]]+W[v*COLS+HAND[i]];if(a<=0)continue;
  const E=sk.elbow[i],H=sk.hand[i],d=[0,1,2].map(c=>H[c]-E[c]),L=Math.hypot(...d),t=[0,1,2].reduce((m,c)=>m+(pos[3*v+c]-E[c])*d[c],0)/L/(L-.078*sk.body.scale),x=Math.max(0,Math.min(3,t*3)),k=Math.min(2,Math.floor(x)),f=x-k,B=[FORE[i],...TW[i],HAND[i]];
  W[v*COLS+FORE[i]]=W[v*COLS+HAND[i]]=0;W[v*COLS+B[k]]+=a*(1-f);W[v*COLS+B[k+1]]+=a*f}}
/** Shares the upper arm's weight along it, so its turn is spread from the shoulder to the elbow (soft layers only: a bone turns whole). */
function spreadUpper(W,pos,sk){const n=pos.length/3;for(let v=0;v<n;v++)for(const i of[0,1]){const a=W[v*COLS+UP[i]];if(a<=0)continue;
  const S=sk.shoulder[i],E=sk.elbow[i],d=[0,1,2].map(c=>E[c]-S[c]),L2=d.reduce((s,x)=>s+x*x,0),t=[0,1,2].reduce((m,c)=>m+(pos[3*v+c]-S[c])*d[c],0)/L2,x=Math.max(0,Math.min(2,(t-.1)/.35)),k=Math.min(1,Math.floor(x)),f=x-k,B=[SWING[i],HALF[i],UP[i]];
  W[v*COLS+UP[i]]=0;W[v*COLS+B[k]]+=a*(1-f);W[v*COLS+B[k+1]]+=a*f}}
/** Over the outer side of the shoulder the soft layers go with the arm from the head of the humerus down, or the bone comes up through them when the arm is raised (distances TUNED). */
function shoulderCap(W,pos,sk){const k=sk.body.scale,st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
  for(const i of[0,1]){const S=sk.shoulder[i],s=i?-1:1,d=[0,1,2].map(c=>sk.elbow[i][c]-S[c]),L=Math.hypot(...d),y=d.map(x=>x/L),o=[s-s*y[0]*y[0],-s*y[0]*y[1],-s*y[0]*y[2]],O=Math.hypot(...o);
    for(let v=0;v<pos.length/3;v++){const q=[0,1,2].map(c=>pos[3*v+c]-S[c]),h=q[0]*y[0]+q[1]*y[1]+q[2]*y[2];if(h<-.02*k||h>.16*k)continue;
      const R=Math.sqrt(Math.max(1e-9,q[0]*q[0]+q[1]*q[1]+q[2]*q[2]-h*h)),out=(q[0]*o[0]+q[1]*o[1]+q[2]*o[2])/O/R,m=st(.2,.8,out)*st(-.01*k,.045*k,h)*(1-st(.09*k,.16*k,h))*(1-st(.1*k,.13*k,R));if(m<=0)continue;
      for(let j=0;j<COLS;j++)W[v*COLS+j]*=1-m;W[v*COLS+UP[i]]+=m}}}
/** The toes past the ball of the foot follow their own frame. */
function toes(W,pos,F,scale){const n=pos.length/3;for(let v=0;v<n;v++)for(const i of[0,1]){const a=W[v*COLS+FOOT[i]];if(a<=0)continue;const f=F[13+i],y=[0,1,2].reduce((m,c)=>m+(pos[3*v+c]-f.o[c])*f.y[c],0)/scale,t=Math.max(0,Math.min(1,(y-BALL.y+.016)/.032));W[v*COLS+FOOT[i]]=a*(1-t);W[v*COLS+TOES[i]]=a*t}}
/** How much of the knee's bend the kneecap takes (AUTHORED: in life it flexes by about two thirds of the knee's angle, gliding down its groove). */
const GLIDE=.65;
/** Whether a shape of the skeleton is the kneecap's (places in the thigh's frame, metres on the reference figure). */
export const kneecap=(sk,f=twistFrames(sk))=>s=>{const c=s.c??s.a,k=sk.body.scale;return c&&!s.sub&&[0,1].some(i=>{const[x,y,z]=inThigh(f[9+i],c,sk);return Math.hypot(x/k,y-.432,z/k-.029)<.01})};
const inThigh=(f,p,sk)=>{const d=[0,1,2].map(c=>p[c]-f.o[c]),e=a=>d[0]*a[0]+d[1]*a[1]+d[2]*a[2];return[e(f.x),e(f.y)*BODY.thigh/sk.body.thigh,e(f.z)]};
/** Everything of the kneecap bends with it. */
export function onKneecap(W,pos,sk){const f=twistFrames(sk);for(let v=0;v<pos.length/3;v++){const p=[pos[3*v],pos[3*v+1],pos[3*v+2]],i=Math.hypot(...p.map((x,c)=>x-sk.knee[0][c]))<Math.hypot(...p.map((x,c)=>x-sk.knee[1][c]))?0:1;W.fill(0,v*COLS,(v+1)*COLS);W[v*COLS+9+i]=1-GLIDE;W[v*COLS+11+i]=GLIDE}}
/** The tendons over the front of the knee run from the thigh to the kneecap, along it, and on to the shin: their share of the bend rises the same way, so they lie on the bone when it is bent. */
export function kneeTendons(W,pos,sk){const F=twistFrames(sk),k=sk.body.scale,st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
  for(let v=0;v<pos.length/3;v++)for(const i of[0,1]){const[x,y,z]=inThigh(F[9+i],[pos[3*v],pos[3*v+1],pos[3*v+2]],sk);if(y<.31||y>.52)continue;
    const m=st(.012,.024,z/k)*(1-st(.026,.036,Math.abs(x)/k))*st(.31,.35,y)*(1-st(.505,.52,y));if(m<=0)continue;
    const s=GLIDE*st(.345,.41,y)+(1-GLIDE)*st(.45,.492,y);
    for(let j=0;j<COLS;j++)W[v*COLS+j]*=1-m;W[v*COLS+9+i]+=m*(1-s);W[v*COLS+11+i]+=m*s}}
export async function moving(sk,which,body,place,layers){
  const head={body,place,layers:{}},parts=[];let at=0;const put=a=>{const o=at,b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);parts.push(b);at+=b.length;const pad=(4-at%4)%4;if(pad){parts.push(Buffer.alloc(pad));at+=pad}return[o,a.length]};
  for(const[name,make]of Object.entries(layers)){const m=make(),pos=Float32Array.from(m.position),n=pos.length/3;spread(m.W,pos,sk);if(name!=='bones'){shoulderCap(m.W,pos,sk);spreadUpper(m.W,pos,sk)}toes(m.W,pos,twistFrames(sk),sk.body.scale);
    const I=new Uint8Array(4*n),w=new Float32Array(4*n);
    for(let v=0;v<n;v++){const r=[];for(let j=0;j<COLS;j++)if(m.W[v*COLS+j]>1e-4)r.push([m.W[v*COLS+j],j]);r.sort((a,b)=>b[0]-a[0]);r.length=Math.min(4,r.length);const s=r.reduce((x,y)=>x+y[0],0);if(!s)throw Error(name+": vertex without a bone "+v);r.forEach(([x,j],k)=>{I[4*v+k]=j;w[4*v+k]=x/s})}
    const bind=twistFrames(sk,m.hands);
    head.layers[name]={position:put(pos),index:put(Uint32Array.from(m.index)),skinIndex:put(I),skinWeight:put(w),tint:m.tint?put(Uint8Array.from(m.tint)):null,open:m.open?put(Float32Array.from(m.open)):null,group:m.group?put(Uint8Array.from(m.group)):null,bind};
    console.log(which,"moving",name,n,"vertices",m.index.length/3,"triangles")}
  const h=Buffer.from(JSON.stringify(head)),pad=Buffer.alloc((4-(h.length+4)%4)%4,32),len=Buffer.alloc(4);len.writeUInt32LE(h.length+pad.length);
  fs.writeFileSync(new URL(`data/${which}.bin`,import.meta.url),Buffer.concat([len,h,pad,...parts]))}
