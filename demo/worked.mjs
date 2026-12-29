// Marks each point of the skin and clothes with the muscle beneath it, so the worked muscles can light up through them.
// `demo/build.mjs` does this last; on its own it marks the bodies already in assets/bodies: node demo/worked.mjs [body…]
import fs from "fs";
import {pack,unpack} from "../dist/layered/pack.js";import {MUSCLES} from "../dist/muscles.js";
const DIR=new URL("../assets/bodies/",import.meta.url).pathname;
/** How deep under the skin or clothes a muscle may lie and still show, metres (AUTHORED: past the thickest fat over a limb, short of the organs' room in the belly). */
const DEEP=.04;
/** The bones a point follows on the head and hands (columns of moving.mjs): no gym muscle shows there. */
const PLAIN=new Set([2,7,8]);
/** The group of the muscle fibre nearest each point (255 none). */
function beneath(S,M){const C=.02,key=(x,y,z)=>`${x},${y},${z}`,cell=v=>Math.floor(v/C),grid=new Map(),p=M.position,g=M.group;
  for(let v=0;v<g.length;v++){if(g[v]>98)continue;const k=key(cell(p[3*v]),cell(p[3*v+1]),cell(p[3*v+2]));grid.has(k)?grid.get(k).push(v):grid.set(k,[v])}
  const R=Math.ceil(DEEP/C),q=S.position;
  return Uint8Array.from({length:q.length/3},(_,v)=>{if(plain(S,v))return 255;const[x,y,z]=q.subarray(3*v,3*v+3),[a,b,c]=[x,y,z].map(cell);let best=DEEP*DEEP,m=255;
    for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)for(let k=-R;k<=R;k++)for(const u of grid.get(key(a+i,b+j,c+k))??[]){const d=(p[3*u]-x)**2+(p[3*u+1]-y)**2+(p[3*u+2]-z)**2;if(d<best){best=d;m=g[u]}}
    return m})}
/** Which of a point's four bones it follows most. */
const most=(w,at)=>[1,2,3].reduce((m,j)=>w[at+j]>w[at+m]?j:m,0);
/** Hair, eyes, face and hands. */
const plain=(S,v)=>S.tint[v]>2||PLAIN.has(S.skinIndex[4*v+most(S.skinWeight,4*v)]);
/** Between the shoulder blades the trapezius lies over the rhomboids and works with them, so from the shoulder joints down it shows as the upper back (AUTHORED), or a row would light up next to nothing. */
const TRAPS=MUSCLES.indexOf("traps"),UPPER=MUSCLES.indexOf("upper back");
const upperBack=(S,g)=>{const y=S.bind[3].o[1];return g.map((x,v)=>x===TRAPS&&S.position[3*v+1]<y?UPPER:x)};
/** Borders with their specks gone: a few times over, each point takes the group most of its neighbours have. */
function smooth(g,index,position){const at=new Map(),id=Int32Array.from(g,(_,v)=>{const k=position.subarray(3*v,3*v+3).join();if(!at.has(k))at.set(k,v);return at.get(k)});
  const near=Array.from(g,()=>new Set());for(let k=0;k<index.length;k+=3)for(const[a,b]of[[0,1],[1,2],[2,0]]){const u=id[index[k+a]],v=id[index[k+b]];near[u].add(v);near[v].add(u)}
  for(let n=0;n<6;n++){const was=g;g=was.map((x,v)=>{const c=new Map([[x,1.5]]);for(const u of near[id[v]])c.set(was[u],(c.get(was[u])??0)+1);let best=x;for(const[y,k]of c)if(k>c.get(best))best=y;return best})}
  return g}
export async function worked(body){const file=l=>`${DIR}${body}.${l}.bin`,open=async l=>unpack(fs.readFileSync(file(l)));
  const{head,layer:S}=await open("skin"),{layer:M}=await open("muscles");S.group=smooth(upperBack({...S,bind:head.bind},beneath(S,M)),S.index,S.position).map((g,v)=>plain(S,v)?255:g);
  fs.writeFileSync(file("skin"),await pack(head,S));
  console.log(`${body}: ${S.group.filter(g=>g<255).length} of ${S.group.length} points lie over a muscle, ${(fs.statSync(file("skin")).size/1e3).toFixed(0)} kB`)}
if(process.argv[1]?.endsWith("worked.mjs"))for(const b of process.argv.length>2?process.argv.slice(2):["reference","male","female"])await worked(b);
