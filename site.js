'use strict';
const film = $('#film > video');
const paper = $('#paper');
const paperInfo = $('#paper-info');
paperInfo.onclick = e => {
  if (e.target.closest('a')) paperInfo.hidePopover();
};

// Keep the draft PDF local until a public paper URL is available.
const draft = 'local/RUA_R1.pdf';
function enableLocalPaper() {
  paper.removeAttribute('popovertarget');
  paper.title = 'Open local PDF in a new tab';
  paper.onclick = () => window.open(draft, '_blank', 'noopener');
}
if (location.protocol === 'file:') {
  enableLocalPaper();
} else if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  fetch(draft, { method: 'HEAD' }).then(r => {
    if (r.ok && r.headers.get('Content-Type')?.includes('application/pdf')) enableLocalPaper();
  }).catch(() => {});
}

const menu = $('#menu');
function toggleNav(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#navigation').classList.toggle('expanded', open);
}
menu.onclick = () => toggleNav(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleNav(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    toggleNav(false);
    return;
  }
  if (event.target.closest('select, input, video')) return;
  const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (step && visible && !$('dialog[open]')) focusShot(current + step);
});

// Redraw the curves on resize and keep the center clear for the paper title.
function drawWaves(canvas) {
  const pen = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  pen.scale(w * ratio / 1600, h * ratio / 650);
  const fade = pen.createLinearGradient(0, 0, 1600, 0);
  const purple = getComputedStyle(canvas).getPropertyValue('--accent').trim();
  for (const [x, alpha] of [[0,'ff'], [.12,'d0'], [.32,'16'], [.48,'00'], [.65,'12'], [.88,'d0'], [1,'ff']]) {
    fade.addColorStop(x, purple + alpha);
  }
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
  pen.fillStyle = purple;
  let seed = 53;
  for (let i = 0; i < 1150; i++) {
    seed = (seed * 16807) % 2147483647;
    const x = seed % 1600, y = Math.floor(seed / 1600) % 600;
    pen.globalAlpha = Math.min(.58, Math.abs(x - 800) / 1400) * Math.sin(Math.PI * y / 600);
    const size = i % 13 === 0 ? 2.2 : 1.1;
    pen.fillRect(x, y, size, size);
  }
}
const waveObserver = new ResizeObserver(entries => entries.forEach(entry => drawWaves(entry.target)));
waveObserver.observe($('#waves'));

// Feature distinct skills here. The full gallery still groups every rollout by benchmark.
const highlights = [
  ['robouniverse-08', 'Two-arm handoff'],
  ['robodojo-04', 'Equation solving'],
  ['maniskill-10', 'Tracing a triangle'],
  ['robotwin-02', 'Weighing a bell'],
  ['robolab-05', 'Counting objects'],
  ['metaworld-04', 'Opening a hinged door'],
  ['liberopro-01', 'Filing a book']
];
const featured = highlights.map(([id]) => episodes.find(ep => ep.id === id));
let current = 0, paused = reduced, visible = false, hoverShot = null, dragStart = null;
const reel = $('.reel');
const shots = featured.map((ep, i) => {
  const shot = document.createElement('button');
  shot.className = 'shot';
  const skill = highlights[i][1];
  shot.innerHTML = '<video muted playsinline preload="none" poster="' + poster(ep) + '"></video>' +
    '<span class="scene-name"><small>' + names[ep.env] + '</small>' + skill + '</span><svg class="open"><use href="#more"/></svg>';
  shot.onclick = () => i === current ? openViewer(featured, i, 'clips', shot) : focusShot(i);
  reel.append(shot);
  const dot = document.createElement('button');
  dot.setAttribute('aria-label', 'Preview ' + skill);
  dot.onclick = () => focusShot(i);
  $('.dots').append(dot);
  const video = shot.querySelector('video');
  video.muted = true;
  video.onended = () => {
    if (current === i && !paused) focusShot(i + 1);
    else if (hoverShot === i) { hoverShot = null; updateMotion(); }
  };
  video.ontimeupdate = () => {
    shot.style.setProperty('--played', video.duration ? video.currentTime / video.duration : 0);
  };
  shot.onpointerenter = e => {
    if (e.pointerType !== 'mouse' || dragStart != null) return;
    hoverShot = i;
    updateMotion();
  };
  return { shot, video, dot, skill };
});

// Pause offscreen previews and give the main video and open dialogs priority.
cycleChecks.push(() => {
  const blocked = document.hidden || !!$('dialog[open]');
  if (blocked) film.pause();
  const autoplay = !blocked && !paused && film.paused;
  const motion = $('#motion');
  motion.setAttribute('aria-label', paused ? 'Play previews' : 'Pause previews');
  motion.innerHTML = icon(paused ? 'play' : 'pause');
  shots.forEach(({video}, i) => {
    if (i === (hoverShot ?? current) && visible && autoplay && dragStart == null) {
      if (!video.hasAttribute('src')) video.src = file(featured[i]);
      video.play().catch(err => {
        if (err.name === 'NotAllowedError') {
          paused = true;
          updateMotion();
        }
      });
    } else video.pause();
  });
});

function focusShot(index) {
  hoverShot = null;
  current = wrap(index, featured.length);
  const middle = Math.floor(featured.length / 2);
  shots.forEach(({shot, video, dot, skill}, i) => {
    const offset = wrap(i - current + middle, featured.length) - middle;
    const depth = Math.abs(offset);
    shot.style.setProperty('--dir', Math.sign(offset) || 1);
    shot.dataset.depth = depth;
    shot.tabIndex = depth === 0 ? 0 : -1;
    shot.setAttribute('aria-label', (depth ? 'Preview ' : 'Open ') + skill + ' in ' + names[featured[i].env]);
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
arrows('#showcase', step => focusShot(current + step));
$('#motion').onclick = () => { paused = !paused; updateMotion(); };
// Handle horizontal drags inside the gallery and leave vertical scrolling to the browser.
let dragDelta = 0;
reel.onpointerleave = () => { hoverShot = null; updateMotion(); };
reel.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  dragStart = e.clientX;
  dragDelta = 0;
};
reel.onpointermove = e => {
  if (dragStart == null || !e.isPrimary) return;
  dragDelta = e.clientX - dragStart;
  if (!reel.classList.contains('dragging')) {
    if (Math.abs(dragDelta) < 7) return;
    reel.setPointerCapture(e.pointerId);
    reel.classList.add('dragging');
    updateMotion();
  }
  const limit = shots[0].shot.clientWidth;
  reel.style.setProperty('--drag', Math.max(-limit,Math.min(limit,dragDelta)) + 'px');
};
function releaseReel(event) {
  if (dragStart == null) return;
  dragStart = null;
  if (!reel.classList.contains('dragging')) return;
  reel.classList.remove('dragging');
  reel.style.removeProperty('--drag');
  if (event.type === 'pointerup' && Math.abs(dragDelta)>38) focusShot(current - Math.sign(dragDelta));
  else updateMotion();
}
window.addEventListener('pointerup', releaseReel);
reel.onpointercancel = releaseReel;
film.onplay = film.onpause = updateMotion;
intro.addEventListener('close', updateMotion);
$('#replay').onclick = () => {
  history.replaceState(null, '', '#home');
  window.scrollTo({top: 0, behavior: 'instant'});
  intro.showModal();
  updateMotion();
};

const movie = $('#film');
function scrollEffects() {
  const y = movie.getBoundingClientRect().top;
  if (!reduced && y < innerHeight && y > -innerHeight) {
    const q = Math.min(1,Math.max(0, (y/innerHeight - .25)/.68));
    movie.style.setProperty('--screen', 1 - .08*q);
    movie.style.setProperty('--trim', 4*q + '%');
  }
}
window.addEventListener('scroll', scrollEffects, {passive:true});
window.addEventListener('resize', scrollEffects);
intro.addEventListener('close',scrollEffects);
scrollEffects();
const mediaObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const el = entry.target, inView = entry.isIntersecting;
    if (el === reel) visible = inView;
    if (el === film && !inView) film.pause();
  }
  updateMotion();
}, {threshold: [0, .4], rootMargin: '-65px 0px 0px'});
for (const el of [reel, film]) mediaObserver.observe(el);

// Table 2 follows the key order in names. Missing entries indicate that the paper reports no comparable score.
const scores = {
  bare:   [1.6, 0.6, 5.4, 8.8, 0.1, 8.2, 0.0, 3.1, 4.5],
  ours:   [89.0, 88.3, 66.7, 75.9, 13.7, 76.4, 66.8, 42.0, 34.0],
  lento:  [84.9, 76.7, 55.5, 64.0],
  stage1: [82.5, 78.5, 67.9, 54.2, 12.2, 73.0, 65.0, 37.9, 23.0],
  base:   [13.0, 15.0, 25.4, 26.1, 3.0, 18.2, 40.0, 25.7, 10.5],
  pear:   [74.4, 67.6, 37.3, 12.9, 5.5, 17.6, 11.8, 5.1, 8.0],
  pyr:    [88.5, 80.6, 61.2, 57.1, 34.1],
  astra:  [94.0, 93.0, 77.9, 78.0, 39.5, 92.0, 80.5, 54.3, 63.0]
};
// Both views use the four-benchmark mean from the paper, even when all nine benchmarks are visible.
const rows = [
  ['GPT-6 Astra', 'astra', 85.7, ''],
  ['Lento 1.0', 'lento', 70.3, 'SFT (6.6k)'],
  ['PyRUA-Coder 1.0', 'pyr', 71.9, 'SFT (2.0k) + RL (195)'],
  ['Qwen3.8-27B (Bare-EEF)', 'bare', 4.1, 'Base'],
  ['PEAR-27B', 'pear', 48.1, 'RL (340)'],
  ['Qwen3.8-27B + Harness', 'base', 19.9, 'Base'],
  ['RUA-R1 (Stage 1)', 'stage1', 70.8, 'RL (65)'],
  ['RUA-R1 (Stage 2)', 'ours', 80.0, 'RL (200)']
];
const allScores = $('#all-scores'), baseline = $('#baseline');
const baselines = rows.filter(([,key]) => key !== 'ours').map(([name, key, mean]) => {
  const option = document.createElement('label');
  option.innerHTML = `<input type="radio" name="baseline" value="${key}">
    <span>${name}</span><b>${mean.toFixed(1)}%</b>`;
  baseline.append(option);
  const radio = option.querySelector('input');
  radio.checked = key === 'lento';
  return radio;
});
const means = Object.fromEntries(rows.map(([,key,mean]) => [key,mean]));
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(1);
for (const wave of $$('.signal')) {
  for (let n = -12; n <= 12; n++) {
    wave.insertAdjacentHTML('beforeend', '<path pathLength="1" d="M0 50 C44 ' + (48+n*2.5) +
      ' 46 ' + (39-n*6) + ' 90 50 S139 ' + (50+n*3.5) + ' 180 50"/>');
  }
}

// The table and dot plot share the same data. Sorting only moves rows and always puts missing scores last.
const tableScroll = $('.table-scroll');
const tableBody = tableScroll.querySelector('tbody');
const tableHead = tableScroll.querySelector('thead').insertRow();
tableHead.innerHTML = '<th scope="col">Model</th>';
const columns = ['Average', ...Object.values(names)];
const modelRows = rows.map(([name, key, mean, postTrain]) => {
  const row = tableBody.insertRow();
  row.dataset.model = key;
  const marker = key === 'astra' || key === 'pyr' ? '<sup>†</sup>' : '';
  const model = '<span>' + name.replace(/ (\(.+\)|\+ Harness)$/, ' <span class="variant">$1</span>') + marker +
    (postTrain ? '<small>' + postTrain + '</small>' : '') + '</span>';
  const label = key === 'ours' ? '<span class="our-model"><i class="point"></i>' + model + '</span>' :
    '<button aria-label="Compare RUA-R1 with ' + name + '">' + model + '</button>';
  const values = [mean, ...scores[key]];
  row.innerHTML = '<th scope="row">' + label + '</th>';
  if (key !== 'ours') row.querySelector('button').onclick = () => chooseBaseline(key);
  for (let i = 0; i < columns.length; i++) {
    const cell = row.insertCell();
    const star = ['pear','bare'].includes(key) && [2,4,6,7,8,9].includes(i);
    if (values[i] == null) {
      cell.textContent = '—';
      cell.className = 'missing';
    } else {
      cell.innerHTML = values[i].toFixed(1) + (star ? '<sup>*</sup>' : '');
    }
  }
  return {row, values};
});
columns.forEach((name, i) => {
  const th = document.createElement('th');
  th.scope = 'col';
  th.innerHTML = '<button title="Sort by ' + name + '">' + name.replace('RoboUniverse','Robo<wbr>Universe') + '</button>';
  tableHead.append(th);
  th.firstChild.onclick = () => {
    const current = th.getAttribute('aria-sort');
    const order = current === 'descending' ? 'ascending' : current === 'ascending' ? null : 'descending';
    tableHead.querySelector('[aria-sort]')?.removeAttribute('aria-sort');
    const sorted = modelRows.slice();
    for (const cell of Array.from(tableHead.cells).slice(1)) cell.firstChild.title = 'Sort by ' + cell.textContent;
    if (order) th.firstChild.title = order === 'descending' ? 'Sort lowest first' : 'Restore paper order';
    if (order) {
      th.setAttribute('aria-sort', order);
      sorted.sort((a,b) => {
        const x = a.values[i], y = b.values[i];
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        return order === 'descending' ? y - x : x - y;
      });
    }
    const previous = sorted.map(({row}) => row.getBoundingClientRect().top);
    tableBody.replaceChildren(...sorted.map(item => item.row));
    if (!reduced) sorted.forEach(({row}, i) => {
      const shift = previous[i] - row.getBoundingClientRect().top;
      if (shift) row.animate([{transform:'translateY(' + shift + 'px)'}, {transform:'none'}],
        {duration:410, easing:'cubic-bezier(.22,.73,.22,1)'});
    });
  };
});

// Keep model names visible on small screens. Use measured column widths for swipes and arrow controls.
const columnControls = $('.column-controls');
const [backColumn, nextColumn] = columnControls.querySelectorAll('button');
function syncColumns() {
  const max = tableScroll.scrollWidth - tableScroll.clientWidth;
  columnControls.hidden = max < 2;
  backColumn.disabled = tableScroll.scrollLeft < 2;
  nextColumn.disabled = tableScroll.scrollLeft > max - 2;
}
function shiftColumns(direction) {
  const width = tableHead.cells[1].getBoundingClientRect().width;
  const visible = tableScroll.clientWidth - tableHead.cells[0].offsetWidth;
  tableScroll.scrollBy({left: direction * width * Math.max(1, Math.round(visible / width)), behavior: reduced ? 'instant' : 'smooth'});
}
backColumn.onclick = () => shiftColumns(-1);
nextColumn.onclick = () => shiftColumns(1);
tableScroll.onscroll = syncColumns;
new ResizeObserver(syncColumns).observe(tableScroll);

const scoreRows = Object.entries(names).map(([key, name], i) => {
  const el = document.createElement('div');
  el.className = 'score-grid score';
  el.innerHTML = '<a href="tasks.html#rollouts-' + key + '" aria-label="Watch ' + name + ' rollouts">' +
    '<span>' + icon('play') + '</span>' +
    name + (key === 'robopaint' ? '*' : '') + '</a>' +
    '<div class="plot"><svg aria-hidden="true"><line/><path d="M0 -7 7 0 0 7 -7 0Z"/><circle r="6.5"/></svg></div>' +
    '<span class="our-score">' + scores.ours[i].toFixed(1) + '</span><span class="peer-score"></span><span class="gap"></span>';
  $('#scores').append(el);
  return { el, line: el.querySelector('line'), mark: el.querySelector('path'), dot: el.querySelector('circle') };
});

// Separate nearby markers vertically to preserve their exact positions on the shared 0 to 100 scale.
function placeMarkers({line, mark, dot}, a, b) {
  const dy = b == null ? 0 : Math.max(0, Math.min(8, (4.7 - Math.abs(a-b)) * 3));
  dot.setAttribute('cx', a + '%');
  dot.setAttribute('cy', 16 - dy);
  if (b == null) return;
  mark.style.transform = 'translate(' + b + '%, ' + (16+dy) + 'px)';
  line.setAttribute('x1', a + '%');
  line.setAttribute('x2', b + '%');
  line.setAttribute('y1', 16 - dy);
  line.setAttribute('y2', 16 + dy);
}
let lastModel = 'lento', plotFrame;
function drawResults(animate = false, entering = false) {
  const expanded = allScores.getAttribute('aria-expanded') === 'true';
  const selected = baseline.querySelector(':checked');
  const key = selected.value, other = scores[key], prev = scores[lastModel];
  const mean = means[key], oldMean = means[lastModel];
  lastModel = key;
  for (const {row} of modelRows) {
    const active = row.dataset.model === key;
    row.classList.toggle('selected', active);
    row.querySelector('button')?.setAttribute('aria-pressed', String(active));
  }
  $('#peer-name').textContent = selected.labels[0].querySelector('span').textContent;
  scoreRows.forEach(({el}, i) => {
    el.hidden = !expanded && i >= 4;
    const reported = other[i] != null;
    el.classList.toggle('unreported', !reported);
    el.querySelector('.peer-score').textContent = reported ? other[i].toFixed(1) : '—';
    el.querySelector('.gap').textContent = reported ? signed(scores.ours[i] - other[i]) : '—';
  });
  allScores.innerHTML = (expanded ? 'Show 4 shared benchmarks' : 'Show all 9 benchmarks') + icon('down');
  $('#score-note').textContent = expanded
    ? 'The mean still covers the four shared benchmarks. *RoboPaint measures similarity (0–100). A dash marks an unreported score.'
    : 'Gaps are in percentage points. Positive values favor RUA-R1. Select a benchmark to watch its rollouts.';

  cancelAnimationFrame(plotFrame);
  const start = performance.now();
  function frame(now) {
    const t = reduced || !animate ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0,(now-start)/660)), 3);
    const ours = means.ours * (entering ? t : 1);
    const peer = entering ? mean * t : oldMean + (mean-oldMean)*t;
    $('#our-mean').textContent = ours.toFixed(1);
    $('#peer-mean').textContent = peer.toFixed(1);
    $('#mean-gap').textContent = signed(ours-peer);
    scoreRows.forEach((row,i) => {
      if (row.el.hidden) return;
      const a = scores.ours[i], b = other[i], old = prev[i] ?? a;
      placeMarkers(row, entering ? a*t : a, b == null ? null : entering ? b*t : old+(b-old)*t);
    });
    if (t < 1) plotFrame = requestAnimationFrame(frame);
  }
  frame(start);
}
baseline.onchange = () => drawResults(true);
allScores.onclick = () => {
  allScores.setAttribute('aria-expanded', String(allScores.getAttribute('aria-expanded') !== 'true'));
  drawResults();
};
drawResults();

// Plot the four independent runs in Table 3 by simulator count, keeping the same vertical scale across metrics.
// Each photo is an original frame from Figure 1b. Keep all three setups visible on wide screens.
const stations = $$('.robot');
// Fan out one stream from the policy to each physical platform.
const routes = $('.routes svg');
[145, 450, 755].forEach(x => {
  const paths = [];
  for (let strand = -3; strand <= 3; strand++) {
    const bend = strand * 5;
    const curve = x === 450
      ? `M450 0 C${x + bend} 18 ${x + bend} 38 450 56`
      : `M450 0 C${450 + bend} ${40 + bend} ${x + bend} ${4 + bend} ${x} 56`;
    paths.push('<path d="' + curve + '" pathLength="1"/>');
  }
  routes.insertAdjacentHTML('beforeend', '<g>' + paths.join('') + paths[3] + '</g>');
});
const extraShots = [
  [
    ['franka-tic-tac-toe', 'Play tic-tac-toe', 'A Franka holds a marker over a tic-tac-toe board.'],
    ['franka-cube', 'Turn a puzzle cube', 'Two Franka grippers hold opposite sides of a puzzle cube.']
  ], [
    ['arx-xiangqi', 'Play Chinese chess', 'An ARX X5 gripper moves a piece on a Chinese chessboard.'],
    ['arx-pen', 'Uncap a pen', 'Two ARX grippers hold a pen and its cap.']
  ], [
    ['yam-sort', 'Sort by color', 'A YAM gripper sorts colored blocks among three dishes.']
  ]
];
const tasks = [];
stations.forEach((station, index) => {
  const name = station.querySelector('b').textContent;
  const caption = station.querySelector('figcaption span');
  const expand = station.querySelector('.expand');
  const image = expand.querySelector('img');
  const shots = [[image.getAttribute('src'), caption.textContent, image.alt],
    ...extraShots[index].map(([id, title, alt]) => ['media/hardware/' + id + '.png', title, alt])];
  shots.forEach(([src, title, alt], i) => {
    const b = document.createElement('button');
    b.title = name + ' · ' + title;
    b.setAttribute('aria-label', b.title);
    b.innerHTML = '<img loading="lazy" src="' + src + '" alt="">';
    function showPhoto() {
      image.src = src;
      image.alt = alt;
      expand.setAttribute('aria-label', 'Enlarge ' + b.title);
      caption.textContent = title;
    }
    b.onclick = () => {
      stations.forEach(el => el.classList.toggle('active', el === station));
      tasks.forEach(choice => choice.setAttribute('aria-pressed', String(choice === b)));
      if (image.getAttribute('src') === src) return;
      expand.style.backgroundImage = 'url("' + image.src + '")';
      showPhoto();
      if (!reduced && !matchMedia('(max-width: 680px)').matches) {
        caption.animate([{opacity:0, translate:'0 5px'}, {opacity:1, translate:'0 0'}], {duration:400});
      }
      if (!reduced) image.animate([
        {clipPath:'inset(0 100% 0 0)', scale:1.08},
        {clipPath:'inset(0)', scale:1}
      ], {duration:640, easing:'cubic-bezier(.22,.78,.2,1)'});
    };
    station.querySelector('.task-choices').append(b);
    if (index > 0 && i === 1) showPhoto();
    // Interleave platforms as the automatic tour moves from one task to the next.
    tasks[i * stations.length + index] = b;
  });
});
tasks[0].click();

// Keep the five first-stage simulators first. RoboUniverse is held out.
const trainingClips = ['libero-05','robolab-04','maniskill-04','metaworld-03',
  'robopaint-02','robotwin-01','robodojo-03'].map(id => episodes.find(ep => ep.id === id));
const training = trainingClips.map(ep => ep.env);
// Read the four trained runs directly from Table 3 so the chart and table stay in sync.
const runs = $$('#table-3 tbody tr').slice(1);
const runColumn = index => runs.map(row => Number(row.cells[index].textContent));
const mixes = [['libero'], ['libero','robodojo'], training.slice(0,5), training];
const configs = runColumn(1).map((updates, i) => ({updates, sims:mixes[i]}));
const mix = trainingClips.map((ep, i) => {
  const item = document.createElement('a');
  item.href = 'tasks.html#rollouts-' + ep.id;
  item.title = 'Watch ' + names[ep.env] + ' rollouts';
  item.style.setProperty('--delay', i * 48 + 'ms');
  item.innerHTML = '<img src="' + poster(ep) + '" alt="" loading="lazy"><span>' + names[ep.env] + '</span>';
  $('.sim-mix').append(item);
  return item;
});
const series = [
  ['Four-benchmark average', runColumn(2)],
  ['LIBERO-PRO', runColumn(6)],
  ['RoboLab-120', runColumn(7)],
  ['RoboTwin 2.0', runColumn(8)]
];
const curve = $('#curve');
let metric = 0, chosen = reduced ? 3 : 0, lastValues = series[0][1], chartFrame;
for (const tick of [40,55,70,85,100]) {
  const label = document.createElement('span');
  label.textContent = tick + '%';
  label.style.bottom = (tick-40)/.6 + '%';
  curve.append(label);
}
const marks = configs.map(({sims},i) => {
  const n = sims.length;
  const b = document.createElement('button');
  b.innerHTML = '<i></i><span>' + n + '</span>';
  b.style.left = (n-1)/.06 + '%';
  b.onclick = () => selectConfig(i);
  b.onpointerenter = e => { if (e.pointerType === 'mouse') selectConfig(i); };
  b.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.stopPropagation();
    e.preventDefault();
    const next=wrap(i+(e.key==='ArrowRight'?1:-1),configs.length);
    selectConfig(next);
    marks[next].focus();
  };
  curve.append(b);
  return b;
});
function selectConfig(i) {
  const {sims,updates} = configs[i];
  const n = sims.length;
  mix.forEach((item, k) => {
    const active = sims.includes(training[k]);
    item.classList.toggle('used',active);
    item.setAttribute('aria-label', item.title + (active ? ', used in this run' : ', held out of this run'));
  });
  chosen = i;
  marks.forEach((b,k) => b.setAttribute('aria-pressed',String(k===i)));
  const value = series[metric][1][i].toFixed(1);
  const score = $('#scale-score');
  if (score.textContent !== value && !reduced) score.animate([{opacity:.25, translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:280});
  score.textContent = value;
  $('#scale-label').textContent = metric ? series[metric][0] + ' success' : 'Mean success';
  $('#scale-training').textContent = n + (n===1 ? ' simulator' : ' simulators') + ' · ' + updates + ' updates';
  const delta = series[metric][1][i] - series[metric][1][0];
  $('#scale-delta').textContent = i ? signed(delta) + ' pp vs. one simulator' : 'Single-simulator reference';
  $('#curve-rule').style.left = marks[i].style.left;
}
function changeMetric(i) {
  metric=i;
  const from=lastValues, to=series[i][1], start=performance.now();
  const peak = Math.max(...to);
  const count = configs[to.indexOf(peak)].sims.length;
  const measure = i ? series[i][0] + ' success' : 'Mean success across the four benchmarks';
  $('#scale-finding').textContent = `${measure} peaks at ${peak.toFixed(1)}% in the ${count}-simulator run.`;
  $$('#measures button').forEach((b,k) => b.setAttribute('aria-pressed',String(k===i)));
  marks.forEach((b,k) => {
    b.setAttribute('aria-label', configs[k].sims.length + (k ? ' simulators, ' : ' simulator, ') + to[k].toFixed(1) + '% success');
  });
  selectConfig(chosen);
  cancelAnimationFrame(chartFrame);
  function draw(now) {
    const t=reduced || from===to ? 1 : 1-(1-Math.min(1,Math.max(0,(now-start)/470)))**3;
    lastValues=from.map((v,k) => v+(to[k]-v)*t);
    const path = 'M' + lastValues.map((v,k) => {
      const y=(100-v)*4;
      marks[k].firstChild.style.top = y/2.4 + '%';
      marks[k].firstChild.dataset.score = v.toFixed(1);
      return (configs[k].sims.length-1)*100 + ',' + y;
    }).join(' L');
    $('#trend').setAttribute('d',path);
    $('#area-fill').setAttribute('d',path+' L600,240 H0 Z');
    if(t<1) chartFrame=requestAnimationFrame(draw);
  }
  draw(start);
}
series.forEach(([name],i) => {
  const b=document.createElement('button');
  b.textContent=name;
  b.onclick=()=>changeMetric(i);
  $('#measures').append(b);
});
changeMetric(0);

// Animate each section once on entry and finish at the reported values.
function countUp(node) {
  const text = node.textContent;
  const target = Number(text.replace(',', ''));
  if (!target) return;
  const digits = text.includes('.') ? 1 : 0;
  const format = new Intl.NumberFormat('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits});
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, Math.max(0, (now - start) / 850));
    node.textContent = t < 1 ? format.format(target * (1 - (1 - t) ** 3)) : text;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
let copyTimer;
$('#copy').onclick = async () => {
  const text = $('#bib');
  const status = $('#copy span');
  let copied = false;
  try {
    await navigator.clipboard.writeText(text.textContent);
    copied = true;
  } catch {
    const details = $('.bibtex');
    const wasOpen = details.open;
    details.open = true;
    window.getSelection().selectAllChildren(text);
    copied = document.execCommand('copy');
    if (copied) {
      window.getSelection().removeAllRanges();
      details.open = wasOpen;
    }
  }
  $('#copy').classList.toggle('copied', copied);
  $('#copy use').setAttribute('href', copied ? '#tick' : '#copy-icon');
  status.textContent = copied ? 'Copied' : 'Text selected';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    $('#copy use').setAttribute('href', '#copy-icon');
    $('#copy').classList.remove('copied');
    status.textContent = 'Copy BibTeX';
  }, 1800);
};

// Figure 10 shows distinct tasks. Each row in Figure 11 follows one trial over time.
function addPhotos(prefix, groups) {
  const grid = $('#' + prefix + '-photos');
  groups.forEach(([heading, ...shots], row) => {
    const group = document.createElement('figure');
    group.innerHTML = '<figcaption>' + heading + '</figcaption>';
    shots.forEach((description, col) => {
      const file = prefix + '_r' + (row + 1) + '_c' + (col + 1) + '.jpg';
      const label = heading + ' · ' + description;
      const button = document.createElement('button');
      button.className = 'expand';
      button.setAttribute('aria-label', 'Enlarge ' + label);
      button.innerHTML = '<img width="1200" height="900" loading="lazy" src="media/hardware/trials/' + file +
        '" alt="' + label + '"><small>' + description + '</small>';
      group.append(button);
    });
    grid.append(group);
  });
}
addPhotos('demo', [
  ['Single-arm Franka FR3', 'Play tic-tac-toe', 'Restore the block order', 'Stand a bottle upright'],
  ['Dual-arm Franka FR3', 'Stack three colors in order', 'Solve a Rubik’s Cube', 'Take the yellow block out of a cup'],
  ['Bimanual ARX X5', 'Hang a mug', 'Deliver checkmate', 'Uncap a pen'],
  ['Single-arm YAM', 'Build a six-layer tower', 'Sort blocks by color', 'Insert a peg']
]);
addPhotos('quant', [
  ['Open the top drawer', 'Start', 'In progress', 'Finish'],
  ['Nest one cup inside another', 'Start', 'In progress', 'Finish'],
  ['Place yellow objects on the green plate', 'Start', 'In progress', 'Finish']
]);

// Only the main diagrams rotate. Supporting figures open beside the corresponding finding.
const figures = {
  roadmap: [2, 'Training choices', 'Success and token use by training configuration',
    'Before training, adding RUA-Harness raises mean success on the four shared benchmarks from 4.1% to 19.9%. After reinforcement learning, the same model reaches 80.0%.'],
  method: [3, 'Architecture', 'Perception, action and policy updates',
    'RUA-Harness connects perception and action. DAGPO learns from task outcomes, and RUA-Infra balances rollouts across simulators.'],
  optimization: [12, 'Training dynamics', 'Learning from differences in reward',
    'The model learns by comparing attempts at the same task. In Stage 2, fewer than 39% of groups receive identical rewards across all attempts, down from 55.3% at the end of Stage 1.'],
  robustness: [7, 'Robustness', 'LIBERO-PRO success by type of change',
    'On LIBERO-PRO, RUA-R1 succeeds on 84.9% of trials with new task goals and 93.5% with rephrased instructions.'],
  efficiency: [8, 'Efficiency', 'Generated tokens per episode on LIBERO-PRO',
    'On LIBERO-PRO, RUA-R1 generates 10,100 tokens per episode on average, 78.5% fewer than PEAR-27B.'],
  reasoning: [9, 'Reasoning', 'General capabilities after robot training',
    'Across seven general benchmarks, mean accuracy stays nearly unchanged after robot training, moving from 81.82% to 81.96%.']
};
// Reserve the height of the tallest diagram so the page stays still as slides change.
const figureSizes = {
  roadmap:[2150,944], method:[3136,1674], optimization:[2150,849],
  robustness:[2150,777], efficiency:[2150,785], reasoning:[2150,855]
};
for (const panel of $$('.figure-set')) {
  panel.insertAdjacentHTML('beforeend', `
    <div class="figure-tabs" role="group" aria-label="Choose a diagram"></div>
    <div class="figure-deck"></div>`);
  const tabs = panel.querySelector('.figure-tabs');
  const deck = panel.querySelector('.figure-deck');
  for (const key of panel.dataset.figures.split(' ')) {
    const [number, name, title, description] = figures[key];
    const [width, height] = figureSizes[key];
    const label = 'Figure ' + number;
    const page = document.createElement('figure');
    page.id = 'figure-' + number;
    page.className = 'paper-figure';
    page.dataset.figure = key;
    page.innerHTML = `
      <button class="expand" aria-haspopup="dialog"><i class="diagram-art" style="--ratio:${width / height}"><img loading="lazy" width="${width}" height="${height}" src="${figureFile(key)}" alt="${title}"></i></button>
      <figcaption><b>${label}.</b> <span>${description}</span></figcaption>`;
    page.querySelector('.expand').setAttribute('aria-label', 'Enlarge ' + label + ' · ' + title);
    const tab = document.createElement('button');
    tab.textContent = name;
    tab.onclick = () => {
      for (const button of tabs.children) button.setAttribute('aria-pressed', String(button === tab));
      for (const slide of deck.children) slide.setAttribute('aria-hidden', String(slide !== page));
      if (deck.classList.contains('ready')) revealDiagram(page);
    };
    deck.append(page);
    tab.dataset.figure = key;
    tabs.append(tab);
  }
  tabs.firstElementChild.click();
}
// Open the requested chart after the method and result tabs exist.
for (const b of $$('.expand')) {
  b.onclick = () => openFigure(b.querySelector('img').src, b.getAttribute('aria-label').replace('Enlarge ', ''), b);
}
followSection();

// Seven animated inputs converge on one policy before transfer to the unseen simulator.
training.forEach((_, i) => {
  const y = 15 + i * 30;
  $('.paths svg').insertAdjacentHTML('beforeend',
    `<g style="--order:${i}"><path pathLength="1" d="M5 ${y} C47 ${y} 40 105 80 105"/>
      <circle cx="5" cy="${y}" r="4"/></g>`);
});

for (const panel of $$('.figure-set')) {
  const method = panel.id === 'method-figures';
  autoCycle(panel, panel.querySelector('.figure-deck'), method ? 'method diagrams' : 'result charts',
    method ? 9000 : 7500, Array.from(panel.querySelectorAll('.figure-tabs button')));
}
autoCycle($('#hardware'), $('.hardware-shots'), 'real robot photos', 4000, tasks);
autoCycle($('#scaling'), $('.scale-layout'), 'training runs', 2600, marks, () => {
  if (chosen === configs.length - 1) {
    chosen = 0;
    changeMetric(wrap(metric + 1, series.length));
  } else selectConfig(chosen + 1);
});
const modelCycle = autoCycle($('#comparison'), $('.means'), 'autoplay for baseline comparisons', 9000, baselines, next => {
  baselines[next].checked = true;
  drawResults(true);
});
// Manual choices stay in place until the reader explicitly resumes autoplay.
function chooseBaseline(key) {
  baselines.find(radio => radio.value === key).click();
}
baseline.addEventListener('click', e => {
  if (e.target.matches('input')) modelCycle.pause();
});
for (const link of $$('[data-baseline]')) {
  link.onclick = () => chooseBaseline(link.dataset.baseline);
}

function observeSections() {
  onArrival($$(`
    .film-feature, #showcase, .label, .chapter h2, .chapter .intro, .overview-lead .project-stats a,
    .abstract, .transfer, .findings button, [data-count],
    #figure-1, .pillars article, .figure-set h3, .figure-tabs, .curriculum h3,
    .training-track, .stages article, .sim-mix a, .result-layout, .results-table, .table-scroll,
    .hardware-shots, .task-times, .sim-mix, .scale-layout,
    .transfer-tests, .recovery, .cite-tools
  `), target => {
    if (target.matches('[data-count]')) countUp(target);
    if (target.matches('.result-layout')) drawResults(true, true);
    if (target === tableScroll) {
      Array.from(tableBody.rows).forEach((row,i) => row.animate(
        [{opacity:0, translate:'0 10px'}, {opacity:1, translate:'0 0'}],
        {duration:360, delay:55*i, easing:'ease-out', fill:'backwards'}
      ));
    }
  });
}
if (intro.open) intro.addEventListener('close', observeSections, {once: true});
else observeSections();
focusShot(0);
