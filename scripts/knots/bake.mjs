// Run node scripts/knots/bake.mjs, then node scripts/build.mjs.
// guides.json contains the original Knots Made Easy trajectories (knots/MIT-knots.txt).
// Positions and compliance are in rope diameters and seconds, with unit particle masses.
import {readFileSync,writeFileSync} from 'node:fs';
const file=name=>new URL(name,import.meta.url);
const guides=JSON.parse(readFileSync(file('guides.json')));
const target=file('../../knots/motion.json');
const motion=[];
globalThis.window={};
await import('../../knots/ropes.js');
const hz=20,dt=1/hz;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);

// Follow the working tip at a fixed material coordinate. Unused rope feeds
// from outside the camera, so the folded arms never need to grow in length.
function bow(time,id){
  const end=id===17?12:18,u=Math.max(0,(time-end)/1.8);
  const scene=window.drawRope(null,id,0,0,Math.min(time,end),null,0,u);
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
function solve(guide,rest,previous,posts=[],trace=false){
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
    if(Math.abs(x[i][0]-x[j][0])<2.4&&distance(x[i],x[j])<(trace?2.3:1.6))
      contacts.push({i,j,d:trace?1.19:1.14,alpha:1e-7/(dt*dt),lambda:0});
  }
  const movable=x.length;
  for(const [path,radius] of posts){
    // Solid fixtures have zero inverse mass and are never projected.
    for(const point of path){
      const j=x.length;
      x.push(point);
      const d=radius+(trace ? .68 : .62);
      for(let i=0;i<movable;i++)if(distance(point,x[i])<d+.7)
        contacts.push({i,j,d,alpha:1e-7/(dt*dt),lambda:0});
    }
  }
  const weights=target.map(()=>[0,0,0]);
  function project(c,contact){
    const {i,j,d,alpha}=c,a=x[i],b=x[j],length=distance(a,b);
    if(!length)return;
    const fixed=j>=movable;
    const dl=(d-length-alpha*c.lambda)/((fixed?1:2)+alpha);
    const normal=contact?Math.max(-c.lambda,dl):dl;
    c.lambda+=normal;
    if(!normal)return;
    const n=[(a[0]-b[0])/length,(a[1]-b[1])/length,(a[2]-b[2])/length];
    let friction;
    if(contact&&previous&&normal>0){
      const relative=n.map((_,k)=>a[k]-previous[i][k]-(fixed?0:b[k]-previous[j][k]));
      const along=relative.reduce((sum,v,k)=>sum+v*n[k],0);
      const tangent=relative.map((v,k)=>v-along*n[k]);
      const scale=Math.min(.5,.3*normal/(Math.hypot(...tangent)||1));
      friction=tangent.map(v=>v*scale);
    }
    for(let k=0;k<3;k++){
      const correction=normal*n[k]-(friction?.[k]??0);
      a[k]+=correction;
      if(!fixed)b[k]-=correction;
    }
  }
  const alpha=.24/(dt*dt);
  for(let pass=0;pass<100;pass++){
    for(let i=0;i<movable;i++)for(let k=0;k<3;k++){
      const dl=(target[i][k]-x[i][k]-alpha*weights[i][k])/(1+alpha);
      weights[i][k]+=dl;
      x[i][k]+=dl;
    }
    for(const c of links)project(c,false);
    for(const c of contacts)project(c,true);
  }
  return x.slice(0,movable);
}
for(const [id,duration] of [[0,17.2],[1,13.9],[2,9.2],[3,7.6],[6,18],[17,13.8],[20,19.8]]){
  const source=id>=17?time=>bow(time,id):recording(guides[id]);
  const initial=source(0),lengths=initial.map(p=>p.length);
  const rest=initial.map(path=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)/(path.length-1));
  const diameter=id>=17 ? .64 : .024,units=id>=17?400:10000;
  const bytes=Buffer.alloc((duration*hz+1)*lengths.reduce((a,b)=>a+b)*6);
  const posts=id===2?[[Array.from({length:101},(_,i)=>[(i-50)*.0086/diameter,.052/diameter,0]),.016/diameter]]:[];
  let offset=0,previous;
  for(let frame=0;frame<=duration*hz;frame++){
    previous=solve(source(frame/hz),rest,previous,posts);
    for(const p of previous)for(const v of p){
      bytes.writeInt16LE(Math.round(v*diameter*units),offset);
      offset+=2;
    }
  }
  const restLengths=rest.map((d,i)=>d*(lengths[i]-1)*diameter);
  motion[id]={lengths,restLengths,r:diameter/2,hz,units,frames:bytes.toString('base64')};
  console.log(id,rest,bytes.length);
}
// A tracing lesson reveals a prefix of a finished path. Solve the entire
// path against its fixtures before revealing it. Store only the pull
// intervals; the fixed objects are already part of the lesson geometry.
function resample(path,count,diameter){
  let i=1;
  return Array.from({length:count},(_,n)=>{
    const s=path.at(-1)[3]*n/(count-1);
    while(i<path.length-1&&path[i][3]<s)i++;
    const a=path[i-1],b=path[i];
    return mix(a,b,(s-a[3])/(b[3]-a[3])).slice(0,3).map(v=>v/diameter);
  });
}
for(const id of [4,5,7,8,9,10,11,12,13,14,15,16,18,19,21]){
  const original=window.drawRope(null,id);
  const r=original.at(-1)[2],diameter=2*r,units=1000;
  const moving=id===14?2:1;
  const posts=original.slice(0,-moving).map(([,path,radius])=>[
    resample(path,Math.ceil(path.at(-1)[3]/diameter*3),diameter),radius/diameter]);
  const lengths=original.slice(-moving).map(([,path])=>Math.ceil(path.at(-1)[3]/diameter*2.6)+1);
  const steps=id===16?50:10;
  const bytes=Buffer.alloc((steps+1)*lengths.reduce((a,b)=>a+b)*6);
  let offset=0,previous;
  for(let f=0;f<=steps;f++){
    const pose=f?window.drawRope(null,id,0,0,12,null,0,f/steps):original;
    const guide=pose.slice(-moving).map(([,path],j)=>resample(path,lengths[j],diameter));
    const rest=pose.slice(-moving).map(([,path],j)=>path.at(-1)[3]/diameter/(lengths[j]-1));
    previous=solve(guide,rest,previous,posts,true);
    for(const p of previous)for(const v of p){
      bytes.writeInt16LE(Math.round(v*diameter*units),offset);
      offset+=2;
    }
  }
  motion[id]={trace:true,lengths,r,hz:steps,units,frames:bytes.toString('base64')};
}
writeFileSync(target,JSON.stringify(motion)+'\n');
