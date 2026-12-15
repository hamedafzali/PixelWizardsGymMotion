const fs=require("fs");const R=process.argv[2];const B=["ref","male","female","varied"];
const ld=(v,b,s)=>JSON.parse(fs.readFileSync(`${R}/${v}/${b}-${s}.json`));
const q=(xs,p)=>{const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.ceil(p*s.length)-1)]};
const med=xs=>{const s=[...xs].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const K=["trapezius/trapezius","serratus-anterior/superior","serratus-anterior/intermediate","serratus-anterior/inferior","pectoralis-major/pectoralis-major","latissimus-dorsi/latissimus-dorsi","gluteus-maximus/gluteus-maximus"];
for(const v of ["base","part"]){console.log("##",v);
 for(const k of K){
  let line=k.replace(/\/.*-?/,"")+" "+k.split("/")[1]+": ";
  for(const stage of ["raw","laid","final"]){
   const s0=B.map(b=>ld(v,b,0).stages[stage][k].selfX);
   const sp=B.flatMap(b=>[1,2,3,4].map(s=>ld(v,b,s).stages[stage][k].selfX));
   line+=`${stage} s0 ${s0.join("/")} pert ${Math.max(...sp)}/${q(sp,.9)}/${med(sp)}; `;
  }
  const all=B.flatMap(b=>[0,1,2,3,4].map(s=>ld(v,b,s).stages.final[k]));
  const lr=B.flatMap(b=>[0,1,2,3,4].map(s=>ld(v,b,s).stages.laid[k].ratio));
  console.log(line);
  console.log(`   final ratio ${Math.min(...all.map(r=>r.ratio)).toFixed(4)}–${Math.max(...all.map(r=>r.ratio)).toFixed(4)} (laid ${Math.min(...lr).toFixed(4)}–${Math.max(...lr).toFixed(4)}) bone ${(Math.max(...all.map(r=>r.bone))*1000).toFixed(1)} overlap ${(Math.max(...all.map(r=>r.overlapWorst))*1000).toFixed(1)} mm, runs with overlap ${all.filter(r=>r.overlapPairs).length}/20 [${[...new Set(all.filter(r=>r.overlapPairs).map(r=>r.overlapWith))].join(",")}] cont fail ${all.filter(r=>r.fails.includes("continuity")).length}/20 cpu med ${med(all.map(r=>r.cpu??0)).toFixed(1)}`);
 }
 const cpu=B.flatMap(b=>[0,1,2,3,4].map(s=>ld(v,b,s).cpuS));console.log("run cpu",Math.min(...cpu),Math.max(...cpu),"med",med(cpu));
 const rep=JSON.parse(fs.readFileSync(`${R}/${v}/repeat-ref-1.json`));console.log("repeat ref-1 hash equal:",rep.hash===ld(v,"ref",1).hash, rep.hash.slice(0,12));
 for(const k of ["serratus-anterior/superior","serratus-anterior/intermediate","serratus-anterior/inferior","trapezius/trapezius"]){
  const ns=B.flatMap(b=>[1,2,3,4].map(s=>ld(v,b,s).noise[k]));
  console.log(`   noise ${k}: minThick ${Math.min(...ns.map(n=>n.minThickMm))}–${Math.max(...ns.map(n=>n.minThickMm))} mm, maxDisp ${Math.max(...ns.map(n=>n.maxDispMm))} mm, disp/thick max ${Math.max(...ns.map(n=>n.dispOverThickMax))} (p90 over runs ${q(ns.map(n=>n.dispOverThickMax),.9)}), p90-node max ${Math.max(...ns.map(n=>n.dispOverThickP90))}`);
 }
}
// Same noise across variants?
const a=ld("base","ref",1).noise,b=ld("part","ref",1).noise;console.log("serratus noise identical base vs part:",JSON.stringify(a["serratus-anterior/superior"])===JSON.stringify(b["serratus-anterior/superior"]));
// part vs base diffs per body, final trapezius
for(const b of B)console.log(b,"trap final selfX base/part by seed",[0,1,2,3,4].map(s=>ld("base",b,s).stages.final["trapezius/trapezius"].selfX+"/"+ld("part",b,s).stages.final["trapezius/trapezius"].selfX).join(" "));
