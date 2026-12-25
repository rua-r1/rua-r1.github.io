'use strict';
const film = $('#film > video');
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

// Redraw the curves on resize. They stay light behind the text column and grow stronger toward the page edges.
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
  for (const [x, alpha] of [[0,'ff'], [.12,'c0'], [.3,'62'], [.5,'4c'], [.66,'66'], [.88,'d0'], [1,'ff']]) {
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
    pen.globalAlpha = Math.min(.58, .09 + Math.abs(x - 800) / 1400) * Math.sin(Math.PI * y / 600);
    const size = i % 13 === 0 ? 2.2 : 1.1;
    pen.fillRect(x, y, size, size);
  }
}
const waveObserver = new ResizeObserver(entries => entries.forEach(entry => drawWaves(entry.target)));
waveObserver.observe($('#waves'));

// Show the navigation logo only after the hero wordmark has scrolled under the bar.
const wordmark = $('.wordmark'), bar = $('header');
new IntersectionObserver(([entry]) => bar.classList.toggle('at-hero', entry.isIntersecting), {
  rootMargin: '-' + bar.offsetHeight + 'px 0px 0px'
}).observe(wordmark);

// Land the intro wordmark on the page wordmark. Measure the page as it will be at the top with its scrollbar back.
function aimIntro() {
  if (!intro.open) return;
  const root = document.documentElement, heading = $('.intro-heading');
  root.style.overflowY = 'scroll';
  const mark = wordmark.getBoundingClientRect();
  root.style.overflowY = '';
  const drawn = Math.min(.94 * innerWidth, heading.offsetHeight * 4.125);
  const x = mark.left + scrollX + mark.width/2 - intro.clientWidth/2;
  // The sticky bar keeps its place while the page scrolls. The hero does not.
  const y = mark.top + (bar.contains(wordmark) ? 0 : scrollY) + mark.height/2 - intro.clientHeight/2;
  intro.style.setProperty('--land', 'translate(' + x + 'px,' + y + 'px) scale(' + mark.width/drawn + ')');
}
// Once the links fold into the menu, the animated wordmark takes the place of the static logo in the bar.
// It stays there as the home link, so each layout shows a single logo.
const compact = matchMedia('(max-width: 1060px)');
function placeWordmark() {
  if (compact.matches) $('header .brand').append(wordmark);
  else $('.hero-copy').prepend(wordmark);
  aimIntro();
}
placeWordmark();
compact.addEventListener('change', placeWordmark);
window.addEventListener('load', aimIntro);
window.addEventListener('resize', aimIntro);
document.fonts.ready.then(aimIntro);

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
// The intro opens on ordinary visits and from these controls. Skip, Escape or the end of the sequence returns to the page.
const introButtons = $$('.play-intro');
for (const button of introButtons) button.onclick = () => {
  history.replaceState(null, '', '#home');
  window.scrollTo({top: 0, behavior: 'instant'});
  intro.showModal();
  aimIntro();
  updateMotion();
};
// After the first run the controls offer a replay.
function offerReplay() {
  for (const button of introButtons) {
    button.lastChild.textContent = 'Replay intro';
    button.querySelector('use')?.setAttribute('href', '#restart');
  }
}
if (intro.dataset.played) offerReplay();
else intro.addEventListener('close', offerReplay, {once: true});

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
  ['Lento 1.0 (27B)', 'lento', 70.3, 'SFT (6.6k)'],
  ['PyRUA-Coder 1.0 (27B)', 'pyr', 71.9, 'SFT (2.0k) + RL (390)'],
  ['Qwen3.8-27B (PEAR Bare-EEF)', 'bare', 4.1, 'Base'],
  ['PEAR-27B', 'pear', 48.1, 'RL (340)'],
  ['Qwen3.8-27B (RUA-Harness)', 'base', 19.9, 'Base'],
  ['RUA-R1 (Stage 1)', 'stage1', 70.8, 'RL (65)'],
  ['RUA-R1 (Stage 2)', 'ours', 80.0, 'RL (200)']
];
const allScores = $('#all-scores'), baseline = $('#baseline');
const means = Object.fromEntries(rows.map(([,key,mean]) => [key,mean]));
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(1);
const isClosed = key => key === 'astra' || key === 'pyr';

// The ranking is also the selector. Keep the detailed table in paper order.
const baselines = [];
for (const [name,key,mean] of rows.slice().sort((a,b) => b[2]-a[2])) {
  const ours = key === 'ours';
  const entry = document.createElement(ours ? 'div' : 'label');
  entry.className = ours ? 'rank ours' : 'rank';
  const status = isClosed(key) ? '<small title="Closed weights">Closed</small>' : '';
  entry.innerHTML = (ours ? '<i aria-hidden="true"></i>' :
    '<input type="radio" name="baseline" value="' + key + '">') +
    '<span>' + (ours ? 'RUA-R1' : name.replace(' (27B)', '')) + status + '</span>' +
    '<span class="rank-track" aria-hidden="true"><i style="width:' + mean + '%"></i></span>' +
    '<b>' + mean.toFixed(1) + '%</b>';
  baseline.append(entry);
  if (!ours) {
    const radio = entry.querySelector('input');
    radio.checked = key === 'base';
    baselines.push(radio);
  }
}

// The table and bar chart share the same data. Sorting only moves rows and always puts missing scores last.
const tableScroll = $('.table-scroll');
const tableBody = tableScroll.querySelector('tbody');
const tableHead = tableScroll.querySelector('thead').insertRow();
tableHead.innerHTML = '<th scope="col">Model</th>';
const columns = ['Average', ...Object.values(names)];
const modelRows = rows.map(([name, key, mean, postTrain]) => {
  const row = tableBody.insertRow();
  row.dataset.model = key;
  const marker = isClosed(key) ? '<sup>†</sup>' : '';
  const model = '<span>' + (name + marker).replace(/ (\(.+\).*)$/, ' <span class="variant">$1</span>') +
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

// Keep the same zero-based scale when the baseline changes or more benchmarks are shown.
for (const chart of $$('.score-chart')) {
  for (const tick of [0,25,50,75,100]) {
    chart.insertAdjacentHTML('beforeend',
      '<span class="score-tick" aria-hidden="true" style="bottom:'+tick+'%">'+tick+'</span>');
  }
}
const scoreRows = Object.entries(names).map(([key,name],i) => {
  const link = document.createElement('a');
  link.href = 'tasks.html#rollouts-' + key;
  link.className = 'score-pair';
  link.style.setProperty('--order',i<4 ? i : i-4);
  link.innerHTML = '<span class="score-bars" aria-hidden="true">' +
    '<span class="score-bar" style="--value:' + scores.ours[i] + '%"><b>' + scores.ours[i].toFixed(1) + '</b></span>' +
    '<span class="score-bar peer-bar"><b></b></span></span>' +
    '<span class="score-name">' + icon('play') + name + '</span><span class="score-gap"></span>';
  $(i<4 ? '#scores' : '#extra-scores').append(link);
  return { link, name, bar:link.querySelector('.peer-bar'), gap:link.querySelector('.score-gap') };
});

const comparisonNote = $('#comparison-note');
const defaultNote = comparisonNote.textContent;
const protocolNotes = {
  lento: 'Lento tested only Position and Task on LIBERO-PRO. On those subsets, RUA-R1 scores 86.2% versus 76.7% (+9.5 pp). The chart shows the published scores.',
  pyr: 'On LIBERO-PRO, PyRUA-Coder reports 800 trials and RUA-R1 uses 780 valid initial states.'
};
function drawResults() {
  const key = baseline.querySelector(':checked').value;
  const peer = rows.find(row => row[1] === key)[0];
  const gap = means.ours - means[key];
  $('.breakdown .peer-name').textContent = peer;
  const extraKey = $('#other-scores .peer-name');
  const hasExtra = scores[key].length > 4;
  extraKey.textContent = hasExtra ? peer : peer + ' scores unavailable';
  extraKey.classList.toggle('no-report', !hasExtra);
  $('#mean-gap').textContent = Math.abs(gap).toFixed(1) + ' points ' + (gap>0 ? 'above ' : 'below ') + peer;
  comparisonNote.textContent = protocolNotes[key] || defaultNote;
  for (const {row} of modelRows) {
    const active = row.dataset.model === key;
    row.classList.toggle('selected', active);
    row.querySelector('button')?.setAttribute('aria-pressed', String(active));
  }
  scoreRows.forEach(({link,name,bar,gap},i) => {
    const a = scores.ours[i], b = scores[key][i];
    const unit = name === 'RoboPaint' ? ' pts' : ' pp';
    bar.style.setProperty('--value', (b ?? 0) + '%');
    bar.querySelector('b').textContent = b == null ? '—' : b.toFixed(1);
    const differentSubsets = name === 'LIBERO-PRO' && key === 'lento';
    gap.textContent = differentSubsets ? 'Different subsets' : b == null ? '—' : signed(a-b) + unit;
    if (name === 'LIBERO-PRO') link.setAttribute('aria-describedby', 'comparison-note');
    gap.classList.toggle('behind', b != null && b>a);
    link.classList.toggle('unreported', b == null);
    const unitName = name === 'RoboPaint' ? ' points' : '%';
    link.setAttribute('aria-label', 'Watch ' + name + ' rollouts. RUA-R1 ' + a.toFixed(1) + unitName +
      ', ' + peer + ' ' + (b == null ? 'not reported' : b.toFixed(1) + unitName));
  });
}
baseline.onchange = drawResults;
allScores.onclick = () => {
  const extra = $('#other-scores');
  extra.hidden = !extra.hidden;
  allScores.setAttribute('aria-expanded', String(!extra.hidden));
  allScores.innerHTML = (extra.hidden ? 'Show all 9 benchmarks' : 'Hide additional benchmarks') + icon('down');
  if (!extra.hidden) extra.scrollIntoView({block:'nearest'});
};
drawResults();

// Keep the five first-stage simulators first. RoboUniverse is held out.
const trainingClips = ['libero-05','robolab-04','maniskill-04','metaworld-03',
  'robopaint-02','robotwin-01','robodojo-03'].map(id => episodes.find(ep => ep.id === id));
const training = trainingClips.map(ep => ep.env);

// Follow the published curriculum. The simulator mix changes at update 66.
function setupSchedule() {
  const panel = $('.schedule');
  const range = panel.querySelector('input');
  const toggle = panel.querySelector('.round');
  const stages = $$('.schedule-stages button');
  const notes = $$('.stages article');
  const end = Number(range.max), boundary = 65;
  const sets = $$('#table-3 tbody tr').slice(-2);
  const startCount = Number(sets[0].cells[0].textContent);
  panel.style.setProperty('--split', boundary / end * 100 + '%');
  for (const [i,ep] of trainingClips.entries()) {
    const added = i>=startCount ? ' class="added"' : '';
    $('.lane-names').insertAdjacentHTML('beforeend',
      '<div'+added+'><img src="'+poster(ep)+'" alt="" loading="lazy">'+names[ep.env]+'</div>');
    $('.lanes').insertAdjacentHTML('beforeend', '<i'+added+'></i>');
  }

  let playing = false, visible = false, stage = -1, frame, last, elapsed = 0;
  const interval = 40;
  function show(step) {
    const next = step>boundary ? 1 : 0;
    if (stage!==next) {
      stage = next;
      const cells = sets[stage].cells;
      $('#sim-total').textContent = cells[0].textContent;
      $('#training-set').textContent = cells[3].textContent+' tasks';
      panel.classList.toggle('expanded',!!stage);
      stages.forEach((button,i)=>{
        button.setAttribute('aria-pressed',String(i===stage));
        notes[i].classList.toggle('current',i===stage);
      });
    }
    range.value = step;
    range.setAttribute('aria-valuetext','Update '+step+' of '+end+', stage '+(stage+1));
    $('#training-step').textContent = step;
    panel.style.setProperty('--now', step/end*100+'%');
  }
  function tick(now) {
    if (last!==undefined) elapsed += now-last;
    last = now;
    const step = Math.min(end, 1+Math.floor(elapsed/interval));
    if (step!==range.valueAsNumber) show(step);
    if (step===end) setPlaying(false);
    else frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && playing && !document.hidden && !$('dialog[open]')) {
      last = undefined;
      frame = requestAnimationFrame(tick);
    }
  }
  function setPlaying(value) {
    playing = value;
    const atEnd = range.valueAsNumber===end;
    const action = playing ? 'Pause' : atEnd ? 'Replay' : 'Play';
    toggle.title = action+' training timeline';
    toggle.setAttribute('aria-label',toggle.title);
    toggle.querySelector('use').setAttribute('href',playing ? '#pause' : atEnd ? '#restart' : '#play');
    sync();
  }
  function seek(step) {
    elapsed = (step-1)*interval;
    show(step);
    setPlaying(false);
  }
  range.oninput = ()=>seek(range.valueAsNumber);
  // Wait for a horizontal drag or tap. Vertical swipes stay with the page.
  const lanes = panel.querySelector('.lanes');
  lanes.onpointerdown = start=>{
    if (!start.isPrimary || start.button!==0) return;
    const {left,width} = lanes.getBoundingClientRect();
    const move = event=>seek(Math.max(1,Math.min(end,Math.round((event.clientX-left)/width*end))));
    lanes.setPointerCapture(start.pointerId);
    lanes.onpointermove = event=>{
      if (Math.abs(event.clientX-start.clientX)>Math.abs(event.clientY-start.clientY)) move(event);
    };
    lanes.onpointerup = move;
    lanes.onlostpointercapture = ()=>{ lanes.onpointermove = lanes.onpointerup = null; };
  };
  stages.forEach((button,i)=>button.onclick = ()=>seek(i ? end : boundary));
  toggle.onclick = ()=>{
    if (range.valueAsNumber===end) seek(1);
    setPlaying(!playing);
  };
  new IntersectionObserver(([entry])=>{
    visible = entry.intersectionRatio>=.4;
    sync();
  },{threshold:.4}).observe(panel);
  cycleChecks.push(sync);
  seek(calm ? end : 1);
  if (!calm) setPlaying(true);
}
setupSchedule();

// Read the four trained runs directly from the results table so the chart and table stay in sync.
const runs = $$('#table-4 tbody tr').slice(1);
const runColumn = index => runs.map(row => Number(row.cells[index].textContent.replace('−', '-')));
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
const curve = $('#curve');
const original = runColumn(3), shifted = runColumn(4), gaps = runColumn(5);
// The y-axis spans -8 to +4 percentage points. Zero means the two scores match.
const chartY = gap => (4 - gap) / 12;
for (const tick of [-8, -6, -4, -2, 0, 2]) {
  const label = document.createElement('span');
  label.textContent = signed(tick).replace('.0', '');
  label.style.top = chartY(tick) * 100 + '%';
  curve.append(label);
}
const marks = configs.map(({sims},i) => {
  const n = sims.length;
  const b = document.createElement('button');
  b.innerHTML = '<i></i><span>' + n + '</span>';
  b.style.left = (n-1)/.06 + '%';
  b.onclick = () => { selectConfig(i); scaleCycle.pause(); };
  b.onpointerenter = e => { if (e.pointerType === 'mouse') selectConfig(i); };
  b.onkeydown = e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.stopPropagation();
    e.preventDefault();
    const next=wrap(i+(e.key==='ArrowRight'?1:-1),configs.length);
    marks[next].click();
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
  marks.forEach((b,k) => b.setAttribute('aria-pressed',String(k===i)));
  const value = signed(gaps[i]);
  const score = $('#scale-score');
  if (score.textContent !== value && !reduced) score.animate([{opacity:.25, translate:'0 6px'},{opacity:1, translate:'0 0'}],{duration:280});
  score.textContent = value;
  $('#scale-training').textContent = n + (n===1 ? ' simulator' : ' simulators') + ' · ' + updates + ' updates';
  $('#scale-delta').textContent = original[i].toFixed(1) + '% → ' + shifted[i].toFixed(1) + '%';
  $('#curve-rule').style.left = marks[i].style.left;
}
const gapPath = gaps.map((gap,i) => {
  const marker = marks[i].firstChild;
  const n = configs[i].sims.length;
  marker.style.top = chartY(gap) * 100 + '%';
  marker.dataset.score = signed(gap);
  marks[i].setAttribute('aria-label', n + (n === 1 ? ' simulator, ' : ' simulators, ') + signed(gap) + ' percentage points');
  return (n-1)*100 + ',' + chartY(gap)*240;
});
// Only the first two runs have the same update budget.
$('#trend').setAttribute('d', 'M' + gapPath.slice(0, 2).join(' L'));
$('#longer-runs').setAttribute('d', 'M' + gapPath.slice(1).join(' L'));
selectConfig(calm ? 3 : 0);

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

// Only the photos advance. A task and its measured result stay together.
const trialSteps = $$('.trial-steps button');
const trialPhotos = $$('.trial-results .expand');
function showTrialStep(step) {
  trialSteps.forEach((b, i) => b.setAttribute('aria-pressed', String(i === step)));
  for (const photo of trialPhotos) {
    const task = photo.closest('figure').querySelector('h3').textContent;
    photo.setAttribute('aria-label', 'Enlarge ' + task + ' · ' + trialSteps[step].textContent);
    photo.querySelectorAll('img').forEach((img, i) => img.setAttribute('aria-hidden', String(i !== step)));
  }
}
showTrialStep(calm ? 2 : 0);

// Only the main diagrams rotate. Supporting figures open beside the corresponding finding.
const figures = {
  roadmap: [2, 'Training choices', 'Effects of the interface, simulator diversity and inference budget',
    'With Qwen3.8-27B, switching from the bare interface to RUA-Harness raises mean success from 4.1% to 19.9%. Online RL brings it to 80.0%. The right panel tracks token use on LIBERO-PRO.'],
  method: [3, 'Architecture', 'Perception, action and policy updates',
    'RUA-Harness connects perception and action. DAGPO learns from task outcomes, and RUA-Infra balances rollouts across simulators.'],
  optimization: [15, 'Training dynamics', 'Learning from differences in reward',
    'The model learns by comparing attempts at the same task. In Stage 2, fewer than 39% of groups receive identical rewards across all attempts, down from 55.3% at the end of Stage 1.'],
  robustness: [5, 'Robustness', 'LIBERO-PRO success by type of change',
    'On LIBERO-PRO, RUA-R1 succeeds on 84.9% of trials with new task goals and 93.5% with rephrased instructions.'],
  efficiency: [8, 'Efficiency', 'Generated tokens per episode on LIBERO-PRO',
    'On LIBERO-PRO, RUA-R1 generates 10,100 tokens per episode on average, 78.5% fewer than PEAR-27B.'],
  reasoning: [9, 'Reasoning', 'General capabilities after robot training',
    'Across seven general benchmarks, mean accuracy stays nearly unchanged after robot training, moving from 81.82% to 81.96%.']
};
// Reserve the height of the tallest diagram so the page stays still as slides change.
const figureSizes = {
  roadmap:[2150,944], method:[3136,1674], optimization:[2150,849],
  robustness:[2150,1167], efficiency:[2150,785], reasoning:[2150,855]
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

// Seven animated inputs converge on one policy before transfer to the unseen simulator.
training.forEach((_, i) => {
  const y = 15 + i * 30;
  $('.paths svg').insertAdjacentHTML('beforeend',
    `<g style="--order:${i}"><path pathLength="1" d="M5 ${y} C47 ${y} 40 105 80 105"/>
      <circle cx="5" cy="${y}" r="4"/></g>`);
});

for (const panel of $$('.figure-set')) {
  const method = panel.id === 'method-figures';
  const cycle = autoCycle(panel, panel.querySelector('.figure-deck'), method ? 'method diagrams' : 'result charts',
    method ? 9000 : 7500, Array.from(panel.querySelectorAll('.figure-tabs button')));
  panel.querySelector('.figure-tabs').addEventListener('click', event => {
    if (event.isTrusted) cycle.pause();
  });
}
const trialCycle = autoCycle($('#figure-11'), $('.trial-results'), 'task photos', 2800, trialSteps, showTrialStep);
trialSteps.forEach((button, i) => {
  button.onclick = () => {
    showTrialStep(i);
    trialCycle.pause();
  };
});
const scaleCycle = autoCycle($('#scaling'), $('.scale-layout'), 'training runs', 4000, marks, selectConfig);
const modelCycle = autoCycle($('#comparison'), $('#scores'), 'autoplay for baseline comparisons', 9000, baselines, next => {
  baselines[next].checked = true;
  drawResults();
});
// Preserve a manual comparison until the reader restarts autoplay.
baseline.addEventListener('click', e => {
  if (e.target.matches('input')) modelCycle.pause();
});
function chooseBaseline(key) {
  const radio = baselines.find(option => option.value === key);
  radio.click();
  radio.focus({preventScroll:true});
  $('#comparison').scrollIntoView({block:'start'});
}

// Start each guide when its image is visible and ready. Keep the source image intact.
if (!calm) {
  const guides = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (entry.intersectionRatio<.35) continue;
      const target = entry.target;
      guides.unobserve(target);
      const image = target.querySelector('img');
      function play() {
        if (target.classList.contains('inline-plot')) {
          revealPlots(target,plotRegions[target.parentElement.dataset.study]);
        } else if (target.id==='figure-10') target.querySelector('.policy-flow').classList.add('traced');
        else target.classList.add('traced');
      }
      if (image.complete && image.naturalWidth) play();
      else image.addEventListener('load',play,{once:true});
    }
  },{threshold:.35});
  for (const el of $$('.overview-map, .inline-plot, #figure-10')) guides.observe(el);
}

function observeSections() {
  onArrival($$(`
    .film-feature, #showcase, .label, .chapter h2, .chapter .intro, .overview-lead .project-stats a,
    .transfer, .finding-row, .analysis-grid figure, .real-examples figure, .bar-list,
    .trials-heading, .overview-lead .project-stats b,
    #figure-1, .pillars article, .figure-set h3, .figure-tabs, .curriculum h3,
    .stages article, .sim-mix a, .result-layout, .results-table, .table-scroll,
    .trial-results figure, .sim-mix, .scale-layout,
    .transfer-tests, .recovery, .cite-tools
  `), target => {
    if (target.matches('.project-stats b')) countUp(target);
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
