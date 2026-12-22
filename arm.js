// The point-cloud arm uses a single vertex buffer for surfaces of revolution, joints and gripper fingers.
(() => {
  const canvas = document.querySelector('#arm');
  const hero = document.querySelector('.arm-art');
  const opening = document.querySelector('.intro-art');
  const progress = document.querySelector('#intro-progress');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, premultipliedAlpha: true});
  const {PI, cos, sin, hypot, atan2, acos} = Math;
  const points = [];
  let seed = 24681;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const spacing = .041;
  const upper = 2.78, fore = 4.26;
  // Material IDs correspond to the casing, joints, trim, block and tick marks.
  function dot(bone, x, y, z, nx, ny, nz, material) {
    const fuzz = rand() < .042 ? rand() ** 3 * .28 : .009;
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
        pt[a]+=size[a]*((j+.5)/cols-.5);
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
  box(6,[0,0,0],[.68,.68,.68],3);
  for (const [x,r] of [[0,1.09],[0,1.36],[-3.2,.74],[-3.2,.8]]) {
    for (let i=0;i<150;i++) {
      const a=i*2*PI/150;
      dot(0,x+r*cos(a),0,r*sin(a),0,1,0,4);
    }
  }

  // Solve the planar two-link arm with inverse kinematics. Keep the block on the table until the gripper closes.
  const transforms = new Float32Array(7*4);
  function pose(close, lift) {
    const x=-1.95+.18*lift, y=2.17+.99*lift;
    const dx=x-1.25, dy=y-1.3, d=hypot(dx,dy);
    const a=atan2(dy,dx)-acos((upper*upper+d*d-fore*fore)/(2*upper*d));
    const ex=1.25+upper*cos(a), ey=1.3+upper*sin(a);
    const b=atan2(y-ey,x-ex), spread=.445+.18*(1-close);
    transforms.set([1.25,0,1,0, 1.25,1.3,cos(a),sin(a), ex,ey,cos(b),sin(b),
      x,y,1,0, x-spread,y,1,0, x+spread,y,1,0, x,y-1.82,1,0]);
  }

  const vertex = `
    attribute vec4 point, normal;
    attribute float seed;
    uniform vec4 joint[7];
    uniform vec2 viewport, view;
    uniform float zoom, form, clock;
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
      // Seven particle streams converge on the model from different heights.
      float lane = floor(seed*7.) - 3.;
      float t = fract(seed*738.2);
      float m = smoothstep(.0, .62, form - t*.22 - point.w*.024);
      float x = fract(seed*293.17)*10.-5.;
      vec3 start = vec3(x, (.41*lane + 1.18*sin(x*.84 + lane*.32 + clock*1.6)) * (.34+abs(x)*.24), t);
      start.y += (t-.5)*.13;
      p = mix(start,p,m);
      float size = zoom * 14. / (14.-p.z);
      gl_Position = vec4(p.xy * size * 2. / viewport, -p.z*.09, 1.);
      float lambert = dot(n,normalize(vec3(-.45,.8,.5)))*.5+.5;
      vec3 purple = vec3(.32,.022,.385);
      vec3 lit = mix(vec3(.21,.025,.315),vec3(.85,.59,.91),lambert);
      if (normal.w == 1.) lit = mix(vec3(.105,.045,.20),purple,lambert);
      if (normal.w == 2.) lit = mix(vec3(.24,.02,.43),vec3(.65,.12,.78),lambert);
      if (normal.w == 3.) lit = mix(vec3(.32,.015,.44),vec3(.87,.27,.82),lambert);
      float visibility = smoothstep(-.17,.22,n.z);
      float edge = pow(1.-abs(n.z),3.);
      lit = mix(lit,purple,.38*edge);
      float weight = normal.w == 0. ? .83 + .22*edge : 1.28;
      if (normal.w == 3.) weight = 1.52;
      float alpha = visibility*(.71+.28*t);
      if(normal.w==4.) { alpha=.46; weight=.71; }
      ink = vec4(mix(purple,lit,m),mix(.4*t,alpha,m));
      gl_PointSize = max(1.,size * .041 * (.75+.4*t) * mix(.42,weight,m));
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
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA, gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return (t,assembly,yaw,pitch,scale) => {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(viewport,canvas.width,canvas.height);
      gl.uniform2f(camera,yaw,pitch);
      gl.uniform1f(zoom,scale);
      gl.uniform1f(form,assembly);
      gl.uniform1f(clock,t);
      gl.uniform4fv(joint,transforms);
      gl.drawArrays(gl.POINTS,0,points.length/9);
    };
  }
  // Project the same vertices onto a 2D canvas when WebGL is unavailable.
  const pen = gl ? null : canvas.getContext('2d');
  const paint = gl ? renderer() : (t, assembly, yaw, pitch, scale) => {
    const w=canvas.width,h=canvas.height;
    const colors=['#823d90aa','#310d4ce0','#8e2999da','#a314ac','#80338855'];
    pen.clearRect(0,0,w,h);
    pen.globalAlpha=assembly;
    for (let i=0;i<points.length;i+=18) {
      const o=points[i+3]*4, c=transforms[o+2],s=transforms[o+3];
      const x=points[i]*c-points[i+1]*s+transforms[o]-.12;
      const y=points[i]*s+points[i+1]*c+transforms[o+1]-2.08;
      const z=points[i+2], size=scale*(points[i+7] === 0 ? .018 : .032);
      pen.fillStyle=colors[points[i+7]];
      pen.fillRect(w/2+scale*(x*cos(yaw)+z*sin(yaw)),h/2-scale*(y*cos(pitch)-(z*cos(yaw)-x*sin(yaw))*sin(pitch)),size,size);
    }
  };

  function ease(x) {
    x=Math.min(1,Math.max(0,x));
    return x*x*(3-2*x);
  }
  let active=false, frame=0, last=-100, replay=0, pointerX=0, pointerY=0, yaw=0, pitch=0;
  function run(now) {
    frame=0;
    if (document.hidden || (!intro.open && !active)) return;
    const openingTime = progress.getAnimations()[0]?.currentTime;
    const t = intro.open ? (openingTime || 0)/1000 : now/1000;
    const moving = intro.open || !reduce.matches;
    if (moving) frame=requestAnimationFrame(run);
    if (moving && now-last<30) return;
    last=now;
    yaw += (pointerX-yaw)*.12;
    pitch += (pointerY-pitch)*.12;
    const assembly = intro.open ? Math.max(0,Math.min(1,(t-.18)/.84)) : 1;
    let close=1, lift=1;
    if (intro.open) {
      close=ease((t-.93)/.41);
      lift=ease((t-1.36)/.81);
    } else if (moving) {
      const elapsed = replay ? ((now-replay)/1000)%9 : t%9-5.9;
      close=1-ease((elapsed-.86)/.32)+ease((elapsed-1.54)/.47);
      lift=1-ease(elapsed/.82)+ease((elapsed-2.04)/.83);
    }
    const angle = moving ? .34+yaw*.24+.085*sin(t*.85)-.55*(1-assembly) : .34;
    pose(close,lift);
    paint(t,assembly,angle,.19+pitch*.13,Math.min(canvas.width/6.7,canvas.height/5.35));
  }
  function requestDraw() {
    if (!frame) frame=requestAnimationFrame(run);
  }
  const resize = new ResizeObserver(() => {
    const dpr=Math.min(devicePixelRatio,2);
    canvas.width=Math.round(canvas.clientWidth*dpr);
    canvas.height=Math.round(canvas.clientHeight*dpr);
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
