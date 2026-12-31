// Run node scripts/knots/bake.mjs, then node scripts/build.mjs.
// guides.json contains the original Knots Made Easy trajectories (knots/MIT-knots.txt).
// Positions and compliance are in rope diameters and seconds, with unit particle masses.
import {readFileSync,writeFileSync} from 'node:fs';
const file=name=>new URL(name,import.meta.url);
const guides=JSON.parse(readFileSync(file('guides.json')));
const target=file('../../knots/motion.json');
const motion=JSON.parse(readFileSync(target));
globalThis.window={};
await import('../../knots/ropes.js');
const hz=20,dt=1/hz;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);

// Follow the working tip at a fixed material coordinate. Unused rope feeds
// from outside the camera, so the folded arms never need to grow in length.
function bow(time){
  const u=Math.max(0,(time-12)/1.8);
  const scene=window.drawRope(null,17,0,0,Math.min(time,12),null,0,u);
  return scene.map(([,path],j)=>{
    let i=1;
    return Array.from({length:289},(_,n)=>{
      const s=path.at(-1)[3]-(288-n)*.25;
      while(i<path.length-1&&path[i][3]<s)i++;
      const a=path[i-1],b=path[i];
      const p=s<0?[path[0][0]+(j?-s:s),path[0][1],0]:mix(a,b,(s-a[3])/(b[3]-a[3]));
      return p.slice(0,3).map(v=>v/.64);
    });
  });
}
function recording(track){
  const data=Buffer.from(track.frames,'base64');
  const stride=track.lengths.reduce((a,b)=>a+b)*6;
  return time=>{
    const f=time*10;
    let offset=Math.floor(f)*stride;
    function value(){
      const a=data.readInt16LE(offset),b=offset+stride<data.length?data.readInt16LE(offset+stride):a;
      offset+=2;
      return (a+(b-a)*(f%1))/(track.r*20000);
    }
    return track.lengths.map(n=>Array.from({length:n},()=>[value(),value(),value()]));
  };
}

// Guided XPBD. The recorded hand paths act as soft position targets.
// Length, bending and unilateral contact have separate multipliers per step.
function solve(guide,rest,previous){
  const target=guide.flat(),x=target.map(p=>p.slice()),links=[],contacts=[];
  let start=0;
  const rope=[];
  for(const [j,path] of guide.entries()){
    for(let n=0;n<path.length;n++){
      const i=start+n;
      rope.push(j);
      if(n)links.push({i,j:i-1,d:rest[j],alpha:1e-7/(dt*dt),lambda:0});
      if(n>1)links.push({i,j:i-2,d:2*rest[j],alpha:.005/(dt*dt),lambda:0});
    }
    start+=path.length;
  }
  for(let i=0;i<x.length;i++)for(let j=0;j<i;j++){
    if(rope[i]===rope[j]&&i-j<=3)continue;
    if(Math.abs(x[i][0]-x[j][0])<2&&distance(x[i],x[j])<1.6)
      contacts.push({i,j,d:1.14,alpha:1e-7/(dt*dt),lambda:0});
  }
  const weights=target.map(()=>[0,0,0]);
  function project(c,contact){
    const {i,j,d,alpha}=c,a=x[i],b=x[j],length=distance(a,b);
    if(!length)return;
    const dl=(d-length-alpha*c.lambda)/(2+alpha);
    const normal=contact?Math.max(-c.lambda,dl):dl;
    c.lambda+=normal;
    if(!normal)return;
    const n=[(a[0]-b[0])/length,(a[1]-b[1])/length,(a[2]-b[2])/length];
    let friction;
    if(contact&&previous&&normal>0){
      const relative=n.map((_,k)=>a[k]-previous[i][k]-b[k]+previous[j][k]);
      const along=relative.reduce((sum,v,k)=>sum+v*n[k],0);
      const tangent=relative.map((v,k)=>v-along*n[k]);
      const scale=Math.min(.5,.3*normal/(Math.hypot(...tangent)||1));
      friction=tangent.map(v=>v*scale);
    }
    for(let k=0;k<3;k++){
      const correction=normal*n[k]-(friction?.[k]??0);
      a[k]+=correction;
      b[k]-=correction;
    }
  }
  const alpha=.24/(dt*dt);
  for(let pass=0;pass<100;pass++){
    for(let i=0;i<x.length;i++)for(let k=0;k<3;k++){
      const dl=(target[i][k]-x[i][k]-alpha*weights[i][k])/(1+alpha);
      weights[i][k]+=dl;
      x[i][k]+=dl;
    }
    for(const c of links)project(c,false);
    for(const c of contacts)project(c,true);
  }
  return x;
}
for(const [id,duration] of [[0,17.2],[1,13.9],[17,13.8]]){
  const source=id===17?bow:recording(guides[id]);
  const initial=source(0),lengths=initial.map(p=>p.length);
  const rest=initial.map(path=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)/(path.length-1));
  const diameter=id===17 ? .64 : .024,units=id===17?400:10000;
  const bytes=Buffer.alloc((duration*hz+1)*lengths.reduce((a,b)=>a+b)*6);
  let offset=0,previous;
  for(let frame=0;frame<=duration*hz;frame++){
    previous=solve(source(frame/hz),rest,previous);
    for(const p of previous)for(const v of p){
      bytes.writeInt16LE(Math.round(v*diameter*units),offset);
      offset+=2;
    }
  }
  const restLengths=rest.map((d,i)=>d*(lengths[i]-1)*diameter);
  motion[id]={lengths,restLengths,r:diameter/2,hz,units,frames:bytes.toString('base64')};
  console.log(id,rest,bytes.length);
}
writeFileSync(target,JSON.stringify(motion)+'\n');
