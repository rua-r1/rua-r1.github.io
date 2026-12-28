'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// A page can ask for manual motion. Demos, charts and previews then start still and move only on request.
const calm = reduced || document.documentElement.dataset.motion === 'manual';
const cycleChecks = [];

// Both pages use the same media dialogs and keyboard controls.
document.body.insertAdjacentHTML('beforeend', `
  <dialog id="figure-viewer" aria-labelledby="figure-name" aria-describedby="figure-caption">
    <div class="viewer-head">
      <strong id="figure-name"></strong>
      <div class="zoom-tools">
        <button class="round" id="smaller" aria-label="Zoom out">−</button>
        <button class="btn" id="fit">Fit</button>
        <button class="round" id="larger" aria-label="Zoom in">+</button>
        <button class="round" id="close-figure" aria-label="Close figure" autofocus><svg><use href="#x"/></svg></button>
      </div>
    </div>
    <div class="figure-tabs" id="figure-regions" role="group" aria-label="Enlarge part of the overview" hidden>
      <button data-region="training">Training</button>
      <button data-region="method">Method</button>
      <button data-region="hardware">Hardware</button>
      <button data-region="results">Results</button>
    </div>
    <div id="figure-stage">
      <div id="paper-image" tabindex="0"><img alt="" draggable="false"></div>
      <div id="region-info" aria-live="polite" hidden>
        <div class="meta"></div>
        <h3></h3>
        <p></p>
      </div>
    </div>
    <p class="pan-hint">Swipe to explore the results</p>
    <p id="figure-caption"></p>
  </dialog>

  <dialog aria-labelledby="player-title" id="viewer">
    <div class="viewer-head">
      <div id="video-info" class="meta"></div>
      <button aria-label="Close video" class="round close" autofocus><svg><use href="#x"/></svg></button>
    </div>
    <div class="screen">
      <video id="player" controls playsinline muted loop preload="none"></video>
      <div id="paint" hidden>
        <figure><img alt="Reference painting"><figcaption>Reference</figcaption></figure>
        <figure><img alt="Final painting"><figcaption>RUA-R1</figcaption></figure>
      </div>
    </div>
    <div class="viewer-caption">
      <div class="video-modes"><button data-mode="clips">Original</button><button data-mode="annotated">Annotated</button><button data-mode="paint">Compare paintings</button></div>
      <h3 id="player-title"></h3>
      <p id="instruction"></p>
      <div class="trial-playback" hidden>
        <label>Speed
          <select id="trial-speed" class="select">
            <option value="1">1×</option>
            <option value="2">2×</option>
            <option value="4" selected>4×</option>
            <option value="8">8×</option>
          </select>
        </label>
        <label><input type="checkbox" id="trial-next" checked>Play next</label>
        <a class="text-btn" id="trial-file" target="_blank" rel="noopener">Open MP4</a>
      </div>
    </div>
    <div class="browse">
      <button class="round prev" aria-label="Previous video"><svg><use href="#left"/></svg></button>
      <span id="position"></span>
      <button class="round next" aria-label="Next video"><svg><use href="#right"/></svg></button>
    </div>
  </dialog>`);
const viewer = $('#viewer');
const wrap = (index, length) => (index + length) % length;
const pad = n => String(n).padStart(2, '0');
const file = (episode, mode = 'clips') => 'media/' + mode + '/' + episode.id + '.mp4';
const poster = ep => 'media/stills/' + ep.id + '.webp';

const names = {
  libero: 'LIBERO', liberopro: 'LIBERO-PRO', robolab: 'RoboLab-120',
  robotwin: 'RoboTwin 2.0', robodojo: 'RoboDojo', metaworld: 'Meta-World',
  maniskill: 'ManiSkill 3', robopaint: 'ArkPaint', robouniverse: 'RoboUniverse'
};
for (const ep of episodes) {
  const [env, number] = ep.id.split('-');
  ep.env = env;
  ep.number = number;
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

function arrows(root, step) {
  $(root + ' .prev').onclick = () => step(-1);
  $(root + ' .next').onclick = () => step(1);
}

function updateMotion() {
  cycleChecks.forEach(sync => sync());
}
document.addEventListener('visibilitychange', updateMotion);

const reading = $('#reading-progress');
const navLinks = $$('nav a[href^="#"]');
function showSection() {
  const total = document.documentElement.scrollHeight - innerHeight;
  reading.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollY / (total || 1))) + ')';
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

// Switch between related views in place. A direct link selects the matching view.
for (const group of $$('.view-switch')) {
  const choices = Array.from(group.querySelectorAll('button[aria-controls]'));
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
function revealTarget(hash, source) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  const panel = target.closest('.data-view > [hidden]');
  if (panel) $('button[aria-controls="' + panel.id + '"]')?.click();
  const view = target.closest('.data-view');
  if (view) {
    // Wait for the underlying page to finish laying out before returning from a bookmark.
    if (!source) {
      view.addEventListener('close', () => {
        const link = $$('a.table-link[href^="#"]').find(a => view.contains($(a.hash)));
        link?.scrollIntoView({block:'center', behavior:'instant'});
        link?.focus({preventScroll:true});
      }, {once:true});
    }
    if (!view.open) view.showModal();
    view.scrollTop = 0;
    updateMotion();
  }
  if (target.id === 'figure-15' && !figureViewer.open) openStudy(target);
}
for (const link of $$('a[href^="#"]')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.getAttribute('aria-haspopup') === 'dialog') event.preventDefault();
    revealTarget(link.hash, link);
  });
}
const followSection = () => revealTarget(location.hash);
window.addEventListener('hashchange', followSection);

// Reveal each section once and run the animation for this page.
function onArrival(nodes, animate = () => {}) {
  if (reduced) return;
  const entrance = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      entrance.unobserve(target);
      target.classList.add('entered');
      animate(target);
    }
  }, {rootMargin: '0px 0px -4% 0px'});
  for (const node of nodes) entrance.observe(node);
}

// Full-screen playback and canvas comparison
const player = $('#player');
const paint = $('#paint');
const trialSpeed = $('#trial-speed');
const trialNext = $('#trial-next');
if (reduced) {
  trialSpeed.value = '1';
  trialNext.checked = false;
}
trialSpeed.onchange = () => { player.playbackRate = Number(trialSpeed.value); };
player.onended = () => {
  if (viewer.open && mode === 'hardware' && trialNext.checked && index + 1 < queue.length) loadEpisode(index + 1);
};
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
    const real = mode === 'hardware';
    player.poster = real ? ep.poster : poster(ep);
    player.src = real ? ep.src : file(ep, mode);
    player.playbackRate = real ? Number(trialSpeed.value) : 1;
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
  const real = mode === 'hardware';
  player.loop = !real;
  player.controlsList?.toggle('noplaybackrate', real);
  $('.trial-playback').hidden = !real;
  if (real) $('#trial-file').href = ep.src;
  $('#video-info').textContent = real ? 'Real robot   /   ' + ep.robot
    : names[ep.env] + '   /   Episode ' + ep.number + '   /   ' + ep.turns + ' turns';
  $('#player-title').textContent = real ? ep.task : title(ep);
  $('#instruction').hidden = real;
  $('#instruction').textContent = real ? '' : ep.prompt;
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
  updateMotion();
};
viewer.addEventListener('keydown', event => {
  if (event.target.closest('video, select, input') || queue.length < 2) return;
  if (event.key === 'ArrowLeft') loadEpisode(index - 1);
  if (event.key === 'ArrowRight') loadEpisode(index + 1);
});

for (const b of $$('[data-episode]')) {
  b.onclick = () => {
    openViewer(episodes.filter(ep => ep.id === b.dataset.episode), 0, 'clips', b);
    if (b.dataset.start) player.currentTime = Number(b.dataset.start);
  };
}

const figureVersions = {roadmap: 'sim-nine-1', robustness: 'sim-nine-1', efficiency: 'paper-results-3', recovery: 'paper-results-3', physical: 'real-robot-success-2'};
const figureFile = key => 'assets/figures/' + key + '.png?v=' + (figureVersions[key] || 'final-1');
// Define each plot as percentages of the source image to preserve the axes, legends and data.
const plotRegions = {
  roadmap:    [[28,10,54,80,0], [83,13,16.8,50,0]],
  robustness: [[8,14,91,70,5]],
  efficiency: [[5.3,20,21.8,66.4,3], [33.4,20,21.6,66.4,3], [61,20,38.2,66.4,4]],
  reasoning:  [[5.7,17,93.5,70.6,8]],
  physical:   [[71.2,11.3,18,26,0], [71.2,62.2,18,26,0]],
  'physical-time': [[71.2,22,21.6,54,0]],
  optimization: [[6.4,25,40.6,58.5,0], [56.7,25,41.7,58.5,0]],
  recovery:   [[6.1,19.5,42.7,65.7,0], [57.9,19.5,41,65.7,2]]
};
// Animate the plot regions in the enlarged view.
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
const selectedRegion = () => regions.querySelector('[aria-pressed="true"]');
const regionNotes = {
  Training: ['From five simulators to seven', 'The first 65 updates use 5 simulators and 8 robot morphologies. At step 66, RoboTwin 2.0 and RoboDojo expand training to 7 simulators and 10 robot morphologies, covering 332 tasks and 13,890 scenes.'],
  Method: ['How the agent learns', 'RUA-Harness turns observations into 3D targets and groups actions into short sequences. DAGPO trains the policy while RUA-Infra runs the simulators asynchronously.'],
  Hardware: ['The same policy on real robots', 'The same policy performs 26 tasks on four robot configurations without fine-tuning. The examples cover ten capabilities, including playing games, using both arms together and drawing.']
};
let zoom = 1;
function setZoom(value, region) {
  zoom = Math.max(1, Math.min(6, value));
  for (const button of regions.children) button.setAttribute('aria-pressed', String(button === region));
  viewport.querySelectorAll('.plot-cover').forEach(el => el.remove());
  if (!full.naturalWidth) return;
  let x = (viewport.scrollLeft + viewport.clientWidth/2) / viewport.scrollWidth;
  let y = (viewport.scrollTop + viewport.clientHeight/2) / viewport.scrollHeight;
  viewport.style.setProperty('--caption-space', figureCaption.offsetHeight + 'px');
  const maxHeight = parseFloat(getComputedStyle(viewport).maxHeight);
  const ratio = full.naturalWidth / full.naturalHeight;
  const available = $('#figure-stage').clientWidth;
  const fitWidth = Math.min(available, maxHeight * ratio);
  const panel = region && region.dataset.region !== 'results';
  info.hidden = !panel;
  viewport.style.width = '';
  viewport.style.height = '';
  if (region) {
    // Use the same panel bounds for the inline outline and the enlarged crop.
    const outline = document.getElementById('overview-' + region.dataset.region);
    const bounds = outline.getBBox();
    const frame = outline.ownerSVGElement.viewBox.baseVal;
    const widthFraction = bounds.width / frame.width;
    const heightFraction = bounds.height / frame.height;
    let targetWidth = available;
    if (panel) {
      const [heading, note] = regionNotes[region.textContent];
      info.querySelector('.meta').textContent = region.textContent;
      info.querySelector('h3').textContent = heading;
      info.querySelector('p').textContent = note;
      if (info.offsetWidth) targetWidth *= .58;
    } else if (available < 690) {
      targetWidth *= 2.46;
    }
    const width = Math.min(targetWidth / widthFraction, maxHeight * ratio / heightFraction);
    zoom = Math.max(1, Math.min(6, width / fitWidth));
    const imageWidth = fitWidth * zoom;
    const cropWidth = Math.min(available, imageWidth * widthFraction);
    viewport.style.width = cropWidth + 'px';
    viewport.style.height = imageWidth * heightFraction / ratio + 'px';
    x = bounds.x / frame.width + cropWidth / (2 * imageWidth);
    y = (bounds.y + bounds.height / 2) / frame.height;
  }
  full.style.width = fitWidth * zoom + 'px';
  viewport.scrollLeft = x * viewport.scrollWidth - viewport.clientWidth/2;
  viewport.scrollTop = y * viewport.scrollHeight - viewport.clientHeight/2;
  viewport.classList.toggle('zoomed', zoom > 1 && !panel);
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
    if (!selectedRegion()) viewport.scrollTop = scrollTop + e.clientY - move.clientY;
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
  figureViewer.classList.toggle('photo-view', !!origin.closest('.trial-results .expand'));
  full.onload = () => {
    setZoom(zoom, selectedRegion());
    const plots = plotRegions[origin.dataset.study];
    if (plots && !calm && figureViewer.open) revealPlots(viewport, plots);
  };
  full.style.width = '100%';
  full.src = src;
  full.alt = title;
  figureViewer.showModal();
  setZoom(1);
  expandMedia(figureViewer, origin);
  updateMotion();
}
// Standalone images use their original captions.
document.addEventListener('click', event => {
  const button = event.target.closest('button.expand:not([data-study])');
  if (!button) return;
  const img = button.querySelector('img:not([aria-hidden="true"])');
  openFigure(img.src, button.getAttribute('aria-label').replace('Enlarge ', ''), button);
});
window.addEventListener('resize', () => {
  if (figureViewer.open && full.naturalHeight) setZoom(zoom, selectedRegion());
});
const studies = {
  optimization: ['Training dynamics across both stages',
    'DAGPO learns from differences in reward between attempts. The share of groups with identical rewards fell from 55.3% at the end of Stage 1 to below 39% in Stage 2.'],
  roadmap: ['Effects of the interface, simulator diversity and inference budget',
    'Dark bars show the nine-benchmark average. With RUA-Harness, Qwen3.8 (27B) scores 19.7 before RL and RUA-R1 scores 57.3 after training. Light bars show LIBERO-PRO success, and the right panel tracks tokens per episode.'],
  robustness: ['Zero-shot generalization on LIBERO-PRO',
    'RUA-R1 was evaluated zero-shot on 156 LIBERO-PRO tasks, with five trials per task. This comparison uses PEAR (27B) at step 225 on both benchmarks. The main table reports its LIBERO-PRO score at step 340.'],
  efficiency: ['Action limits and inference budgets on LIBERO-PRO',
    'Increasing the turn limit from 40 to 100 and the context window from 64k to 128k tokens increases success by 4.7 percentage points for the base model, 3.9 for the single-simulator policy and 9.8 for RUA-R1.'],
  reasoning: ['General capabilities after robot training',
    'Across seven general benchmarks, mean accuracy stays nearly unchanged after robot training, moving from 81.82% to 81.96%.'],
  physical: ['Zero-shot task success on the single-arm Franka FR3',
    'Each model attempted each task ten times from matched starting positions. The bars show success rates, with successful trial counts in parentheses.'],
  'physical-time': ['End-to-end completion time on the single-arm Franka FR3',
    'Each model completed three trials of placing all yellow objects on the green plate. Mean times include model inference and robot motion.'],
  correction: ['Self-correction on RoboTwin 2.0',
    'The top row shows the base model. Below, RUA-R1 repositions the stapler and switches arms to put the bread in the skillet.'],
  phone: ['Phone placement on RoboTwin 2.0',
    'RUA-R1 tilts its wrist by 45° to place the phone on the stand. It succeeds in all five trials, while the base model succeeds in none.'],
  recovery: ['Recovery on matched LIBERO-PRO tasks',
    'From one to seven training simulators, success after an empty grasp rises from 59.3% to 70.2%. After a stalled move, it rises from 80.4% to 89.0%. The right panel compares reasoning tokens on routine turns and turns after an error.']
};
function openStudy(origin) {
  const key = origin.dataset.study;
  const [title, description] = studies[key];
  openFigure(figureFile(key), title, origin, description);
}
for (const button of $$('button[data-study]')) {
  button.onclick = () => openStudy(button);
}
$('#larger').onclick = () => setZoom(zoom + 1);
$('#smaller').onclick = () => setZoom(zoom - 1);
$('#fit').onclick = () => setZoom(1);
$('#close-figure').onclick = () => figureViewer.close();
figureViewer.onclick = e => { if (e.target === figureViewer) figureViewer.close(); };
figureViewer.onclose = updateMotion;

// One clock drives both the progress ring and the slides. Pause offscreen, while zoomed in or while reading.
function autoCycle(section, target, label, duration, choices, advance) {
  const toggle = document.createElement('button');
  toggle.className = 'cycle-control';
  toggle.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17"/>
      <circle class="cycle-clock" cx="20" cy="20" r="17" pathLength="100" transform="rotate(-90 20 20)"/>
      <use x="11" y="11" width="18" height="18"/>
    </svg>`;
  let heading = section.querySelector('.cycle-slot');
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
  let enabled = !calm, showing = false, reading = false, keyboard = false;
  const active = () => choices.findIndex(b => b.selected || b.getAttribute('aria-pressed') === 'true');
  const canPlay = () => enabled && showing && !reading && !keyboard && !document.hidden &&
    $$('dialog[open]').every(dialog => dialog.contains(section));
  function sync() {
    if (canPlay()) clock.play();
    else clock.pause();
  }
  function restart() {
    clock.currentTime = 0;
    sync();
  }
  function setEnabled(on) {
    enabled = on;
    const title = (on ? 'Pause ' : 'Play ') + label;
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
    if (!showing) reading = false;
    sync();
  }, {rootMargin:'-64px 0px 0px', threshold:.35}).observe(target);
  cycleChecks.push(sync);
  setEnabled(enabled);
  restart();
  return { restart, pause() { setEnabled(false); restart(); } };
}
