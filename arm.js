// The point-cloud arm uses a single vertex buffer for surfaces of revolution, joints and gripper fingers.
(() => {
  const canvas = document.querySelector('#arm');
  const hero = document.querySelector('.arm-art');
  const opening = document.querySelector('.intro-art');
  const progress = document.querySelector('#intro-progress');
  const sources = Array.from(intro.querySelectorAll('.sim-scenes figure'));
  const matchShot = intro.querySelector('.block-scene');
  const photo = matchShot.querySelector('img');
  const lock = intro.querySelector('.target-lock');
  const origins = new Float32Array(14);
  let shiftX=0, shiftY=0, targetX=0, targetY=0;
  const halfBlock = .34;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, premultipliedAlpha: true});
  const {PI, cos, sin, hypot, atan2, acos} = Math;
  const points = [];
  let seed = 24681;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const spacing = .038;
  const upper = 2.78, fore = 4.26;
  // Shadow and highlight RGB for each material, shared by both renderers.
  const palette = new Float32Array([
     56,  4, 64, 206,176,211, // casing
     36,  3, 41, 102,  8,116, // joints
     77,  6, 87, 151, 87,160, // trim
    173, 79,  5, 255,212, 33, // yellow block
    102,  8,116, 102,  8,116  // ground rings
  ]);
  function dot(bone, x, y, z, nx, ny, nz, material) {
    const fuzz = material === 0 && rand() < .02 ? rand() ** 3 * .15 : spacing * .42;
    points.push(x + (rand()-.5)*fuzz, y + (rand()-.5)*fuzz, z + (rand()-.5)*fuzz,
      bone, nx, ny, nz, material, rand());
  }
  // Each profile point sets the axial position, radius and material. The mesh includes end caps, fillets and seams.
  function lathe(bone, axis, profile, cx=0, cy=0, cz=0) {
    for (let i=1; i<profile.length; i++) {
      const [p, r] = profile[i-1], [q, s, mat=0] = profile[i];
      const len = hypot(q-p,s-r), rows = Math.ceil(len/spacing);
      const axial = (r-s)/len, side = (q-p)/len;
      for (let j=0; j<rows; j++) {
        const t = (j+.5)/rows, u = p+(q-p)*t, radius = r+(s-r)*t;
        const count = Math.ceil(2*PI*radius/spacing);
        for (let k=0; k<count; k++) {
          const a = 2*PI*(k + (j%2)*.5)/count;
          const m = cos(a), n = sin(a);
          if (axis==='x') dot(bone,cx+u,cy+m*radius,cz+n*radius,axial,m*side,n*side,mat);
          if (axis==='y') dot(bone,cx+m*radius,cy+u,cz+n*radius,m*side,axial,n*side,mat);
          if (axis==='z') dot(bone,cx+m*radius,cy+n*radius,cz+u,m*side,n*side,axial,mat);
        }
      }
    }
  }
  function box(bone, center, size, mat) {
    for (let i=0; i<3; i++) {
      const a=(i+1)%3, b=(i+2)%3;
      const cols=Math.ceil(size[a]/spacing), rows=Math.ceil(size[b]/spacing);
      for (const side of [-1,1]) for (let j=0;j<cols;j++) for (let k=0;k<rows;k++) {
        const pt=center.slice(), normal=[0,0,0];
        pt[i]+=side*size[i]/2;
        pt[a]+=size[a]*((j+.25+.5*(k%2))/cols-.5);
        pt[b]+=size[b]*((k+.5)/rows-.5);
        normal[i]=side;
        dot(bone,...pt,...normal,mat);
      }
    }
  }
  function joint(bone, x, r) {
    const ring = [[-.94,0],[-.94,.68,1],[-.83,.68,1],[-.83,.9],[-.65,1],[.65,1],[.82,.92],
      [.82,.81],[.86,.77,1],[.91,.77,1],[.95,.7,1],[.95,.55,1],[1,.53,2],[1,.46,2],
      [1.06,.42],[1.06,.2],[1.1,.19,1],[1.1,0,1]];
    lathe(bone,'z',ring.map(([u,v,m])=>[u*r,v*r,m]),x);
    for(let j=0;j<6;j++) {
      const a=j*PI/3;
      lathe(bone,'z',[[.95*r,.043],[.99*r,.043,0],[.99*r,0,0]],x+.63*r*cos(a),.63*r*sin(a));
    }
  }
  lathe(0,'y',[[0,.89],[.08,.92,1],[.16,.92,1],[.19,.87,2],[.23,.87],[.28,.83],[.29,.68],
    [.35,.64],[.61,.61],[.62,.58,1],[.69,.58,1],[.7,.61,2],[.74,.61,2],[.76,.59],[1.22,.5],[1.35,.32]]);
  joint(1,0,.6);
  lathe(1,'x',[[.34,.49],[.53,.49],[.65,.44,1],[.68,.43,2],[.82,.43],[1.88,.36],[2.11,.36],[2.24,.4],[upper-.24,.41]]);
  joint(2,0,.51);
  lathe(2,'x',[[.28,.42],[.5,.43],[.61,.41],[.66,.37,1],[.72,.37,1],[.76,.39,2],
    [1.04,.4],[2.66,.31],[2.76,.27],[2.81,.27,1],[2.87,.29,1],[3.08,.29],[3.16,.31],
    [3.24,.31,2],[3.33,.29,1],[3.68,.29],[fore-.16,.32]]);
  joint(3,0,.41);
  lathe(3,'y',[[-1.11,.25],[-1.03,.3,1],[-.82,.32,1],[-.8,.32,2],[-.76,.32,2],[-.7,.27,1],[-.69,.33],
    [-.4,.33],[-.31,.3],[-.2,.27]]);
  box(3,[0,-1.13,0],[1.02,.23,.44],1);
  for(const dir of [-1,1]){
    const b = dir<0?4:5;
    box(b,[0,-1.34,0],[.2,.31,.35],0);
    box(b,[dir*.04,-1.69,0],[.13,.5,.24],1);
    box(b,[-dir*.02,-1.89,0],[.17,.21,.24],2);
  }
  box(6,[0,0,0],Array(3).fill(2*halfBlock),3);
  for (const [x,r] of [[0,1.09],[0,1.36],[-3.2,.74],[-3.2,.8]]) {
    for (let i=0;i<150;i++) {
      const a=i*2*PI/150;
      dot(0,x+r*cos(a),0,r*sin(a),0,1,0,4);
    }
  }

  // Solve the planar two-link arm with inverse kinematics. Keep the block on the table until the gripper closes.
  const transforms = new Float32Array(7*4);
  function pose(close, lift, approach=0) {
    const x=-1.95+.18*lift, y=2.17+.99*lift+approach;
    const dx=x-1.25, dy=y-1.3, d=hypot(dx,dy);
    const a=atan2(dy,dx)-acos((upper*upper+d*d-fore*fore)/(2*upper*d));
    const ex=1.25+upper*cos(a), ey=1.3+upper*sin(a);
    const b=atan2(y-ey,x-ex), spread=.445+.18*(1-close);
    transforms.set([1.25,0,1,0, 1.25,1.3,cos(a),sin(a), ex,ey,cos(b),sin(b),
      x,y,1,0, x-spread,y,1,0, x+spread,y,1,0, x,.35+.99*lift,1,0]);
  }

  const vertex = `
    attribute vec4 point, normal;
    attribute float seed;
    uniform vec4 joint[7];
    uniform vec2 viewport, view, pan, origin[7];
    uniform float zoom, form, clock;
    uniform vec3 palette[10];
    varying vec4 ink;
    void main() {
      vec4 j = joint[int(point.w)];
      mat2 rot = mat2(j.z, j.w, -j.w, j.z);
      vec3 p = vec3(rot * point.xy + j.xy,point.z);
      vec3 n = vec3(rot * normal.xy,normal.z);
      float u = cos(view.x), v = sin(view.x), c = cos(view.y), s = sin(view.y);
      mat3 camera = mat3(u, v*s, -v*c, 0., c, s, v, -u*s, u*c);
      p = camera * (p-vec3(.12,2.08,0.));
      n = camera * n;
      float size = zoom * 14. / (14.-p.z);
      vec2 pixel = p.xy * size + pan;
      float t = fract(seed*738.2);
      float m = 1.;
      float trail = 0.;
      // Particles follow curves from the seven on-screen frames to their assigned joint surfaces.
      if (form < 1.) {
        float lane = floor(seed*7.);
        float f = clamp((form - t*.42 - point.w*.012)/.50,0.,1.);
        float u = smoothstep(.0,.68,f);
        float w = fract(seed*293.17)-.5;
        w *= .19 + 3.24*w*w;
        vec2 a = origin[int(lane)] + zoom*vec2(w*.65, (fract(seed*319.1)-.5)*.25);
        vec2 b = vec2(a.x*.82, -zoom*(2.65 + w*.4));
        vec2 c = vec2(zoom*sin(lane)*.48, .26*zoom);
        vec2 path = mix(mix(a,b,u),mix(b,c,u),u);
        path.x += zoom*sin(6.*u + lane + clock*1.7)*u*.42;
        path.y += zoom*sin(7.*u + w + lane*.4)*u*.45;
        m = smoothstep(.45,1.,f);
        pixel = mix(path,pixel,m);
        trail = smoothstep(0.,.1,f)*(.18+.54*t);
      }
      gl_Position = vec4(pixel * 2. / viewport, -p.z*.09, 1.);
      float lambert = dot(n,normalize(vec3(-.45,.8,.5)))*.5+.5;
      vec3 purple = vec3(102.,8.,116.) / 255.;
      int material = int(normal.w)*2;
      vec3 lit = mix(palette[material],palette[material+1],lambert)/255.;
      float visibility = smoothstep(-.17,.22,n.z);
      float edge = pow(1.-abs(n.z),3.);
      if (normal.w != 3.) lit = mix(lit,purple,.38*edge);
      float weight = normal.w == 0. ? .9 + .22*edge : 1.28;
      if (normal.w == 3.) weight = 1.75;
      float alpha = visibility*(.71+.28*t);
      if(normal.w==4.) { alpha=.46; weight=.71; }
      ink = vec4(mix(purple,lit,m),mix(trail,alpha,m));
      gl_PointSize = max(1.,size * ${spacing} * (.75+.4*t) * mix(.55,weight,m));
    }
  `;
  const fragment = `
    precision mediump float;
    varying vec4 ink;
    void main() {
      float r = length(gl_PointCoord - .5);
      if (r > .5 || ink.a < .023) discard;
      gl_FragColor = vec4(ink.rgb,ink.a*(1.-smoothstep(.29,.5,r)));
    }
  `;

  function renderer() {
    const program = gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const stage = gl.createShader(type);
      gl.shaderSource(stage,src);
      gl.compileShader(stage);
      gl.attachShader(program,stage);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    for (const [name,count,offset] of [['point',4,0],['normal',4,4],['seed',1,8]]) {
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,count,gl.FLOAT,false,36,offset*4);
    }
    const uniform = name => gl.getUniformLocation(program,name);
    const camera=uniform('view'), clock=uniform('clock'), form=uniform('form'), joint=uniform('joint[0]');
    const zoom=uniform('zoom'), viewport=uniform('viewport');
    const pan=uniform('pan'), origin=uniform('origin[0]');
    gl.uniform3fv(uniform('palette[0]'),palette);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA, gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return (t,assembly,yaw,pitch,scale) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(viewport,canvas.width,canvas.height);
      gl.uniform2f(camera,yaw,pitch);
      gl.uniform2f(pan,shiftX,shiftY);
      if (assembly < 1) gl.uniform2fv(origin,origins);
      gl.uniform1f(zoom,scale);
      gl.uniform1f(form,assembly);
      gl.uniform1f(clock,t);
      gl.uniform4fv(joint,transforms);
      gl.drawArrays(gl.POINTS,0,points.length/9);
    };
  }
  // Use the same camera, surface lighting and soft dots when WebGL is unavailable.
  function canvasRenderer() {
    const pen = canvas.getContext('2d');
    const light = .5 / hypot(-.45,.8,.5);
    let frame, depth;

    // One reusable image and depth buffer avoid thousands of Canvas paths per frame.
    function splat(x,y,z,diameter,r,g,b,alpha) {
      const {width:w,height:h,data} = frame;
      const radius = diameter/2;
      const x0 = Math.max(0,Math.ceil(x-radius)), x1 = Math.min(w-1,x+radius);
      const y0 = Math.max(0,Math.ceil(y-radius)), y1 = Math.min(h-1,y+radius);
      for (let py=y0; py<=y1; py++) for (let px=x0; px<=x1; px++) {
        const j = py*w+px;
        if (depth[j]>=z) continue;
        const d2 = (px-x)**2+(py-y)**2;
        if (d2>=radius*radius) continue;
        const a = alpha*(1-ease((Math.sqrt(d2)/diameter-.29)/.21));
        if (a<.004) continue;
        depth[j] = z;
        const k = j*4, opacity = a+(1-a)*data[k+3]/255, mix = a/opacity;
        data[k] += (r-data[k])*mix;
        data[k+1] += (g-data[k+1])*mix;
        data[k+2] += (b-data[k+2])*mix;
        data[k+3] = 255*opacity;
      }
    }

    return (time,assembly,yaw,pitch,scale) => {
      const w=canvas.width, h=canvas.height;
      if (!frame || frame.width!==w || frame.height!==h) {
        frame = pen.createImageData(w,h);
        depth = new Float32Array(w*h);
      }
      frame.data.fill(0);
      depth.fill(-Infinity);
      const u=cos(yaw), v=sin(yaw), c=cos(pitch), s=sin(pitch);
      for (let i=0; i<points.length; i+=9) {
        const bone=points[i+3], o=bone*4, ca=transforms[o+2], sa=transforms[o+3];
        const mat=points[i+7], seed=points[i+8], t=seed*738.2%1;
        const nx=points[i+4]*ca-points[i+5]*sa, ny=points[i+4]*sa+points[i+5]*ca;
        const nz=points[i+6], side=nz*u-nx*v, facing=ny*s+side*c;
        const edge=(1-Math.abs(facing))**3;
        let alpha = mat===4 ? .46 : ease((facing+.17)/.39)*(.71+.28*t);
        if (assembly===1 && alpha<.023) continue;

        const x=points[i]*ca-points[i+1]*sa+transforms[o]-.12;
        const y=points[i]*sa+points[i+1]*ca+transforms[o+1]-2.08;
        const z=points[i+2], sideZ=z*u-x*v, distance=y*s+sideZ*c;
        const size=scale*14/(14-distance);
        let px=(x*u+z*v)*size+shiftX, py=(y*c-sideZ*s)*size+shiftY;
        let m=1;
        if (assembly<1) {
          const f=(assembly-t*.42-bone*.012)/.50;
          if (f<=0) continue;
          const lane=Math.floor(seed*7), k=lane*2, travel=ease(f/.68);
          m=ease((f-.45)/.55);
          if (m<1) {
            let spread=seed*293.17%1-.5;
            spread*=.19+3.24*spread*spread;
            const ax=origins[k]+scale*spread*.65, ay=origins[k+1]+scale*(seed*319.1%1-.5)*.25;
            const a=(1-travel)**2, b=2*(1-travel)*travel, d=travel*travel;
            const tx=ax*(a+.82*b)+scale*(d*sin(lane)*.48+sin(6*travel+lane+time*1.7)*travel*.42);
            const ty=ay*a+scale*(-b*(2.65+spread*.4)+.26*d+sin(7*travel+spread+lane*.4)*travel*.45);
            px=tx+(px-tx)*m;
            py=ty+(py-ty)*m;
            alpha=alpha*m+ease(f/.1)*(.18+.54*t)*(1-m);
          }
        }
        if (alpha<.023) continue;
        const lambert=.5+light*(-.45*(nx*u+nz*v)+.8*(ny*c-side*s)+.5*facing);
        const weight=mat===0 ? .9+.22*edge : mat===3 ? 1.75 : mat===4 ? .71 : 1.28;
        const diameter=Math.max(1,size*spacing*(.75+.4*t)*(.55+(weight-.55)*m));
        const j=mat*6, tint=m*(mat===3 ? 1 : 1-.38*edge);
        const r=palette[j]+(palette[j+3]-palette[j])*lambert;
        const g=palette[j+1]+(palette[j+4]-palette[j+1])*lambert;
        const b=palette[j+2]+(palette[j+5]-palette[j+2])*lambert;
        splat((w-1)/2+px,(h-1)/2-py,distance,diameter,
          102+(r-102)*tint,8+(g-8)*tint,116+(b-116)*tint,alpha);
      }
      pen.putImageData(frame,0,0);
    };
  }
  const paint = gl ? renderer() : canvasRenderer();

  function ease(x) {
    x=Math.min(1,Math.max(0,x));
    return x*x*(3-2*x);
  }

  function introCamera(phase,lift) {
    return {
      angle:-.58+1.04*ease((phase-.315)/.22)-.35*lift,
      tilt:.32-.16*ease((phase-.39)/.16)+.16*lift,
      scale:Math.min(canvas.width*(.91-.29*lift),canvas.height*(.78+.23*lift))/6.7
    };
  }

  // Project all eight corners with the same camera as the point cloud.
  function blockBounds(angle, tilt, scale) {
    const u=cos(angle), v=sin(angle), c=cos(tilt), s=sin(tilt);
    let left=Infinity, right=-Infinity, low=Infinity, high=-Infinity;
    for (let i=0; i<8; i++) {
      const x=transforms[24]-.12+(i&1 ? halfBlock : -halfBlock);
      const y=transforms[25]-2.08+(i&2 ? halfBlock : -halfBlock);
      const z=i&4 ? halfBlock : -halfBlock;
      const depth=z*u-x*v;
      const k=scale*14/(14-y*s-depth*c);
      const px=k*(x*u+z*v), py=k*(y*c-depth*s);
      left=Math.min(left,px); right=Math.max(right,px);
      low=Math.min(low,py); high=Math.max(high,py);
    }
    return {x:(left+right)/2, y:(low+high)/2, width:right-left, height:high-low};
  }

  // Cube bounds in the 1200 x 900 Franka shot, before the centered cover crop.
  const cube = {x:619, y:558, width:90, height:112};
  function locateCube(w,h,dpr) {
    const image=getComputedStyle(photo), frame=getComputedStyle(matchShot);
    const width=parseFloat(image.width), height=parseFloat(image.height);
    const border=2*parseFloat(image.borderLeftWidth);
    const photoScale=Math.max((width-border)/1200,(height-border)/900);
    const focusX=width/2+(cube.x-600)*photoScale;
    const focusY=height/2+(cube.y-450)*photoScale;
    targetX=(parseFloat(frame.left)+focusX-w/2)*dpr;
    targetY=(h/2-parseFloat(frame.top)-focusY)*dpr;
    photo.style.transformOrigin=focusX+'px '+focusY+'px';
    // Compute the final grip at layout time, even if frames are dropped during the lift.
    pose(1,1);
    const {angle,tilt,scale}=introCamera(1,1);
    const block=blockBounds(angle,tilt,scale);
    const bw=block.width/dpr, bh=block.height/dpr;
    const zoomX=bw/(cube.width*photoScale), zoomY=bh/(cube.height*photoScale);
    photo.style.setProperty('--cube-zoom',zoomX+' '+zoomY);
    matchShot.style.setProperty('--cube-crop',
      `inset(${focusY-bh/2}px calc(100% - ${focusX+bw/2}px) calc(100% - ${focusY+bh/2}px) ${focusX-bw/2}px round 4px)`);
  }

  let active=false, frame=0, last=-100, replay=0, pointerX=0, pointerY=0, yaw=0, pitch=0;
  function run(now) {
    frame=0;
    if (document.hidden || (!intro.open && !active)) return;
    const moving = intro.open || !reduce.matches;
    if (moving) frame=requestAnimationFrame(run);
    if (moving && now-last<30) return;
    last=now;
    const openingTime = intro.open ? progress.getAnimations()[0] : null;
    const phase = openingTime?.effect.getComputedTiming().progress ?? 0;
    const t = (intro.open ? openingTime?.currentTime || 0 : now)/1000;
    yaw += (pointerX-yaw)*.12;
    pitch += (pointerY-pitch)*.12;
    const assembly = intro.open ? Math.max(0,Math.min(1,(phase-.214)/.242)) : 1;
    let close=1, lift=1, approach=0;
    const w=canvas.width, h=canvas.height;
    let scale=Math.min(w/6.7,h/5.35);
    let angle = moving ? .34+yaw*.24+.085*sin(t*.85) : .34;
    let tilt = .19+pitch*.13;
    shiftX=shiftY=0;
    if (intro.open) {
      // Skip point-cloud updates during the two static shots.
      if (phase<.20 || phase>.72) return;
      approach=.63*(1-ease((phase-.426)/.078));
      close=ease((phase-.50)/.048);
      lift=ease((phase-.548)/.102);
      ({angle,tilt,scale}=introCamera(phase,lift));
    } else if (moving) {
      const elapsed = replay ? ((now-replay)/1000)%9 : t%9-5.9;
      close=1-ease((elapsed-.86)/.32)+ease((elapsed-1.54)/.47);
      lift=1-ease(elapsed/.82)+ease((elapsed-2.04)/.83);
    }
    pose(close,lift,approach);
    if (intro.open) {
      const block=blockBounds(angle,tilt,scale);
      const pan=ease((phase-.55)/.10);
      shiftX=(targetX-block.x)*pan;
      shiftY=h*.115*(1-pan)+(targetY-block.y)*pan;
      lock.style.left=(50+(block.x+shiftX)/w*100)+'%';
      lock.style.top=(50-(block.y+shiftY)/h*100)+'%';
      lock.style.fontSize=(block.height*1.37/w*100)+'vw';
    }
    paint(t,assembly,angle,tilt,scale);
  }
  function requestDraw() {
    if (!frame) frame=requestAnimationFrame(run);
  }
  const resize = new ResizeObserver(() => {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    // Supersample the small hero so single-pixel dots do not shimmer on 1x screens.
    const dpr=Math.min(intro.open ? Math.min(devicePixelRatio,2) : 2,2400/Math.max(w,h));
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    if (intro.open) {
      sources.forEach((scene,i)=>{
        origins[2*i]=(scene.offsetLeft+scene.offsetWidth/2-w/2)*dpr;
        origins[2*i+1]=(h/2-scene.offsetTop-scene.offsetWidth*.88)*dpr;
      });
      locateCube(w,h,dpr);
    }
    requestDraw();
  });
  resize.observe(canvas);
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;requestDraw();}).observe(hero);
  function position() {
    (intro.open?opening:hero).prepend(canvas);
    requestDraw();
  }
  new MutationObserver(position).observe(intro,{attributes:true,attributeFilter:['open']});
  position();
  document.addEventListener('visibilitychange',requestDraw);
  reduce.addEventListener('change',requestDraw);
  hero.onpointermove=e=>{
    if (reduce.matches || e.pointerType==='touch') return;
    const r=hero.getBoundingClientRect();
    pointerX=(e.clientX-r.left)/r.width*2-1;
    pointerY=(e.clientY-r.top)/r.height*2-1;
  };
  hero.onpointerleave=()=>{pointerX=pointerY=0;};
  hero.querySelector('button').onclick=()=>{ replay=performance.now(); requestDraw(); };
})();
