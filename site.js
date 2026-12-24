'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cycleChecks = [];
const viewer = $('#viewer');
const trace = $('#trace-video');
const film = $('#film > video');
const phone = $('#phone-preview');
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
window.addEventListener('resize', showSection);
showSection();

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
let phoneVisible = false, traceVisible = false, autoTrace = true;
function updateMotion() {
  cycleChecks.forEach(sync => sync());
  const blocked = document.hidden || !!$('dialog[open]');
  if (blocked) {
    film.pause();
    trace.pause();
    stopGuide();
    endPreview();
  }
  scheduleSpin();
  const autoplay = !blocked && !paused && film.paused;
  if (phoneVisible && autoplay) {
    if (!phone.hasAttribute('src')) phone.src = 'media/clips/robotwin-08.mp4#t=58,67.5';
    if (phone.currentTime < 67.4) phone.play().catch(() => {});
  } else phone.pause();
  if (autoTrace && traceVisible && autoplay && trace.paused && !trace.ended && trace.readyState >= 2) {
    trace.play().catch(() => {});
  }
  if (autoTrace && !autoplay) trace.pause();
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
}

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
function arrows(root, step) {
  $(root + ' .prev').onclick = () => step(-1);
  $(root + ' .next').onclick = () => step(1);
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
document.addEventListener('visibilitychange', updateMotion);
intro.addEventListener('close', updateMotion);
$('#replay').onclick = () => {
  trace.pause();
  history.replaceState(null, '', '#home');
  window.scrollTo({top: 0, behavior: 'instant'});
  intro.showModal();
  updateMotion();
};

// Only these five control frames have observed masks. Show each mask on its exact frame when seeking.
const moments = [
  [0, 'Locate the blocks and ruler', 'The agent locates the ruler and the three pink blocks.'],
  [67, 'Push with the ruler', 'The gripper turns the ruler until its edge touches the blocks.'],
  [86, 'Check the middle block', 'The agent checks how close the middle block is to the ruler.'],
  [140, 'Locate the ruler again', 'The gripper partly hides the ruler before the next push.', 'The mask includes part of the tabletop below the ruler.'],
  [220, 'Inspect the final alignment', 'The agent checks the row of blocks against the ruler.']
];
const scrub = $('#scrub'), mask = $('#mask'), masks = $('#masks');
const fps = 30;
const caption = $('#step-caption');
let lastStep = -1;
const momentButtons = moments.map(([frame, title]) => {
  const b = document.createElement('button');
  b.innerHTML = '<span>' + (frame / fps).toFixed(2) + ' s</span>' + title;
  b.onclick = () => {
    masks.setAttribute('aria-pressed', 'true');
    seekFrame(frame);
    showObservation();
  };
  $('#moments').append(b);
  return b;
});
function showFrame() {
  const frame = Math.min(254, Math.floor(trace.currentTime * fps + .001));
  scrub.value = frame;
  const seconds = trace.paused && !trace.ended ? frame / fps : trace.currentTime;
  $('#time').textContent = seconds.toFixed(2) + ' / 8.50 s';
  const index = moments.findLastIndex(([f]) => f <= frame);
  masks.hidden = trace.seeking || !trace.paused || frame !== moments[index][0] || trace.readyState < 2;
  mask.hidden = masks.hidden || masks.getAttribute('aria-pressed') === 'false';
  if (!mask.hidden) mask.src = 'media/vision/f' + String(frame).padStart(4,'0') + '.png';
  const [, , action, observation] = moments[index];
  const detail = !mask.hidden && observation ? observation : action;
  if (caption.textContent !== detail) caption.textContent = detail;
  if (index !== lastStep) {
    lastStep = index;
    const phase = [0, 1, 2, 0, 2][index];
    $$('.inspection span').forEach((el, i) => el.classList.toggle('lit', i === phase));
    if (!reduced) caption.animate([{opacity: .22, translate: '0 6px'}, {opacity: 1, translate:'0 0'}], {duration: 340});
    momentButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }
}
// Play continuously on entry. Pause on annotated frames only in step-by-step replay.
const guide = $('#guide');
let guiding = false, step = 0, hold = 0, checkFrame = 0;
function stopGuide() {
  if (!guiding) return;
  guiding = false;
  clearTimeout(hold);
  cancelAnimationFrame(checkFrame);
  guide.innerHTML = icon('restart') + 'Replay with pauses';
}
function pauseAt(n) {
  trace.pause();
  masks.hidden = mask.hidden = true;
  trace.currentTime = (n + .1) / fps;
}
function showObservation() {
  if (trace.getBoundingClientRect().top < $('header').getBoundingClientRect().bottom) {
    $('#block-alignment').scrollIntoView({block: 'start'});
  }
}
function seekFrame(n) {
  autoTrace = false;
  stopGuide();
  pauseAt(n);
}
function startGuide() {
  autoTrace = false;
  guiding = true;
  step = 0;
  guide.innerHTML = icon('pause') + 'Stop walkthrough';
  masks.setAttribute('aria-pressed', 'true');
  pauseAt(0);
}
trace.onseeked = () => {
  showFrame();
  if (!guiding) return;
  const next = moments[step + 1]?.[0];
  function advance() {
    if (!guiding || next == null) return;
    if (trace.currentTime * fps >= next - .5) {
      step++;
      pauseAt(next);
    } else checkFrame = requestAnimationFrame(advance);
  }
  hold = setTimeout(() => trace.play().then(advance).catch(stopGuide), 950);
};
trace.onended = stopGuide;
guide.onclick = () => {
  if (guiding) {
    stopGuide();
    trace.pause();
  } else {
    showObservation();
    startGuide();
  }
};
function toggleTrace() {
  autoTrace = false;
  stopGuide();
  if (trace.paused) {
    trace.play().catch(() => {});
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
  masks.setAttribute('aria-pressed', String(masks.getAttribute('aria-pressed') !== 'true'));
  showFrame();
};
trace.ontimeupdate = showFrame;
trace.onloadeddata = () => { showFrame(); updateMotion(); };
showFrame();

const movie = $('#film'), reading = $('#reading-progress');
function scrollEffects() {
  const total = document.documentElement.scrollHeight - innerHeight;
  const y = movie.getBoundingClientRect().top;
  reading.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / total)) + ')';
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
    if (el === phone) phoneVisible = entry.intersectionRatio >= .4;
    if (el === trace) {
      traceVisible = entry.intersectionRatio >= .4;
      if (inView && !trace.readyState) trace.preload = 'auto';
      if (!inView) { stopGuide(); trace.pause(); }
    }
    if (el === film && !inView) film.pause();
  }
  updateMotion();
}, {threshold: [0, .4], rootMargin: '-65px 0px 0px'});
for (const el of [reel, phone, trace, film]) mediaObserver.observe(el);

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

// The summary buttons keep related charts together. Deep links reveal their enclosing panel first.
for (const group of $$('.explorer')) {
  const choices = Array.from(group.querySelectorAll(':scope > [role="group"] > button[aria-controls]'));
  for (const choice of choices) {
    choice.onclick = () => {
      for (const button of choices) {
        const selected = button === choice;
        button.setAttribute('aria-pressed', String(selected));
        document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
      }
    };
  }
}
function revealTarget(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  const panel = target.closest('.explorer > [hidden]');
  if (panel) $('.explorer button[aria-controls="' + panel.id + '"]').click();
  if (target.matches('details')) target.open = true;
  if (target.matches('figure[data-figure]')) {
    target.closest('.figure-set').querySelector('button[data-figure="' + target.dataset.figure + '"]').click();
  }
}
for (const link of $$('a[href^="#"]')) {
  link.addEventListener('click', () => revealTarget(link.hash));
}
const followSection = () => revealTarget(location.hash);
window.addEventListener('hashchange', followSection);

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
  el.innerHTML = '<button data-benchmark="' + key + '" aria-label="Watch ' + name + ' rollouts">' +
    '<span>' + icon('play') + '</span>' +
    name + (key === 'robopaint' ? '*' : '') + '</button>' +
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
  const item = document.createElement('button');
  item.dataset.benchmark = ep.env;
  item.dataset.rollout = ep.id;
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
const entrance = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    entrance.unobserve(target);
    target.classList.add('entered');
    if (target.matches('[data-count]')) countUp(target);
    if (target.matches('.result-layout')) drawResults(true, true);
    if (target.matches('.comparison')) revealPainting();
    if (target === tableScroll) {
      Array.from(tableBody.rows).forEach((row,i) => row.animate(
        [{opacity:0, translate:'0 10px'}, {opacity:1, translate:'0 0'}],
        {duration:360, delay:55*i, easing:'ease-out', fill:'backwards'}
      ));
    }
  }
}, {rootMargin: '0px 0px -4% 0px'});
function onArrival(nodes) {
  if (reduced) return;
  for (const node of nodes) entrance.observe(node);
}

// Share one gallery preview player. Release it on pointer or focus exit, dialog open or tab change.
const preview = document.createElement('video');
preview.muted = preview.playsInline = true;
preview.loop = true;
preview.onplaying = () => {
  if (preview.readyState >= 2) preview.classList.add('ready');
};
preview.onerror = endPreview;
preview.ontimeupdate = () => {
  if (preview.duration) preview.parentElement?.style.setProperty('--played', preview.currentTime / preview.duration);
};
const hoverObserver = new IntersectionObserver(([item]) => {
  if (!item.isIntersecting) endPreview();
});
let previewTimer, previewTarget;
function endPreview() {
  if (!previewTarget) return;
  clearTimeout(previewTimer);
  hoverObserver.disconnect();
  preview.pause();
  preview.classList.remove('ready');
  previewTarget.style.removeProperty('--played');
  previewTarget = null;
  preview.remove();
  preview.removeAttribute('src');
  preview.load();
  scheduleSpin();
}
function previewClip(card, ep) {
  if (paused || dragging || turnFrame || previewTarget === card) return;
  endPreview();
  previewTarget = card;
  scheduleSpin();
  previewTimer = setTimeout(() => {
    if (paused || document.hidden || $('dialog[open]') || dragging) return endPreview();
    preview.poster = poster(ep);
    preview.src = file(ep, annotated.checked ? 'annotated' : 'clips');
    card.append(preview);
    hoverObserver.observe(preview);
    preview.play().catch(err => { if (err.name !== 'AbortError' && previewTarget === card) endPreview(); });
  }, 160);
}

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
const benchmark = $('#benchmark'), annotated = $('#annotations'), taskQuery = $('#task-query');
const reelOrder = ['libero','liberopro','robolab','robotwin','robodojo','metaworld','maniskill','robopaint','robouniverse'];
for (const env of reelOrder) benchmark.add(new Option(names[env], env));

// All nine rings share an axis. Each clip spans three cylinder facets. Expand only the active ring vertically.
const gallery = $('#gallery'), drum = $('.drum'), scene = $('.ring-scene');
const ringIndex = $('.ring-index'), ringPanel = $('#ring-panel'), spin = $('#spin');
let rings = [], activeRing, slots, turn = 0, front = 0;
let spinTimer, spinFrame, turningByKey = false, rotating = !reduced, inView = false, dragging;

function makeRing(env, items, order, count) {
  const label = env ? names[env] : annotated.checked ? 'Annotated' : 'Search results';
  const key = document.createElement('button');
  key.id = 'rollouts-' + (env || 'matches');
  key.className = 'ring-key';
  key.innerHTML = '<span>' + pad(reelOrder.indexOf(env)+1) + '</span><b>' + label + '</b>';
  key.setAttribute('aria-label', label + ' · ' + items.length + ' rollouts');
  const row = document.createElement('div');
  row.className = 'orbit';
  row.dataset.env = env || 'matches';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  row.style.setProperty('--level', order - (count-1)/2);
  const ring = {env, label, items, key, row, order, cards: []};
  key.onclick = () => selectRing(ring);
  key.onpointerenter = () => row.classList.add('chosen');
  key.onpointerleave = () => row.classList.remove('chosen');

  for (let i = 0; i < slots; i++) {
    const ep = items[i];
    const card = document.createElement(ep ? 'button' : 'div');
    card.className = ep ? 'clip' : 'empty-slot';
    card.style.setProperty('--angle', i * 360 / slots + 'deg');
    card.innerHTML = '<i></i><i></i><i></i>';
    row.append(card);
    if (!ep) continue;
    ring.cards.push(card);
    card.style.setProperty('--still', 'url("' + poster(ep) + '")');
    card.style.setProperty('--ratio', ep.thumbHeight/640);
    card.tabIndex = -1;
    card.setAttribute('aria-label', 'Play ' + names[ep.env] + ' ' + ep.number + ' · ' + title(ep) +
      (ep.annotatedDuration ? ' · Annotated replay available' : ''));
    const duration = Math.round(annotated.checked ? ep.annotatedDuration : ep.duration);
    card.insertAdjacentHTML('beforeend', '<span class="clip-label">' +
      (!env ? '<span class="annot">' + names[ep.env] + '</span>' : ep.annotatedDuration ? '<span class="annot">' + icon('layers') + ' Annotated</span>' : '') +
      '<time>' + Math.floor(duration/60) + ':' + pad(duration%60) + '</time>' +
      '<span class="clip-title">' + icon('play') + '</span></span>');
    // A moving thumbnail can pass under a stationary cursor. Only actual pointer movement requests a preview.
    card.onpointermove = e => {
      if (ring === activeRing && card.hasAttribute('data-near') && e.pointerType === 'mouse' &&
          !e.buttons && (e.movementX || e.movementY)) previewClip(card,ep);
    };
    card.onpointerleave = card.onblur = () => { if (previewTarget === card) endPreview(); };
    card.onfocus = () => { if (card.matches(':focus-visible')) previewClip(card,ep); };
    card.onclick = () => {
      if (ring !== activeRing) selectRing(ring);
      playRollout(i,card);
    };
  }
  ringIndex.append(key);
  drum.append(row);
  return ring;
}

// Accumulate rotation across the last clip and skip empty positions left by filters.
function distance(i, from) {
  return wrap(i - from % slots + slots / 2, slots) - slots / 2;
}
function nearestItem(turns) {
  let best = 0;
  activeRing.items.forEach((_, i) => {
    if (Math.abs(distance(i,turns)) < Math.abs(distance(best,turns))) best = i;
  });
  return best;
}
function markFront(i) {
  front = i;
  const {items, cards} = activeRing;
  cards.forEach((card, n) => {
    card.toggleAttribute('data-front', n === i);
    card.toggleAttribute('data-near', Math.abs(distance(n,i)) <= 1);
    card.tabIndex = n === i ? 0 : -1;
  });
  $('#ring-play span').textContent = title(items[i]);
  if (!activeRing.env) $('#ring-name').textContent = names[items[i].env];
  $('#ring-position').textContent = pad(i+1) + ' / ' + pad(items.length);
}
function renderTurn(value) {
  turn = value;
  drum.style.transform = 'rotateY(' + (-360 * value / slots) + 'deg)';
}
let turnFrame;
function rotateTo(i, automatic = false) {
  endPreview();
  cancelAnimationFrame(turnFrame);
  const from = turn, delta = distance(i,from);
  markFront(i);
  function finish() {
    turnFrame = 0;
    renderTurn(from + delta);
    scheduleSpin(automatic ? 0 : 2500);
  }
  if (reduced || Math.abs(delta) < .001) return finish();
  const start = performance.now(), duration = automatic ? 1050 : 525;
  function frame(now) {
    const t = Math.max(0, (now-start) / duration);
    if (t >= 1) return finish();
    const ease = automatic ? t*t*(3-2*t) : 1-(1-t)**3;
    renderTurn(from+delta*ease);
    turnFrame = requestAnimationFrame(frame);
  }
  turnFrame = requestAnimationFrame(frame);
  scheduleSpin();
}
function selectRing(ring, i, initial = false) {
  activeRing = ring;
  for (const r of rings) {
    const active = r === ring;
    r.key.setAttribute('aria-pressed', String(active));
    r.row.classList.toggle('expanded',active);
    r.row.style.setProperty('--side', Math.sign(r.order-ring.order));
    r.row.setAttribute('aria-hidden', String(!active));
    if (!active) for (const card of r.cards) card.tabIndex = -1;
  }
  ring.key.after(ringPanel);
  $('#ring-name').textContent = ring.label;
  $('.ring-nav').hidden = spin.hidden = ring.items.length < 2;
  rotateTo(i ?? nearestItem(turn),initial);
}
function playRollout(i, origin) {
  const {items} = activeRing;
  openViewer(items,i,annotated.checked ? 'annotated' : 'clips',origin);
  rotateTo(i);
}
$('#ring-play').onclick = () => playRollout(front, activeRing.cards[front]);
arrows('#gallery', step => rotateTo(wrap(front+step, activeRing.items.length)));

// Keep the user's rotation preference separate from short pauses for dragging, previews and dialogs.
function scheduleSpin(delay = 0) {
  clearTimeout(spinTimer);
  cancelAnimationFrame(spinFrame);
  if (!rotating || !inView || spin.hidden || document.hidden || $('dialog[open]') ||
      dragging || turnFrame || previewTarget || turningByKey || document.activeElement === taskQuery) return;
  if (delay) {
    spinTimer = setTimeout(scheduleSpin, delay);
    return;
  }
  // A filtered ring may have empty slots. Advance between real results only.
  if (activeRing.items.length < slots) {
    spinTimer = setTimeout(() => rotateTo(wrap(front+1,activeRing.items.length),true), 4200);
    return;
  }
  let last = performance.now();
  function tick(now) {
    const elapsed = Math.max(0, Math.min(now - last, 80));
    last = now;
    renderTurn(turn + elapsed / 6400);
    const nearest = wrap(Math.round(turn), slots);
    if (nearest !== front) markFront(nearest);
    spinFrame = requestAnimationFrame(tick);
  }
  spinFrame = requestAnimationFrame(tick);
}
function setSpin(enabled) {
  rotating = enabled;
  spin.setAttribute('aria-pressed', String(enabled));
  spin.title = enabled ? 'Pause rotation' : 'Auto-rotate';
  spin.innerHTML = icon(enabled ? 'pause' : 'play') + spin.title;
  $('#ring-position').setAttribute('aria-live', enabled ? 'off' : 'polite');
  scheduleSpin();
}
spin.onclick = () => setSpin(!rotating);
gallery.onfocusin = e => {
  turningByKey = e.target.matches(':focus-visible') && !e.relatedTarget?.closest('dialog');
  scheduleSpin();
};
gallery.onfocusout = () => { turningByKey = false; scheduleSpin(); };
taskQuery.onfocus = taskQuery.onblur = () => scheduleSpin();
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio >= .18;
  if (!inView) endPreview();
  scheduleSpin();
}, {threshold: .18}).observe(gallery);

// Rotate on horizontal drags and leave vertical scrolling to the browser. Delay pointer capture to preserve taps.
scene.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0 || spin.hidden) return;
  dragging = {id:e.pointerId, start:e.clientX, x:e.clientX, time:e.timeStamp, speed:0,
    stride:scene.clientWidth * 3.1 / slots};
  scheduleSpin();
};
scene.onpointermove = e => {
  if (e.pointerId !== dragging?.id) return;
  const d = dragging;
  if (d.from == null) {
    if (Math.abs(d.start-e.clientX) < 7) return;
    endPreview();
    cancelAnimationFrame(turnFrame);
    turnFrame = 0;
    d.from = turn;
    scene.setPointerCapture(e.pointerId);
    scene.classList.add('dragging');
  }
  d.speed = (d.x-e.clientX) / Math.max(8,e.timeStamp-d.time);
  d.x = e.clientX;
  d.time = e.timeStamp;
  renderTurn(d.from+(d.start-d.x)/d.stride);
  const nearest = nearestItem(turn);
  if (nearest !== front) markFront(nearest);
};
function releaseRing(e) {
  if (e.pointerId !== dragging?.id) return;
  const d = dragging;
  dragging = null;
  if (!scene.classList.contains('dragging')) return scheduleSpin();
  scene.classList.remove('dragging');
  const speed = !reduced && e.type === 'pointerup' && e.timeStamp-d.time < 90 ? d.speed : 0;
  rotateTo(nearestItem(turn + Math.max(-1.6,Math.min(1.6,speed*125/d.stride))));
}
window.addEventListener('pointerup',releaseRing);
scene.onpointercancel = releaseRing;
scene.onlostpointercapture = e => { if (e.target === scene) releaseRing(e); };
gallery.onkeydown = e => {
  const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1}[e.key];
  if (!step) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    selectRing(rings[wrap(activeRing.order+step,rings.length)]);
    activeRing.key.focus({preventScroll:true});
  } else {
    rotateTo(wrap(front+step,activeRing.items.length));
    if (e.target.closest('.clip')) activeRing.cards[front].focus({preventScroll:true});
  }
};

function showGallery() {
  endPreview();
  cancelAnimationFrame(turnFrame);
  turnFrame = 0;
  turningByKey = false;
  ringIndex.replaceChildren(ringPanel);
  drum.replaceChildren();
  const groups = benchmark.value === 'all' ? reelOrder : [benchmark.value];
  const terms = taskQuery.value.toLowerCase().trim().split(/\s+/);
  const matches = episodes.filter(ep => {
    if (annotated.checked && !ep.annotatedDuration) return false;
    const text = [title(ep), ep.prompt, names[ep.env], ep.id].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  let rows = groups.map(key => [key,matches.filter(ep => ep.env === key)]).filter(([,items]) => items.length);
  const total = rows.reduce((sum,[,items]) => sum+items.length,0);
  $('#count').textContent = total + (total === 1 ? ' rollout' : ' rollouts');
  $('#no-rollouts').hidden = total > 0;
  gallery.hidden = spin.hidden = !total;
  if (!total) return scheduleSpin();
  // Combine annotated clips and small cross-benchmark search results in one ring, retaining each benchmark label.
  if (rows.length > 1 && total <= 10) rows = [[null,rows.flatMap(([,items]) => items)]];
  slots = rows.length === 1 ? Math.max(6,total) : 10;
  const arc = 360 / slots / 3;
  gallery.style.setProperty('--rings',rows.length);
  gallery.style.setProperty('--slice',arc+'deg');
  gallery.style.setProperty('--chord',2*Math.tan(arc*Math.PI/360));
  gallery.classList.toggle('single',rows.length === 1);
  gallery.classList.toggle('solo',total === 1);
  rings = rows.map(([env,items],order) => makeRing(env,items,order,rows.length));
  turn = 0;
  const linked = rings.find(r => '#'+r.key.id === location.hash);
  selectRing(linked || rings.find(r => r.env === 'robodojo') || rings[0],0,true);
  setSpin(rotating);
}
function resetGallery() {
  benchmark.value = 'all';
  annotated.checked = false;
  taskQuery.value = '';
  showGallery();
}
$('.reel-heading a').onclick = resetGallery;
$('#reset-gallery').onclick = () => {
  resetGallery();
  taskQuery.focus({preventScroll: true});
};
benchmark.onchange = annotated.onchange = taskQuery.oninput = () => {
  if (location.hash.startsWith('#rollouts-')) history.replaceState(null,'','#demos');
  showGallery();
};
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
// Start the opening animation at the thumbnail's position and size.
function expandMedia(dialog, origin) {
  if (reduced || !origin) return;
  const a = origin.getBoundingClientRect(), b = dialog.getBoundingClientRect();
  const dx = a.left + a.width/2 - b.left - b.width/2;
  const dy = a.top + a.height/2 - b.top - b.height/2;
  const scale = Math.min(.89, Math.max(.22,a.width/b.width));
  dialog.animate([
    { transform: 'translate('+dx+'px,'+dy+'px) scale('+scale+')', opacity: .25 },
    { transform: 'none', opacity: 1 }
  ], {duration: 430, easing: 'cubic-bezier(.2,.76,.17,1)'});
}
function openViewer(items, i, tab = 'clips', origin) {
  queue = items;
  mode = tab;
  trace.pause();
  viewer.showModal();
  updateMotion();
  loadEpisode(i);
  expandMedia(viewer,origin);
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
  if (queue === activeRing?.items && index !== front) rotateTo(index);
  updateMotion();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    toggleNav(false);
    return;
  }
  if (event.target.closest('select, input, video')) return;
  const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!step || intro.open || figureViewer.open) return;
  if (viewer.open && queue.length > 1) loadEpisode(index+step);
  else if (!viewer.open && visible) focusShot(current + step);
});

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
const figureFile = key => 'assets/figures/' + key + '.png?v=paper-4';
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
followSection();

// Define each plot as percentages of the source image to preserve the axes, legends and data.
const plotRegions = {
  roadmap:    [[28.3,11,53.6,78,0], [84.7,13,15,61,0]],
  transfer:   [[7,9,92.6,79.4,5]],
  scaling:    [[6.5,19,39.5,64,0], [56,19,42.6,64,0]],
  dynamics:   [[6.1,21,26,60,0], [36.1,21,28.1,60,0], [71.2,21,27.8,60,0]],
  robustness: [[6.5,21,54.3,63.7,5], [66.8,21,32.5,63.7,2]],
  efficiency: [[5.3,20,21.8,60.9,3], [33.4,24.5,21.6,56.4,3], [60.5,18.6,38.8,62.3,4]],
  reasoning:  [[5.7,17,93.5,70.6,8]],
  physical:   [[4.8,21,25.6,61.6,3], [38,21,25.8,61.6,3], [73.5,21,25.4,61.6,3]],
  optimization: [[6.4,25,40.6,58.5,0], [56.7,25,41.7,58.5,0]],
  recovery:   [[7.2,12,40.6,77.2,0], [59.2,12,40.6,77.2,2]]
};
function revealDiagram(page) {
  if (reduced) return;
  const art = page.querySelector('.diagram-art');
  const img = art.querySelector('img');
  if (!img.naturalWidth) {
    img.onload = () => {
      img.onload = null;
      if (page.getAttribute('aria-hidden') === 'false') revealDiagram(page);
    };
    return;
  }
  const plots = plotRegions[page.dataset.figure];
  if (!plots) {
    art.animate([{clipPath:'inset(0 100% 0 0)', opacity:.4}, {clipPath:'inset(0)', opacity:1}],
      {duration:760, easing:'cubic-bezier(.22,.65,.25,1)'});
    return;
  }
  revealPlots(art, plots);
}

// Use the same animated axes and plot regions in the carousel and in the zoom viewer.
function revealPlots(art, plots) {
  art.querySelectorAll('.plot-cover').forEach(el => el.remove());
  plots.forEach(([x,y,w,h,groups], panelIndex) => {
    const count = groups || 1;
    for (let i = 0; i < count; i++) {
      const cover = document.createElement('i');
      cover.className = 'plot-cover';
      cover.style.cssText = `left:${x + i*w/count}%;top:${y}%;width:${w/count + .05}%;height:${h}%;transform-origin:${groups ? 'top' : 'right'}`;
      art.append(cover);
      const animation = cover.animate([{transform:'scale(1)'}, {transform:groups ? 'scaleY(0)' : 'scaleX(0)'}],
        {duration:groups ? 650 : 980, delay:panelIndex*135+i*70, easing:'cubic-bezier(.36,.1,.2,1)', fill:'both'});
      animation.onfinish = () => cover.remove();
    }
  });
}

const figureViewer = $('#figure-viewer');
const figureCaption = $('#figure-caption');
const viewport = $('#paper-image');
const full = $('#paper-image img');
const regions = $('#figure-regions'), info = $('#region-info');
const regionNotes = {
  Training: ['From five simulators to seven', 'The first 65 updates use 5 simulators and 8 robot morphologies. At step 66, RoboTwin 2.0 and RoboDojo expand training to 7 simulators and 10 robot morphologies, covering 332 tasks and 13,890 scenes.'],
  Method: ['How the agent learns', 'RUA-Harness turns observations into 3D targets and groups actions into short sequences. DAGPO trains the policy while RUA-Infra runs the simulators asynchronously.'],
  Hardware: ['The same policy on real robots', 'After training in simulation, the agent controls Franka FR3, ARX X5 and YAM robots without further training. Examples include placing a block, hanging a mug and stacking blocks.']
};
let zoom = 1;
function setZoom(value, region) {
  viewport.querySelectorAll('.plot-cover').forEach(el => el.remove());
  if (!full.naturalWidth) return;
  const x = region ? Number(region.dataset.x) : (viewport.scrollLeft + viewport.clientWidth/2) / viewport.scrollWidth;
  const y = region ? Number(region.dataset.y || .326) : (viewport.scrollTop + viewport.clientHeight/2) / viewport.scrollHeight;
  viewport.style.setProperty('--caption-space', figureCaption.offsetHeight + 'px');
  const maxHeight = parseFloat(getComputedStyle(viewport).maxHeight);
  const ratio = full.naturalWidth / full.naturalHeight;
  const available = $('#figure-stage').clientWidth;
  const fitWidth = Math.min(available, maxHeight * ratio);
  // Locate the three upper panels of Figure 1 in image coordinates and keep the lower chart row visible.
  const panel = region && !region.dataset.y;
  info.hidden = !panel;
  viewport.style.width = '';
  viewport.style.height = '';
  if (region) {
    let width = available * (available < 690 ? 2.46 : 1);
    if (panel) {
      const [heading, note] = regionNotes[region.textContent];
      info.querySelector('.meta').textContent = 'Figure 1  /  ' + region.textContent;
      info.querySelector('h3').textContent = heading;
      info.querySelector('p').textContent = note;
      width = Math.min(available * (info.offsetWidth ? 1.6 : 3), maxHeight * ratio / .652);
      viewport.style.width = width / 3 + 'px';
    }
    viewport.style.height = width / ratio * (panel ? .652 : .346) + 'px';
    value = width / fitWidth;
  }
  zoom = Math.max(1, Math.min(6, value));
  full.style.width = fitWidth * zoom + 'px';
  viewport.scrollLeft = x * viewport.scrollWidth - viewport.clientWidth/2;
  viewport.scrollTop = y * viewport.scrollHeight - viewport.clientHeight/2;
  viewport.classList.toggle('zoomed', zoom > 1 && !panel);
  for (const button of regions.children) button.setAttribute('aria-pressed', String(button === region));
  $('#smaller').disabled = zoom === 1;
  $('#larger').disabled = zoom === 6;
}
for (const button of regions.children) button.onclick = () => setZoom(1, button);
viewport.onpointerdown = e => {
  if (!viewport.classList.contains('zoomed') || e.pointerType !== 'mouse' || e.button !== 0) return;
  const {scrollLeft,scrollTop} = viewport;
  viewport.setPointerCapture(e.pointerId);
  viewport.onpointermove = move => {
    viewport.scrollLeft = scrollLeft + e.clientX - move.clientX;
    if (!regions.querySelector('[aria-pressed=true]')) viewport.scrollTop = scrollTop + e.clientY - move.clientY;
  };
};
viewport.onlostpointercapture = () => { viewport.onpointermove = null; };
function openFigure(src, title, origin, description) {
  $('#figure-name').textContent = title;
  const inlineCaption = origin.closest('.paper-figure, .paintings')?.querySelector('figcaption > span');
  figureCaption.textContent = description || inlineCaption?.textContent || '';
  regions.hidden = !origin.closest('#overview');
  info.hidden = true;
  viewport.style.width = viewport.style.height = '';
  figureViewer.classList.toggle('photo-view', !!origin.closest('#hardware .expand'));
  full.onload = () => {
    setZoom(1);
    const plots = plotRegions[origin.dataset.study || origin.closest('[data-figure]')?.dataset.figure];
    if (plots && !reduced && figureViewer.open) revealPlots(viewport, plots);
  };
  full.style.width = '100%';
  full.src = src;
  full.alt = title;
  trace.pause();
  figureViewer.showModal();
  expandMedia(figureViewer, origin);
  updateMotion();
}
window.addEventListener('resize', () => {
  if (figureViewer.open && full.naturalHeight) setZoom(zoom, regions.querySelector('[aria-pressed="true"]'));
});
for (const b of $$('.expand')) {
  b.onclick = () => openFigure(b.querySelector('img').src, b.getAttribute('aria-label').replace('Enlarge ', ''), b);
}
const studies = {
  transfer: ['Figure 4 · Success on LIBERO and LIBERO-PRO'],
  scaling: ['Figure 5 · Transfer on matched tasks and success across simulators',
    'On matched tasks, LIBERO-PRO success trails LIBERO by 6.4 points with one simulator and exceeds it by 2.0 points with seven.'],
  dynamics: ['Figure 6 · Learning curves and sample efficiency',
    'With five simulators, mean success stays at 71.4% from updates 78 to 130. The seven-simulator run reaches 80.0% at update 200.'],
  physical: ['Figure 11 · Task success and completion time on real robots',
    'The first two charts show successes in ten trials per task. The third shows mean time over three trials placing yellow objects on a plate.'],
  phone: ['Figure 13 · Phone placement on RoboTwin 2.0',
    'RUA-R1 tilts its wrist by 45° to place the phone on the stand. It succeeds in all five trials, while the base model succeeds in none.'],
  recovery: ['Figure 15 · Recovery on LIBERO-PRO',
    'The left panel measures task completion after a stall or missed grasp. The right compares reasoning tokens on routine turns and turns following an error.']
};
for (const button of $$('[data-study]')) {
  const key = button.dataset.study;
  const [title, description] = studies[key];
  button.onclick = () => openFigure(figureFile(key), title, button, description);
}
$('#larger').onclick = () => setZoom(zoom + 1);
$('#smaller').onclick = () => setZoom(zoom - 1);
$('#fit').onclick = () => setZoom(1);
$('#close-figure').onclick = () => figureViewer.close();
figureViewer.onclick = e => { if (e.target === figureViewer) figureViewer.close(); };
figureViewer.onclose = updateMotion;

// Pair the originals and paintings by their Figure 14 indices and display them without interpolation.
const split = $('.comparison');
const wipe = $('#wipe');
let comparisonMotion;
function revealPainting() {
  comparisonMotion?.cancel();
  wipe.value = 50;
  split.style.setProperty('--split', '50%');
  if (!reduced) comparisonMotion = split.animate(
    {'--split': ['96%', '15%', '50%']},
    { duration: 1600, easing: 'ease-in-out' }
  );
}
wipe.oninput = () => {
  comparisonMotion?.cancel();
  split.style.setProperty('--split', wipe.value + '%');
};
const paintings = ['Nested hexagons', 'Chinese characters', 'Robot face', 'Ice cream cone', 'Magnifying glass'];
paintings.forEach((name, i) => {
  const choice = document.createElement('button');
  const path = 'assets/figures/robopaint/';
  choice.title = name;
  choice.setAttribute('aria-pressed', String(i === 2));
  choice.innerHTML = '<img width="1024" height="725" loading="lazy" alt="' + name + '" src="' + path + 'ref_' + (i+1) + '.png">';
  choice.onclick = () => {
    for (const b of $$('.paint-options button')) b.setAttribute('aria-pressed', String(b === choice));
    const ref = $('#paint-reference'), result = $('#paint-result');
    ref.alt = 'Reference · ' + name;
    result.alt = 'RUA-R1 · ' + name;
    ref.src = choice.firstChild.src;
    result.src = path + 'rua_' + (i+1) + '.png';
    $('#paint-name').textContent = name;
    revealPainting();
  };
  $('.paint-options').append(choice);
});
for (const btn of $$('[data-enlarge]')) {
  btn.onclick = () => {
    const image = document.getElementById(btn.dataset.enlarge);
    openFigure(image.src, image.alt, split);
  };
}

// Seven animated inputs converge on one policy before transfer to the unseen simulator.
training.forEach((_, i) => {
  const y = 15 + i * 30;
  $('.paths svg').insertAdjacentHTML('beforeend',
    `<g style="--order:${i}"><path pathLength="1" d="M5 ${y} C47 ${y} 40 105 80 105"/>
      <circle cx="5" cy="${y}" r="4"/></g>`);
});
function visitRing(env, rollout) {
  if (!reelOrder.includes(env)) return;
  if (benchmark.value !== 'all' || annotated.checked || taskQuery.value) resetGallery();
  const ring = rings.find(r => r.env === env);
  const index = rollout ? ring.items.findIndex(ep => ep.id === rollout) : 0;
  selectRing(ring, index);
  gallery.scrollIntoView({block:'center'});
}
for (const b of $$('[data-benchmark]')) {
  b.onclick = () => {
    const key = b.dataset.benchmark;
    if (location.hash !== '#rollouts-' + key) history.pushState(null, '', '#rollouts-' + key);
    visitRing(key, b.dataset.rollout);
  };
}
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#rollouts-')) visitRing(location.hash.slice(10));
});
for (const b of $$('[data-episode]')) {
  b.onclick = () => openViewer(episodes.filter(ep => ep.id === b.dataset.episode), 0, 'clips', b);
}

// One clock drives both the progress ring and the slides. Pause offscreen, while zoomed in or while reading.
function autoCycle(section, target, label, duration, choices, advance) {
  const toggle = document.createElement('button');
  toggle.className = 'cycle-control';
  toggle.innerHTML = `<span class="cycle-count" aria-hidden="true"></span>
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17"/>
      <circle class="cycle-clock" cx="20" cy="20" r="17" pathLength="100" transform="rotate(-90 20 20)"/>
      <use x="11" y="11" width="18" height="18"/>
    </svg>`;
  let heading = section.querySelector('.score-heading, .cycle-slot');
  if (!heading) {
    const title = section.querySelector('h3');
    heading = document.createElement('div');
    heading.className = 'cycle-heading';
    title.before(heading);
    heading.append(title);
  }
  heading.append(toggle);
  const clock = toggle.querySelector('.cycle-clock').animate(
    [{strokeDashoffset:'100'}, {strokeDashoffset:'0'}], {duration, fill:'both'}
  );
  clock.pause();
  let enabled = !reduced, showing = false, reading = false, keyboard = false;
  const cycleLabel = heading.querySelector('.cycle-label');
  if (cycleLabel) toggle.append(cycleLabel);
  const active = () => choices.findIndex(b => b.checked || b.getAttribute('aria-pressed') === 'true');
  const canPlay = () => enabled && showing && !reading && !keyboard && !document.hidden && !$('dialog[open]');
  function sync() {
    if (canPlay()) clock.play();
    else clock.pause();
  }
  function restart() {
    clock.currentTime = 0;
    if (!cycleLabel) toggle.querySelector('.cycle-count').textContent = pad(active()+1) + ' / ' + pad(choices.length);
    sync();
  }
  function setEnabled(on) {
    enabled = on;
    const action = on ? 'Pause' : cycleLabel ? 'Start' : 'Play';
    if (cycleLabel) cycleLabel.textContent = action + ' autoplay';
    const title = action + ' ' + label;
    toggle.title = title;
    toggle.setAttribute('aria-label',title);
    toggle.querySelector('use').setAttribute('href',on ? '#pause' : '#play');
    for (const el of section.querySelectorAll('[aria-live]')) el.setAttribute('aria-live',on ? 'off' : 'polite');
    sync();
  }
  toggle.onclick = () => {
    reading = keyboard = false;
    setEnabled(!enabled);
  };
  clock.onfinish = () => {
    if (canPlay()) {
      const next = wrap(active()+1, choices.length);
      if (advance) advance(next);
      else choices[next].click();
    }
    restart();
  };
  section.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reading || toggle.contains(e.target)) return;
    reading = true;
    sync();
  });
  section.addEventListener('pointerleave', () => { reading = false; sync(); });
  // Closing a dialog restores focus automatically. Preserve the previous keyboard navigation state.
  section.addEventListener('focusin', e => {
    if (!e.relatedTarget?.closest('dialog')) keyboard = e.target !== toggle && e.target.matches(':focus-visible');
    sync();
  });
  section.addEventListener('focusout', e => {
    if (!e.relatedTarget?.closest('dialog')) keyboard = false;
    sync();
  });
  section.addEventListener('click', e => {
    if (e.isTrusted && !toggle.contains(e.target)) restart();
  });
  section.addEventListener('input', restart);
  new IntersectionObserver(([entry]) => {
    showing = entry.isIntersecting && entry.intersectionRatio >= .35;
    if (showing && target.classList.contains('figure-deck') && !target.classList.contains('ready')) {
      target.classList.add('ready');
      revealDiagram(target.querySelector('[aria-hidden="false"]'));
    }
    if (!showing) reading = false;
    sync();
  }, {rootMargin:'-64px 0px 0px', threshold:.35}).observe(target);
  cycleChecks.push(sync);
  setEnabled(enabled);
  restart();
  return { restart, pause() { setEnabled(false); restart(); } };
}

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
const artCycle = autoCycle($('.art-study'), split, 'painting examples', 6500, $$('.paint-options button'));
wipe.addEventListener('input', artCycle.pause);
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
    #figure-1, .trace, .pillars article, .figure-set h3, .figure-tabs, .curriculum h3,
    .training-track, .stages article, .sim-mix button, .result-layout, .results-table, .table-scroll,
    .hardware-shots, .task-times, .sim-mix, .scale-layout, .case-feature, .art-study, .comparison,
    .transfer-tests, .recovery, .filters, .cite-tools
  `));
}
if (intro.open) intro.addEventListener('close', observeSections, {once: true});
else observeSections();
focusShot(0);
