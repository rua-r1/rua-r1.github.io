'use strict';
const trace = $('#trace-video');
const phone = $('#phone-preview');
let phoneVisible = false, traceVisible = false, autoTrace = true;
cycleChecks.push(() => {
  const blocked = document.hidden || !!$('dialog[open]');
  if (blocked) {
    trace.pause();
    stopGuide();
    endPreview();
  }
  scheduleSpin();
  const autoplay = !blocked && !reduced;
  if (phoneVisible && autoplay) {
    if (!phone.hasAttribute('src')) phone.src = 'media/clips/robotwin-08.mp4#t=58,67.5';
    if (phone.currentTime < 67.4) phone.play().catch(() => {});
  } else phone.pause();
  if (autoTrace && traceVisible && autoplay && trace.paused && !trace.ended && trace.readyState >= 2) {
    trace.play().catch(() => {});
  }
  if (autoTrace && !autoplay) trace.pause();
});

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

const mediaObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const el = entry.target, inView = entry.isIntersecting;
    if (el === phone) phoneVisible = entry.intersectionRatio >= .4;
    if (el === trace) {
      traceVisible = entry.intersectionRatio >= .4;
      if (inView && !trace.readyState) trace.preload = 'auto';
      if (!inView) { stopGuide(); trace.pause(); }
    }
  }
  updateMotion();
}, {threshold: [0, .4], rootMargin: '-65px 0px 0px'});
for (const el of [phone, trace]) mediaObserver.observe(el);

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
  if (reduced || dragging || turnFrame || previewTarget === card) return;
  endPreview();
  previewTarget = card;
  scheduleSpin();
  previewTimer = setTimeout(() => {
    if (reduced || document.hidden || $('dialog[open]') || dragging) return endPreview();
    preview.poster = poster(ep);
    preview.src = file(ep, annotated.checked ? 'annotated' : 'clips');
    card.append(preview);
    hoverObserver.observe(preview);
    preview.play().catch(err => { if (err.name !== 'AbortError' && previewTarget === card) endPreview(); });
  }, 160);
}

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
  selectRing(rings.find(r => r.env === 'robodojo') || rings[0], 0, true);
  setSpin(rotating);
}
function resetGallery() {
  benchmark.value = 'all';
  annotated.checked = false;
  taskQuery.value = '';
  showGallery();
}
$('#reset-gallery').onclick = () => {
  resetGallery();
  taskQuery.focus({preventScroll: true});
};
benchmark.onchange = annotated.onchange = taskQuery.oninput = () => {
  if (location.hash.startsWith('#rollouts-')) history.replaceState(null,'','#demos');
  showGallery();
};
showGallery();

// A link from Results can point to a whole benchmark or one particular rollout.
function followTaskLink() {
  if (/^#(block-alignment|phone-case|paint-case|correction-case)$/.test(location.hash)) {
    $('#cases').scrollIntoView({block: 'start', behavior: 'instant'});
    return;
  }
  const match = /^#rollouts-([a-z]+)(?:-([0-9]+))?$/.exec(location.hash);
  if (!match) return;
  if (benchmark.value !== 'all' || annotated.checked || taskQuery.value) resetGallery();
  const ring = rings.find(r => r.env === match[1]);
  if (!ring) return;
  const position = ring.items.findIndex(ep => ep.number === match[2]);
  selectRing(ring, Math.max(0, position));
  window.scrollTo({top: 0, behavior: 'instant'});
}
window.addEventListener('hashchange', followTaskLink);
for (const link of $$('a[href^="#rollouts-"]')) {
  link.onclick = () => { if (link.hash === location.hash) followTaskLink(); };
}
viewer.addEventListener('close', () => {
  if (queue === activeRing?.items && index !== front) rotateTo(index);
});

// Pair the originals and paintings by their Figure 16 indices and display them without interpolation.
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

const artCycle = autoCycle($('.art-study'), split, 'painting examples', 6500, $$('.paint-options button'));
wipe.addEventListener('input', artCycle.pause);
$('.paint-options').addEventListener('click', event => {
  if (event.isTrusted) artCycle.pause();
});

// The four groups are examples, separate from the three measured tasks.
const robotExamples = [
  ['Single-Arm Franka FR3', 'Play tic-tac-toe', 'Restore the block order', 'Stand a bottle upright'],
  ['Dual-Arm Franka FR3', 'Stack three blocks in order', 'Solve a Rubik’s Cube', 'Take the yellow block out of a cup'],
  ['Bimanual ARX X5', 'Hang a mug', 'Checkmate in Chinese chess', 'Uncap a pen'],
  ['Single-Arm YAM', 'Build a six-layer tower', 'Sort blocks by color', 'Insert a peg']
];
robotExamples.forEach(([heading, ...shots], row) => {
  const group = document.createElement('figure');
  group.innerHTML = '<figcaption>' + heading + '</figcaption>';
  shots.forEach((task, col) => {
    const file = `media/hardware/trials/demo_r${row+1}_c${col+1}.jpg`;
    const label = heading + ' · ' + task;
    const button = document.createElement('button');
    button.className = 'expand';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Enlarge ' + label);
    button.innerHTML = `<img width="1200" height="900" loading="lazy" src="${file}" alt="${label}"><small>${task}</small>`;
    group.append(button);
  });
  $('#demo-photos').append(group);
});

onArrival($$('.gallery-tools, .filters, .trace, .figure-tabs, .case-feature, .art-study, .comparison, .trial-grid figure'), target => {
  if (target.matches('.comparison')) revealPainting();
});
followSection();
followTaskLink();
