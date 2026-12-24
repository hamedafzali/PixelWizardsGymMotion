// Closes the template's open hands round a handle. Returns the fitted surface with both hands gripping, and each hand's
// frame (as boneFrames writes it: origin on the handle's axis, x along the handle to the thumb, y down the forearm, z the palm).
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export const HANDLE=.0165,FLESH=.0095; // a bar's radius, and a finger's half thickness (metres, authored)
const smooth=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
/** Rotation (unit u to unit t) of w. */
const swing=(u,t,w)=>{const v=cross(u,t),c=dot(u,t);return add(add(mul(w,c),cross(v,w)),mul(v,dot(v,w)/(1+c)))};
/** From p, the next joint l away along the line that just touches the circle of radius r round the handle. */
function tangent(p,l,r){const d=Math.hypot(p[0],p[1]);if(d<=r*1.0001){const u=[p[0]/d,p[1]/d];return[p[0]+l*-u[1]*-1,p[1]+l*u[0]*-1]}
  const a=Math.asin(r/d),q=[-p[0]/d,-p[1]/d],c=Math.cos(a),s=Math.sin(a);return[[c*q[0]-s*q[1],s*q[0]+c*q[1]],[c*q[0]+s*q[1],-s*q[0]+c*q[1]]].map(u=>[p[0]+l*u[0],p[1]+l*u[1]])}
export function grip(T,map,positions,sk){
  const X=Float32Array.from(positions),n=X.length/3,at=(q,v)=>[q[3*v],q[3*v+1],q[3*v+2]],nb=Array.from({length:n},()=>new Set());
  for(let k=0;k<T.quads.length;k+=4)for(let e=0;e<4;e++){const a=T.quads[k+e],b=T.quads[k+(e+1)%4];nb[a].add(b);nb[b].add(a)}
  const frames=[],joints=[];
  for(const S of["L","R"]){const s=S==="L"?"l":"r",i=S==="L"?0:1,side=i?-1:1,mask=map.masks["hand"+S],inHand=new Set(mask);
    // A template joint, carried by the surface round it.
    const carry=J=>{const near=mask.map(v=>[len(sub(at(T.positions,v),J)),v]).sort((a,b)=>a[0]-b[0]).slice(0,40).map(x=>x[1]),mean=q=>mul(near.reduce((m,v)=>add(m,at(q,v)),[0,0,0]),1/near.length),a=mean(T.positions),b=mean(positions);
      // The hand is held rigid by the fit up to a turn: find it from the same points.
      return[a,b,near]};
    const R=kabsch(mask.map(v=>at(T.positions,v)),mask.map(v=>at(positions,v)));
    const J=(f,k)=>R(T.header.joints[`${s}-finger-${f}-${k}`]);
    const F=[1,2,3,4,5].map(f=>[1,2,3,4].map(k=>J(f,k)));
    // The palm's own axes.
    const knuckles=mul([1,2,3,4].reduce((m,f)=>add(m,F[f][0]),[0,0,0]),.25),wrist=add(sk.hand[i],mul(unit(sub(sk.elbow[i],sk.hand[i])),.078*sk.body.scale));
    const y=unit(sub(knuckles,wrist)),x0=sub(F[1][0],F[4][0]),x=unit(sub(x0,mul(y,dot(x0,y)))),z=mul(cross(y,x),side); // thumb x, fingers y, palm z: a left hand is left-handed here
    const palm=map.masks["palm"+S],pc=mul(palm.reduce((m,v)=>add(m,at(positions,v)),[0,0,0]),1/palm.length);
    if(dot(sub(pc,knuckles),z)<-.02)console.log("palm side?",S,dot(sub(pc,knuckles),z));
    // The handle lies across the roots of the fingers, against the palm.
    const r=HANDLE+FLESH,o=add(add(add(knuckles,mul(y,-.014)),mul(z,HANDLE+.0125)),mul(x,-.0));
    const H={o,x,y,z},loc=p=>{const d=sub(p,o);return[dot(d,x),dot(d,y),dot(d,z)]},wor=l=>add(o,add(add(mul(x,l[0]),mul(y,l[1])),mul(z,l[2])));
    const Q=F.map(f=>f.map(loc)),G=Q.map(q=>q.map(p=>p.slice()));
    for(let f=1;f<5;f++)for(let k=1;k<4;k++){const l=len(sub(Q[f][k],Q[f][k-1])),p=G[f][k-1],rr=r*(f===4?.94:1);
      // Of the two tangents, the one that carries on round: over the top (+y) and down the palm side (+z).
      const c=tangent([p[1],p[2]],l,rr),turn=u=>p[1]*u[1]-p[2]*u[0],u=c.map?c:[c];const pick=(Array.isArray(c[0])?c:[c]).sort((a,b)=>turn(b)-turn(a))[0];
      const X=Q[f][0][0]*[1,.93,.87,.84][k];G[f][k]=add(p,mul(unit(sub([X,pick[0],pick[1]],p)),l))}
    // The thumb closes the other way, its pad over the first fingertip joints.
    {const goal=add(mix(G[1][2],G[2][2],.35),[.0,-.004,.017]),L=[0,1,2].map(k=>len(sub(Q[0][k+1],Q[0][k])));let p=Q[0].map(q=>q.slice());p[1]=add(p[1],[.0,0,.006]);p[2]=add(p[2],[.004,-.004,.012]);
      for(let it=0;it<60;it++){p[3]=goal.slice();for(let k=2;k>=0;k--)p[k]=add(p[k+1],mul(unit(sub(p[k],p[k+1])),L[k]));p[0]=Q[0][0].slice();for(let k=0;k<3;k++){p[k+1]=add(p[k],mul(unit(sub(p[k+1],p[k])),L[k]));const d=Math.hypot(p[k+1][1],p[k+1][2]);if(d<r+.001){p[k+1][1]*=(r+.001)/d;p[k+1][2]*=(r+.001)/d}}}G[0]=p}
    // Which finger, and how far along it, each vertex is.
    const W=new Map();for(const v of mask){const p=loc(at(positions,v));let best=[1e9];
      for(let f=0;f<5;f++)for(let k=0;k<3;k++){const a=Q[f][k],d=sub(Q[f][k+1],a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/dot(d,d))),e=len(sub(p,add(a,mul(d,t))));if(e<best[0])best=[e,f]}
      const f=best[1],w=[1,0,0,0];
      for(let k=0;k<3;k++){// past joint k, square across the two pieces that meet there
        const before=k?unit(sub(Q[f][k],Q[f][k-1])):unit(sub(Q[f][1],Q[f][0])),after=unit(sub(Q[f][k+1],Q[f][k])),m=unit(add(before,after)),a=dot(sub(p,Q[f][k]),m)/(f===0&&k===0?.03:.016)+.5,g=smooth(a);w[k+1]=g}
      const full=new Float64Array(16);let rest=1;for(let k=3;k>0;k--){const g=Math.min(rest,w[k]);full[1+f*3+k-1]=g;rest-=g}full[0]=rest;W.set(v,full)}
    for(let it=0;it<6;it++){const N=new Map();for(const v of mask){const m=W.get(v).slice();let c=1;for(const u of nb[v])if(inHand.has(u)){const w=W.get(u);for(let j=0;j<16;j++)m[j]+=w[j];c++}N.set(v,m.map(x=>x/c))}for(const[v,w]of N)W.set(v,w)}
    const q0=(f,k)=>{const u=unit(sub(Q[f][k+1],Q[f][k])),t=unit(sub(G[f][k+1],G[f][k]));return p=>add(G[f][k],swing(u,t,sub(p,Q[f][k])))};
    const M=[p=>p];for(let f=0;f<5;f++)for(let k=0;k<3;k++)M.push(q0(f,k));
    for(const v of mask){const p=loc(at(positions,v)),w=W.get(v);let m=[0,0,0];for(let j=0;j<16;j++)if(w[j]>1e-4)m=add(m,mul(M[j](p),w[j]));const q=wor(m);X[3*v]=q[0];X[3*v+1]=q[1];X[3*v+2]=q[2]}
    // Ease the creases the bending leaves inside the knuckles.
    for(let it=0;it<3;it++){const c=mask.map(v=>{const w=W.get(v),mixd=1-Math.max(...w);let m=[0,0,0];for(const u of nb[v])m=add(m,at(X,u));return mix(at(X,v),mul(m,1/nb[v].size),Math.min(.6,mixd*1.2))});mask.forEach((v,j)=>X.set(c[j],3*v))}
    frames.push(H);joints.push({open:Q,closed:G})}
  return{positions:X,frames,joints};
}
/** The rigid motion (with one scale) that best takes points a onto b. */
function kabsch(a,b){const n=a.length,mean=q=>mul(q.reduce(add,[0,0,0]),1/n),ma=mean(a),mb=mean(b),K=[[0,0,0],[0,0,0],[0,0,0]];let va=0;for(let i=0;i<n;i++){const p=sub(a[i],ma),q=sub(b[i],mb);va+=dot(p,p);for(let r=0;r<3;r++)for(let c=0;c<3;c++)K[r][c]+=p[r]*q[c]}
  // Largest eigenvector of Horn's quaternion matrix, by power iteration.
  const[[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]]=K,N=[[xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],[zx-xz,xy+yx,-xx+yy-zz,yz+zy],[xy-yx,zx+xz,yz+zy,-xx-yy+zz]],sh=N.flat().reduce((m,x)=>m+Math.abs(x),0);let e=[1,.1,.1,.1];
  for(let k=0;k<2000;k++){e=N.map((row,r)=>row.reduce((m,x,c)=>m+x*e[c],0)+sh*e[r]);const l=Math.hypot(...e);e=e.map(x=>x/l)}
  const[w,...v]=e,rot=p=>add(p,mul(cross(v,add(cross(v,p),mul(p,w))),2));let num=0;for(let i=0;i<n;i++)num+=dot(rot(sub(a[i],ma)),sub(b[i],mb));const s=num/va;
  return p=>add(mul(rot(sub(p,ma)),s),mb)}
