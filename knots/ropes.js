// Catmull-Rom splines in model coordinates. Positive z faces the viewer.
window.drawRope=(()=>{
  const orange=[245,116,38],blue=[44,145,230],green=[13,177,142],gold=[245,173,33],red=[230,73,71],purple=[140,104,219];
  const bar=[[ -7,0,0],[7,0,0]];
  // Both gold ends pass through the blue eye. The return bend
  // wraps around both blue strands on the far side.
  function bight(arm,tip){
    return [...arm,tip,...arm.slice().reverse().map(([x,y,z])=>[x,-y,z])];
  }
  const reefBlue=bight([
    [-7.6,1.65,0],[-4.5,1.4,.42],[-3.15,1.36,.86],[-1,1.5,-.74],
    [0,2.1,-.38],[1.8,2.25,.4],[2.8,1.3,.86]
  ],[3.1,0,.92]);
  const reefGold=bight([
    [7.6,1.55,0],[4.4,1,0],[2.8,.89,-.88],[1,.77,-.7],
    [0,.82,.39],[-1,1.55,1.05],[-2,2.65,.7],[-2.95,2.5,-.45],[-3.15,1.36,-.95]
  ],[-3.15,0,-.96]);
  // Follow the working end through four alternating crossings.
  const fig=[
    [-8,-.4,0],[-5.7,-.85,0],[-3.6,0,-.91],[0,2.1,.91],
    [3.6,0,-.91],[4.3,-2.5,0],[2.8,-3.6,.6],[0,-2.1,.91],
    [0,0,0],[0,2.1,-.91],[-2.8,3.6,-.6],[-4.3,2.5,0],
    [-3.6,0,.91],[0,-2.1,-.91],[3.6,0,.91],[5.7,.85,0],[8,.4,0]
  ];
  const over=[[-7,2],[-4,1.65],[-2.8,0,.9],[ -1.5,-1.7],[0,0,-.9],[1.5,1.7],[2.8,0,.9],[4,-1.8],[3,-3],[0,-3.35],[-3,-3],[-4,-1.8],[-2.8,0,-.9],[-1.5,1.7],[0,0,.9],[1.5,-1.7],[2.8,0,-.9],[4,1.65],[7,2]];
  const cow=[[-2,4],[-1,1.6,1.8],[-1,-1,1.9],[-1,-2.2],[-1,0,-2],[-1.3,1.7,-1.6],[-2.4,2.3],[-2,2,2.6],[0,1.6,3],[2,2,2.6],[2.4,2.3],[1.3,1.7,-1.6],[1,0,-2],[1,-2.2],[1,-1,1.9],[1,1.6,1.8],[2,4]];
  const clove=[[-2.8,4,2],[-1,0,2],[-1,-2.2],[-1,0,-2],[-2.5,2.2],[-2.4,1.6,2.2],[0,0,3.5],[2.4,-1.6,2.2],[2.5,-2.2],[1,0,-2],[1,2.2],[1,0,2],[2.8,-4,2]];
  const models=[
    [[orange,fig.map(([x,y,z])=>[.98*x-.2*y,.2*x+.98*y,z])]],[[blue,reefBlue],[gold,reefGold]],
    [[green,clove]],[[gold,over]],[[purple,cow]],[[red,[[-6,3,2],[-2,1,2],[-1,-2.2],[0,0,-2],[1,2.2],[2,0,2],[3,-2.2],[6,-3,-2]]]]
  ];
  function sample(path){
    const p=path.map(([x,y,z=0])=>[x,y,z]),out=[];
    let length=0;
    for(let i=0;i<p.length-1;i++){
      const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;
      const n=Math.ceil(Math.hypot(...b.map((v,k)=>v-c[k]))*17);
      for(let j=0;j<n;j++){
        const t=j/n;
        const q=b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
        if(out.length)length+=Math.hypot(...q.map((v,k)=>v-out.at(-1)[k]));
        out.push([...q,length]);
      }
    }
    return out;
  }
  const cache=models.map((m,i)=>{
    if(i===2||i===4||i===5)m.unshift([[166,126,87],bar,1.42]);
    return m.map(([color,path,r=.63])=>[color,sample(path),r]);
  });
  // Motion samples from Knots Made Easy (MIT-knots.txt). 10 Hz, units of 0.1 mm.
  // Remap the tabletop (X,Z) to screen coordinates, with height facing the viewer.
  function motionScene(index,time,track){
    const {lengths,r,frames}=track;
    if(!track.xyz)track.xyz=new Int16Array(Uint8Array.from(atob(frames),c=>c.charCodeAt(0)).buffer);
    const stride=lengths.reduce((a,b)=>a+b)*3;
    const frame=Math.min(time*10,track.xyz.length/stride-1);
    let offset=Math.floor(frame)*stride;
    function value(){
      const a=track.xyz[offset],b=track.xyz[offset+stride]??a;
      offset++;
      return (a+(b-a)*(frame%1))/10000;
    }
    const ropes=lengths.map(n=>Array.from({length:n},()=>[value(),value(),value()]));
    // Keep the knot and the working ends in view. Let straight standing parts run off screen.
    const center=[.1,0,0,.03][index];
    const focus=ropes.flatMap(path=>path.slice(Math.floor(path.length*.34)));
    const extent=Math.max(.31,...focus.map(([x,y,z])=>Math.max(Math.abs(x-center),Math.hypot(y,z)*1.8)));
    const scale=8.85/extent;
    const scene=ropes.map((path,i)=>{
      const points=path.map(([x,y,z])=>[(x-center)*scale,z*scale,(y-.03)*scale]);
      return [cache[index][i+(index===2?1:0)][0],sample(points),r*scale];
    });
    if(index===2)scene.unshift([[166,126,87],sample([[-.43*scale,0,.022*scale],[.43*scale,0,.022*scale]]),.016*scale]);
    return scene;
  }
  function traceScene(index,time){
    const [post,[color,path,r]]=cache[index];
    const end=Math.round((path.length-1)*Math.min(1,time/6));
    if(index===5)return [post,[color,path.slice(0,Math.max(3,end+1)),r]];
    const mid=Math.floor(path.length/2),reach=Math.max(2,Math.ceil(end/2));
    return [post,[color,path.slice(Math.max(0,mid-reach),mid+reach+1),r]];
  }
  return function(canvas,index,yaw=0,pitch=0,time=null,track=null,step=0){
    const playing=time!==null;
    const scene=!playing?cache[index]:track?motionScene(index,time,track):traceScene(index,time);
    if(track)pitch+=.23;
    if(playing&&!track)pitch+=.34;
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h);
    const depth=new Float32Array(w*h).fill(-Infinity),s=w/21;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    for(const [color,path,radius] of scene){
      const r=radius*s,owner=new Uint16Array(w*h);
      const points=path.map(([x,y,z,l])=>{
        if(!track)y+=[0,0,0,.65,-.8,.2][index];
        const f=z*cy-x*sy;
        return [w/2+s*(x*cy+z*sy),h/2+s*(y*cx-f*sx),s*(f*cx+y*sx),l];
      });
      // Rasterise each centreline segment as a capsule with per-pixel depth.
      for(let i=1;i<points.length;i++){
        const [x,y,z]=points[i];
        for(let b=Math.max(0,Math.ceil(y-r));b<=Math.min(h-1,y+r);b++){
          const dy=b-y,span=Math.sqrt(r*r-dy*dy);
          for(let a=Math.max(0,Math.ceil(x-span));a<=Math.min(w-1,x+span);a++){
            const dx=a-x,k=b*w+a,d=Math.sqrt(r*r-dy*dy-dx*dx);
            if(z+d<=depth[k])continue;
            depth[k]=z+d;
            owner[k]=i;
          }
        }
      }
      // Shade only the visible surface of each strand.
      for(let k=0;k<owner.length;k++){
        const i=owner[k];
        if(!i)continue;
        const [x,y,z,l]=points[i], [u,v]=points[i-1];
        const angle=Math.atan2(y-v,x-u),ax=Math.cos(angle),ay=Math.sin(angle);
        const dx=k%w-x,dy=Math.floor(k/w)-y,d=depth[k]-z;
        const side=(dy*ax-dx*ay)/r;
        const phase=14*(l+(dx*ax+dy*ay)/s);
        const weave=radius>1?.05*Math.sin(80*side+Math.sin(l)):.11*Math.cos(phase+2*Math.sin(10*side))+.07*Math.sin(phase*4+side*22);
        const light=.5+.51*d/r-.28*dy/r-.13*dx/r+weave;
        const remaining=path.at(-1)[3]-l;
        const band=playing && (index===1 || path===scene.at(-1)[1]) && (index!==1 || color===(step===0?gold:blue)) && (remaining<radius*3.2 || (index===4&&l<radius*2.7));
        const ink=band?(remaining<radius*1.6 || (index===4&&l<radius*1.25)?32:245):null;
        for(let c=0;c<3;c++)img.data[4*k+c]=(ink??color[c])*light+Math.max(0,light-.98)*140;
        img.data[4*k+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
  };
})();
