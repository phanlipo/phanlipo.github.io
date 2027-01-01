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
  const clove=[[-2.8,4,2],[-1,0,2],[-1,-2.2],[-1,0,-2],[-2.5,2.2],[-2.4,1.6,2.2],[0,0,3.5],[2.4,-1.6,3.4],[2.5,-2.2],[1,0,-2],[1,2.2],[1,0,2],[2.8,-4,2]];
  // Each leg ends at a teaching pause. Depth increases towards the learner.
  const stops={};
  function legs(id,...parts){
    let n=0;
    stops[id]=[0,...parts.map(part=>(n+=part.length)-1)];
    return parts.flat();
  }
  const wood=[166,126,87];
  const eye=[[-8,-2.4],[-3,-1.7],[.3,-1.65],[1.55,0],[.3,1.65],[-3,1.7],[-8,2.4]];
  const single=legs(7,
    [[8.0,-1.0,1.0],[4.0,-0.6,0.0],[1.55,0.0,-1.1],[0.317,0.167,-0.418],[-0.782,0.12,1.187]],
    [[-2.094,1.58,1.376],[-1.989,2.914,-0.014],[-2.0,1.8,-1.2],[-2.0,0.0,-1.25],[-2.0,-1.796,-1.206],[-2.004,-2.935,0.052],[-2.007,-1.715,1.197]],
    [[-2.207,-0.84,1.386],[-1.13,0.221,0.151],[-1.018,1.734,1.169],[-1.617,3.999,0.901]]);
  const double=legs(8,
    [[8.0,-1.0,1.0],[4.0,-0.6,0.0],[1.55,0.0,-1.1],[0.3,0.15,-0.4],[-0.665,0.298,1.003]],
    [[-1.781,1.729,1.207],[-1.963,2.905,-0.007],[-2.003,1.8,-1.199],[-2.0,0.0,-1.25],[-2.0,-1.8,-1.2],[-2.001,-2.901,-0.008],[-1.992,-1.647,1.175]],
    [[-3.705,1.627,1.4],[-3.54,2.905,-0.013],[-3.55,1.8,-1.2],[-3.55,0.0,-1.25],[-3.551,-1.795,-1.213],[-3.539,-2.968,0.085],[-3.529,-1.737,1.224]],
    [[-3.758,-0.86,1.326],[-2.697,0.19,0.122],[-2.734,1.684,1.218],[-3.127,4.001,0.902]]);
  const rolling=legs(9,
    [[-7.989,3.017,2.01],[-4.13,1.816,1.861],[-2.038,-0.208,2.163],[-1.993,-2.259,0.046],[-2.003,-0.023,-2.168],[-1.941,2.267,-0.008]],
    [[-3.348,1.623,3.364],[-3.613,-0.23,2.276],[-3.599,-2.296,0.088],[-3.598,-0.047,-2.128],[-3.801,2.429,-0.016]],
    [[-3.589,2.914,3.621],[0.019,0.01,3.514],[2.088,-1.755,2.06],[1.994,-2.257,-0.126],[2.0,0.001,-2.223],[2.0,2.256,-0.121]],
    [[1.1,1.484,1.815],[0.905,0.002,2.002],[0.908,-1.532,1.952],[1.992,-4.003,1.996]]);
  const slip=legs(10,
    [[-2.711,4.055,1.864],[-0.79,-0.125,2.089],[-1.019,-2.368,0.062],[-0.994,-0.014,-2.201],[-2.486,2.301,-0.104],[-2.617,1.503,2.484]],
    [[-0.099,-0.036,3.632],[3.5,-1.7,3.5],[3.6,-2.4,-.066]],
    [[0.993,0.009,-2.177],[1.013,2.34,0.02],[.55,.6,2.198]],
    [[.55,-1.3,1.8],[.65,-3.8,1.8],[2,-4.25,1.8],[2.65,-3.1,1.8],[2.1,-1.1,1.85],[2.25,.25,2.2],[3.25,3,2]]);
  const twoHitches=legs(11,
    [[-2.5,5.0,1.6],[-2.5,-2.993,1.608],[-2.5,-4.725,-0.06],[-2.503,-2.999,-1.761],[-1.154,-1.243,-0.021],[-0.288,-2.973,1.756],[-0.299,-4.797,-0.009],[0.401,-2.941,-1.789],[0.997,-1.167,-0.175]],
    [[1.0,-0.023,2.019],[-0.7,-0.15,3.0],[-2.5,-0.4,3.0],[-4.0,-0.25,1.6],[-2.505,-0.597,0.204],[-1.398,-0.965,1.144],[-0.998,-0.152,1.648],[-0.45,0.95,2.1]],
    [[-1.6,1.9,3.0],[-2.5,1.85,3.0],[-4.0,2.0,1.6],[-2.5,1.9,0.2],[-1.7,1.1,1.0],[-1.35,1.95,1.65],[0.2,3.1,2.0],[4.0,4.0,2.0]]);
  const cleat=legs(12,
    [[-7.974,3.9,-1.15],[-2.935,1.961,-1.378],[2.543,1.598,-0.964],[4.032,0.016,-1.7],[2.515,-1.654,-1.7],[-2.56,-1.603,-1.001],[-4.149,-0.042,-1.648],[-3.995,1.608,-0.631],[-2.917,2.308,0.83]],
    [[-0.006,0.007,1.655],[3.0,-1.75,1.65],[5.6,-1.754,-0.004],[5.3,-0.004,-1.604],[4.3,2.3,-0.6]],
    [[2.1,1.9,1.3],[0.0,0.0,4.0],[-3.0,-1.746,3.803],[-5.199,-1.73,0.363],[-5.61,-0.1,-1.538],[-4.829,2.649,0.013]],
    [[-2.031,2.659,2.601],[-0.996,-0.804,2.647],[1.0,-2.8,1.6],[5.0,-4.0,1.6]]);
  const bowline=[[-8.26,-0.11,-0.1],[-7.53,-0.06,0.05],[-6.79,-0.01,0.19],[-6.05,0.05,0.28],[-5.3,0.12,0.27],[-4.56,0.2,0.14],[-3.91,0.3,-0.22],[-3.2,0.32,-0.46],[-2.49,0.21,-0.29],[-1.89,-0.04,0.09],[-1.45,-0.47,0.52],[-1.25,-1.13,0.8],[-1.29,-1.87,0.87],[-1.57,-2.54,0.71],[-2.03,-2.94,0.29],[-2.54,-2.85,-0.24],[-2.94,-2.35,-0.59],[-3.17,-1.64,-0.61],[-3.27,-0.98,-0.27],[-3.24,-0.38,0.18],[-3.06,0.27,0.49],[-2.73,0.93,0.6],[-2.29,1.54,0.57],[-1.76,2.05,0.44],[-1.18,2.48,0.25],[-0.54,2.82,0.04],[0.13,3.07,-0.17],[0.84,3.25,-0.36],[1.57,3.34,-0.51],[2.31,3.37,-0.61],[3.06,3.33,-0.67],[3.8,3.22,-0.7],[4.54,3.06,-0.71],[5.25,2.85,-0.71],[5.95,2.57,-0.71],[6.61,2.21,-0.71],[7.21,1.75,-0.71],[7.71,1.2,-0.71],[8.07,0.54,-0.71],[8.24,-0.19,-0.71],[8.2,-0.94,-0.71],[7.93,-1.64,-0.71],[7.47,-2.23,-0.71],[6.87,-2.68,-0.71],[6.19,-2.98,-0.71],[5.45,-3.15,-0.71],[4.71,-3.19,-0.71],[3.96,-3.16,-0.71],[3.21,-3.06,-0.71],[2.47,-2.94,-0.71],[1.73,-2.79,-0.7],[1.0,-2.64,-0.66],[0.27,-2.48,-0.58],[-0.45,-2.33,-0.45],[-1.17,-2.2,-0.27],[-1.88,-2.08,-0.06],[-2.58,-2.0,0.2],[-3.32,-1.91,0.28],[-3.98,-1.64,0.07],[-4.48,-1.2,-0.27],[-4.81,-0.61,-0.58],[-4.94,0.11,-0.71],[-4.87,0.82,-0.51],[-4.6,1.22,0.05],[-4.21,1.21,0.69],[-3.78,0.86,1.18],[-3.33,0.3,1.4],[-2.91,-0.3,1.27],[-2.54,-0.77,0.82],[-2.13,-1.07,0.27],[-1.56,-1.18,-0.2],[-0.88,-1.17,-0.51],[-0.16,-1.05,-0.66],[0.57,-0.86,-0.71],[1.29,-0.66,-0.71],[2.02,-0.47,-0.71],[2.75,-0.29,-0.71],[3.47,-0.1,-0.71]];
  // One pass over the rail, then two half hitches in the same direction.
  const half=legs(13,[...twoHitches.slice(0,4),[-.6,-2.5,-1.8],twoHitches[8]],
    twoHitches.slice(9,17),twoHitches.slice(17));
  // Trace both sides of the folded rope together.
  const folded=over.slice(0,17).map(([x,y,z=0])=>[x*.89-1.6,y+.6,z*1.6+.5]);
  const lower=folded.map(([x,y,z])=>[x,y+.25,z-1.08]);
  lower.push([2.4,3.3,-.6],[5.3,4.35,0],[6.9,3.8,0],[7.6,3.5,0]);
  const loop=legs(14,folded.slice(0,6),folded.slice(6,13),
    [...folded.slice(13),[2.4,2.2,-.4],[5,.6,0],[6.9,1,0],[7.6,1.3,0]]);
  const tie=legs(15,
    [[4,-5],[2,-3,1],[0,-1.7,1.5],[-2,-1,1.4],[-3,-1,0]],
    [[-2,.1,-1.5],[0,.3,-1.7],[2,.4,-1.4],[2.8,.5,.5]],
    [[2,.7,2.5],[0,.8,3.4],[-2,.7,2.5],[-4,.9,.9]],
    [[-4.7,-1,-1.6],[-2,-2.8,-2],[0,-3.8,0],[.4,-3.1,2.8],[.5,-1.6,3.3],[.4,.7,1.8],[.4,3,1.7],[.6,5,1.6]]);
  // Full Windsor in mirror view. Each shoulder wraps its own neck band.
  const windsor=legs(21,
    [[4.8,-5.2],[2.5,-3.3,.5],[0,-1.7,1.3],[-2.8,-1,1.1],[-3.9,-1.4,0]],
    [[-3.1,-2.1,-1.6],[-1.4,-3.6,-1.7],[-1.3,-4.7,.1],[-2.6,-3.5,1.7],[-4.5,-1.6,1.9],[-4.9,.2,.1]],
    [[-3,.6,-1.7],[0,.4,-1.6],[2.8,.4,-1.7],[4.4,.1,.3]],
    [[4.7,-1.7,1.6],[3.3,-3.3,1.9],[1.3,-4.7,.8],[1,-3.8,-1.2],[2.2,-2.1,-2.3],[4.6,-1,-1.2],[5.6,.6,.35]],
    [[4,1.6,2.4],[2,1.7,3.2],[0,1.8,3.6],[-2.8,1.7,3.2],[-5,1.2,2.2],[-6,.3,.2]],
    [[-5.7,-1.8,-2.6],[-3,-3.3,-3.6],[0,-4.8,-2.9],[0,-5.5,.4],[0,-4,2.9],[0,-1.6,3],[0,.1,2.4],[0,1.7,1.8],[0,4.9,1.5]]);
  const circle=Array.from({length:33},(_,i)=>[-6+1.6*Math.cos(i*Math.PI/16),1.6*Math.sin(i*Math.PI/16)]);
  const coils=Array.from({length:41},(_,i)=>[i*.21-2,1.05*Math.cos(i*Math.PI/4),1.05*Math.sin(i*Math.PI/4)]);
  const clinch=legs(16,
    [[8,0,0],[0,0,0],[-3,-1,0],[-4.5,-1.2,1.3],[-6,0,1.1],[-6,0,-1],[-4.6,1.5,-1.1],[-3,1.7,-.5]],
    coils,[[6.6,2,.8],[5,3,1.8],[0,3.2,2],[-3,2.4,1.8]],
    [[-3.5,.4,0],[-3.4,-1.1,-1.6],[-3,-3,-1.8],[-1,-4,-1.7]]);
  // Opposite half knots. Follow the same two helical paths in both
  // directions of playback, doubling the second pair into folded ears.
  function bowPath(side,time,pull,shoeTime=null){
    const pinch=shoeTime===null?0:Math.min(1,Math.max(0,(shoeTime-5)/2));
    const span=4.5-1.6*pull-pinch*(1.55-.55*pull);
    const axis=2.2-.55*pull-.36*pinch,r=.98-.25*pull-.14*pinch;
    const turn=(upper,t,radius)=>{
      const angle=3*Math.PI*t;
      return [side*span*(2*t-1)*(upper?-1:1),
        (upper?-axis:axis)+radius*Math.cos(angle),side*radius*Math.sin(angle)];
    };
    const part=(top,limit,radius)=>Array.from({length:Math.ceil(limit*48)+1},
      (_,i)=>turn(top,Math.min(limit,i/48),radius));
    const lead=shoeTime===null?[[-8.5*side,4,0],[-6*side,axis+r,.1*side]]:
      [[-5.8*side,4,0],[-4.95*side,3.2-.8*pinch,.1*side]];
    const base=[...lead,...part(false,1,r)];
    if(time<=6){
      const path=sample(base);
      const cross=side===1 ? .5 : .98;
      const reach=time<=3?cross*time/3:cross+(1-cross)*(time-3)/3;
      return path.slice(0,Math.max(3,Math.floor(reach*path.length)));
    }
    // Trace folded ends first. Feed their bends around one another from
    // seconds 9 to 11, then widen the ears before applying tension.
    const progress=Math.min(1,time<=9 ? .12 : .12+(time-9)*.44);
    const outer=r+1.06;
    const arm=part(true,progress,r),back=part(true,progress,outer);
    const tip=arm.at(-1),end=back.at(-1);
    const angle=3*Math.PI*progress;
    const lift=Math.max(0,1-(progress-.12)*5);
    const loop=[];
    for(let i=1;i<12;i++){
      const u=Math.PI*i/12,a=Math.sin(u),b=(1-Math.cos(u))/2;
      const length=.6+1.7*lift;
      const offset=[-side*.7*length*a,-length*a*Math.sin(angle),side*length*a*Math.cos(angle)];
      const spread=Math.max(0,time-11);
      const ear=[-side*(span+(8-span)*a),-axis-r+1.3*a-1.6*b+1.6*Math.sin(2*u),0];
      loop.push(tip.map((v,k)=>{
        const folded=v+(end[k]-v)*(b-1.6*lift*a*Math.cos(u))+offset[k]+(k===0?side*lift*1.35*Math.sin(2*u):0);
        return folded+(ear[k]-folded)*spread;
      }));
    }
    const tail=shoeTime===null?[[side*6,.5,side*.6],[side*8,1.3,-side*.8]]:
      [[side*(span+1),.6,side*1.6],[side*5,2.4,side*1.85],[side*8.15,3.7,side*1.9]];
    const path=sample([...base,[side*(span+.4),0,-side*1.35],...arm,...loop,...back.reverse(),...tail]);
    if(shoeTime!==null&&side<0&&shoeTime<15){
      const start=path.marks[base.length-1],bend=path.marks[base.length+arm.length];
      const count=shoeTime<=12?start+(bend-start)*(shoeTime-9)/3:bend+(path.length-bend)*(shoeTime-12)/3;
      return path.slice(0,Math.floor(count));
    }
    if(time>=9)return path;
    const start=path.marks[base.length-1];
    return path.slice(0,Math.floor(start+(path.length-start)*(time-6)/3));
  }
  function shoelace(time,pull){
    // Form blue first. Yellow is wrapped as a single strand, then doubled.
    const a=time<=9?time:time<12?9+(time-9)*.94:11.82+(time-12)*.03;
    const b=time<=6?time:time<=9?6:time<=12?9+(time-9)*1.12/3:time<=15?10.12+(time-12)*.88/3:11+(time-15)/3;
    return [[blue,bowPath(1,a,pull,time),.32],[gold,bowPath(-1,b,pull,time),.32]];
  }
  function bowScene(time,pull){
    return [[blue,bowPath(1,time,pull),.32],[gold,bowPath(-1,time,pull),.32]];
  }
  // Standing part through a single overhand turn. Keep the sliding eye open.
  const noose=legs(18,
    [[-8,0,0],[-4,0,0],[-1,0,0],[2,-2.8,0],[5,-3.4,0],[7.6,-1.7,0],[7.6,1.8,0],[5,3.8,0],[1,3.5,0]],
    [[-1.6,2.4,1],[-2,0,2.65],[-2.8,-2.3,1.6]],
    [[-3.7,-2.3,-.4],[-3.8,0,-1.6],[-3.5,2.1,-.8]],
    [[-2.8,2.5,.4],[-1.85,1.1,1.14],[-1.1,-.3,1.35],[.4,-2.5,1.8],[1,-4.2,2]]);
  // One continuous working cord around a doubled core. Blue stays
  // in front of the core and switches sides with every half knot.
  const core=[[-8,-.52,0],[-1,-.52,0],[4,-.52,0],[7,-1.6,0],[8.6,0,0],[7,1.6,0],[4,.52,0],[-1,.52,0],[-8,.52,0]];
  function weave(front){
    const path=[];
    for(let i=0;i<4;i++){
      const x=-4.5+i*2.35,d=i%2?-1:1;
      const row=front?
        [[-.95,-2.4,-.1],[0,-2.15,1.55],[0,0,1.75],[0,2.1,1.55],[.86,2.45,.05]]:
        [[-1,2.65,1.6],[0,3.15,1.75],[.69,2.35,1.42],[.25,1.5,-1.17],[.12,0,-1.18],[-.2,-1.55,-1.15],[.07,-2.75,-.72],[.98,-3,1.25]];
      for(const [a,b,z] of row)path.push([x+a,d*b,z]);
    }
    return path;
  }
  const braid=[[-1.4,-1.34,.6],[.3,-1.34,.6],[2.5,-1.34,.6],[4.3,-1.55,.65],...weave(true).reverse(),[-6.3,-1,-1.55],[-6.3,1,-1.55],[-6,2.6,.1],...weave(false),[4.4,1.55,.7],[2.5,1.34,.6],[.3,1.34,.6],[-1.4,1.34,.6]];
  const models=[
    [[orange,fig.map(([x,y,z])=>[.98*x-.2*y,.2*x+.98*y,z])]],[[blue,reefBlue],[gold,reefGold]],
    [[green,clove]],[[gold,over]],[[purple,cow]],[[red,[[-6,3,2],[-2,1,2],[-1,-2.2],[0,0,-2],[1,2.2],[2,0,2],[3,-2.2],[6,-3,-2]]]],
    [[orange,bowline,.48]],
    [[gold,eye,.55],[blue,single,.43]],
    [[gold,eye,.55],[blue,double,.43]],
    [[gold,bar,1.42],[green,rolling,.48]],
    [[wood,bar,1.42],[purple,slip,.52]],
    [[wood,[[-7,-3],[7,-3]],1.08],[red,twoHitches,.44]],
    [[wood,[[-2.5,0,-2],[-2.5,0,0]],1],[wood,[[2.5,0,-2],[2.5,0,0]],1],
      [wood,[[-6.5,0],[6.5,0]],.91],[blue,cleat,.46]],
    [[wood,[[-7,-3],[7,-3]],1.08],[red,half,.44]],
    [[orange,lower,.34],[orange,loop,.34]],
    [[purple,[[-4,-5],[-1,-2],[0,0],[-.6,4.4]],.53],[blue,tie,.66]],
    [[wood,circle,.39],[green,clinch,.34]],
    [],
    [[orange,noose,.42]],
    [[green,core,.44],[blue,braid,.34]],
    [],
    [[purple,[[-4.8,-5.2],[-2.2,-2.6],[0,0],[0,4.5]],.46],[blue,windsor,.55]]
  ];
  function sample(path){
    const p=path.map(([x,y,z=0])=>[x,y,z]),out=[];
    let length=0;
    out.marks=[0];
    for(let i=0;i<p.length-1;i++){
      const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;
      const n=Math.ceil(Math.hypot(...b.map((v,k)=>v-c[k]))*17);
      for(let j=0;j<n;j++){
        const t=j/n;
        const q=b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
        if(out.length)length+=Math.hypot(...q.map((v,k)=>v-out.at(-1)[k]));
        out.push([...q,length]);
      }
      out.marks.push(out.length);
    }
    return out;
  }
  const cache=models.map((m,i)=>{
    if(i===2||i===4||i===5)m.unshift([wood,bar,1.42]);
    return m.map(([color,path,r=.63])=>[color,sample(path),r]);
  });
  // Legacy tracks use 10 Hz in 0.1 mm. XPBD tracks carry their own scale and rate.
  // Remap the tabletop (X,Z) to screen coordinates, with height facing the viewer.
  // Slack leaving the knot feeds into the free tails. Keep points evenly
  // spaced, also when the straight ends extend beyond the camera.
  function feed(path,amount,front){
    if(amount<=0)return;
    const p=front?path[0]:path.at(-1),q=front?path[4]:path.at(-5);
    const dir=path.split?[-1,0,0]:p.slice(0,3).map((v,k)=>v-q[k]);
    const length=Math.hypot(...dir),steps=Math.ceil(amount*17);
    const tail=[];
    for(let i=1;i<=steps;i++){
      const s=amount*i/steps;
      tail.push([...dir.map((v,k)=>p[k]+v*s/length),front?amount-s:p[3]+s]);
    }
    if(front){
      path.forEach(point=>point[3]+=amount);
      path.unshift(...tail.reverse());
      if(path.fold)path.fold+=amount;
      if(path.split)path.split+=amount;
    }else path.push(...tail);
  }
  function motionScene(index,time,track,pull){
    const {lengths,r,frames,hz=10,units=10000}=track;
    if(!track.xyz)track.xyz=new Int16Array(Uint8Array.from(atob(frames),c=>c.charCodeAt(0)).buffer);
    const stride=lengths.reduce((a,b)=>a+b)*3;
    const frame=Math.min((track.trace?pull:time)*hz,track.xyz.length/stride-1);
    let offset=Math.floor(frame)*stride;
    function value(){
      const a=track.xyz[offset],b=track.xyz[offset+stride]??a;
      offset++;
      return (a+(b-a)*(frame%1))/units;
    }
    const ropes=lengths.map(n=>Array.from({length:n},()=>[value(),value(),value()]));
    if(track.trace){
      const scene=cache[index].slice();
      ropes.forEach((rope,i)=>{
        const j=scene.length-ropes.length+i,[color,original]=scene[j],path=sample(rope);
        path.marks=original.marks.map(n=>Math.round(n*path.length/original.length));
        scene[j]=[color,path,r];
      });
      const result=traceScene(index,time,scene);
      if(pull>0){
        const path=result.at(-1)[1];
        track.loose??=motionScene(index,time,track,0).at(-1)[1].at(-1)[3];
        const slack=track.loose-path.at(-1)[3];
        const fraction=(index===4||index===14||index===19) ? .5 : (index===15||index===21) ? 0 : 1;
        feed(path,slack*fraction,true);
        feed(path,slack*(1-fraction),false);
      }
      return result;
    }
    // Interpolation shortens a curved strand between recorded frames.
    // Restore its material length about the shared scene origin before zoom.
    function curve(points,i,scale){
      const path=sample(points);
      if(!track.restLengths)return path;
      const factor=track.restLengths[i]*scale/path.at(-1)[3];
      for(const point of path)for(let k=0;k<4;k++)point[k]*=factor;
      return path;
    }
    if(index===17||index===20)return ropes.map((path,i)=>[i?gold:blue,curve(path,i,1),r]);
    // Keep the knot and the working ends in view. Let straight standing parts run off screen.
    const center=[.1,0,0,.03,0,0,.08][index];
    const focus=ropes.flatMap(path=>path.slice(Math.floor(path.length*.34)));
    const extent=Math.max(.31,...focus.map(([x,y,z])=>Math.max(Math.abs(x-center),Math.hypot(y,z)*1.8)));
    const scale=8.85/extent;
    const scene=ropes.map((path,i)=>{
      const points=path.map(([x,y,z])=>[(x-center)*scale,z*scale,(y-.03)*scale]);
      return [cache[index][i+(index===2?1:0)][0],curve(points,i,scale),r*scale];
    });
    if(index===2)scene.unshift([wood,sample([[-.43*scale,0,.022*scale],[.43*scale,0,.022*scale]]),.016*scale]);
    return scene;
  }
  function traceScene(index,time,source=cache[index]){
    if(index===19){
      const [support,[color,path,r]]=source;
      const phase=Math.min(6,time/3),i=Math.min(5,Math.floor(phase)),t=phase-i;
      const pos=keys=>Math.round(path.marks[keys[i]]*(1-t)+path.marks[keys[i+1]]*t);
      const first=pos([24,23,19,19,14,4,0]),last=pos([25,26,29,34,42,58,62]);
      const section=path.slice(first,last+1);
      section.split=path[path.marks[25]][3];
      return [support,[color,section,r]];
    }
    if(stops[index]){
      const scene=source.slice();
      const [color,path,r]=scene.at(-1);
      const marks=stops[index].map(n=>path.marks[n]);
      const phase=Math.min(time/3,marks.length-1),i=Math.min(Math.floor(phase),marks.length-2);
      const count=marks[i]+(marks[i+1]-marks[i])*(phase-i);
      scene[scene.length-1]=[color,path.slice(0,Math.max(3,Math.round(count))),r];
      if(index===15||index===21)scene.at(-1)[1].folds=marks;
      if(index===14){
        const back=scene[0][1],other=stops[index].map(n=>back.marks[n]);
        scene[0]=[color,back.slice(0,Math.max(3,Math.round(other[i]+(other[i+1]-other[i])*(phase-i)))),r];
        // Join the advancing arms with a rounded bight. Measure arc length
        // continuously across the fold so it is one rope for contact tests.
        const first=scene[1][1],second=scene[0][1];
        const a=first.at(-1),b=second.at(-1);
        const dir=first.at(-Math.min(6,first.length));
        const forward=a.slice(0,3).map((v,k)=>v-dir[k]);
        const across=a.slice(0,3).map((v,k)=>b[k]-v);
        const gap=Math.hypot(...across);
        const dot=forward.reduce((sum,v,k)=>sum+v*across[k],0)/(gap*gap);
        const axis=forward.map((v,k)=>v-dot*across[k]);
        const scale=gap/(2*Math.hypot(...axis));
        function append(p){
          const q=first.at(-1);
          first.push([...p,q[3]+Math.hypot(...p.map((v,k)=>v-q[k]))]);
        }
        for(let k=1;k<16;k++){
          const t=k*Math.PI/16;
          append(axis.map((v,d)=>a[d]+v*scale*Math.sin(t)+across[d]*(1-Math.cos(t))/2));
          if(k===8)first.fold=first.at(-1)[3];
        }
        for(let j=second.length-1;j>=0;j--)append(second[j].slice(0,3));
        return [[color,first,r]];

      }
      return scene;
    }
    const [post,[color,path,r]]=source;
    const end=Math.round((path.length-1)*Math.min(1,time/6));
    if(index===5)return [post,[color,path.slice(0,Math.max(3,end+1)),r]];
    const mid=Math.floor(path.length/2),reach=Math.max(2,Math.ceil(end/2));
    return [post,[color,path.slice(Math.max(0,mid-reach),mid+reach+1),r]];
  }
  // Relax sampled centrelines under tension. Pins keep the ends, supports and
  // decorative loops in place. Store intermediate shapes for reverse seeking.
  const pulls=new Map();
  function tighten(index,amount){
    if(index===19){
      const [support,[color,path,r]]=cache[index];
      const points=path.filter((_,i)=>i%5===0).map(([x,y,z])=>[x*(1-.045*amount),y*(1-.045*amount),z]);
      return [support,[color,sample(points),r]];
    }
    if(!pulls.has(index)){
      const nodes=[],chains=[],contacts=[];
      for(const [color,path,r] of cache[index]){
        const fixed=color===wood||(index===9&&color===gold);
        const chain=[];
        for(let i=0;i<path.length;i+=5){
          const p=path[i].slice(0,3);
          const pin=fixed||i===0||i+5>=path.length||
            (index===14&&p[0]>4);
          const node={p,r,pin,chain,i};
          chain.push(node);
          nodes.push(node);
        }
        chains.push({color,chain,r,fixed,path});
      }
      for(let i=0;i<nodes.length;i++){
        const a=nodes[i];
        for(let j=0;j<i;j++){
          const b=nodes[j],d=a.r+b.r;
          if((a.pin&&b.pin)||(a.chain===b.chain&&a.i-b.i<d*23))continue;
          if(Math.abs(a.p[0]-b.p[0])<d+4)contacts.push([a,b,d]);
        }
      }
      const frames=[cache[index]];
      for(let pass=1;pass<=100;pass++){
        for(const {chain,fixed} of chains){
          if(fixed)continue;
          for(let i=1;i<chain.length-1;i++){
            const {pin,p}=chain[i];
            if(pin)continue;
            for(let k=0;k<3;k++)p[k]+=.35*(chain[i-1].p[k]+chain[i+1].p[k]-2*p[k]);
          }
        }
        for(const [a,b,d] of contacts){
          const p=a.p,q=b.p,x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2],rr=x*x+y*y+z*z;
          if(rr>=d*d||rr===0)continue;
          const weight=(d/Math.sqrt(rr)-1)*((a.pin||b.pin) ? .85 : .45);
          for(let k=0;k<3;k++){
            const push=weight*(p[k]-q[k]);
            if(!a.pin)p[k]+=push;
            if(!b.pin)q[k]-=push;
          }
        }
        if(pass%10===0)frames.push(chains.map(({color,chain,r,fixed,path})=>
          [color,fixed?path:chain.map(n=>n.p.slice()),r]));
      }
      pulls.set(index,frames);
    }
    const frames=pulls.get(index),phase=amount*10,i=Math.min(9,Math.floor(phase));
    return frames[i].map(([color,path,r],j)=>{
      const next=frames[i+1][j][1];
      if(path===next)return [color,path,r];
      return [color,sample(next.map((p,n)=>{
        const start=path[i?n:n*5];
        return p.map((v,k)=>start[k]+(v-start[k])*(phase-i));
      })),r];
    });
  }
  // A low-contrast guide on the plane of the eyelets. Fade it when
  // turning the shoe so the back of the knot remains easy to inspect.
  function shoe(ctx,w,h,s,cy,sy,cx,sx){
    const face=cy*cx;
    if(face<.2)return;
    ctx.save();
    ctx.globalCompositeOperation='destination-over';
    ctx.globalAlpha=Math.min(.85,(face-.2)*2);
    ctx.setTransform(s*cy,s*sy*sx,0,s*cx,w/2,h/2);
    const line=(path,colour,width)=>{
      ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke(new Path2D(path));
    };
    const fill=(path,colour)=>{
      ctx.fillStyle=colour;ctx.fill(new Path2D(path));
    };
    ctx.lineCap='round';
    for(const side of [-1,1]){
      ctx.save();
      ctx.scale(side,1);
      for(let row=0;row<4;row++){
        const x=5.8-row*.44,y=4-row*2.35;
        ctx.beginPath();ctx.arc(x,y,.49,0,Math.PI*2);
        ctx.strokeStyle='#c2cfce';ctx.lineWidth=.19;ctx.stroke();
        ctx.fillStyle='#213739';ctx.fill();
        if(row)line('M'+x+' '+y+' L'+(-x+.44)+' '+(y-2.35),'#75888c',.35);
      }
      line('M6.85 8 Q6.5 2 4.1 -5.2','#8fa1a5',.12);
      line('M4 5.2 Q4 1 2.45 -5.4','#8fa1a5',.11);
      ctx.restore();
    }
    const collar='M-5 10 Q-5 5 0 5 Q5 5 5 10 Q0 14 -5 10Z';
    line(collar,'#96a5a9',.38);fill(collar,'#23383d');
    line('M-4.85 -6 Q0 -8 4.85 -6','#a2b3b6',.14);
    const upper='M-7.3 7 C-7 1 -8 -9 0 -9 C8 -9 7 1 7.3 7 C7.5 14 -7.5 14 -7.3 7Z';
    line(upper,'#94a6aa',.45);fill(upper,'#50656b');
    ctx.restore();
  }
  // Rasterise ribbon triangles into a shared depth buffer. Texture coordinates
  // follow the cloth, so the weave turns with the blade and its folds.
  function necktie(canvas,index,scene,yaw,pitch,pull,tension){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
    const img=ctx.createImageData(w,h),depth=new Float32Array(w*h).fill(-Infinity);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const full=index===21;
    const scale=Math.min(w/16,h/13.4);
    const project=([x,y,z,u,v,shade])=>{
      const f=z*cy-x*sy;
      return [w/2+scale*(x*cy+z*sy),h/2+scale*(y*cx-f*sx),f*cx+y*sx,u,v,shade];
    };
    const silk=full?[173,47,75]:[35,105,182],lining=full?[97,31,53]:[27,57,99];
    const reverse=[232,158,48];
    function triangle(a,b,c,material){
      const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1];
      const det=dx*ey-dy*ex;
      if(Math.abs(det)<.00001)return;
      // Winding follows the cloth through folds, including when viewed from behind.
      const back=material!==shirt&&det<0;
      if(back)material=reverse;
      const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
      const y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const s=((x-a[0])*ey-(y-a[1])*ex)/det,t=((y-a[1])*dx-(x-a[0])*dy)/det;
        if(s<-.001||t<-.001||s+t>1.001)continue;
        const k=y*w+x,z=(1-s-t)*a[2]+s*b[2]+t*c[2];
        if(z<depth[k])continue;
        depth[k]=z;
        const u=(1-s-t)*a[3]+s*b[3]+t*c[3],v=(1-s-t)*a[4]+s*b[4]+t*c[4];
        const shade=(1-s-t)*a[5]+s*b[5]+t*c[5];
        const stripe=((v+.62*u)%2.45+2.45)%2.45;
        const trim=back?Math.abs(u)<.055&&v%.34<.24:material===silk&&(stripe<.15||Math.abs(stripe-.29)<.036);
        const light=shade*(.98+.13*Math.cos(3*u+v*.45)+.04*Math.sin(52*(v+u)))*(Math.abs(u)>.93?.7:1);
        for(let d=0;d<3;d++)img.data[4*k+d]=(trim?215:material[d])*light;
        img.data[4*k+3]=255;
      }
    }
    function surface(count,point,color){
      let prev;
      for(let i=0;i<=count;i++){
        const row=Array.from({length:13},(_,j)=>project(point(i,j/6-1)));
        if(prev)for(let j=1;j<row.length;j++){
          triangle(prev[j-1],prev[j],row[j],color);
          triangle(prev[j-1],row[j],row[j-1],color);
        }
        prev=row;
      }
    }
    // A folded shirt collar frames the neck opening.
    const shirt=[202,216,228];
    for(const side of [-1,1]){
      surface(12,(i,u)=>{
        const t=i/12;
        return [side*(4.6-.9*t+u*1.95*(1-t)),-6+4.4*t+u*.36*(1-t),-2.7+.3*t,u,t,.96-.18*t];
      },shirt);
    }
    const dress=pull*pull*(3-2*pull);
    const mix=Math.max(0,(dress-.66)/.34);
    const collar=mix>0&&mix<1?img.data.slice():null;
    if(mix<1)for(const [color,points] of scene){
      const wide=color===blue;
      const path=points.filter((_,i)=>i%3===0||i===points.length-1);
      const [x0,y0,z0,l0]=path.at(-1);
      // Let the free blade hang from the shoulder before the first crossing.
      if(wide&&l0<10){
        for(let i=1;i<=40;i++){
          const d=(1-l0/10)*10.7*i/40;
          path.push([x0-.12*d,y0+d,z0,l0+d]);
        }
      }
      const length=path.at(-1)[3];
      const normals=path.map((_,i)=>{
        const before=path[Math.max(0,i-5)],after=path[Math.min(path.length-1,i+5)];
        const dx=after[0]-before[0],dy=after[1]-before[1];
        const n=Math.hypot(dx,dy)||1;
        // Turn the fabric over at the edges of the wraps. Fold locations
        // are relative to the complete path, independent of the visible tip.
        const turns=full?[2,4]:[1,2];
        let angle=0;
        if(wide&&points.folds)for(const turn of turns){
          const mark=points.folds[turn];
          angle+=Math.PI*Math.max(0,Math.min(1,(3*i-mark+22)/44));
        }
        return [dy/n*Math.cos(angle),-dx/n*Math.cos(angle),Math.sin(angle)];
      });
      surface(path.length-1,(i,u)=>{
        const [x,y,z,l]=path[i],remaining=length-l;
        const [a,b,c]=normals[i];
        const width=(wide ? .81+.42*Math.max(0,1-remaining/5):.53)*Math.min(1,remaining/(wide?1.12:.52));
        const neck=Math.min(1,l/4);
        const squeeze=(dress+(1-dress)*tension*Math.min(1,Math.max(0,(4.5-y)/2.5)))*neck;
        const X=(x+width*u*a)*(1-.67*squeeze);
        const Y=(y+width*u*b)*(1-.58*squeeze)-1.9*squeeze;
        return [X,Y,z*(1-.64*squeeze)+width*u*c+.11*(1-u*u),u,l,.9+.14*Math.sin(l*1.12)+.13*Math.cos(u*2)];
      },wide?silk:lining);
    }
    if(mix>0){
      const loose=collar?img.data.slice():null;
      if(collar){
        img.data.set(collar);
        depth.fill(-Infinity);
      }
      for(const side of [-1,1]){
        surface(20,(i,u)=>{
          const t=i/20;
          return [side*(4.7-4*t)+.45*u,-5.3+t*2.9+.58*u*side,-.5+.18*(1-u*u),u,5*t,1-.28*t];
        },side===1?silk:lining);
      }
      surface(24,(i,u)=>{
        const t=i/24;
        return [u*.6*Math.min(1,10*(1-t)),-3+7*t,.3+.1*u*u,u,t,.84];
      },lining);
      // Dressed blade and folded front band. The two sides of the full
      // Windsor are balanced, the four-in-hand sits slightly off centre.
      const lean=full?0:.32,top=full?2.15:1.55,base=full?1.05:.86;
      const y=-3.35,drop=full?3.15:2.86;
      surface(60,(i,u)=>{
        const t=i/60;
        const width=(base*.76+.74*t)*Math.min(1,(1-t)*7);
        return [lean*(1-t)+u*width,y+1.4+t*8.15,1.52+.22*(1-u*u)-.28*Math.exp(-u*u*22-t*9),u,9*t,.94+.15*u-.3*Math.exp(-u*u*15-t*6)];
      },silk);
      surface(32,(i,u)=>{
        const t=i/32;
        return [lean*t+u*(top+(base-top)*t),y+t*drop+.24*u*u,2.1-.85*u*u+.18*Math.sin(t*3),u,t*drop,.91-.12*u+.16*Math.sin(3*t)];
      },silk);
      if(loose){
        for(let j=0;j<img.data.length;j+=4){
          const a=(1-mix)*loose[j+3],b=mix*img.data[j+3];
          if(a+b)for(let k=j;k<j+3;k++)img.data[k]=(loose[k]*a+img.data[k]*b)/(a+b);
          img.data[j+3]=a+b;
        }
      }
    }
    ctx.putImageData(img,0,0);
  }
  // Reserve the last second of each selected step for drawing the wrap snug.
  const snugTimes={15:[6],19:[9,12],21:[6,12]};
  function stage(index,time){
    let tension=0;
    for(const end of snugTimes[index]||[]){
      if(time===null||time<end-3)break;
      const t=Math.min(1,Math.max(0,time-end+1));
      tension+=t*t*(3-2*t);
      if(time<end)return {at:Math.min(end,end-3+(time-end+3)*1.5),tension,pulling:time>=end-1};
    }
    return {at:time,tension,pulling:false};
  }
  function draw(canvas,index,yaw=0,pitch=0,time=null,track=null,step=0,pull=0){
    const playing=time!==null;
    const {at,tension}=stage(index,time);
    if(playing)time=at;
    const scene=track?motionScene(index,(index===17||index===20)?time+1.8*pull:time,track,pull):
      index===20?shoelace(time??18,pull):index===17?bowScene(time??12,pull):!playing?cache[index]:pull?tighten(index,pull):traceScene(index,time);
    if(index===19&&playing&&tension<2){
      // Give each working loop slack until its own pull. The core stays fixed.
      const strand=scene[1],path=strand[1];
      strand[1]=path.map(([x,y,z,l])=>{
        const slack=Math.max(0,1-tension)*Math.max(0,1-Math.abs(x+4.5)/2.35)
          +Math.min(1,2-tension)*Math.max(0,1-Math.abs(x+2.15)/2.35);
        return [x,y*(1+.54*slack),z,l];
      });
      strand[1].split=path.split;
    }
    // Headless geometry checks use the same paths and radii as the renderer.
    if(!canvas)return scene;
    if(index===15||index===21)return necktie(canvas,index,pull&&pull<1&&track?motionScene(index,time,track,0):scene,yaw,pitch,pull,tension*(index===15?.38:.23));
    if(track&&!track.trace&&index!==17&&index!==20)pitch+=.23;
    if(index===14)pitch+=.46;
    if(playing&&(!track||track.trace)&&index<7)pitch+=.34;
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h);
    const depth=new Float32Array(w*h).fill(-Infinity),s=Math.min(w/21,h/11.9)*(1+pull*([1.25,1.25,.55,1.4,0,0,.2][index]??0));
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    for(const [color,path,radius] of scene){
      const r=radius*s,owner=new Uint16Array(w*h);
      const points=path.map(([x,y,z,l])=>{
        if(!track||track.trace)y+=[0,0,0,.65,-.8,.2][index]??0;
        const f=z*cy-x*sy;
        return [w/2+s*(x*cy+z*sy),h/2+s*(y*cx-f*sx),s*(f*cx+y*sx),l];
      });
      // Rasterise each centreline segment as a capsule with per-pixel depth.
      // The stored lengths include slack below the shoe. Only the part
      // between the eyelet and the tip is above its surface.
      let first=1;
      if(index===20){
        const sign=color===blue?-1:1;
        while(first<path.length&&path[first][0]*sign>5.8)first++;
      }
      for(let i=first;i<points.length;i++){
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
        const weave=color===wood ? .05*Math.sin(80*side+Math.sin(l)):.11*Math.cos(phase+2*Math.sin(10*side))+.07*Math.sin(phase*4+side*22);
        const light=.5+.51*d/r-.28*dy/r-.13*dx/r+weave;
        const remaining=index===19&&color===blue?Math.min(l-path[0][3],path.at(-1)[3]-l):path.fold?Math.abs(path.fold-l):path.at(-1)[3]-l;
        const band=playing && pull<.95 && (index===1 || index===17 || index===20 || path===scene.at(-1)[1]) && (index!==1 || color===(step===0?gold:blue)) && (remaining<radius*3.2 || ((index===4||index===19)&&l<radius*2.7));
        const ink=band?(remaining<radius*1.6 || ((index===4||index===19)&&l<radius*1.25)?32:245):null;
        for(let c=0;c<3;c++)img.data[4*k+c]=(ink??(index===19&&color===blue&&l>path.split?gold:color)[c])*light+Math.max(0,light-.98)*140;
        img.data[4*k+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    if(index===20)shoe(ctx,w,h,s,cy,sy,cx,sx);
  }
  draw.stage=stage;
  return draw;
})();
