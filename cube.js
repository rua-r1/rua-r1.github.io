// Each frame in the silent preview holds six rows of nine clips. A sticker keeps
// its original clip ID and its two local axes through every quarter-turn.
(() => {
  const clips = [
    'robolab-01 libero-03 robodojo-08 maniskill-04 metaworld-01 robopaint-04 robotwin-06 robouniverse-03 liberopro-06',
    'robopaint-03 metaworld-08 robolab-04 liberopro-01 maniskill-03 robouniverse-01 robodojo-01 libero-09 robotwin-02',
    'maniskill-10 robotwin-04 liberopro-05 metaworld-05 robodojo-04 robolab-02 libero-02 robouniverse-08 robopaint-01',
    'robotwin-01 robolab-06 metaworld-04 robouniverse-10 liberopro-09 maniskill-05 robopaint-08 robodojo-10 libero-07',
    'libero-04 robopaint-09 robouniverse-04 metaworld-10 robolab-03 robotwin-05 maniskill-01 liberopro-03 robodojo-02',
    'robodojo-06 maniskill-09 liberopro-04 robopaint-02 robotwin-03 libero-05 robouniverse-02 metaworld-06 robolab-10'
  ].flatMap(row => row.split(' ')).map(id => episodes.find(ep => ep.id === id));

  const pane = $('#cube'), canvas = $('#cube canvas'), ctx = canvas.getContext('2d');
  const hint = $('#cube-hint'), prompt = 'Drag to rotate · Tap to play';
  const toggle = $('#cube-motion'), shuffle = $('#turn-layer');
  const modes = $$('.preview-modes button');
  const still = new Image(), video = document.createElement('video');
  video.loop = video.muted = video.playsInline = true;
  video.preload = 'none';
  // Copy each decoded frame only once, even while the geometry moves at 60 fps.
  const atlas = document.createElement('canvas').getContext('2d');
  const tile = 160, fps = 16;
  atlas.canvas.width = 9 * tile;
  atlas.canvas.height = 6 * tile;
  let lastFrame = -1;

  const X = [1,0,0], Y = [0,1,0], Z = [0,0,1];
  const negate = vector => vector.map(n => -n);
  const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  // Face normal, screen-right edge, screen-down edge in the solved position.
  const faces = [
    [Z, X, negate(Y)], [X, negate(Z), negate(Y)], [Y, X, Z],
    [negate(Z), negate(X), negate(Y)], [negate(X), Z, negate(Y)], [negate(Y), X, negate(Z)]
  ];
  const blocks = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const pos = [x,y,z];
    const sides = faces.map(([normal,u,v], face) => ({
      normal, u, v,
      id: dot(normal,pos) === 1 ? face*9 + (dot(v,pos)+1)*3 + dot(u,pos)+1 : -1
    }));
    blocks.push({pos, sides});
  }

  let yaw = .63, pitch = .46, turn = null, lastAxis = -1, delay = 1550;
  let enabled = !calm, visible = false, active = false, request = 0;
  let clock = 0, lastTick = 0, lastDraw = 0, dirty = true;
  let drag = null, cursor = null, hovered = -1;
  const hits = [];
  const rotator = (axis, cos, sin) => {
    const a = (axis+1)%3, b = (axis+2)%3;
    return p => {
      const q = p.slice();
      q[a] = cos*p[a] - sin*p[b];
      q[b] = sin*p[a] + cos*p[b];
      return q;
    };
  };
  function startTurn() {
    if (turn) return;
    const axis = lastAxis < 0 ? Math.floor(Math.random()*3) : (lastAxis+1+Math.floor(Math.random()*2))%3;
    lastAxis = axis;
    turn = {axis, layer: Math.random() < .5 ? -1 : 1, direction: Math.random() < .5 ? -1 : 1, time: 0};
    if (reduced && !enabled) finishTurn();
    refresh();
  }
  function finishTurn() {
    // Commit with integer coordinates, so seams stay aligned after many turns.
    const {axis, layer, direction} = turn;
    const rotate = rotator(axis, 0, direction);
    for (const block of blocks) {
      if (block.pos[axis] !== layer) continue;
      block.pos = rotate(block.pos);
      for (const side of block.sides) {
        side.normal = rotate(side.normal);
        side.u = rotate(side.u);
        side.v = rotate(side.v);
      }
    }
    turn = null;
    dirty = true;
    delay = 2050 + Math.random()*1100;
  }

  const sticker = new Path2D();
  sticker.roundRect(-.456,-.456,.912,.912,.068);
  const shell = new Path2D();
  shell.roundRect(-.498,-.498,.996,.996,.042);

  // Invert the projected tile basis. Test the nearest visible faces first.
  function pick(x,y) {
    for (let i = hits.length-1; i >= 0; i--) {
      const {id,u,v,cx,cy,scale} = hits[i];
      const dx = x-cx, dy = y-cy;
      const limit = Math.abs(u[0]*v[1]-u[1]*v[0])*scale*.5;
      if (Math.abs(dx*v[1]-dy*v[0]) < limit && Math.abs(dy*u[0]-dx*u[1]) < limit) return id;
    }
    return -1;
  }

  function draw() {
    const w = canvas.width, h = canvas.height;
    if (!w || !h) return;
    const frame = video.readyState >= 2 ? Math.floor(video.currentTime*fps) : -1;
    if (frame >= 0 && frame !== lastFrame) {
      atlas.drawImage(video,0,0);
      lastFrame = frame;
    }
    const source = lastFrame >= 0 ? atlas.canvas : still.naturalWidth ? still : null;
    const scale = Math.min(w,h)/5.25;
    const az = yaw + .085*Math.sin(clock/3120);
    const el = pitch + .028*Math.sin(clock/2200);
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
    const centerY = h*(.5 + .004*Math.sin(clock/760));
    const view = ([x,y,z]) => {
      const d = sa*x + ca*z;
      return [ca*x-sa*z, se*d-ce*y, ce*d+se*y];
    };
    const t = turn ? turn.time/1060 : 0;
    const eased = t*t*(3-2*t) - .04*Math.sin(t*Math.PI*2);
    const gleam = Math.sin(t*Math.PI);
    const angle = turn ? turn.direction*eased*Math.PI/2 : 0;
    const rotate = turn && rotator(turn.axis, Math.cos(angle), Math.sin(angle));
    const turningView = p => view(rotate(p));
    // The two slabs are separated by a plane. Draw the farther slab first,
    // then sort its individual blocks along the orthographic camera axis.
    const axisDepth = turn ? view([X,Y,Z][turn.axis])[2]*turn.layer : 0;
    const order = blocks.map(block => {
      const moving = turn && block.pos[turn.axis] === turn.layer;
      const project = moving ? turningView : view;
      const pos = project(block.pos);
      return {block, pos, project, moving, depth:pos[2] + (moving ? 8*Math.sign(axisDepth) : 0)};
    }).sort((a,b) => a.depth-b.depth);
    ctx.resetTransform();
    ctx.clearRect(0,0,w,h);
    hits.length = 0;
    for (const {block,pos,project,moving} of order) {
      for (const side of block.sides) {
        const n = project(side.normal);
        if (n[2] < .001) continue;
        const u = project(side.u), v = project(side.v);
        const cx = w/2 + (pos[0]+.5*n[0])*scale, cy = centerY + (pos[1]+.5*n[1])*scale;
        ctx.setTransform(scale*u[0],scale*u[1],scale*v[0],scale*v[1],cx,cy);
        ctx.fillStyle = n[1] < -.4 ? '#544561' : n[0] > .3 ? '#21192f' : '#342b42';
        ctx.strokeStyle = '#21162c';
        ctx.lineWidth = .014;
        ctx.fill(shell);
        ctx.stroke(shell);
        const id = side.id;
        if (id < 0) continue;
        hits.push({id,u,v,cx,cy,scale});
        if (source) {
          ctx.save();
          ctx.clip(sticker);
          ctx.drawImage(source,id%9*tile+1,Math.floor(id/9)*tile+1,tile-2,tile-2,-.456,-.456,.912,.912);
          ctx.restore();
        }
        ctx.fillStyle = n[1] < -.4 ? '#fffbff0f' : n[0] > .3 ? '#14092629' : '#30054006';
        ctx.fill(sticker);
        ctx.lineWidth = moving ? .012 + gleam*.017 : .012;
        ctx.strokeStyle = moving ? 'rgba(223,185,255,' + (.33 + gleam*.65) + ')' : '#ffffff54';
        ctx.stroke(sticker);
      }
    }
    if (cursor) {
      const id = pick(cursor.x,cursor.y);
      if (id !== hovered) {
        hovered = id;
        hint.textContent = id < 0 ? prompt : title(clips[id]);
        canvas.style.cursor = id < 0 ? '' : 'pointer';
      }
      if (id >= 0) {
        const {cx,cy,u,v} = hits.find(hit => hit.id === id);
        ctx.setTransform(scale*u[0],scale*u[1],scale*v[0],scale*v[1],cx,cy);
        ctx.lineWidth = .038;
        ctx.strokeStyle = 'white';
        ctx.stroke(sticker);
        ctx.setTransform(scale,0,0,scale,cx,cy);
        ctx.fillStyle = '#310a47df';
        ctx.beginPath();
        ctx.arc(0,0,.168,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.moveTo(-.046,-.079);
        ctx.lineTo(.085,0);
        ctx.lineTo(-.046,.079);
        ctx.fill();
      }
    }
  }
  function tick(now) {
    request = 0;
    const dt = lastTick ? Math.min(now-lastTick,80) : 0;
    lastTick = now;
    if (!drag) {
      if (enabled) clock += dt;
      if (turn) {
        turn.time += dt;
        if (turn.time >= 1060) finishTurn();
      } else if (enabled && (delay -= dt) <= 0) startTurn();
    }
    if (dirty || now-lastDraw >= (turn ? 15 : 32)) {
      draw();
      dirty = false;
      lastDraw = now;
    }
    if ((enabled || turn) && !request) request = requestAnimationFrame(tick);
  }
  function refresh() {
    dirty = true;
    if (active && !request) request = requestAnimationFrame(tick);
  }
  function sync() {
    active = visible && !pane.hidden && !document.hidden && !document.querySelector('dialog[open]') && film.paused;
    if (active && !still.hasAttribute('src')) still.src = 'media/task-cube.webp';
    if (active && enabled) {
      if (!video.hasAttribute('src')) video.src = 'media/task-cube.mp4';
      if (video.paused) video.play().catch(() => {});
    } else video.pause();
    if (!active) {
      cancelAnimationFrame(request);
      request = lastTick = 0;
    } else refresh();
  }
  function resize() {
    const ratio = Math.min(2,Math.max(1.5,devicePixelRatio));
    canvas.width = Math.round(pane.clientWidth*ratio);
    canvas.height = Math.round(pane.clientHeight*ratio);
    refresh();
  }
  new ResizeObserver(resize).observe(pane);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }, {rootMargin:'-65px 0px 0px'}).observe(pane);
  cycleChecks.push(sync);
  still.onload = refresh;
  video.onloadeddata = refresh;

  function showMotion() {
    toggle.title = enabled ? 'Pause cube' : 'Play cube';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.innerHTML = icon(enabled ? 'pause' : 'play');
  }
  showMotion();
  toggle.onclick = () => { enabled = !enabled; showMotion(); sync(); };
  shuffle.onclick = startTurn;
  for (const mode of modes) mode.onclick = () => {
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(button === mode));
      document.getElementById(button.getAttribute('aria-controls')).hidden = button !== mode;
    }
    $('.cube-controls').hidden = pane.hidden;
    hint.textContent = pane.hidden ? 'Drag to explore the reel' : prompt;
    updateMotion();
  };

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left)*canvas.width/r.width, y:(e.clientY-r.top)*canvas.height/r.height};
  }
  function clearHover() {
    cursor = null;
    hovered = -1;
    canvas.style.cursor = '';
    hint.textContent = prompt;
  }
  function openTile(id) {
    if (id >= 0) openViewer(clips,id,'clips',canvas);
  }
  function aim(x,y) {
    yaw = x;
    pitch = Math.max(-1.4,Math.min(1.4,y));
    refresh();
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e);
    drag = {x:e.clientX,y:e.clientY,yaw,pitch,id:pick(p.x,p.y),moved:false};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (!e.isPrimary) return;
    if (!drag) {
      if (e.pointerType === 'mouse') { cursor = point(e); refresh(); }
      return;
    }
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy) < 6) return;
    drag.moved = true;
    clearHover();
    const speed = Math.PI/canvas.clientWidth;
    aim(drag.yaw-dx*speed,drag.pitch+dy*speed);
  };
  canvas.onpointerup = e => {
    if (!e.isPrimary || !drag) return;
    const {moved,id} = drag;
    drag = null;
    if (!moved) openTile(id);
  };
  canvas.onpointercancel = () => { drag = null; clearHover(); refresh(); };
  canvas.onpointerleave = () => { clearHover(); refresh(); };
  canvas.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') openTile(pick(canvas.width/2,canvas.height/2));
    else if (e.key === 'ArrowLeft') aim(yaw+.35,pitch);
    else if (e.key === 'ArrowRight') aim(yaw-.35,pitch);
    else if (e.key === 'ArrowUp') aim(yaw,pitch+.26);
    else if (e.key === 'ArrowDown') aim(yaw,pitch-.26);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
})();
