// The head: the template's own face, sized to the skull, given a man's or a woman's features, then eyes, brows, lips and hair.
// Everything here is written in the template's own coordinates (metres, face to +z). Shapes and colours are AUTHORED, by eye.
const st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},bump=(p,c,r)=>Math.exp(-(((Math.abs(p[0])-c[0])/r[0])**2+((p[1]-c[1])/r[1])**2+((p[2]-c[2])/r[2])**2));
const at=(P,v)=>[P[3*v],P[3*v+1],P[3*v+2]],lerp=(a,b,t)=>a+(b-a)*t;
/** What each tint number is (0 bare skin, 1 shirt, 2 shorts come from clothes.mjs). */
export const TINT={skin:0,shirt:1,shorts:2,white:3,pupil:4,iris:5,rim:6,glint:7,hairDark:8,hair:9,hairLight:10,hairLow:19,hairHigh:20,brow:11,lips:12,lipsHalf:13,flush:14,flushHalf:15,beard:16,beardHalf:17,lash:18};
/** Where the template's head goes on this body: one scale, and the crown, chin and mid-head matched. */
export function placeHead(T,MAP,L){const v=k=>at(T.positions,MAP.landmarks[k]),top=v("vertexSkin")[1],chin=v("mentonSkin")[1],mz=(v("glabellaSkin")[2]+v("opisthocranionSkin")[2])/2;
  const s=(L.vertexSkin[1]-L.mentonSkin[1])/(top-chin),o=[0,L.vertexSkin[1]-s*top,(L.glabellaSkin[2]+L.opisthocranionSkin[2])/2-s*mz];
  return{s,o,to:p=>p.map((x,c)=>x*s+o[c]),from:p=>p.map((x,c)=>(x-o[c])/s)}}
/** How much of a template point is head rather than neck: the line runs from under the chin up to the nape. */
const headness=p=>st(1.402,1.45,p[1]+.35*(p[2]-.05));
/** A man's or a woman's features on the template's in-between face. */
function features(p,f){let[x,y,z]=p;const g=(c,r)=>bump(p,c,r),jaw=st(1.505,1.462,y)*st(1.40,1.44,y);
  if(f){x*=1-.09*jaw*st(0,.03,Math.abs(x));x*=1-.12*g([0,1.436,.12],[.03,.016,.03]);z-=.0022*g([0,1.512,.152],[.014,.014,.012]);x*=1-.13*g([.012,1.507,.14],[.012,.014,.02]);
    z+=.0022*g([.006,1.479,.143],[.018,.011,.014]);y+=.0012*g([.008,1.486,.143],[.016,.005,.014])-.0014*g([.004,1.468,.14],[.018,.006,.014]);z-=.0022*g([.02,1.566,.128],[.03,.009,.02]);z+=.0012*g([0,1.595,.135],[.04,.02,.02]);
    y+=.0011*g([.032,1.5505,.118],[.012,.003,.014])}
  else{x*=1+.095*jaw*st(.01,.045,Math.abs(x));y-=.002*g([0,1.436,.12],[.034,.014,.03]);z+=.0042*g([.010,1.441,.128],[.022,.011,.02]);z+=.0022*g([.02,1.566,.128],[.03,.008,.02]);x*=1+.04*g([0,1.522,.14],[.012,.03,.02]);
    z-=.0012*g([.01,1.479,.143],[.02,.012,.014]);y-=.0008*g([.032,1.5505,.118],[.012,.003,.014])}
  return[x,y,z]}
/** The fitted body with the template's head in place of the fitted one, blended down the neck. */
export function withHead(T,pos,H,female){const out=Float32Array.from(pos);
  for(let v=0;v<T.header.vertices;v++){const p=at(T.positions,v),w=headness(p);if(!w||Math.abs(p[0])>.12)continue;const q=H.to(features(p,female));for(let c=0;c<3;c++)out[3*v+c]=lerp(pos[3*v+c],q[c],w)}return out}

const curve=(line,d)=>{for(let i=1;i<line.length;i++)if(d<=line[i][0]){const[a,x]=line[i-1],[b,y]=line[i],h=b-a,t=(d-a)/h,sl=k=>k<=0||k>=line.length-1?0:(line[k+1][1]-line[k-1][1])/(line[k+1][0]-line[k-1][0]),m=sl(i-1)*h,n=sl(i)*h;return x+t*(m+t*(3*(y-x)-2*m-n+t*(2*(x-y)+m+n)))}return line.at(-1)[1]};
/** The hairline: degrees round the head from the front, and its height. */
const LINE={m:[[0,1.619],[18,1.62],[34,1.617],[46,1.605],[55,1.59],[63,1.572],[70,1.549],[76,1.535],[81,1.535],[85,1.555],[91,1.573],[99,1.573],[106,1.555],[113,1.53],[124,1.506],[145,1.49],[180,1.484]],
  f:[[0,1.614],[18,1.614],[34,1.608],[46,1.594],[56,1.578],[66,1.56],[74,1.545],[82,1.545],[87,1.562],[92,1.573],[99,1.573],[106,1.555],[113,1.53],[124,1.508],[145,1.488],[180,1.482]]};
const az=p=>Math.atan2(Math.abs(p[0])*1.25,p[2]-.043)*180/Math.PI;
const hash=(i,k=0)=>{const s=Math.sin(i*127.1+k*311.7)*43758.5453;return s-Math.floor(s)},noise=(x,k)=>{const i=Math.floor(x),f=x-i;return lerp(hash(i,k),hash(i+1,k),f*f*(3-2*f))};
/** Locks of hair as ridges across the way it is combed: -1..1. */
const locks=(u,w)=>.65*(2*noise(u,1)-1)+.35*(2*noise(u*1.9+w,2)-1);
const tone=k=>k<-.38?TINT.hairDark:k<-.12?TINT.hairLow:k<.14?TINT.hair:k<.4?TINT.hairHigh:TINT.hairLight;

/** Split the triangles `pick` chooses in four, curving the new points to the surface; a split edge next to a whole triangle stays straight. */
function refine(m,pick,curved=.75){const{P,I,A,cols,N}=m,n=I.length/3,sel=new Uint8Array(n),use=new Map(),key=(a,b)=>a<b?a+","+b:b+","+a;
  for(let t=0;t<n;t++){sel[t]=pick(I[3*t],I[3*t+1],I[3*t+2])?1:0;for(let e=0;e<3;e++){const k=key(I[3*t+e],I[3*t+(e+1)%3]);use.set(k,(use.get(k)??0)+(sel[t]?1:9))}}
  const mid=new Map(),out=[],mk=(a,b)=>{const k=key(a,b);let v=mid.get(k);if(v!==undefined)return v;v=P.length/3;const p=at(P,a),q=at(P,b),h=p.map((x,c)=>(x+q[c])/2);
    if(use.get(k)===2){const na=at(N,a),nb=at(N,b),da=h.reduce((s,x,c)=>s+(x-p[c])*na[c],0),db=h.reduce((s,x,c)=>s+(x-q[c])*nb[c],0);for(let c=0;c<3;c++)h[c]-=curved*(da*na[c]+db*nb[c])/2}
    P.push(...h);const l=[0,1,2].map(c=>N[3*a+c]+N[3*b+c]),r=Math.hypot(...l)||1;N.push(...l.map(x=>x/r));for(let j=0;j<cols;j++)A.push((A[a*cols+j]+A[b*cols+j])/2);mid.set(k,v);return v};
  for(let t=0;t<n;t++){const[a,b,c]=[I[3*t],I[3*t+1],I[3*t+2]];if(!sel[t]){out.push(a,b,c);continue}const x=mk(a,b),y=mk(b,c),z=mk(c,a);out.push(a,x,z,x,b,y,z,y,c,x,y,z)}m.I=out;return m}
function normals(P,I){const N=new Array(P.length).fill(0);for(let t=0;t<I.length;t+=3){const[a,b,c]=[at(P,I[t]),at(P,I[t+1]),at(P,I[t+2])],u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(let e=0;e<3;e++)for(let k=0;k<3;k++)N[3*I[t+e]+k]+=n[k]}
  for(let v=0;v<N.length;v+=3){const l=Math.hypot(N[v],N[v+1],N[v+2])||1;N[v]/=l;N[v+1]/=l;N[v+2]/=l}return N}

/** Adds the face's colours, eyes, brows and hair to a dressed skin {position,index,tint,carried}: `cols` weights a vertex, the head's is column 2. */
export function finishHead(d,H,female,cols=0){
  const n0=d.position.length/3,tint=Array.from(d.tint),W=cols?d.carried:[],onHead=[];const P=Array.from(d.position);
  // Work in the template's coordinates on the head's own triangles.
  const T=new Array(P.length);for(let v=0;v<n0;v++){const q=H.from(at(P,v));T[3*v]=q[0];T[3*v+1]=q[1];T[3*v+2]=q[2];onHead[v]=tint[v]===0&&q[1]>1.37&&Math.abs(q[0])<.1}
  const body=[],face=[];for(let t=0;t<d.index.length;t+=3){const k=[d.index[t],d.index[t+1],d.index[t+2]];(k.every(v=>onHead[v])?face:body).push(...k)}
  const m={P:T,I:face,A:Array.from(W),cols,N:normals(T,[...body,...face])};
  refine(m,()=>true);
  const near=(v,c,r)=>{const p=at(m.P,v);return Math.abs(Math.abs(p[0])-c[0])<r[0]&&Math.abs(p[1]-c[1])<r[1]&&p[2]>c[2]};
  refine(m,(a,b,c)=>[a,b,c].every(v=>near(v,[0,1.476,.115],[.031,.017])||near(v,[.031,1.546,.09],[.021,.016])));
  // Colours of the skin itself.
  const eye=[.0308,1.5452,.1101],lipTop=x=>1.4765+.0112*(1-(x/.0262)**2)*(1+.12*bump([x,0,0],[.006,0,0],[.004,1,1])-.1*bump([x,0,0],[0,0,0],[.0025,1,1])),lipLow=x=>1.4765-(female?.0112:.0102)*Math.sqrt(Math.max(0,1-(x/.0258)**2));
  for(let v=0;v<m.P.length/3;v++){if(v<n0&&!onHead[v])continue;const p=at(m.P,v),x=Math.abs(p[0]);let t=0;
    if(p[2]>.112&&x<.0262){const e=Math.min(lipTop(x)-p[1],p[1]-lipLow(x));if(e>.0006)t=TINT.lips;else if(e>-.0008)t=TINT.lipsHalf}
    if(!t&&p[2]>.085){const r=Math.hypot(x-eye[0],p[1]-eye[1],p[2]-eye[2]);if(r<.0136&&p[1]>eye[1]+.0018&&x>.0195)t=TINT.lash}
    tint[v]=t}
  const out={P:m.P,tint,I:[...body,...m.I],A:m.A};
  const add=(p,t,w)=>{out.P.push(...p);out.tint.push(t);for(let j=0;j<cols;j++)out.A.push(j===2?1:0);return out.P.length/3-1};
  // The front of the face as a height field, for what lies on it.
  const grid=new Map(),cell=.004,F=m.I;for(let t=0;t<F.length;t+=3){const q=[0,1,2].map(e=>at(m.P,F[t+e]));if(Math.max(...q.map(p=>p[2]))<.07)continue;const x0=Math.floor(Math.min(...q.map(p=>p[0]))/cell),x1=Math.floor(Math.max(...q.map(p=>p[0]))/cell),y0=Math.floor(Math.min(...q.map(p=>p[1]))/cell),y1=Math.floor(Math.max(...q.map(p=>p[1]))/cell);for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){const k=i+","+j;(grid.get(k)??grid.set(k,[]).get(k)).push(q)}}
  const front=(x,y)=>{let z=-1;for(const[a,b,c]of grid.get(Math.floor(x/cell)+","+Math.floor(y/cell))??[]){const e=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(e)<1e-12)continue;const u=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/e,v=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/e;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)z=Math.max(z,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]))}return z};
  // Eyes: a ball in each socket, with iris, pupil and the light it catches.
  for(const s of[1,-1]){const R=.0119,U=40,ring=[0,.07,.14,.2,.26,.34,.42,.49,.55,.62,.8,1,1.25,1.5],o=out.P.length/3;
    for(const th of ring)for(let u=0;u<U;u++){const ph=u/U*2*Math.PI,x=Math.sin(th)*Math.cos(ph),y=Math.sin(th)*Math.sin(ph),g=Math.hypot(x+.17,y-.19);add([s*eye[0]+R*x,eye[1]+R*y,eye[2]+R*Math.cos(th)],g<.075?TINT.glint:th<.23?TINT.pupil:th<.46?TINT.iris:th<.53?TINT.rim:TINT.white)}
    for(let v=0;v<ring.length-1;v++)for(let u=0;u<U;u++){const p=o+v*U+u,q=o+v*U+(u+1)%U;out.I.push(p,p+U,q,q,p+U,q+U)}}
  // Brows: short hairs laid along the ridge, outwards and up, then down past the peak.
  for(const s of[1,-1])for(let i=0;i<230;i++){const t=i/229,j=hash(i,s+5)-.5,full=(female?.0028:.0042)*Math.min(1,.45+3*t)*(1-.6*Math.max(0,t-.55)/.45),X=(female?.0115:.0100)+.0430*t,lift=female?.0055:.0036,Y=(female?1.5675:1.5650)+lift*Math.sin(Math.PI*Math.min(1,t*.86+.02))**1.15*(t<.6?1:1)+j*2*full,a=lerp(.75,-.3,Math.min(1,t*1.25))+.35*(hash(i,9)-.5),l=(female?.0055:.0065)*(1-.35*t),q=[];
    for(const k of[0,.5,1]){const x=X+Math.cos(a)*l*(k-.3),y=Y+Math.sin(a)*l*(k-.3);q.push([x,y,front(x,y)])}if(q.some(p=>p[2]<0))continue;const w=.00048,nx=-Math.sin(a)*w,ny=Math.cos(a)*w,rise=[.0003,.001,.0006];
    const v=q.flatMap((p,k)=>{const e=[1,1,.15][k];return[add([s*(p[0]+nx*e),p[1]+ny*e,p[2]+rise[k]*.6],TINT.brow),add([s*(p[0]-nx*e),p[1]-ny*e,p[2]+rise[k]*.6],TINT.brow),add([s*p[0],p[1],p[2]+rise[k]+.0003],TINT.brow)]});
    for(let k=0;k<2;k++)for(const[a1,b1]of[[0,2],[2,1]]){const A=v[3*k+a1],B=v[3*k+b1],C=v[3*k+3+a1],D=v[3*k+3+b1];s>0?out.I.push(A,B,C,B,D,C):out.I.push(A,C,B,B,C,D)}}
  hair(m,onHead,n0,female,add,out);if(!female)beard(m,add,out);
  const pos=new Array(out.P.length);for(let v=0;v<out.P.length/3;v++){const q=v<n0?at(P,v):H.to(at(out.P,v));for(let c=0;c<3;c++)pos[3*v+c]=q[c]}
  return{...d,position:pos,index:out.I,tint:out.tint,carried:out.A}}

/** A shell of hair over the part of the face or scalp where `field` (metres inside its edge) is positive. */
function shell(m,field,within,lay,size){let s={P:[],I:[],A:[],N:[],cols:0};const map=new Map(),put=v=>{let k=map.get(v);if(k===undefined){k=s.P.length/3;s.P.push(...at(m.P,v));s.N.push(...at(m.N,v));map.set(v,k)}return k};
  for(let t=0;t<m.I.length;t+=3){const k=[m.I[t],m.I[t+1],m.I[t+2]];if(k.some(v=>field(at(m.P,v))>-.012)&&k.every(v=>within(at(m.P,v))))s.I.push(...k.map(put))}
  const wide=(a,b,c)=>[[a,b],[b,c],[c,a]].some(([x,y])=>Math.hypot(...at(s.P,x).map((q,i)=>q-at(s.P,y)[i]))>size);s=refine(refine(s,wide),wide);
  const f=[],N=normals(s.P,s.I),id=new Map(),out=[];for(let v=0;v<s.P.length/3;v++)f.push(field(at(s.P,v)));
  const vert=v=>{let k=id.get(v);if(k===undefined)id.set(v,k=lay(at(s.P,v),at(N,v),f[v]));return k},edge=(a,b)=>{const k=a<b?a+","+b:b+","+a;let v=id.get(k);if(v===undefined){if(a>b)[a,b]=[b,a];const t=f[a]/(f[a]-f[b]),p=at(s.P,a),q=at(s.P,b),x=at(N,a),y=at(N,b);id.set(k,v=lay(p.map((z,c)=>lerp(z,q[c],t)),x.map((z,c)=>lerp(z,y[c],t)),0))}return v};
  return()=>{for(let t=0;t<s.I.length;t+=3){const k=[s.I[t],s.I[t+1],s.I[t+2]],poly=[];for(let e=0;e<3;e++){const a=k[e],b=k[(e+1)%3];if(f[a]>0)poly.push(vert(a));if(f[a]>0!==f[b]>0)poly.push(edge(a,b))}for(let e=1;e<poly.length-1;e++)out.push(poly[0],poly[e],poly[e+1])}return out}}
/** A short trimmed beard and moustache: under the cheek line, over the jaw, clear of the lips. */
const CHEEK=[[0,1.4975],[12,1.4965],[22,1.4905],[34,1.489],[50,1.502],[62,1.525],[70,1.552],[77,1.558],[81,1.53],[86,1.49],[100,1.45],[180,1.40]],JAW=[[0,1.424],[40,1.428],[70,1.445],[90,1.47],[180,1.5]];
function beard(m,add,out){const field=p=>{const a=az(p),x=Math.abs(p[0]);return Math.min(curve(CHEEK,a)-p[1],p[1]-curve(JAW,a),(Math.hypot(x/.0285,(p[1]-1.4762)/.0132)-1)*.0125,(p[2]-.03)*.6)};
  const lay=(p,n,g)=>{const k=locks(p[0]*420+p[2]*160,p[1]*160),r=st(0,.009,g),t=-.0003+.0032*r+.0005*k*r;return add(p.map((x,c)=>x+n[c]*t),g<.0012?21:g<.0032?22:23)};
  for(const k of shell(m,field,p=>p[1]>1.39&&p[1]<1.58,lay,.0028)())out.I.push(k)}

function hair(m,onHead,n0,female,add,out){const line=female?LINE.f:LINE.m;
  // Above the ears the scalp only: the ears stand out past an oval that follows the skull.
  const wide=(y,z)=>.0815*Math.sqrt(Math.max(.05,1-((z-.035)/.125)**2)),above=p=>{const e=.0035-(Math.abs(p[0])-wide(p[1],p[2]));return Math.min(p[1]-curve(line,az(p)),p[1]<1.585&&az(p)>76&&az(p)<128?e:1)};
  // The tie is where a line up and back from the middle of the head leaves the scalp.
  const mid=[0,1.575,.04];let far=0;for(let v=0;v<m.P.length/3;v++){const p=at(m.P,v),d=(p[1]-mid[1])*.62-(p[2]-mid[2])*.785;if(p[1]>1.56&&Math.abs(p[0])<.008&&Math.abs((p[1]-mid[1])*.785+(p[2]-mid[2])*.62)<.008)far=Math.max(far,d)}
  const tie=[0,mid[1]+.62*far,mid[2]-.785*far],style=p=>{const a=az(p),x=p[0];
    if(female){// Drawn back to a bun: locks run to the tie.
      const d=p.map((q,c)=>q-tie[c]),u=Math.atan2(d[0],-(d[1]*.55-d[2]*.83))*10;return{t:.0065+.002*st(1.58,1.64,p[1]),u:u+3*noise(u*.3,7),amp:.0012}}
    // Short back and sides, longer on top, swept up and across from a side parting.
    const top=st(1.592,1.638,p[1]+.1*(Math.max(0,p[2]-.06))),q=st(.06,.125,p[2])*top;return{t:lerp(.0032,.0155,top)+.0085*q,u:x*120+p[2]*30,amp:lerp(.0004,.0026,top)}};
  const lay=(p,n,g)=>{const h=style(p),k=locks(h.u,p[2]*9),r=st(0,female?.012:.014,g),up=lerp(0,.35,st(1.6,1.65,p[1])),D=[n[0],n[1]+up,n[2]-(female?0:.25*st(.1,.14,p[2]))],l=Math.hypot(...D),t=-.0008+(h.t*(.15+.85*r)+h.amp*k*r)*Math.min(1,.35+g/.004);
    return add(p.map((x,c)=>x+D[c]/l*t),tone(k))};
  for(const k of shell(m,above,p=>p[1]>1.47&&!(p[2]>.13&&p[1]<1.6),lay,.0021)())out.I.push(k);
  if(!female)return;
  // The bun: a coil of hair at the back of the crown, and its band.
  const ax=[0,.62,-.785],e1=[1,0,0],e2=[0,.785,.62],C=tie.map((x,c)=>x+ax[c]*.021),U=72,V=30,o=out.P.length/3;
  for(let v=0;v<=V;v++)for(let u=0;u<U;u++){const th=v/V*Math.PI,ph=u/U*2*Math.PI,k=locks(u/U*0+(th*3.2+ph*1.0)*4.2,2),R=.031*(1+.05*k),r=Math.sin(th)*R,h=Math.cos(th)*.023*(1+.04*k);add(C.map((x,c)=>x+(e1[c]*Math.cos(ph)+e2[c]*Math.sin(ph))*r+ax[c]*h),tone(k))}
  for(let v=0;v<V;v++)for(let u=0;u<U;u++){const p=o+v*U+u,q=o+v*U+(u+1)%U;out.I.push(p,q,p+U,q,q+U,p+U)}
}
