// Sweep a rounded, bevelled titanium strip along a closed spatial figure eight.
// Its two strands pass on opposite sides of the origin.
function policyPoint(t) {
  return [1.51*Math.sin(t), -.687*Math.sin(2*t)*(1-.042*Math.cos(2*t)), .46*Math.cos(t)];
}

function policyMesh() {
  const rings = 256, tau = 2*Math.PI;
  const unit = v => {
    const length = Math.hypot(...v);
    return v.map(x => x/length);
  };
  const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  // One quarter of the profile, starting in the recessed edge inlay.
  const corner = [[.252,0],[.252,.018],[.26,.024],[.26,.068]];
  for (let j=1; j<=6; j++) {
    const angle = j*Math.PI/12;
    corner.push([.198+.062*Math.cos(angle),.068+.062*Math.sin(angle)]);
  }
  corner.push([.15,.135],[.10,.139],[.05,.141],[0,.142]);
  const half = corner.concat(corner.slice(0,-1).reverse().map(([a,b]) => [-a,b]));
  const profile = half.concat(half.slice(1,-1).reverse().map(([a,b]) => [a,-b]));
  const sides = profile.length, points = [], vertices = [], indices = [];
  const curve = Array.from({length:rings},(_,i) => policyPoint(tau*i/rings));
  for (let i=0; i<rings; i++) {
    const t = tau*i/rings;
    const tangent = unit(sub(curve[(i+1)%rings],curve[(i+rings-1)%rings]));
    const side = unit([-tangent[1],tangent[0],0]);
    const up = cross(tangent,side);
    const twist = .91*Math.sin(2*t+.33)+.21*Math.cos(t+.26);
    const c = Math.cos(twist), s = Math.sin(twist);
    for (const [a,b] of profile) {
      points.push(curve[i].map((x,k) => x+side[k]*(a*c-b*s)+up[k]*(a*s+b*c)));
    }
  }
  // Compute smooth normals from the actual twisted surface. Bake in the
  // occlusion of the opposite strand so the crossover reads from either side.
  const at = (i,j) => ((i+rings)%rings)*sides+(j+sides)%sides;
  for (let i=0; i<rings; i++) {
    for (let j=0; j<sides; j++) {
      const p = points[at(i,j)];
      const du = sub(points[at(i+1,j)],points[at(i-1,j)]);
      const dv = sub(points[at(i,j+1)],points[at(i,j-1)]);
      const n = unit(cross(dv,du));
      let occlusion = 0;
      for (let k=0; k<rings; k+=8) {
        const a = curve[k][0]-p[0], b = curve[k][1]-p[1], c = curve[k][2]-p[2];
        const r2 = a*a+b*b+c*c;
        occlusion += Math.max(0,n[0]*a+n[1]*b+n[2]*c)/(r2*Math.sqrt(r2));
      }
      vertices.push(...p,...n,profile[j][1],Math.max(.36,1-.062*occlusion));
      indices.push(at(i,j),at(i,j+1),at(i+1,j), at(i,j+1),at(i+1,j+1),at(i+1,j));
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}

// The site and the exported glTF clip use the same rotation in quaternion form.
// Keep the infinity mark facing the viewer throughout the idle cycle.
const policyPeriod = 8;
function policyOrientation(phase, pan=0, tilt=0, rest=0) {
  const rad = Math.PI/180*(1-rest);
  const pitch = (9+2.2*Math.cos(phase)+tilt)*rad;
  const yaw = (12*Math.sin(phase)+pan)*rad;
  const roll = (1+.9*Math.sin(phase-.45))*rad;
  const a = Math.sin(pitch/2), b = Math.cos(pitch/2);
  const c = Math.sin(yaw/2), d = Math.cos(yaw/2);
  const e = Math.sin(roll/2), f = Math.cos(roll/2);
  return [a*d*f-b*c*e,b*c*f+a*d*e,b*d*e-a*c*f,b*d*f+a*c*e];
}

function policyMatrix([x,y,z,w]) {
  return [
    1-2*(y*y+z*z), 2*(x*y+w*z), 2*(x*z-w*y),
    2*(x*y-w*z), 1-2*(x*x+z*z), 2*(y*z+w*x),
    2*(x*z+w*y), 2*(y*z-w*x), 1-2*(x*x+y*y)
  ];
}

function createPolicyLoop(canvas,paths) {
  const gl = canvas.getContext('webgl2',{antialias:true,alpha:true});
  const span = 4.12, distance = 6.4;
  const curve = Array.from({length:72},(_,i) => policyPoint(2*Math.PI*i/72));
  let orbit, anchors, sx, sy, model;
  let phase = 0, pan = 0, tilt = 0, reward = 0, rest = 0;
  let pointer, resume = 0, lastTime;

  function connect(targets,portrait) {
    orbit = targets;
    anchors = portrait
      ? [[-1.65,.96],[.63,1.4],[1.65,.96],[2,-.15],[1,-1.3],[-1,-1.3],[-2,-.15]]
      : [[-2,.3],[-.88,1.3],[.88,1.3],[2,.3],[-1.58,-1.05],[.65,-1.32],[1.58,-1.05]];
    if (!paths.children.length) {
      paths.innerHTML = orbit.map((_,i) =>
        '<path/><path class="signal" style="--offset:-'+i*.27+'s" pathLength="1"/>'
      ).join('');
    }
    resize();
  }

  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    sx = 1000*width/(span*paths.clientWidth);
    sy = 600*width/(span*paths.clientHeight);
    if (!model) return;
    const ratio = Math.min(2.5,Math.max(2,devicePixelRatio),1200/width);
    const w = Math.round(width*ratio), h = Math.round(height*ratio);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0,0,w,h);
    gl.uniform1f(model.aspect,width/height);
  }

  function linkSignals(m) {
    // Anchor each wire to the nearest part of the projected ribbon. This
    // keeps the seven signals attached during swaying and manual dragging.
    const screen = curve.map(([x,y,z]) => {
      const w = 1-(m[2]*x+m[5]*y+m[8]*z)/distance;
      return [(m[0]*x+m[3]*y+m[6]*z)/w,(m[1]*x+m[4]*y+m[7]*z)/w];
    });
    orbit.forEach(([px,py],i) => {
      const [a,b] = anchors[i];
      let sum = 0, x = 0, y = 0;
      for (const [u,v] of screen) {
        const weight = Math.exp(-12*((u-a)**2+(v-b)**2));
        x += u*weight;
        y += v*weight;
        sum += weight;
      }
      const u = 500+sx*x/sum, v = 300-sy*y/sum;
      const tx = px*10, ty = py*6;
      const cx = px===50 && py>50 ? Math.max(590,u+36) : u+(tx-u)*.67;
      const d = 'M'+u+' '+v+' C'+cx+' '+v+' '+(u+(tx-u)*.25)+' '+ty+' '+tx+' '+ty;
      paths.children[2*i].setAttribute('d',d);
      paths.children[2*i+1].setAttribute('d',d);
    });
  }

  canvas.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event;
  });
  canvas.addEventListener('pointermove',event => {
    if (event.pointerId!==pointer?.pointerId) return;
    pan = Math.max(-18,Math.min(18,pan+52*(event.clientX-pointer.clientX)/canvas.clientWidth));
    tilt = Math.max(-12,Math.min(12,tilt+32*(event.clientY-pointer.clientY)/canvas.clientHeight));
    pointer = event;
  });
  canvas.addEventListener('lostpointercapture',() => {
    pointer = null;
    resume = performance.now()+1100;
  });

  function draw(now,step) {
    const dt = lastTime==null ? 0 : Math.max(0,Math.min(.08,(now-lastTime)/1000));
    lastTime = now;
    reward += ((step===4 ? 1 : 0)-reward)*(1-Math.exp(-dt*4.5));
    rest += ((step===5 ? 1 : 0)-rest)*(1-Math.exp(-dt*6));
    if (!pointer && now>resume && step!==5) {
      phase += dt*2*Math.PI/policyPeriod*Math.min(1,(now-resume)/500);
      pan *= Math.exp(-dt*2.5);
      tilt *= Math.exp(-dt*2.5);
    }
    const rotation = model ? policyMatrix(policyOrientation(phase,pan,tilt,rest)) : policyMatrix([0,0,0,1]);
    if (model && rest<.9999) {
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(model.rotation,false,rotation);
      gl.uniform1f(model.reward,reward);
      gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0);
    }
    if (step!==5) linkSignals(rotation);
  }

  function prepare() {
    const program = gl.createProgram();
    function attach(type,source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec2 profile;
      uniform mat3 rotation;
      uniform float aspect;
      out vec3 P, N;
      out vec2 strip;
      void main() {
        P = rotation*position;
        N = rotation*normal;
        strip = profile;
        gl_Position = vec4(P.xy*vec2(1.,aspect)*(2./${span}),-P.z*.25,1.-P.z/${distance});
      }`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec3 P, N;
      in vec2 strip;
      uniform float reward;
      out vec4 frag;

      // Broad studio panels reflected in the metal, with a dark horizon line.
      float softbox(float x, float width, float feather) {
        return 1.-smoothstep(width-feather,width+feather,abs(x));
      }
      void main() {
        vec3 n = normalize(N);
        vec3 view = normalize(vec3(0.,0.,${distance})-P);
        vec3 r = reflect(-view,n);
        float rim = pow(1.-abs(dot(n,view)),3.);
        float sky = smoothstep(-.75,.76,r.y);
        vec3 metal = mix(vec3(.14,.16,.235),vec3(.65,.715,.81),sky);
        float horizon = r.y-.29*r.x+.075*P.x;
        metal *= 1.-.71*softbox(horizon+.17,.16,.15);
        metal += vec3(.59,.56,.51)*softbox(horizon-.59,.34,.2);
        metal += vec3(.46,.47,.54)*softbox(horizon+.78,.115,.09);
        metal += vec3(.52,.56,.66)*softbox(r.x+.78-.13*r.y,.11,.105);
        metal += vec3(.48,.43,.4)*softbox(r.x-.88,.085,.09);
        metal += vec3(.22,.255,.33)*rim;
        vec3 accent = mix(vec3(.12,.61,1.),vec3(.51,.20,1.),smoothstep(-1.5,1.5,-P.x+reward));
        float edge = abs(strip.x);
        float wall = 1.-smoothstep(.065,.12,edge);
        metal *= 1.-.32*wall;
        metal += accent*wall*.17;
        metal *= .91+.108*P.z;
        // A soft shoulder keeps the highlights on the bevel from clipping.
        vec3 bright = max(metal-vec3(.69),vec3(0.));
        metal = min(metal,vec3(.69))+.317*(1.-exp(-bright*3.25));
        float aa = clamp(fwidth(strip.x)*.58,.002,.025);
        float inset = 1.-smoothstep(.021-aa,.021+aa,edge);
        float silk = 1.-smoothstep(.013-aa,.013+aa,edge);
        vec3 color = mix(metal,vec3(.09,.103,.22),inset);
        color = mix(color,accent*1.11+vec3(.11,.08,.05),silk);
        color *= pow(strip.y,.68);
        frag = vec4(color,1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const {vertices,indices} = policyMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    [3,3,2].forEach((size,i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,32,12*i);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    const uniforms = {count:indices.length};
    for (const name of ['rotation','aspect','reward']) uniforms[name] = gl.getUniformLocation(program,name);
    return uniforms;
  }
  function initialize() {
    model = prepare();
    resize();
    canvas.classList.add('rendered');
  }
  if (gl) {
    canvas.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      model = null;
      canvas.classList.remove('rendered');
    });
    canvas.addEventListener('webglcontextrestored',initialize);
    initialize();
    new ResizeObserver(resize).observe(canvas);
  }
  return {connect,draw};
}
