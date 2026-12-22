'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const viewer = $('#viewer');
const trace = $('#trace-video');
const wrap = (index, length) => (index + length) % length;
const pad = n => String(n).padStart(2, '0');
const file = (episode, mode = 'clips') => 'media/' + mode + '/' + episode.id + '.mp4';
const poster = ep => 'media/stills/' + ep.id + '.webp';

const names = {
  libero: 'LIBERO', liberopro: 'LIBERO-PRO', robolab: 'RoboLab-120',
  robotwin: 'RoboTwin 2.0', robodojo: 'RoboDojo', metaworld: 'Meta-World',
  maniskill: 'ManiSkill 3', robopaint: 'RoboPaint', robouniverse: 'RoboUniverse'
};
for (const ep of episodes) {
  const [env, number] = ep.id.split('-');
  ep.env = env;
  ep.number = number;
}

// Only check for the draft PDF in local previews.
const paper = $('#paper');
if (location.protocol === 'file:') {
  paper.hidden = false;
} else if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch(paper.href, { method: 'HEAD' }).then(r => {
    if (r.ok && r.headers.get('Content-Type')?.includes('application/pdf')) paper.hidden = false;
  }).catch(() => {});
}

const menu = $('#menu');
const code = $('#code');
function toggleNav(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#navigation').classList.toggle('expanded', open);
}
menu.onclick = () => toggleNav(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleNav(false);
  if (!code.contains(e.target) || e.target.closest('a')) code.open = false;
});
const navLinks = $$('nav a');
function showSection() {
  const bottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const active = bottom ? navLinks.at(-1) : navLinks.filter(a => $(a.hash).getBoundingClientRect().top <= innerHeight * .32).at(-1);
  for (const link of navLinks) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', showSection, { passive: true });
showSection();

// Redraw the curves on resize and keep the center clear for the paper title.
function drawWaves() {
  const canvas = $('#waves');
  const pen = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  pen.scale(w * ratio / 1600, h * ratio / 650);
  const fade = pen.createLinearGradient(0, 0, 1600, 0);
  [[0,'#9459ff'], [.12,'#b893ff'], [.32,'#6559ca1f'], [.48,'#6754f000'],
   [.65,'#6862dc16'], [.88,'#998aff'], [1,'#746bff']].forEach(([x,c]) => fade.addColorStop(x,c));
  pen.strokeStyle = fade;
  for (let i = 0; i < 74; i++) {
    const t = i/73;
    pen.globalAlpha = .125 + .47 * t * t;
    pen.lineWidth = i % 9 === 0 ? 1.6 : .82;
    pen.beginPath();
    pen.moveTo(-50, 70 + 425*t);
    pen.bezierCurveTo(135, 155 + 420*t, 245, 515 - 305*t, 555, 434 - 68*t);
    pen.bezierCurveTo(895, 330 + 145*t, 1000, 535 - 120*t, 1210, 203 + 191*t);
    pen.bezierCurveTo(1440, -65 + 447*t, 1460, 335 + 109*t, 1680, 240 - 236*t);
    pen.stroke();
  }
  pen.fillStyle = '#c0b7ff';
  let seed = 53;
  for (let i = 0; i < 1150; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % 1600, y = Math.floor(seed / 1600) % 600;
    pen.globalAlpha = Math.min(.58, Math.abs(x - 800) / 1400) * Math.sin(Math.PI * y / 600);
    const size = i % 13 === 0 ? 2.2 : 1.1;
    pen.fillRect(x, y, size, size);
  }
}
new ResizeObserver(drawWaves).observe($('#waves'));

// Show one clip per benchmark. Only the center clip plays automatically.
const featured = ['robouniverse-03','robodojo-01','robopaint-04','libero-05','robotwin-06',
  'liberopro-09','maniskill-03','robolab-01','metaworld-01'].map(id => episodes.find(e => e.id === id));
let current = 0, paused = reduced, visible = false;
const reel = $('.reel');
const shots = featured.map((ep, i) => {
  const shot = document.createElement('button');
  shot.className = 'shot';
  shot.innerHTML = '<video muted playsinline preload="none" poster="' + poster(ep) + '"></video>' +
    '<span class="scene-name">' + names[ep.env] + '</span><svg class="open"><use href="#more"/></svg>';
  shot.onclick = () => i === current ? openViewer(featured, i) : focusShot(i);
  reel.append(shot);
  const dot = document.createElement('button');
  dot.setAttribute('aria-label', 'Preview ' + names[ep.env]);
  dot.onclick = () => focusShot(i);
  $('.dots').append(dot);
  const video = shot.querySelector('video');
  video.muted = true;
  video.onended = () => {
    if (current === i && !paused) focusShot(i + 1);
  };
  return { shot, video, dot };
});

function updateMotion() {
  const motion = $('#motion');
  motion.setAttribute('aria-label', paused ? 'Play previews' : 'Pause previews');
  motion.innerHTML = icon(paused ? 'play' : 'pause');
  shots.forEach(({video}, i) => {
    if (i === current && visible && !viewer.open && !document.hidden && !paused) {
      if (!video.hasAttribute('src')) video.src = file(featured[i]);
      video.play().catch(err => {
        if (err.name === 'NotAllowedError') {
          paused = true;
          updateMotion();
        }
      });
    } else video.pause();
  });
}

function focusShot(index) {
  current = wrap(index, featured.length);
  shots.forEach(({shot, video, dot}, i) => {
    const offset = wrap(i - current + 4, featured.length) - 4;
    const depth = Math.abs(offset);
    shot.style.setProperty('--dir', Math.sign(offset) || 1);
    shot.dataset.depth = depth;
    shot.tabIndex = depth === 0 ? 0 : -1;
    shot.setAttribute('aria-label', (depth ? 'Preview ' : 'Open ') + names[featured[i].env]);
    shot.setAttribute('aria-hidden', depth > 2 ? 'true' : 'false');
    if (depth === 0) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
    if (depth > 0 && video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  });
  updateMotion();
}
function arrows(root, step) {
  $(root + ' .prev').onclick = () => step(-1);
  $(root + ' .next').onclick = () => step(1);
}
arrows('#showcase', step => focusShot(current + step));
$('#motion').onclick = () => { paused = !paused; updateMotion(); };
let touchStart = 0;
reel.addEventListener('touchstart', e => { touchStart = e.touches[0].clientX; }, {passive: true});
reel.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touchStart;
  if (Math.abs(dx) > 40) focusShot(current - Math.sign(dx));
}, {passive: true});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  updateMotion();
}).observe(reel);
document.addEventListener('visibilitychange', updateMotion);
focusShot(0);

// Only these five control frames have observed masks. Show each mask on its exact frame when seeking.
const moments = [
  [0, 'Locate the blocks and ruler'],
  [67, 'Check the first push'],
  [86, 'Measure the block positions'],
  [140, 'Locate the ruler again'],
  [220, 'Inspect the final alignment']
];
const scrub = $('#scrub'), mask = $('#mask'), masks = $('#masks');
const fps = 30;
const momentButtons = moments.map(([frame, title]) => {
  const b = document.createElement('button');
  b.innerHTML = '<span>' + (frame / fps).toFixed(2) + ' s</span>' + title;
  b.onclick = () => seekFrame(frame);
  $('#moments').append(b);
  return b;
});
function showFrame() {
  const frame = Math.min(254, Math.floor(trace.currentTime * fps + .001));
  scrub.value = frame;
  $('#time').textContent = trace.currentTime.toFixed(2) + ' / 8.50 s';
  const index = moments.findLastIndex(([f]) => f <= frame);
  momentButtons.forEach((button, i) => {
    if (i === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  mask.hidden = trace.seeking || !trace.paused || masks.getAttribute('aria-pressed') === 'false' || frame !== moments[index][0] || trace.readyState < 2;
  if (!mask.hidden) mask.src = 'media/vision/f' + String(frame).padStart(4,'0') + '.png';
}
function seekFrame(n) {
  trace.pause();
  mask.hidden = true;
  trace.currentTime = (n + .1) / fps;
}
function toggleTrace() {
  if (trace.paused) {
    trace.playbackRate = .7;
    trace.play();
  } else trace.pause();
}
$('#run').onclick = toggleTrace;
trace.onclick = toggleTrace;
for (const event of ['play','pause']) {
  trace.addEventListener(event, () => {
    $('#run').innerHTML = icon(trace.paused ? 'play' : 'pause');
    $('#run').setAttribute('aria-label', trace.paused ? 'Play rollout' : 'Pause rollout');
    showFrame();
  });
}
scrub.oninput = () => seekFrame(Number(scrub.value));
masks.onclick = () => {
  const enable = masks.getAttribute('aria-pressed') !== 'true';
  masks.setAttribute('aria-pressed', String(enable));
  if (enable) seekFrame(moments.findLast(([f]) => f <= Number(scrub.value))[0]);
  else showFrame();
};
trace.onloadeddata = trace.onseeked = trace.ontimeupdate = showFrame;
const loadTrace = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) {
    if (!trace.readyState) trace.preload = 'auto';
  } else trace.pause();
}, { rootMargin: '80px' });
loadTrace.observe(trace);

// Table 2 follows the key order in names. Missing entries indicate that the paper reports no comparable score.
const scores = {
  ours:   [89.0, 88.3, 66.7, 75.9, 13.7, 76.4, 66.8, 42.0, 34.0],
  lento:  [84.9, 76.7, 55.5, 64.0],
  stage1: [73.0, 70.8, 65.8, 47.8, 8.0, 69.0, 61.8, 37.6, 31.5],
  base:   [13.0, 15.0, 25.4, 26.1, 3.0, 18.2, 40.0, 25.7, 10.5],
  pear:   [74.4, 67.6, 37.3, 12.9, 5.5, 17.6, 11.8, 5.1, 8.0],
  pyr:    [88.5, 80.6, 61.2, 57.1, 34.1],
  astra:  [94.0, 93.0, 77.9, 78.0, 39.5, 92.0, 80.5, 54.3, 63.0]
};
const allScores = $('#all-scores');
function drawResults() {
  const expanded = allScores.getAttribute('aria-expanded') === 'true';
  const base = scores[$('#baseline').value];
  const measure = v => '<div class="measure"><i style="width:' + (v || 0) + '%"></i>' +
    (v == null ? '—' : v.toFixed(1)) + '</div>';
  $('#bars').innerHTML = Object.values(names).slice(0, expanded ? 9 : 4).map((name,i) =>
    '<div class="score"><span>' + name + (i === 7 ? '*' : '') + '</span><div>' +
    measure(scores.ours[i]) + measure(base[i]) + '</div></div>').join('');
  allScores.innerHTML = (expanded ? 'Show 4 shared benchmarks' : 'Show all 9 benchmarks') + icon('down');
  $('#score-note').textContent = expanded
    ? 'Scores are success rates (%) except for *RoboPaint, which measures visual similarity from 0 to 100.' +
      (base.length < 9 ? ' A dash indicates an unreported score.' : '')
    : 'Success rate (%) on the four shared manipulation benchmarks.';
}
$('#baseline').onchange = drawResults;
allScores.onclick = () => {
  allScores.setAttribute('aria-expanded', String(allScores.getAttribute('aria-expanded') !== 'true'));
  drawResults();
};
drawResults();

// Use short titles in the gallery and show the full task prompt in the viewer.
const titles = {
  libero: ['Pack soup and cream cheese','Turn on the stove','Put away the barbecue sauce','Move a bowl onto a plate','Pack soup and tomato sauce','Set a bowl on the stove','Put away the orange juice','Retrieve a bowl from the cabinet','Heat the moka pot','Place the bowl on a plate'],
  liberopro: ['File a book in the back slot','Move a bowl to the stove','Put away the orange juice','Lift a bowl off the cookie box','Pack soup and tomato sauce','Place cream cheese on the bowl','Put away the milk','Move the black bowl to a plate','Place a book in the caddy','Turn on the stove'],
  robolab: ['Serve three fruits','Lift the blue pitcher','Plate the banana','Stack blocks in color order','Count three bananas','Choose a cube or banana','Build a tower','Put two bananas in a crate','Move the puzzle cube','Clear the wooden blocks'],
  robotwin: ['Open the microwave','Weigh the blue bell','Grip the rolling pin','Lift the green bottle','Move the playing cards','Stack green on red','Pack a can and lift the basket','Set the phone on its stand','Move the mouse','Ring the bell'],
  robodojo: ['Align three blocks','Pick up a tabletop object','Pick from the conveyor','Solve the equation','Stack two blocks','Follow a stacking instruction','Stack blocks amid clutter','Line up the pink blocks','Pick up an object','Stack blocks by language'],
  metaworld: ['Dunk the basketball','Use the hammer','Fit a nut onto a peg','Swing the door open','Open the drawer','Put the puck on a shelf','Turn the faucet','Move a puck between bins','Close the box','Slide a mug under the spout'],
  maniskill: ['Trace an SVG outline','Stack cubes on the target','Move a cube with two arms','Build a pyramid','Stand the peg upright','Lift the object','Hold a red cube','Balance two cubes','Pull the cube closer','Draw a triangle'],
  robopaint: ['Paint a blue silhouette','Draw a magnifying glass','Paint a bag','Paint a rainbow','Paint a striped circle','Write A+','Reproduce the lettering','Write 7X','Paint a geometric pattern','Draw Chinese characters'],
  robouniverse: ['Turn a stove knob','Nest the metal cups','Scrub the yellow tray','Remove the pot lid','Tip over the orange can','Clear the white ball','Fold a shirt','Pass a cube between grippers','Zip the bag','Plate a green pepper']
};
const title = ep => titles[ep.env][Number(ep.number)-1];
const benchmark = $('#benchmark'), annotated = $('#annotations');
for (const [key, name] of Object.entries(names)) benchmark.add(new Option(name, key));
const perPage = 9;
let page = 0, filtered = [];
function showGallery(reset = false) {
  if (reset) page = 0;
  filtered = episodes.filter(ep => (benchmark.value === 'all' || ep.env === benchmark.value)
    && (!annotated.checked || ep.annotatedDuration));
  // Interleave clips so the first page includes one example per benchmark.
  if (benchmark.value === 'all') filtered.sort((a,b) => a.number - b.number);
  const start = page * perPage;
  const list = filtered.slice(start, start + perPage);
  const pages = Math.ceil(filtered.length / perPage);
  $('#count').textContent = (pages > 1 ? (start+1) + '–' + (start+list.length) + ' of ' : '')
    + filtered.length + (filtered.length === 1 ? ' rollout' : ' rollouts');
  $('#gallery').replaceChildren(...list.map((ep,i) => {
    const card = document.createElement('button');
    card.className = 'tile';
    const duration = Math.round(annotated.checked ? ep.annotatedDuration : ep.duration);
    card.innerHTML = '<span class="still"><img loading="lazy" alt="" src="' + poster(ep) + '">' +
      icon('play') + '<time>' + Math.floor(duration/60) + ':' + pad(duration%60) + '</time>' +
      (ep.annotatedDuration ? '<span class="annot">With annotations</span>' : '') +
      '</span><span class="meta">' + names[ep.env] + ' &nbsp;/&nbsp; ' + ep.number +
      '</span><b>' + title(ep) + '</b>';
    card.onclick = () => openViewer(filtered, start+i, annotated.checked ? 'annotated' : 'clips');
    return card;
  }));
  $('.pages').hidden = pages === 1;
  $('.pages .prev').disabled = page === 0;
  $('.pages .next').disabled = page === pages-1;
  $('#page').textContent = (page+1) + ' / ' + pages;
}
benchmark.onchange = annotated.onchange = () => showGallery(true);
arrows('.pages', step => {
  page += step;
  showGallery();
  $('.filters').scrollIntoView({block: 'start'});
});
showGallery();

// Full-screen playback and canvas comparison
const player = $('#player');
const paint = $('#paint');
let queue, index, mode;
function setMode(tab) {
  mode = tab;
  const ep = queue[index];
  player.pause();
  player.hidden = mode === 'paint';
  paint.hidden = !player.hidden;
  if (player.hidden) {
    const path = 'media/paint/' + ep.id;
    $('#paint img').src = path + '-reference.webp';
    $('#paint figure:last-child img').src = path + '-final_canvas.webp';
  } else {
    player.poster = poster(ep);
    player.src = file(ep, mode);
    player.play().catch(() => {});
  }
  for (const button of $$('.video-modes button')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
}
for (const button of $$('.video-modes button')) button.onclick = () => setMode(button.dataset.mode);
function loadEpisode(i) {
  index = wrap(i, queue.length);
  const ep = queue[index];
  $('#video-info').textContent = names[ep.env] + '   /   Episode ' + ep.number + '   /   ' + ep.turns + ' turns';
  $('#player-title').textContent = title(ep);
  $('#instruction').textContent = ep.prompt;
  $('#position').textContent = (index+1) + ' / ' + queue.length;
  $('.browse').hidden = queue.length === 1;
  const painting = ep.env === 'robopaint';
  $('.video-modes').hidden = !(ep.annotatedDuration || painting);
  $('[data-mode="annotated"]').hidden = !ep.annotatedDuration;
  $('[data-mode="paint"]').hidden = !painting;
  if ((mode === 'paint' && !painting) || (mode === 'annotated' && !ep.annotatedDuration)) mode = 'clips';
  setMode(mode);
  viewer.scrollTop = 0;
}
function openViewer(items, i, tab = 'clips') {
  queue = items;
  mode = tab;
  trace.pause();
  viewer.showModal();
  updateMotion();
  loadEpisode(i);
}
arrows('#viewer', step => loadEpisode(index+step));
$('.close').onclick = () => viewer.close();
viewer.onclick = event => {
  if (event.target !== viewer) return;
  const r = viewer.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) viewer.close();
};
viewer.onclose = () => {
  player.pause();
  player.removeAttribute('src');
  player.load();
  updateMotion();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    code.open = false;
    toggleNav(false);
    return;
  }
  if (event.target.closest('select, input, video')) return;
  const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!step) return;
  if (viewer.open && queue.length > 1) loadEpisode(index+step);
  else if (!viewer.open && visible) focusShot(current + step);
});

$('#copy').onclick = async () => {
  const text = $('#bib');
  const status = $('#copy span');
  try {
    await navigator.clipboard.writeText(text.textContent);
    status.textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren(text);
    status.textContent = document.execCommand('copy') ? 'Copied' : 'Text selected';
  }
  setTimeout(() => { status.textContent = 'Copy BibTeX'; }, 1800);
};
