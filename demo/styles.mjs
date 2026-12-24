// Ready-made looks: skin, hair, eyes, lips and the shape of the face, put on a built body as it loads. AUTHORED, by eye;
// each is one typical face, not a measure of a people. Tint numbers are head.mjs's.
import * as T from "three";
/** face (0 the built face, about -1 to 1.5): nose = height of the bridge, straight = how level it runs, wide = width at the nostrils, tip = roundness of the tip,
 *  droop = how far the tip hangs, lips = fullness, mouth = how far forward it stands, eye = how open, fold = fullness over the upper lid, slant = outer corner up,
 *  deep = how deep the eyes sit, long = narrower and longer, broad = width across the face, cheek = cheekbones, jaw = width of the jaw, chin = forward and firm.
 *  hair: coil = a fine curl to its surface. */
export const STYLES={
  middleeastern:{label:"Middle Eastern",skin:0xd0a07c,hair:0x1a1310,iris:0x40240f,lips:0xb06c5c,beard:true,face:{nose:1.4,straight:-.5,wide:.1,tip:.1,droop:1,lips:.3,mouth:0,eye:1.1,fold:-.2,slant:0,deep:.6,long:1,broad:-.1,cheek:.3,jaw:.3,chin:.4}},
  mediterranean:{label:"Mediterranean",skin:0xd6a988,hair:0x2e1d13,iris:0x5a3a1c,lips:0xb87064,beard:false,face:{nose:.9,straight:.3,wide:.1,tip:.3,droop:.3,lips:.4,mouth:0,eye:.6,fold:0,slant:0,deep:.4,long:.4,broad:0,cheek:.2,jaw:.6,chin:.3}},
  european:{label:"Northern European",skin:0xe6bda4,hair:0x8a6438,iris:0x4f7390,lips:0xc47f76,beard:false,face:{nose:.8,straight:1,wide:-.8,tip:-.4,droop:-.4,lips:-.9,mouth:-.2,eye:.1,fold:.1,slant:-.2,deep:.8,long:.7,broad:-.2,cheek:0,jaw:.7,chin:.8}},
  african:{label:"African",skin:0x7a4c33,hair:0x0e0a08,iris:0x2c170a,lips:0x7e4338,beard:false,coil:1,face:{nose:-.8,straight:0,wide:1.5,tip:.9,droop:-.2,lips:1.5,mouth:1,eye:.5,fold:0,slant:.2,deep:-.3,long:-.1,broad:.3,cheek:.7,jaw:.2,chin:-.2}},
  eastasian:{label:"East Asian",skin:0xdcb08c,hair:0x120e0d,iris:0x2f1a0c,lips:0xbb7468,beard:false,face:{nose:-1.1,straight:0,wide:.4,tip:.3,droop:-.2,lips:.2,mouth:.2,eye:-.8,fold:1.2,slant:.8,deep:-1,long:-.4,broad:.8,cheek:1,jaw:-.2,chin:-.2}},
  southasian:{label:"South Asian",skin:0xa87450,hair:0x120d0a,iris:0x34190a,lips:0x935347,beard:true,face:{nose:.6,straight:-.2,wide:.7,tip:.8,droop:.4,lips:.8,mouth:.2,eye:1.1,fold:.2,slant:.1,deep:.3,long:0,broad:.2,cheek:.1,jaw:-.2,chin:-.1}},
};
const st=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},g=(x,y,z,c,r)=>Math.exp(-(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2));
/** The width of the whole face at a height, which the eyes move with too. */
const across=(k,y)=>1+.028*(k.broad??0)*st(1.43,1.50,y)*st(1.62,1.58,y);
/** Moves a point of the head (template metres, face to +z) for a face. */
function shape(p,k,female){let[x,y,z]=p;const X=Math.abs(x),h=female?.7:1,f=st(.02,.06,z);// f: the front of the head, clear of the ears
  x*=across(k,y);x*=1-.035*k.long*st(1.44,1.47,y)*st(1.60,1.55,y)*st(.02,.06,X);
  x*=1+(female?.03:.05)*k.jaw*st(1.505,1.462,y)*st(1.40,1.44,y)*st(.01,.045,X);
  // Cheekbones out and forward; the chin forward.
  x*=1+.035*k.cheek*f*g(X,y,z,[.056,1.522,.085],[.024,.017,.05]);z+=.0034*k.cheek*g(X,y,z,[.045,1.523,.105],[.018,.013,.04]);
  z+=.0036*k.chin*g(X,y,z,[0,1.437,.128],[.022,.014,.03]);y-=.0014*k.chin*g(X,y,z,[0,1.430,.12],[.03,.012,.03]);
  // Nose: the root and bridge, the tip, the nostrils.
  z+=h*k.nose*(.0044*g(X,y,z,[0,1.538,.137],[.0085,.015,.03])+.0024*g(X,y,z,[0,1.519,.15],[.009,.012,.02]))+h*k.straight*(.0016*g(X,y,z,[0,1.55,.13],[.008,.010,.025])-.0010*g(X,y,z,[0,1.527,.147],[.008,.008,.02]));
  y-=h*k.droop*.0026*g(X,y,z,[0,1.507,.155],[.011,.009,.014]);
  const tip=g(X,y,z,[.004,1.509,.152],[.009,.009,.014]);x*=1+.17*k.tip*tip;z+=(k.tip>0?-.0006:.0010)*k.tip*tip;
  x*=1+.2*k.wide*g(X,y,z,[.012,1.507,.14],[.011,.011,.02]);if(k.wide>0)z-=.0012*k.wide*g(X,y,z,[0,1.508,.153],[.012,.011,.014]);
  // Mouth.
  z+=.0036*k.mouth*g(X,y,z,[0,1.478,.135],[.026,.018,.03]);
  z+=k.lips*.0022*g(X,y,z,[.006,1.477,.143],[.017,.011,.014]);y+=k.lips*(.0014*g(X,y,z,[.008,1.487,.143],[.016,.005,.014])-.0018*g(X,y,z,[.004,1.467,.14],[.018,.006,.014]));
  // Eyes: how open, the flesh over the lid, the outer corner, and the depth of the socket.
  y+=k.eye*(.0014*g(X,y,z,[.031,1.551,.12],[.014,.0032,.016])-.0005*g(X,y,z,[.031,1.5395,.12],[.013,.0028,.016]));
  z+=k.fold*.0024*g(X,y,z,[.029,1.5565,.118],[.017,.0052,.02]);y-=Math.max(0,k.fold)*.0008*g(X,y,z,[.022,1.5515,.12],[.007,.0035,.016]);
  y+=k.slant*(.0013*g(X,y,z,[.043,1.548,.108],[.008,.006,.02])-.0006*g(X,y,z,[.0175,1.545,.118],[.005,.005,.016]));
  z+=k.deep*(.0018*g(X,y,z,[.024,1.567,.125],[.026,.007,.02])-.0012*g(X,y,z,[.021,1.556,.12],[.009,.006,.02]));
  return[x,y,z]}
const HAIR=new Set([8,9,10,19,20]),wool=(x,y,z)=>Math.sin(x*1500+2*Math.sin(z*900))*Math.sin(y*1500+2*Math.sin(x*1100))*Math.sin(z*1500+2*Math.sin(y*1000));
/** The 24 colours of a look, by tint number, in linear light. */
export function colours(style,female){const s=STYLES[style]??STYLES.middleeastern,c=x=>new T.Color(x),mix=(a,b,t)=>c(a).lerp(c(b),t),hair=k=>k<1?c(s.hair).multiplyScalar(k):c(s.hair).lerp(c(0xffffff),(k-1)*.12),lip=female?c(s.lips):mix(s.lips,s.skin,.4),brow=c(s.hair).multiplyScalar(.75);
  return[c(s.skin),c(0x3a78b5),c(0x2c3240),c(0xf1ede8),c(0x080504),c(s.iris),c(s.iris).multiplyScalar(.35),c(0xffffff),hair(.6),hair(1),hair(1.45),brow,lip,lip.clone().lerp(c(s.skin),.5),mix(s.skin,0xc06050,.2),mix(s.skin,0xc06050,.1),c(s.hair),c(s.hair),mix(0x120b08,s.hair,.3),hair(.8),hair(1.22),mix(s.skin,s.hair,.5),mix(s.skin,s.hair,.85),hair(1.1)]}
export const BEARD=21;
/** A skin layer {position,open?,index,tint} in a look: new positions, the beard kept or left off. `place` is where the head stands: {s,o}. */
export function styled(l,place,style,female,beard){const s=STYLES[style]??STYLES.middleeastern,{s:k,o}=place,move=P=>{if(!P)return P;const q=Float32Array.from(P);for(let v=0;v<l.tint.length;v++){const t=l.tint[v];if(t===1||t===2)continue;const p=[0,1,2].map(c=>(P[3*v+c]-o[c])/k);if(p[1]<1.40||Math.abs(p[0])>.1)continue;
    if(t>=3&&t<=7){q[3*v]+=Math.sign(p[0])*.0308*(across(s.face,1.545)-1)*k;continue}
    const m=shape(p,s.face,female);if(s.coil&&HAIR.has(t)){const w=.0011*s.coil*wool(...p),r=Math.hypot(p[0],p[1]-1.55,p[2]-.04);for(let c=0;c<3;c++)m[c]+=w*(p[c]-[0,1.55,.04][c])/r}
    for(let c=0;c<3;c++)q[3*v+c]=m[c]*k+o[c]}return q};
  let index=l.index;if(!beard){const I=[];for(let t=0;t<index.length;t+=3)if(l.tint[index[t]]<BEARD)I.push(index[t],index[t+1],index[t+2]);index=Uint32Array.from(I)}
  return{...l,position:move(l.position),open:move(l.open),index}}
