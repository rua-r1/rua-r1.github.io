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

function revealVideoControlsOnInteraction(video) {
  video.controls = false;
  video.tabIndex = 0;
  const showControls = () => { video.controls = true; };
  for (const event of ['pointerenter', 'pointerdown', 'focus']) video.addEventListener(event, showControls, {once: true});
}

for (const clip of $$('.trial-clip')) {
  const video = clip.querySelector('video');
  const button = clip.querySelector('.trial-controls');
  const outcome = clip.querySelector('.trial-outcome');
  // These nine trial recordings are encoded at 4× speed.
  video.defaultPlaybackRate = video.playbackRate = 2;
  video.controls = false;
  button.hidden = false;

  button.addEventListener('click', () => {
    video.controls = true;
    button.hidden = true;
    outcome.hidden = true;
    video.focus({preventScroll: true});
    if (video.paused && !video.ended) video.play().catch(() => {});
  });
  function showInlineOutcome() {
    if (!video.ended || document.fullscreenElement === video || video.webkitDisplayingFullscreen) return;
    const hadFocus = document.activeElement === video;
    video.controls = false;
    button.hidden = false;
    outcome.hidden = false;
    if (hadFocus) button.focus({preventScroll: true});
  }
  video.addEventListener('ended', showInlineOutcome);
  video.addEventListener('fullscreenchange', showInlineOutcome);
  video.addEventListener('webkitendfullscreen', showInlineOutcome);
  video.addEventListener('play', () => { outcome.hidden = true; });
}

// Start each group of recordings together and resume only the ones that were playing.
if (!reduced && !navigator.connection?.saveData) {
  for (const group of $$('.transfer-clips, .trial-row')) {
    const clips = Array.from(group.querySelectorAll('video'));
    let resume = clips;
    let inView = false, active = false;
    const syncGroup = () => {
      const fullscreen = group.contains(document.fullscreenElement) || clips.some(clip => clip.webkitDisplayingFullscreen);
      const play = (inView || fullscreen) && !document.hidden && !$('dialog[open]');
      if (play === active) return;
      active = play;
      if (play) {
        for (const clip of resume) clip.play().catch(() => {});
      } else {
        resume = clips.filter(clip => !clip.paused && !clip.ended);
        for (const clip of clips) clip.pause();
      }
    };
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncGroup();
    }, { rootMargin: '-64px 0px 0px' }).observe(group);
    document.addEventListener('fullscreenchange', syncGroup);
    cycleChecks.push(syncGroup);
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

function setupScoreTable() {
  const results = $('#model-results');
  const table = results?.querySelector('table');
  if (!table) return;
  const tableScroll = results.querySelector('.table-scroll');
  const tableHead = table.tHead.rows[0];
  const tableBody = table.tBodies[0];
  const headers = Array.from(tableHead.cells).slice(2);
  const modelRows = Array.from(tableBody.rows, row => ({
    row,
    scores: headers.map(header => parseFloat(row.cells[header.cellIndex].textContent))
  }));
  headers.forEach((heading, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Sort by ' + heading.textContent;
    button.append(...heading.childNodes);
    heading.append(button);
    button.onclick = () => {
      const current = heading.getAttribute('aria-sort');
      const order = current === 'descending' ? 'ascending' : current === 'ascending' ? null : 'descending';
      tableHead.querySelector('[aria-sort]')?.removeAttribute('aria-sort');
      for (const header of headers) header.firstElementChild.title = 'Sort by ' + header.textContent;
      const sorted = modelRows.slice();
      if (order) {
        heading.setAttribute('aria-sort', order);
        button.title = order === 'descending' ? 'Sort lowest first' : 'Restore original order';
        const direction = order === 'descending' ? -1 : 1;
        sorted.sort((a, b) => direction * (a.scores[index] - b.scores[index]));
      }
      const positions = sorted.map(({row}) => row.getBoundingClientRect().top);
      tableBody.replaceChildren(...sorted.map(({row}) => row));
      if (!reduced) sorted.forEach(({row}, i) => {
        const shift = positions[i] - row.getBoundingClientRect().top;
        if (shift) row.animate([{transform: 'translateY(' + shift + 'px)'}, {transform: 'none'}],
          {duration: 410, easing: 'cubic-bezier(.22,.73,.22,1)'});
      });
    };
  });

  // Keep model names visible on small screens. Use measured column widths for swipes and arrow controls.
  const columnControls = results.querySelector('.column-controls');
  const [backColumn, nextColumn] = columnControls.querySelectorAll('button');
  function syncColumns() {
    const max = tableScroll.scrollWidth - tableScroll.clientWidth;
    columnControls.hidden = max < 2;
    backColumn.disabled = tableScroll.scrollLeft < 2;
    nextColumn.disabled = tableScroll.scrollLeft > max - 2;
  }
  function shiftColumns(direction) {
    const width = headers[0].getBoundingClientRect().width;
    const visible = tableScroll.clientWidth - tableHead.cells[0].offsetWidth;
    tableScroll.scrollBy({left: direction * width * Math.max(1, Math.round(visible / width)), behavior: reduced ? 'instant' : 'smooth'});
  }
  backColumn.onclick = () => shiftColumns(-1);
  nextColumn.onclick = () => shiftColumns(1);
  tableScroll.onscroll = syncColumns;
  new ResizeObserver(syncColumns).observe(tableScroll);
  results.querySelector('.table-tools').hidden = false;
  syncColumns();
}
setupScoreTable();

function setupSimulatorScaling() {
  const curve = $('#curve');
  const rows = $$('#table-4 tr[data-simulators]');
  const yPosition = gap => (2 - gap) / 12;
  // Figure 5(a) spaces the four configurations equally. Its five-simulator point is the 104-update run.
  const runs = rows.map((row, index) => {
    const gap = row.cells[5].textContent;
    return {
      simulators: row.dataset.simulators.split(' '), note: row.dataset.note,
      updates: row.cells[1].textContent, original: row.cells[3].textContent,
      modified: row.cells[4].textContent, gap,
      x: 0.09 + 0.82 * index / (rows.length - 1), y: yPosition(Number(gap.replace('−', '-')))
    };
  });
  const clipIds = ['libero-05', 'robolab-04', 'maniskill-04', 'metaworld-03', 'robopaint-02', 'robotwin-01', 'robodojo-03'];
  const thumbnails = clipIds.map((id, index) => {
    const episode = episodes.find(ep => ep.id === id);
    const gallery = episodes.filter(ep => ep.env === episode.env);
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Watch ' + names[episode.env] + ' rollouts';
    button.setAttribute('aria-haspopup', 'dialog');
    button.style.setProperty('--delay', index * 48 + 'ms');
    button.innerHTML = '<img src="' + poster(episode) + '" alt="" loading="lazy"><span>' + names[episode.env] + '</span>';
    button.onclick = () => openViewer(gallery, gallery.indexOf(episode), 'clips', button);
    $('.sim-mix').append(button);
    return {button, env: episode.env};
  });

  for (const tick of [2, 0, -2, -4, -6, -8, -10]) {
    const label = document.createElement('span');
    label.textContent = String(tick).replace('-', '−');
    label.style.top = yPosition(tick) * 100 + '%';
    curve.append(label);
  }
  $('#trend').setAttribute('d', 'M' + runs.map(run => run.x * 600 + ',' + run.y * 240).join(' L'));
  const marks = runs.map((run, index) => {
    const count = run.simulators.length;
    const button = document.createElement('button');
    button.type = 'button';
    button.style.left = run.x * 100 + '%';
    button.setAttribute('aria-label', count + (count === 1 ? ' simulator, ' : ' simulators, ') + run.gap + ' percentage points');
    const dot = document.createElement('i');
    dot.style.top = run.y * 100 + '%';
    dot.dataset.score = run.gap;
    const label = document.createElement('span');
    label.textContent = count + '-Sim';
    button.append(dot, label);
    button.onclick = () => selectRun(index);
    button.onpointerenter = event => { if (event.pointerType === 'mouse') selectRun(index); };
    button.onkeydown = event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.stopPropagation();
      const next = wrap(index + (event.key === 'ArrowRight' ? 1 : -1), runs.length);
      marks[next].click();
      marks[next].focus();
    };
    curve.append(button);
    return button;
  });

  function selectRun(index) {
    const run = runs[index];
    const count = run.simulators.length;
    for (const {button, env} of thumbnails) {
      const active = run.simulators.includes(env);
      button.classList.toggle('used', active);
      button.setAttribute('aria-label', button.title + (active ? ', used in this run' : ', held out of this run'));
    }
    marks.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const score = $('#scale-score');
    if (score.textContent !== run.gap && !reduced) {
      score.animate([{opacity: .25, translate: '0 6px'}, {opacity: 1, translate: '0 0'}], {duration: 280});
    }
    score.textContent = run.gap;
    $('#scale-training').textContent = count + (count === 1 ? ' simulator' : ' simulators') + ' · ' + run.updates + ' updates';
    $('#scale-id').textContent = run.original + '%';
    $('#scale-ood').textContent = run.modified + '%';
    $('#scale-context').textContent = run.note;
  }
  selectRun(calm ? runs.length - 1 : 0);
  if (!calm) {
    const cycle = autoCycle($('#scaling'), $('.scale-layout'), 'training runs', 4000, marks, selectRun);
    curve.addEventListener('click', () => cycle.pause());
  }
}
setupSimulatorScaling();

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

function setupStopwatches() {
  const chart = $('#task-stopwatches');
  const replay = $('.watch-replay');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const watches = Array.from(chart.children, row => ({
    row, seconds: Number(row.style.getPropertyValue('--seconds')),
  }));
  const videos = Array.from(chart.querySelectorAll('video'));
  const lastFinish = Math.max(...watches.map(watch => watch.seconds));
  const playbackRate = 30;
  let elapsed = 0, lastFrame = null, frame = 0, inView = false, visible = false;
  let pending = preference.matches ? [] : videos.slice();

  function draw() {
    const counting = !preference.matches && elapsed < lastFinish;
    chart.classList.toggle('is-counting', counting);
    chart.style.setProperty('--watch-elapsed', counting ? elapsed : lastFinish);
    for (const {row, seconds} of watches) {
      row.classList.toggle('finished', elapsed >= seconds);
    }
  }

  function advance(now) {
    if (lastFrame !== null) elapsed = Math.min(lastFinish, elapsed + (now - lastFrame) * playbackRate / 1000);
    lastFrame = now;
    draw();
    frame = elapsed < lastFinish ? requestAnimationFrame(advance) : 0;
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = null;
    pending = videos.filter(video => pending.includes(video) || (!video.paused && !video.ended));
    for (const video of videos) video.pause();
  }

  function play(clips) {
    for (const video of clips) {
      if (!video.error) video.play().catch(() => { video.controls = true; });
    }
    if (!preference.matches && elapsed < lastFinish && !frame) frame = requestAnimationFrame(advance);
  }

  function startWhenReady() {
    if (!visible || !pending.length || pending.some(video => !video.error && video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) return;
    play(pending);
    pending = [];
  }
  for (const video of videos) {
    revealVideoControlsOnInteraction(video);
    video.addEventListener('loadeddata', startWhenReady);
    video.addEventListener('error', startWhenReady);
    video.addEventListener('playing', () => {
      replay.querySelector('span').textContent = 'Replay all at ' + playbackRate + '×';
      replay.querySelector('use').setAttribute('href', '#restart');
    }, {once: true});
  }
  function sync() {
    const fullscreen = chart.contains(document.fullscreenElement) || videos.some(video => video.webkitDisplayingFullscreen);
    const show = (inView || fullscreen) && !document.hidden && !$('dialog[open]');
    if (visible === show) return;
    visible = show;
    if (!visible) { pause(); return; }
    for (const video of videos) video.preload = 'auto';
    startWhenReady();
  }

  replay.hidden = false;
  replay.onclick = () => {
    elapsed = 0;
    lastFrame = null;
    pending = [];
    for (const video of videos) video.currentTime = 0;
    draw();
    play(videos);
  };
  preference.addEventListener('change', () => {
    pause();
    pending = preference.matches ? [] : videos.filter(video => !video.ended);
    draw();
    startWhenReady();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.5;
    sync();
  }, {rootMargin: '-64px 0px 0px', threshold: 0.5}).observe(chart);
  document.addEventListener('fullscreenchange', sync);
  cycleChecks.push(sync);
  draw();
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
    .film-feature, .label, .chapter h2, .chapter .intro,
    .analysis-grid figure, .bar-list,
    .trials-heading,
    #figure-1, .pillars > article, #model-results,
    .trial-results figure,
    .transfer-clips, .grasp-task, .cite-tools
  `));
}
if (intro.open) intro.addEventListener('close', observeSections, {once: true});
else observeSections();
