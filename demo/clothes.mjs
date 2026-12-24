// Gym clothes for a standing body: a T-shirt and shorts cut from the surface itself, stood off it and evened out.
// The surface under them is left out. Returns {position,index,tint}: tint 0 skin, 1 shirt, 2 shorts.
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const SLEEVE=.17,LEG=.15,NECK=.075,OFF=.006,DRAPE=.049,HEM=.045; // metres (authored)
/** `carry` (n rows of `cols` numbers, one row a vertex, such as bone weights) comes back as `carried`, a row for every vertex of the result. */
export function dress(sk,pos,idx,carry,cols=0){
  const n=pos.length/3,at=i=>[pos[3*i],pos[3*i+1],pos[3*i+2]],waist=sk.pelvis[1]+.07;
  // The arms are held out from the body, so what lies wider than the shoulder is arm (and hand).
  const cover=p=>{const s=p[0]>=0?0:1,S=sk.shoulder[s],d=sub(sk.elbow[s],S),a=dot(sub(p,S),d)/Math.hypot(...d);
    return Math.min(Math.abs(p[0])>Math.abs(S[0])+(p[1]<sk.hip[s][1]+.1?.12:.05)?SLEEVE-a:9,p[1]-sk.knee[s][1]-LEG,Math.hypot(p[0],p[1]-sk.neck[1],p[2]-.02)-NECK,sk.neck[1]+.012-p[1]-Math.max(0,p[2])*.5)};
  const g=new Float64Array(n);for(let i=0;i<n;i++)g[i]=cover(at(i));
  const nb=Array.from({length:n},()=>new Set()),N=new Float64Array(3*n);
  for(let t=0;t<idx.length;t+=3){const[a,b,c]=[idx[t],idx[t+1],idx[t+2]];nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b);const u=sub(at(b),at(a)),v=sub(at(c),at(a)),m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const q of[a,b,c])for(let k=0;k<3;k++)N[3*q+k]+=m[k]}
  let c=Float64Array.from(pos);
  // Cloth spans the hollows: averaged over about DRAPE whatever the mesh's own spacing, less toward the hems, where it lies on the skin.
  let edge=0,m0=0;for(let i=0;i<n;i+=5)if(g[i]>0)for(const u of nb[i])edge+=Math.hypot(...sub(at(i),at(u))),m0++;edge/=m0;const EVEN=Math.round(4*(DRAPE/edge)**2);
  for(let k=0;k<EVEN;k++){const f=.5,q=c.slice();for(let i=0;i<n;i++)if(g[i]>0&&nb[i].size)for(let j=0;j<3;j++){let m=0;for(const u of nb[i])m+=c[3*u+j];q[3*i+j]+=f*Math.min(1,(g[i]/.06)**2)*(m/nb[i].size-c[3*i+j])}c=q}
  // Where the mesh is much finer than elsewhere the averaging hardly reaches: stretch the cloth straight across those patches.
  let fine=new Uint8Array(n);for(let i=0;i<n;i++)if(g[i]>.02&&nb[i].size){let e=0;for(const u of nb[i])e+=Math.hypot(...sub(at(i),at(u)));if(e/nb[i].size<.6*edge)fine[i]=1}
  for(let k=0;k<3;k++){const q=fine.slice();for(let i=0;i<n;i++)if(fine[i])for(const u of nb[i])if(g[u]>.02)q[u]=1;fine=q}
  for(let k=0;k<600;k++)for(let i=0;i<n;i++)if(fine[i])for(let j=0;j<3;j++){let m=0;for(const u of nb[i])m+=c[3*u+j];c[3*i+j]=m/nb[i].size}
  N.fill(0);for(let t=0;t<idx.length;t+=3){const v=[idx[t],idx[t+1],idx[t+2]],p=v.map(i=>[c[3*i],c[3*i+1],c[3*i+2]]),a=sub(p[1],p[0]),b=sub(p[2],p[0]),m=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];for(const q of v)for(let j=0;j<3;j++)N[3*q+j]+=m[j]}
  let lift=new Float64Array(n);const dir=new Float64Array(3*n);
  for(let i=0;i<n;i++){const l=Math.hypot(N[3*i],N[3*i+1],N[3*i+2])||1,o=OFF*Math.max(.4,Math.min(1,g[i]/.05)),w=[0,1,2].map(j=>N[3*i+j]/l),sunk=dot(sub(at(i),[c[3*i],c[3*i+1],c[3*i+2]]),w);lift[i]=Math.max(0,sunk)+o;dir.set(w,3*i)}
  // Give back what the averaging took off the girth, evenly, so it leaves no bumps.
  for(let k=0;k<EVEN;k++){const q=lift.slice();for(let i=0;i<n;i++)if(nb[i].size){let m=0;for(const u of nb[i])m+=lift[u];q[i]=m/nb[i].size}lift=q}
  for(let i=0;i<n;i++)for(let j=0;j<3;j++)c[3*i+j]+=dir[3*i+j]*(OFF*.5+(Math.max(OFF*.5,Math.min(.025,lift[i]))-OFF*.5)*Math.max(0,Math.min(1,g[i]/.06)));
  const gc=new Float64Array(n),y=new Float64Array(n);for(let i=0;i<n;i++){y[i]=c[3*i+1];gc[i]=g[i]}
  const P=[],I=[],T=[],Cc=[],row=i=>{const o=[];for(let j=0;j<cols;j++)o.push(carry[i*cols+j]);return o};
  // Keep the part of a surface where every field is positive, cutting triangles along its edge.
  const cut=(q,fields,tint)=>{const map=new Map(),put=(key,v)=>{let k=map.get(key);if(k===undefined){k=P.length/3;P.push(v[0],v[1],v[2]);for(let j=0;j<cols;j++)Cc.push(v[3+j]);T.push(tint);map.set(key,k)}return k};
    for(let t=0;t<idx.length;t+=3){let poly=[0,1,2].map(e=>{const i=idx[t+e];return{key:""+i,v:[q[3*i],q[3*i+1],q[3*i+2],...row(i)],f:fields.map(h=>h[i])}});
      for(let h=0;h<fields.length&&poly.length;h++){const out=[];poly.forEach((A,e)=>{const B=poly[(e+1)%poly.length];if(A.f[h]>0)out.push(A);if(A.f[h]>0!==B.f[h]>0){const[X,Y]=A.key<B.key?[A,B]:[B,A],r=X.f[h]/(X.f[h]-Y.f[h]);out.push({key:X.key+"|"+Y.key+"/"+h,v:X.v.map((x,j)=>x+(Y.v[j]-x)*r),f:X.f.map((x,j)=>x+(Y.f[j]-x)*r)})}});poly=out}
      if(poly.length<3)continue;const k=poly.map(x=>put(x.key,x.v));for(let e=1;e<k.length-1;e++)I.push(k[0],k[e],k[e+1])}};
  cut(pos,[g.map(x=>.012-x)],0);// The shirt hangs over the shorts: its hem stands a little further off.
  const s=c.slice();for(let i=0;i<n;i++){const k=Math.max(0,Math.min(1,(waist+.05-y[i])/.07));for(const j of[0,2])s[3*i+j]+=dir[3*i+j]*.007*k*k*(3-2*k)}
  cut(s,[gc,y.map(v=>v-waist+HEM)],1);cut(c,[gc,y.map(v=>waist-v)],2);
  return{position:P,index:I,tint:T,carried:Cc};
}
