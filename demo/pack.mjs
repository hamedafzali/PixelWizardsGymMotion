// One layer of a body as a small file, and back. Positions are kept to 1/2^17 m (0.008 mm) and bone weights to 1/2^14; numbers are
// stored as steps from their neighbours, low and high bytes apart, which gzip then shrinks well. Points are put in the order the triangles use them.
const STEP=2**17,PART=2**14,COLS=29;
const zig=x=>x<0?-2*x-1:2*x,zag=x=>x&1?-(x+1)/2:x/2;
/** Whole numbers of up to 24 bits, as three runs of bytes. */
const split=a=>{const n=a.length,b=new Uint8Array(3*n);for(let i=0;i<n;i++){const x=a[i];if(!(x>=0&&x<2**24))throw Error("too big to pack: "+x);b[i]=x;b[n+i]=x>>8;b[2*n+i]=x>>16}return b};
const whole=b=>{const n=b.length/3,a=new Uint32Array(n);for(let i=0;i<n;i++)a[i]=b[i]|b[n+i]<<8|b[2*n+i]<<16;return a};
const pipe=async(bytes,by)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
/** `head` is any plain data that goes with the layer {position,index,skinIndex,skinWeight,tint?,group?,open?}. */
export async function pack(head,l){
  const n=l.position.length/3,order=new Uint32Array(n),to=new Int32Array(n).fill(-1);let k=0;
  for(const v of l.index)if(to[v]<0){to[v]=k;order[k++]=v}
  for(let v=0;v<n;v++)if(to[v]<0){to[v]=k;order[k++]=v}
  // A corner is stored as how far back it is from the newest point so far.
  let top=0;const index=Uint32Array.from(l.index,v=>{const d=top-to[v];if(!d)top++;return d});
  const steps=(P,from)=>{const out=new Uint32Array(3*n);for(let c=0;c<3;c++){let was=0;for(let i=0;i<n;i++){const v=order[i],q=Math.round(P[3*v+c]*STEP),d=from?q-Math.round(from[3*v+c]*STEP):q-was;was=q;out[c*n+i]=zig(d)}}return out};
  const bone=new Uint8Array(4*n),weight=new Uint32Array(3*n),last=new Int32Array(COLS);
  for(let i=0;i<n;i++){const v=order[i];for(let j=0;j<4;j++){const b=l.skinIndex[4*v+j];bone[j*n+i]=b;if(j<3){const w=Math.round(l.skinWeight[4*v+j]*PART);weight[j*n+i]=zig(w-last[b]);last[b]=w}}}
  const each=a=>Uint8Array.from(order,v=>a[v]),parts={index:split(index),position:split(steps(l.position)),bone,weight:split(weight)};
  if(l.open)parts.open=split(steps(l.open,l.position));if(l.tint)parts.tint=each(l.tint);if(l.group)parts.group=each(l.group);
  const text=new TextEncoder().encode(JSON.stringify({...head,n,parts:Object.entries(parts).map(([k,b])=>[k,b.length])}));
  return pipe(new Blob([Uint32Array.of(text.length),text,...Object.values(parts)]),new CompressionStream("gzip"))}
/** {head, layer} as `pack` was given them, to the rounding above. */
export async function unpack(bytes){
  const b=await pipe(bytes,new DecompressionStream("gzip")),size=new DataView(b.buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(b.subarray(4,4+size))),{n}=head,p={};let at=4+size;
  for(const[k,len]of head.parts){p[k]=b.subarray(at,at+len);at+=len}
  let top=0;const index=whole(p.index);for(let i=0;i<index.length;i++){const d=index[i];index[i]=top-d;if(!d)top++}
  const steps=(a,from)=>{const w=whole(a),P=new Float32Array(3*n);for(let c=0;c<3;c++){let q=0;for(let i=0;i<n;i++){const d=zag(w[c*n+i]);q=from?d:q+d;P[3*i+c]=(from?from[3*i+c]:0)+q/STEP}}return P};
  const position=steps(p.position),skinIndex=new Uint8Array(4*n),skinWeight=new Float32Array(4*n),w=whole(p.weight),last=new Int32Array(COLS);
  for(let i=0;i<n;i++){let rest=PART;for(let j=0;j<4;j++){const bone=skinIndex[4*i+j]=p.bone[j*n+i];let x=rest;if(j<3){x=last[bone]+=zag(w[j*n+i]);rest-=x}skinWeight[4*i+j]=Math.max(0,x)/PART}}
  const{n:_,parts,...own}=head;
  return{head:own,layer:{position,index,skinIndex,skinWeight,tint:p.tint?.slice()??null,open:p.open?steps(p.open,position):null,group:p.group?.slice()??null}}}
