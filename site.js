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
  if (event.key === 'Escape') toggleNav(false);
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

// Keep the poster clear until the first play. Native controls work without JS.
const filmStart = $('#film-start');
film.controls = false;
filmStart.hidden = false;
filmStart.onclick = () => {
  filmStart.hidden = true;
  film.controls = true;
  film.focus({preventScroll:true});
  film.play().catch(() => {
    film.controls = false;
    filmStart.hidden = false;
  });
};

// Give the project film priority over background previews.
cycleChecks.push(() => {
  if (document.hidden || $('dialog[open]')) film.pause();
});
film.onplay = film.onpause = updateMotion;
intro.addEventListener('close', updateMotion);
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) film.pause();
}, {rootMargin: '-65px 0px 0px'}).observe(film);

// Play the two RoboUniverse examples together while they are visible.
if (!reduced && !navigator.connection?.saveData) {
  for (const pair of $$('.transfer-clips')) {
    const clips = pair.querySelectorAll('video');
    let inView = false;
    const syncPair = () => {
      const play = inView && !document.hidden && !$('dialog[open]');
      for (const clip of clips) {
        if (play) clip.play().catch(() => {});
        else clip.pause();
      }
    };
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPair();
    }, { rootMargin: '-64px 0px 0px' }).observe(pair);
    cycleChecks.push(syncPair);
  }
}

// Table 2. The nine scores follow the benchmark order in names. Stars mark our evaluations.
const models = {
  astra:  {name: 'GPT-6 Astra', scores: [94.0, 92.9, 77.9, 78.0, 39.5, 92.0, 80.5, 54.3, 63.0]},
  lento:  {name: 'Lento 1.0 (27B)', postTrain: 'SFT (6.6k)',
    scores: [85.4, 81.3, 63.3, 64.0, 9.5, 36.4, 33.2, 9.2, 9.5], stars: [5,6,7,8,9]},
  fast:   {name: 'Fast-RUA (27B)', postTrain: 'SFT (2.8k) + RL (30)',
    scores: [88.0, 83.2, 50.8, 44.6, 16.3, 30.4, 20.5, 14.8, 7.5], stars: [1,2,4,5,6,7,8,9]},
  bare:   {name: 'Qwen3.8 (27B) (Bare-EEF)', postTrain: 'Base',
    scores: [1.6, 0.6, 5.4, 8.8, 0.1, 8.2, 0.0, 3.1, 4.5], stars: [2,4,6,7,8,9]},
  pear:   {name: 'PEAR (27B)', postTrain: 'RL (340)',
    scores: [74.4, 67.6, 37.3, 12.9, 5.5, 17.6, 11.8, 5.1, 8.0], stars: [2,4,6,7,8,9]},
  base:   {name: 'Qwen3.8 (27B) (RUA-Harness)', postTrain: 'Base',
    scores: [13.0, 15.0, 25.4, 26.1, 3.0, 18.2, 40.0, 25.7, 10.5]},
  stage1: {name: 'RUA-R1 (Stage 1)', postTrain: 'RL (65)',
    scores: [78.5, 73.2, 65.0, 47.0, 12.2, 68.2, 63.6, 37.9, 24.0]},
  ours:   {name: 'RUA-R1 (Stage 2)', postTrain: 'RL (200)',
    scores: [89.0, 83.8, 66.7, 60.2, 13.7, 69.6, 64.5, 42.0, 26.5]}
};
const baseline = $('#baseline');
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(1);

// The paper compares the published one-decimal averages, including ArkPaint.
for (const [key, model] of Object.entries(models)) {
  model.avg = Number((model.scores.reduce((a,b) => a + b, 0) / model.scores.length).toFixed(1));
  if (key !== 'ours') baseline.add(new Option(model.name, key));
}
baseline.value = 'base';

const tableScroll = $('.table-scroll');
const tableBody = tableScroll.querySelector('tbody');
const tableHead = tableScroll.querySelector('thead').insertRow();
tableHead.innerHTML = '<th scope="col">Model</th>';
const columns = ['Avg.', ...Object.values(names)];
const modelRows = Object.entries(models).map(([key, {name, postTrain, scores, avg, stars = []}]) => {
  const row = tableBody.insertRow();
  row.dataset.model = key;
  const marker = key === 'astra' ? '<sup>†</sup>' : '';
  // Keep parameter counts with the model name. Only interface and stage labels wrap separately.
  const model = '<span>' + (name + marker).replace(/ (\([A-Za-z][^)]*\))$/, ' <span class="variant">$1</span>') +
    (postTrain ? '<small>' + postTrain + '</small>' : '') + '</span>';
  const label = key === 'ours' ? '<span class="our-model"><i class="point"></i>' + model + '</span>' :
    '<button type="button" aria-haspopup="dialog" aria-controls="comparison" aria-label="Compare RUA-R1 with ' + name + '">' + model + '</button>';
  const values = [avg, ...scores];
  row.innerHTML = '<th scope="row">' + label + '</th>';
  if (key !== 'ours') row.querySelector('button').onclick = event => {
    baseline.value = key;
    drawResults();
    revealTarget('#comparison', event.currentTarget);
  };
  values.forEach((value, i) => {
    row.insertCell().innerHTML = value.toFixed(1) + (stars.includes(i) ? '<sup>*</sup>' : '');
  });
  return {row, values};
});
columns.forEach((name, i) => {
  const th = document.createElement('th');
  th.scope = 'col';
  const heading = name === 'RoboUniverse' ? 'Robo<wbr>Universe <span>(OOD)</span>' : name;
  th.innerHTML = '<button title="Sort by ' + name + '">' + heading + '</button>';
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

// Every model has results on all nine benchmarks.
const scoreRows = Object.entries(names).map(([key, name], i) => {
  const link = document.createElement('a');
  link.href = 'tasks.html#rollouts-' + key;
  link.className = 'score-pair';
  const score = models.ours.scores[i];
  link.innerHTML = '<span class="score-name">' + icon('play') + name + '</span>' +
    '<span class="score-bars" aria-hidden="true">' +
    '<span class="score-bar" style="--value:' + score + '%"><b>' + score.toFixed(1) + '</b></span>' +
    '<span class="score-bar peer-bar"><b></b></span></span><span class="score-gap"></span>';
  $('#scores').append(link);
  return {link, key, name, bar:link.querySelector('.peer-bar'), gap:link.querySelector('.score-gap')};
});
const comparisonNote = $('#comparison-note');
const defaultNote = comparisonNote.textContent;
const protocolNotes = {
  lento: 'Lento reports LIBERO-130 and two LIBERO-PRO subsets. On those two subsets (Position and Task), RUA-R1 scored 82.1% and Lento scored 81.3% (+0.8 pp).',
  fast: 'Fast-RUA used LIBERO-PRO demonstrations during supervised fine-tuning. RUA-R1 was evaluated on LIBERO-PRO zero-shot.',
  pear: 'PEAR reports LIBERO at step 225 and RoboLab-120 and RoboDojo at step 340. We evaluated the remaining benchmarks at step 340 with its native 256k context.'
};
function drawResults() {
  const key = baseline.value;
  const peer = models[key];
  const ours = models.ours;
  $('.breakdown .peer-name').textContent = peer.name;
  $('#metric-value').innerHTML = signed(ours.avg - peer.avg) + ' <small>pts</small>';
  $('#metric-context').textContent = key === 'base'
    ? 'With the same RUA-Harness tools, online RL raised the average from ' + peer.avg.toFixed(1) + ' to ' + ours.avg.toFixed(1) + '.'
    : 'RUA-R1 averaged ' + ours.avg.toFixed(1) + ' points and ' + peer.name + ' averaged ' + peer.avg.toFixed(1) + '.';
  comparisonNote.textContent = protocolNotes[key] || defaultNote;
  scoreRows.forEach(({link, key:bench, name, bar, gap},i) => {
    const a = ours.scores[i], b = peer.scores[i];
    const painting = bench === 'robopaint';
    const unit = painting ? ' points' : '%';
    const differentSubsets = key === 'lento' && (bench === 'libero' || bench === 'liberopro');
    bar.style.setProperty('--value', b + '%');
    bar.querySelector('b').textContent = b.toFixed(1);
    gap.textContent = differentSubsets ? 'Subsets differ' : signed(a-b) + (painting ? ' pts' : ' pp');
    gap.classList.toggle('behind', !differentSubsets && b > a);
    gap.classList.toggle('different', differentSubsets);
    link.setAttribute('aria-label', 'Watch ' + name + ' rollouts. RUA-R1 ' + a.toFixed(1) + unit +
      ', ' + peer.name + ' ' + b.toFixed(1) + unit + '. ' + gap.textContent);
  });
}
baseline.onchange = drawResults;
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

// Figure 5(a) uses the 104-update checkpoint for five simulators. Table 4 also shows the other runs.
const runs = $$('#table-4 tbody tr[data-curve]');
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
// Figure 5(a) spaces the training configurations equally and shows parity at 0 pp.
const chartX = i => 0.09 + 0.82 * i / (configs.length - 1);
const chartY = gap => (2 - gap) / 12;
for (const tick of [2, 0, -2, -4, -6, -8, -10]) {
  const label = document.createElement('span');
  label.textContent = String(tick).replace('-', '−');
  label.style.top = chartY(tick) * 100 + '%';
  curve.append(label);
}
const marks = configs.map(({sims},i) => {
  const n = sims.length;
  const b = document.createElement('button');
  b.innerHTML = '<i></i><span>' + n + '-Sim</span>';
  b.style.left = chartX(i) * 100 + '%';
  b.onclick = () => selectConfig(i);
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
  $('#scale-id').textContent = original[i].toFixed(1) + '%';
  $('#scale-ood').textContent = shifted[i].toFixed(1) + '%';
  $('#scale-context').textContent = runs[i].dataset.note;
}
const gapPath = gaps.map((gap,i) => {
  const marker = marks[i].firstChild;
  const n = configs[i].sims.length;
  marker.style.top = chartY(gap) * 100 + '%';
  marker.dataset.score = signed(gap);
  marks[i].setAttribute('aria-label', n + (n === 1 ? ' simulator, ' : ' simulators, ') + signed(gap) + ' percentage points');
  return chartX(i)*600 + ',' + chartY(gap)*240;
});
$('#trend').setAttribute('d', 'M' + gapPath.join(' L'));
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
// Show a horizontal scrolling hint only when the visible table has more columns.
// Adding the hint changes the observed height, so apply it on the next frame.
const tableSizes = new ResizeObserver(entries => requestAnimationFrame(() => {
  for (const {target} of entries) {
    if (!target.clientWidth) continue;
    const wide = target.scrollWidth > target.clientWidth + 1;
    target.classList.toggle('wide', wide);
    target.tabIndex = wide ? 0 : -1;
  }
}));
for (const scroller of $$('.data-view .data-scroll')) tableSizes.observe(scroller);

// Native dialogs keep the reader's position and return focus to the link on close.
for (const view of $$('.data-view')) {
  view.querySelector('.viewer-head button').onclick = () => view.close();
  view.onclick = event => {
    if (event.target !== view) return;
    const bounds = view.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) view.close();
  };
  view.onclose = updateMotion;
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
    window.getSelection().selectAllChildren(text);
    copied = document.execCommand('copy');
    if (copied) window.getSelection().removeAllRanges();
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
for (const gallery of $$('.trial-gallery')) {
  const controls = gallery.querySelector('.trial-steps');
  const steps = Array.from(controls.querySelectorAll('button'));
  const results = gallery.querySelector('.trial-results');
  const photos = results.querySelectorAll('.expand');
  function showStep(step) {
    steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === step)));
    for (const photo of photos) {
      const task = photo.closest('figure').querySelector('h4').textContent;
      photo.setAttribute('aria-label', 'Enlarge ' + task + ' · ' + steps[step].textContent);
      photo.querySelectorAll('img').forEach((img, i) => img.setAttribute('aria-hidden', String(i !== step)));
    }
  }
  showStep(calm ? 2 : 0);
  steps.forEach((button, i) => {
    button.onclick = () => showStep(i);
  });
  if (!calm) {
    const cycle = autoCycle(gallery, results, 'task photos', 2800, steps, showStep);
    controls.addEventListener('click', () => cycle.pause());
  }
}

// Restore bookmarked tables and figures once their controls are ready.
followSection();
if (!calm) {
  const scaleCycle = autoCycle($('#scaling'), $('.scale-layout'), 'training runs', 4000, marks, selectConfig);
  curve.addEventListener('click', () => scaleCycle.pause());
}

// Trace the overview once its image is visible and ready.
if (!calm) {
  const guides = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (entry.intersectionRatio<.35) continue;
      const target = entry.target;
      guides.unobserve(target);
      const image = target.querySelector('img');
      const play = () => target.classList.add('traced');
      if (image.complete && image.naturalWidth) play();
      else image.addEventListener('load',play,{once:true});
    }
  },{threshold:.35});
  guides.observe($('.overview-map'));
}

function observeSections() {
  // In manual mode, draw the plots once without starting any autoplay.
  if (calm) {
    onArrival($$('.bar-list'));
    return;
  }
  onArrival($$(`
    .film-feature, #showcase, .label, .chapter h2, .chapter .intro, .overview-lead .project-stats a,
    .analysis-grid figure, .bar-list,
    .trials-heading, .overview-lead .project-stats b,
    #figure-1, .pillars article, .curriculum h3,
    .stages article, .sim-mix a, .results-table, .table-scroll,
    .trial-results figure, .sim-mix, .scale-layout,
    .transfer-clips, .grasp-task, .cite-tools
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
