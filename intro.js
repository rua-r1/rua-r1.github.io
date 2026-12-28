// The first three panels are the visible faces of the opening cube. They
// stay mounted as the cube unfolds, so each clip continues across scenes.
(() => {
  const cards = $$('#intro .sim-scenes figure');
  const transfer = $$('#intro .intro-transfer figure');
  const scores = $$('#intro [data-score]');
  // Use the benchmark table as the single source for all three averages.
  for (const entry of scores) {
    const cell = $('#results tr[data-model="'+entry.dataset.score+'"] td');
    entry.querySelector('strong').textContent = cell.textContent.trim();
  }
  const marks = $$('.intro-progress button');
  const portrait = matchMedia('(max-aspect-ratio: 10/11)');
  const copy = $('.intro-copy');
  const next = $('.intro-next');
  const back = $('.intro-back');
  const paths = $('.policy-paths');
  const scenes = [
    [$('.intro-kicker').textContent, $('.intro-copy h2').innerHTML],
    ['Stage 1  /  Updates 1–65', 'We start with<br><em>five simulators.</em>',
      'One policy learns to reach, grasp, and draw through trial and error, without expert demonstrations.'],
    ['Stage 2  /  Updates 66–200', 'We add<br><em>two more.</em>',
      'RoboTwin 2.0 and RoboDojo introduce tasks that require both arms to work together.'],
    ['Actions', 'One policy acts in all seven simulators.'],
    ['Rewards', 'Rewards from all seven guide the next update.'],
    ['Policy improvement', 'Average score across nine simulation benchmarks'],
    ['Zero-shot generalization', 'RUA-R1 transfers without fine-tuning.']
  ];
  const videos = cards.map((card, index) => {
    const video = document.createElement('video');
    video.muted = video.loop = video.playsInline = true;
    video.preload = 'none';
    video.onplaying = () => video.classList.add('playing');
    const poster = card.querySelector('img');
    video.dataset.src = poster.src.replace('/stills/','/clips/').replace('.webp','.mp4');
    poster.after(video);
    if (index < 3) {
      const seams = document.createElement('span');
      seams.className = 'cube-seams';
      seams.innerHTML = '<i></i>'.repeat(9);
      card.append(seams);
    }
    return video;
  });

  const tests = transfer.map(card => card.querySelector('video'));
  let step = 0;
  let landing;
  function syncFilms() {
    const count = [3,5,7,7,7][step] || 0;
    const active = step === 6 ? tests : videos.slice(0,count);
    for (const video of [...videos,...tests]) {
      if (!intro.open || !active.includes(video) || document.hidden) {
        video.pause();
        continue;
      }
      if (video.dataset.poster && !video.poster) video.poster = video.dataset.poster;
      if (navigator.connection?.saveData) continue;
      if (!video.hasAttribute('src')) video.src = video.dataset.src;
      if (video.paused) video.play().catch(() => {}); // Keep the poster if autoplay is unavailable.
    }
  }

  function placePanels() {
    // A two-row arrangement gains two more panels during the second stage.
    const row = step === 1 ? .5 : 0;
    const wall = [[-1,row],[1,row],[0,row],[-.5,row-1],[.5,row-1],[-.5,1],[.5,1]];
    const orbit = portrait.matches
      ? [[14,21],[50,13],[86,21],[86,57],[69,86],[31,86],[14,57]]
      : [[12,21],[37,15],[63,15],[88,21],[19,81],[50,87],[81,81]];
    cards.forEach((card,i) => {
      card.style.setProperty('--x', wall[i][0]*107+'%');
      card.style.setProperty('--y', wall[i][1]*107+'%');
      card.style.setProperty('--nx', orbit[i][0]+'%');
      card.style.setProperty('--ny', orbit[i][1]+'%');
    });
    // The path and its travelling light use the same endpoints as the films.
    if (step < 3 || step > 4) return;
    paths.innerHTML = orbit.map(([x,y],i) => {
      const bend = x === 50 && y > 50 ? 75 : 0;
      const d = 'M500 300 C' + (x*10+bend) + ' 300 ' + (500+bend) + ' ' + y*6 + ' ' + x*10 + ' ' + y*6;
      return '<path d="'+d+'"/><path class="signal" style="--offset:-'+i*.27+'s" d="'+d+'" pathLength="1"/>';
    }).join('');
  }

  // Move the real canvas through the dialog, then return it to the hero.
  // Fold each transfer film onto the nearest available sticker.
  const canvas = $('#cube canvas');
  function land() {
    step = scenes.length;
    intro.dataset.step = 'landing';
    syncFilms();
    scrollTo({top:0,behavior:'instant'});
    updateMotion();
    const box = $('#cube').getBoundingClientRect();
    const stage = $('.intro-stage').getBoundingClientRect();
    const midX = innerWidth/2, midY = stage.y + stage.height/2;
    const scale = Math.min(innerWidth*.76,innerHeight*.6)/box.height;
    const tiles = projectCubeTiles();
    const ease = 'cubic-bezier(.4,0,.18,1)';
    transfer.forEach((card,i) => {
      const r = card.getBoundingClientRect();
      const x = r.x + r.width/2 - midX, y = r.y + r.height/2 - midY;
      const distance = tile => Math.hypot(tile.x*box.width*scale - x,tile.y*box.height*scale - y);
      tiles.sort((a,b) => distance(a)-distance(b));
      const tile = tiles.shift();
      if (!tile) return;
      const dx = tile.x*box.width*scale - x;
      const dy = tile.y*box.height*scale - y;
      const size = tile.size*box.width*scale;
      const u = size/r.width, v = size/r.height;
      const transform = 'matrix('+[tile.u[0]*u,tile.u[1]*u,tile.v[0]*v,tile.v[1]*v,dx,dy]+')';
      card.animate([{transform:'none',opacity:1},{transform,opacity:1,offset:.78},{transform,opacity:0}],
        {duration:850,delay:i*18,fill:'forwards',easing:ease});
    });
    intro.insertBefore(canvas,$('.intro-stage'));
    Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',width:box.width+'px',height:box.height+'px',
      left:box.x+'px',top:box.y+'px'});
    const center = 'translate('+(midX-box.x-box.width/2)+'px,'+(midY-box.y-box.height/2)+'px) scale('+scale+')';
    landing = canvas.animate([
      {transform:center,opacity:0}, {transform:center,opacity:1,offset:.4},
      {transform:center,opacity:1,offset:.51,easing:ease}, {transform:'none',opacity:1}
    ], {duration:1620});
    landing.onfinish = () => intro.close();
  }

  function show(target) {
    if (target === step || target < 0 || landing) return;
    if (target === scenes.length) return land();
    const forward = target > step;
    intro.classList.toggle('opening',step === -1);
    step = target;
    intro.dataset.step = step;
    intro.classList.toggle('network',step >= 3);
    intro.classList.toggle('outcomes',step >= 5);
    placePanels();
    const [label, heading, description] = scenes[step];
    $('.intro-kicker').textContent = label;
    $('.intro-copy h2').innerHTML = heading;
    $('.intro-detail').textContent = description || '';
    $('.intro-announce').textContent = step === 5
      ? scores.map(row => [...row.children].reverse().map(el => el.textContent).join(' ')).join('. ')
      : step === 6 ? 'RoboUniverse, an unseen simulator, and four real robot configurations.' : '';
    copy.animate([{opacity:0, transform:'translateY('+(forward ? 24 : -24)+'px)'}, {opacity:1, transform:'none'}],
      {duration:580,delay:100,easing:'cubic-bezier(.2,.74,.2,1)',fill:'backwards'});
    marks.forEach((mark,i) => {
      if (i === step) mark.setAttribute('aria-current','step');
      else mark.removeAttribute('aria-current');
    });
    $('.intro-progress span').textContent = '0'+(step+1);
    back.hidden = !step;
    next.querySelector('span').textContent = step === scenes.length-1 ? 'Explore RUA-R1' : step ? 'Next' : 'Scroll to explore';
    syncFilms();
  }

  let lastWheel = 0, lastStep = -1000, travel = 0;
  intro.addEventListener('wheel', event => {
    if (event.ctrlKey) return;
    event.preventDefault();
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const now = performance.now();
    // Ignore inertial events until the trackpad stops, then accept a new gesture.
    if (now-lastWheel > 150) travel = 0;
    lastWheel = now;
    if (travel === null || now-lastStep < 650) return;
    travel += event.deltaY * (event.deltaMode ? 32 : 1);
    if (Math.abs(travel) < 20) return;
    show(step+Math.sign(travel));
    travel = null;
    lastStep = now;
  }, {passive:false});

  let touch;
  intro.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0].clientY : null;
  }, {passive:true});
  intro.addEventListener('touchend', event => {
    if (touch === null) return;
    const dy = touch - event.changedTouches[0].clientY;
    if (Math.abs(dy) > 40) show(step+Math.sign(dy));
    touch = null;
  });
  intro.addEventListener('keydown', event => {
    if (event.key === ' ' && event.target.closest('button')) return;
    const direction = ['ArrowDown','ArrowRight','PageDown',' '].includes(event.key) ? 1 :
      ['ArrowUp','ArrowLeft','PageUp'].includes(event.key) ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    if (!event.repeat) show(step+direction);
  });

  next.onclick = () => show(step+1);
  back.onclick = () => show(step-1);
  marks.forEach((button,i) => button.onclick = () => show(i));
  $('#replay-intro').onclick = () => {
    step = -1;
    lastStep = -1000;
    lastWheel = travel = 0;
    intro.showModal();
    intro.focus({preventScroll:true});
    show(0);
    updateMotion();
  };
  intro.addEventListener('close', () => {
    if (landing) {
      landing.cancel();
      landing = null;
      for (const card of transfer) card.getAnimations().forEach(animation => animation.cancel());
      $('#cube').append(canvas);
      canvas.removeAttribute('style');
    }
    syncFilms();
  });
  document.addEventListener('visibilitychange',syncFilms);
  portrait.addEventListener('change', placePanels);
  placePanels();
  syncFilms();

  // Keep background motion independent of the scroll-controlled story.
  const sky = $('.intro-space canvas');
  const ctx = sky.getContext('2d');
  const boxes = [[.025,.24,.14,.21],[.19,.81,.047,-.16],[.41,.16,.038,.24],
    [.49,.68,.075,.18],[.87,.12,.051,-.25],[.972,.7,.16,-.12]];
  let w, h, stars, floorFade, frame, last = 0, time = 0;

  function drawFloor() {
    // Advance the grid one cell at a time toward the horizon.
    const horizon = .59*h, spacing = .063*h, phase = (time*.58)%1;
    const lanes = Math.ceil(w/(2*spacing));
    ctx.strokeStyle = floorFade;
    ctx.beginPath();
    for (let i=-lanes; i<=lanes; i++) {
      ctx.moveTo(w/2+i*spacing,horizon);
      ctx.lineTo(w/2+i*spacing*3.6,h);
    }
    for (let i=1; i<=7; i++) {
      const depth = (i-phase)*.12;
      const y = horizon + h*.158*depth/(1-depth);
      ctx.moveTo(0,y);
      ctx.lineTo(w,y);
    }
    ctx.stroke();
  }

  // Project a slowly turning cube from its three local axes.
  function drawBox([x,y,size,tilt],i) {
    const t = time*(i%2 ? -.25 : .2) + i*1.8;
    const yaw = .8+t, pitch = .54+.28*Math.sin(t*.8);
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
    const r = Math.min(w,h)*size*.62;
    const corners = [];
    for (const z of [-1,1]) for (const y of [-1,1]) for (const x of [-1,1]) {
      corners.push([r*(a*x-b*z),r*(d*(b*x+a*z)-c*y)]);
    }
    ctx.save();
    ctx.translate(w*x+.012*w*Math.sin(t), h*y+.025*h*Math.cos(t*1.8));
    ctx.rotate(tilt+.16*Math.sin(t));
    ctx.strokeStyle = '#baacff40';
    const top = [2,3,7,6], front = a>0 ? [4,5,7,6] : [0,1,3,2];
    const side = b>0 ? [1,3,7,5] : [0,2,6,4];
    for (const face of [top,front,side]) {
      ctx.beginPath();
      for (const p of face) ctx.lineTo(...corners[p]);
      ctx.closePath();
      ctx.fillStyle = face===top ? '#b496ff15' : '#9772ff08';
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSky() {
    ctx.clearRect(0,0,w,h);
    drawFloor();
    ctx.fillStyle = '#e5deff';
    for (const [x,y,size,speed] of stars) {
      const px = (x+time*speed*.48)%w;
      const py = h-((y+time*speed)%h);
      ctx.globalAlpha = .37+.26*Math.sin(x+time*(1+size));
      ctx.fillRect(px,py,size,size);
      if (size>2) {
        ctx.fillRect(px-3,py+1,8,.7);
        ctx.fillRect(px+1,py-3,.7,8);
      }
    }
    ctx.globalAlpha = 1;
    boxes.forEach(drawBox);
  }

  function drift(now) {
    if (!intro.open || document.hidden) return;
    if (now-last >= 32) {
      time += Math.min(80,now-last)/1000;
      last = now;
      drawSky();
    }
    frame = requestAnimationFrame(drift);
  }
  function syncSky() {
    cancelAnimationFrame(frame);
    if (!intro.open || document.hidden || !w) return;
    drawSky();
    last = performance.now();
    if (!reduced) frame = requestAnimationFrame(drift);
  }
  new ResizeObserver(() => {
    w = sky.clientWidth;
    h = sky.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio,1.5,2048/w);
    sky.width = w*ratio;
    sky.height = h*ratio;
    ctx.scale(ratio,ratio);
    floorFade = ctx.createLinearGradient(0,.59*h,0,h);
    floorFade.addColorStop(0,'#b098ff00');
    floorFade.addColorStop(.45,'#b098ff35');
    floorFade.addColorStop(1,'#b098ff0c');
    let seed = 572;
    const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
    stars = Array.from({length:Math.min(1200,w*h/1780)}, () => {
      const size = .72 + 1.55*random()**6;
      return [random()*w,random()*h,size,2+size*size*3];
    });
    syncSky();
  }).observe(sky);
  intro.addEventListener('close',syncSky);
  document.addEventListener('visibilitychange',syncSky);
})();
