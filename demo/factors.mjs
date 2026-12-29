// Sliders for a body's shape, and its shape in a page's address.
import {SHAPE_FACTORS as FACTORS,shapeOf} from "../dist/layered/index.js";
/** Sliders for the factors in `box`; `changed(values)` runs once they rest. Returns {values, reset(data)}. */
export function sliders(box,changed){const values={};let wait;const rows={};
  for(const[k,f]of Object.entries(FACTORS)){const l=document.createElement("label"),i=document.createElement("input"),o=document.createElement("output");Object.assign(i,{type:"range",min:f.min,max:f.max,step:f.step});l.append(f.label+" ",i,o);box.append(l);
    const say=()=>o.textContent=k==="height"?(+i.value).toFixed(2)+" m":k==="fat"?`+${Math.round(i.value*100)}%`:Math.round(i.value*100)+"%";
    i.oninput=()=>{values[k]=+i.value;say();clearTimeout(wait);wait=setTimeout(()=>changed(values),120)};rows[k]=v=>{i.value=v;say()}}
  const set=(data,v={})=>{for(const k in values)delete values[k];Object.assign(values,v);for(const[k,x]of Object.entries({...shapeOf(data),...v}))rows[k](x)};
  return{values,set}}
/** Factors to and from a page's address. */
export const read=q=>Object.fromEntries(Object.keys(FACTORS).filter(k=>q.has(k)&&isFinite(+q.get(k))).map(k=>[k,Math.max(FACTORS[k].min,Math.min(FACTORS[k].max,+q.get(k)))]));
export const write=(q,v)=>{for(const k in FACTORS)k in v?q.set(k,v[k]):q.delete(k);return q};
