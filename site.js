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

// Gripper keyframes in the 30 fps RoboTwin clips: [frame, center X, center Y, width] in source pixels.
// Adjacent keyframes at camera cuts switch the crop immediately.
const graspTracks = {
  'pill-base': [
    [0, 900, 1020, 720], [20, 900, 1020, 720], [40, 950, 880, 720], [55, 1040, 730, 720],
    [82, 1210, 625, 720], [92, 1250, 640, 720], [120, 1270, 780, 720], [140, 1270, 800, 720],
    [166, 1260, 1010, 720], [211, 1260, 1010, 720], [242, 1250, 800, 720], [253, 1210, 770, 720],
    [276, 950, 810, 720], [290, 910, 840, 720], [314, 920, 1000, 720], [358, 920, 1000, 720],
    [359, 960, 530, 960], [375, 960, 530, 960], [409, 960, 900, 960], [465, 960, 900, 960],
    [482, 960, 760, 960], [507, 960, 490, 960]
  ],
  'pill-r1': [
    [0, 900, 1020, 720], [80, 900, 1020, 720], [94, 940, 910, 720], [111, 1110, 760, 720],
    [126, 1140, 780, 720], [152, 1160, 890, 720], [170, 1160, 1050, 720], [211, 1160, 1050, 720],
    [242, 1140, 820, 720], [252, 1120, 810, 720], [274, 830, 850, 720], [307, 810, 940, 720],
    [324, 810, 1010, 720], [358, 810, 1010, 720],
    [359, 780, 510, 1056], [374, 780, 510, 1056], [415, 770, 1000, 1056], [465, 770, 1000, 1056],
    [482, 770, 870, 1056], [506, 770, 450, 1056]
  ],
  'dual-base': [
    [0, 1470, 980, 696], [12, 1470, 980, 696], [24, 1430, 900, 696], [32, 1340, 890, 696],
    [39, 1330, 890, 696],
    [40, 820, 680, 1056], [47, 820, 680, 1056], [64, 990, 990, 1056], [84, 990, 990, 1056],
    [104, 1000, 570, 1056], [119, 1000, 570, 1056],
    [120, 790, 810, 672], [128, 740, 750, 672], [140, 690, 680, 672], [159, 660, 730, 672],
    [160, 1130, 640, 1056], [168, 1130, 640, 1056], [184, 940, 970, 1056], [198, 940, 970, 1056],
    [221, 950, 630, 1056],
    [222, 580, 710, 672], [241, 580, 710, 672], [266, 580, 560, 672]
  ],
  'dual-r1': [
    [0, 1470, 980, 696], [12, 1470, 980, 696], [26, 1380, 930, 696], [39, 1310, 1040, 696],
    [40, 850, 860, 1104], [49, 850, 860, 1104], [64, 970, 1060, 1104], [85, 970, 1060, 1104],
    [94, 930, 890, 1104], [107, 870, 440, 1104], [119, 870, 440, 1104],
    [120, 790, 810, 672], [138, 690, 740, 672], [159, 650, 890, 672],
    [160, 1040, 890, 1104], [168, 1040, 890, 1104], [185, 1010, 1040, 1104], [203, 1010, 1040, 1104],
    [221, 960, 620, 1104],
    [222, 620, 740, 672], [249, 620, 650, 672]
  ]
};

for (const video of $$('.grasp-overview video')) {
  const track = graspTracks[video.dataset.grasp];
  const overview = video.parentElement;
  const canvas = video.closest('figure').querySelector('.grasp-detail canvas');
  const ctx = canvas.getContext('2d');
  let lastFrame = -1;

  function drawDetail(mediaTime) {
    if (video.readyState < 2) return;
    const frame = mediaTime === undefined ? Math.floor(video.currentTime * 30) : Math.round(mediaTime * 30);
    if (frame === lastFrame) return;
    lastFrame = frame;

    let i = 0;
    while (i + 1 < track.length && track[i + 1][0] <= frame) i++;
    const [start, cx, cy, w] = track[i];
    const [end, nextX, nextY] = track[i + 1] ?? track[i];
    const t = end === start ? 0 : (frame - start) / (end - start);
    const h = w * canvas.height / canvas.width;
    const x = Math.round(cx + (nextX - cx) * t - w / 2);
    const y = Math.round(cy + (nextY - cy) * t - h / 2);

    // The magnifier and both leaders use the exact rectangle drawn from this video frame.
    ctx.drawImage(video, x, y, w, h, 0, 0, canvas.width, canvas.height);
    overview.style.setProperty('--crop-x', x);
    overview.style.setProperty('--crop-y', y);
    overview.style.setProperty('--crop-w', w);
    overview.style.setProperty('--crop-h', h);
  }
  function nextFrame(now, metadata) {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(nextFrame);
    else requestAnimationFrame(nextFrame);
    drawDetail(metadata?.mediaTime);
  }
  // A loop or seek can deliver its first frame before the decoder is ready to draw.
  video.addEventListener('seeked', () => drawDetail());
  nextFrame();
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

const tableScroll = $('.table-scroll');
const tableBody = tableScroll.querySelector('tbody');
const tableHead = tableScroll.querySelector('thead').insertRow();
tableHead.innerHTML = '<th scope="col">Model</th>';
const columns = ['Avg.', ...Object.values(names)];
const modelRows = Object.entries(models).map(([key, {name, postTrain, scores, stars = []}]) => {
  const row = tableBody.insertRow();
  row.dataset.model = key;
  const marker = key === 'astra' ? '<sup>†</sup>' : '';
  // Keep parameter counts with the model name. Only interface and stage labels wrap separately.
  const label = (name + marker).replace(/ (\([A-Za-z][^)]*\))$/, ' <span class="variant">$1</span>');
  row.innerHTML = '<th scope="row">' + label + (postTrain ? '<small>' + postTrain + '</small>' : '') + '</th>';
  const avg = Number((scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1));
  const values = [avg, ...scores];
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

// Keep the five first-stage simulators first. RoboUniverse is held out.
const trainingClips = ['libero-05','robolab-04','maniskill-04','metaworld-03',
  'robopaint-02','robotwin-01','robodojo-03'].map(id => episodes.find(ep => ep.id === id));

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

function setupStopwatches() {
  const chart = $('#task-stopwatches');
  const replay = $('.watch-replay');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const watches = Array.from(chart.children, row => ({
    row, counter: row.querySelector('.watch-count'), seconds: Number(row.style.getPropertyValue('--seconds')),
  }));
  const lastFinish = Math.max(...watches.map(watch => watch.seconds));
  const playbackRate = 50;
  let elapsed = 0, lastFrame = null, frame = 0, inView = false;

  function draw() {
    const counting = elapsed < lastFinish;
    chart.classList.toggle('is-counting', counting);
    chart.style.setProperty('--watch-elapsed', elapsed);
    for (const {row, counter, seconds} of watches) {
      counter.textContent = Math.min(elapsed, seconds).toFixed(1);
      row.classList.toggle('finished', elapsed >= seconds);
    }
  }

  function advance(now) {
    if (lastFrame !== null) elapsed = Math.min(lastFinish, elapsed + (now - lastFrame) * playbackRate / 1000);
    lastFrame = now;
    draw();
    frame = elapsed < lastFinish ? requestAnimationFrame(advance) : 0;
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastFrame = null;
    replay.hidden = preference.matches;
    if (preference.matches) elapsed = lastFinish;
    draw();
    if (elapsed < lastFinish && inView && !document.hidden && !$('dialog[open]')) {
      frame = requestAnimationFrame(advance);
    }
  }

  replay.onclick = () => { elapsed = 0; sync(); };
  preference.addEventListener('change', () => { elapsed = 0; sync(); });
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .6;
    sync();
  }, {rootMargin: '-64px 0px 0px', threshold: .6}).observe(chart);
  cycleChecks.push(sync);
  sync();
}
setupStopwatches();

// Restore bookmarked tables and figures once their controls are ready.
followSection();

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
    .film-feature, #showcase, .label, .chapter h2, .chapter .intro,
    .analysis-grid figure, .bar-list,
    .trials-heading,
    #figure-1, .pillars > article, #curriculum-title,
    .stages article, .results-table, .table-scroll,
    .trial-results figure,
    .transfer-clips, .grasp-task, .cite-tools
  `), target => {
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
