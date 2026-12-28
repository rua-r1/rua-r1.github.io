'use strict';

(() => {
  const setups = {
    franka: 'Single-arm Franka FR3',
    'dual-franka': 'Dual-arm Franka FR3',
    arx: 'Dual-arm ARX X5',
    yam: 'Single-arm YAM'
  };
  const revision = '?v=franka-camera-1';

  // Use the same hardware names in the overview and the video gallery.
  const hint = $('.config-hint');
  const trigger = hint.querySelector('button');
  const tooltip = $('#robot-setups');
  tooltip.textContent = Object.values(setups).join('\n');

  function showSetups() {
    tooltip.hidden = false;
    const spaceAbove = trigger.getBoundingClientRect().top - $('header').getBoundingClientRect().bottom;
    tooltip.classList.toggle('below', spaceAbove < tooltip.offsetHeight + 10);
  }
  function hideSetups() { tooltip.hidden = true; }

  hint.onpointerenter = e => { if (e.pointerType === 'mouse') showSetups(); };
  hint.onpointerleave = e => { if (e.pointerType === 'mouse' && !trigger.matches(':focus-visible')) hideSetups(); };
  trigger.onfocus = () => { if (trigger.matches(':focus-visible')) showSetups(); };
  trigger.onblur = hideSetups;
  trigger.onclick = () => tooltip.hidden ? showSetups() : hideSetups();
  document.addEventListener('pointerdown', e => { if (!hint.contains(e.target)) hideSetups(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideSetups(); });

  // The player follows the display order of the skill groups.
  const skills = [
    {
      id: 'gaming', title: 'Playing Games',
      films: [
        ['chinese-chess', 'arx', 'Checkmate in Chinese chess', '2:27', 'demo_r3_c2'],
        ['tic-tac-toe', 'franka', 'Play tic-tac-toe', '3:12']
      ]
    },
    {
      id: 'precision', title: 'Precise Manipulation',
      films: [
        ['hang-mug', 'arx', 'Hang a mug on a hook', '1:09', 'demo_r3_c1'],
        ['insert-peg', 'yam', 'Insert a peg', '1:22', 'demo_r4_c3'],
        ['nest-cups', 'yam', 'Nest two measuring cups', '1:13'],
        ['uncap-pen', 'arx', 'Uncap a pen', '1:33', 'demo_r3_c3']
      ]
    },
    {
      id: 'rotation', title: 'Rotational Manipulation',
      films: [
        ['rubiks-cube', 'dual-franka', 'Solve a Rubik’s Cube', '4:03'],
        ['pour-blocks', 'franka', 'Pour blocks from one cup to another', '3:15'],
        ['flip-cup', 'arx', 'Turn a paper cup upright', '1:41'],
        ['bottle', 'franka', 'Stand a bottle upright', '1:24']
      ]
    },
    {
      id: 'coordination', title: 'Dual-Arm Coordination',
      films: [
        ['drawer-block', 'arx', 'Open a drawer and put a block inside', '1:54'],
        ['block-in-cup', 'dual-franka', 'Take a yellow block out of a cup', '1:17']
      ]
    },
    {
      id: 'stacking', title: 'Stacking Cubes',
      films: [
        ['tower', 'yam', 'Build a six-layer tower', '5:10', 'demo_r4_c1'],
        ['stack-blocks', 'dual-franka', 'Stack three blocks by color', '1:24'],
        ['arx-stack', 'arx', 'Stack three blocks with two arms', '0:43']
      ]
    },
    {
      id: 'memory', title: 'Temporal Memory',
      films: [
        ['block-order', 'franka', 'Restore the block order', '4:20']
      ]
    },
    {
      id: 'sorting', title: 'Sorting Cubes',
      films: [
        ['sort-blocks', 'yam', 'Sort blocks by color', '3:14', 'demo_r4_c2'],
        ['yellow-objects', 'franka', 'Move yellow objects onto a plate', '1:05']
      ]
    },
    {
      id: 'interaction', title: 'Human Interaction',
      films: [
        ['hand-signals', 'dual-franka', 'Follow hand signals', '1:46'],
        ['hand-over-block', 'dual-franka', 'Hand a yellow block to a person', '0:38']
      ]
    },
    {
      id: 'math', title: 'Math Reasoning',
      films: [
        ['parabola', 'franka', 'Plot y = x² − 1', '2:58'],
        ['square-root', 'franka', 'Solve √x − 1 = 1', '0:34'],
        ['integer-roots', 'franka', 'Solve x² − x − 6 = 6', '1:16'],
        ['quadratic', 'franka', 'Solve x² − 2x − 2 = 0', '1:23']
      ]
    },
    {
      id: 'whiteboard', title: 'Drawing',
      films: [
        ['write-rua', 'franka', 'Write “RUA-R1”', '1:43'],
        ['circle', 'franka', 'Draw a circle', '1:13']
      ]
    }
  ];

  const gallery = $('#demo-photos');
  const stage = gallery.querySelector('.robot-stage');
  const panel = $('#robot-panel');
  const deck = $('#robot-deck');
  const categoryTitle = $('#robot-category-title');
  const previousCategory = $('#robot-category-prev');
  const nextCategory = $('#robot-category-next');
  const previousTask = $('#robot-task-prev');
  const nextTask = $('#robot-task-next');
  const taskControls = panel.querySelector('.robot-task-controls');
  const stops = skills.map(skill => {
    const stop = document.createElement('div');
    stop.className = 'robot-stop';
    stop.id = 'skill-' + skill.id;
    return stop;
  });
  gallery.querySelector('.robot-stops').append(...stops);

  const recording = document.createElement('video');
  recording.className = 'robot-recording';
  recording.playsInline = true;
  recording.controls = true;
  recording.preload = 'none';
  recording.tabIndex = 0;

  const selectedTasks = skills.map(() => 0);
  let category = -1, requested = -1;
  let cards = [];
  let dissolve, rebound;
  let touchStart, swiped = false;

  function endDrag() {
    if (touchStart && deck.hasPointerCapture(touchStart.id)) deck.releasePointerCapture(touchStart.id);
    touchStart = null;
    deck.classList.remove('dragging');
    deck.style.removeProperty('--drag-x');
  }

  function closeRecording() {
    if (!recording.isConnected) return;
    const cover = recording.previousElementSibling;
    recording.pause();
    recording.remove();
    recording.removeAttribute('src');
    recording.load();
    cover.hidden = false;
  }

  function playRecording(card) {
    closeRecording();
    card.cover.hidden = true;
    card.element.append(recording);
    recording.setAttribute('aria-label', card.title + ' · ' + card.robot);
    recording.poster = card.poster;
    recording.style.filter = card.look;
    recording.src = card.src;
    recording.focus({preventScroll: true});
    // Native controls remain available if the browser declines this play request.
    recording.play().catch(() => {});
  }

  function selectTask(index) {
    if (category !== requested || !cards[index]) return;
    if (cards.some(card => card.element === recording.parentElement)) closeRecording();
    selectedTasks[category] = index;
    // With just two tasks, the same neighbor appears on one side only.
    const slots = Array(cards.length).fill('off');
    if (cards.length > 2 || index > 0) slots[wrap(index - 1, cards.length)] = 'left';
    if (cards.length > 2 || index < cards.length - 1) slots[wrap(index + 1, cards.length)] = 'right';
    slots[index] = 'center';
    cards.forEach((card, i) => {
      const slot = slots[i];
      card.element.dataset.slot = slot;
      card.element.inert = slot === 'off';
      card.cover.tabIndex = slot === 'center' ? 0 : -1;
      card.cover.setAttribute('aria-label', (slot === 'center' ? 'Play full recording: ' : 'Show task: ') + card.title);
    });
    const card = cards[index];
    $('#robot-task-title').textContent = card.title;
    $('#robot-task-meta').textContent = card.robot + ' · ' + card.time;
    $('#robot-task-index').textContent = (index + 1) + ' / ' + cards.length;
    // Reserve the controls' space even for a single task so the deck stays still on mobile.
    taskControls.style.visibility = cards.length === 1 ? 'hidden' : '';
  }

  function stepTask(direction) {
    if (cards.length > 1) selectTask(wrap(selectedTasks[category] + direction, cards.length));
  }

  function buildCards(index) {
    return skills[index].films.map(([key, robot, title, time, photo]) => {
      const element = document.createElement('div');
      element.className = 'robot-card';
      const cover = document.createElement('button');
      cover.type = 'button';
      cover.className = 'robot-poster';
      const poster = 'media/hardware/trials/' + (photo || key) + '.jpg' + revision;
      cover.innerHTML = '<img alt="" loading="lazy" draggable="false"><span class="robot-play" aria-hidden="true">' + icon('play') + '</span>';
      const image = cover.querySelector('img');
      image.src = poster;
      element.append(cover);
      return {
        element, cover, image, title, time, robot: setups[robot], poster,
        src: 'media/hardware/clips/' + key + '.mp4' + revision,
        look: robot === 'arx' && photo ? 'brightness(1.15)' : ''
      };
    });
  }

  function alignStop(index) {
    stops[index].scrollIntoView({block: 'start', behavior: 'instant'});
  }

  async function selectCategory(index, fromWheel = false) {
    if (index === requested) return;
    requested = index;
    endDrag();
    previousCategory.disabled = index === 0;
    nextCategory.setAttribute('aria-label', index === skills.length - 1 ? 'Continue to zero-shot task success' : 'Next category');
    if (category === index) return;

    const previous = deck.lastElementChild;
    const incoming = buildCards(index);
    const bounds = stage.getBoundingClientRect();
    const visible = bounds.bottom > 0 && bounds.top < innerHeight;
    if (recording.isConnected) recording.pause();
    if (previous && visible) {
      // Start every poster together, but don't let side previews hold up a wheel step.
      const center = incoming[selectedTasks[index]];
      if (fromWheel) center.image.fetchPriority = 'high';
      for (const {image} of incoming) image.loading = 'eager';
      const required = fromWheel ? [center] : incoming;
      await Promise.allSettled([dissolve?.finished, ...required.map(({image}) => image.decode())]);
      if (requested !== index || previous !== deck.lastElementChild) return;
    }

    // Keep page progress in sync with the new center frame.
    if (fromWheel) alignStop(index);
    if (deck.contains(document.activeElement)) stage.focus({preventScroll: true});
    const direction = Math.sign(category - index);
    category = index;
    cards = incoming;
    categoryTitle.textContent = skills[index].title;
    $('#robot-category-index').textContent = 'Category ' + (index + 1) + ' / ' + skills.length;
    const layer = document.createElement('div');
    layer.className = 'robot-layer';
    layer.append(...cards.map(card => card.element));
    selectTask(selectedTasks[index]);
    deck.append(layer);
    if (!previous) return;
    previous.inert = true;
    function retire() {
      if (previous.contains(recording)) closeRecording();
      previous.remove();
    }
    if (!visible || reduced) return retire();

    // Fade only the new layer over an opaque frame. The page never shows through.
    const pace = fromWheel ? .5 : 1;
    const timing = {duration: 340 * pace, easing: 'cubic-bezier(.32,0,.24,1)'};
    dissolve = layer.animate({opacity: [0, 1]}, timing);
    dissolve.finished.then(retire, retire);
    // Move both poster layers together so the spring never exposes the old frame's edges.
    const travel = direction * Math.min(12, deck.clientHeight * .04);
    const spring = [0, 1, -.3, .07, 0].map(k => k * pace);
    const beats = {offset: [0, .24, .54, .79, 1], easing: 'ease-in-out'};
    rebound = deck.animate({...beats, transform: spring.map(k =>
      `translateY(${travel * k}px) scale(${1 - .009 * k})`
    )}, 520 * pace);
    for (const label of [categoryTitle, panel.querySelector('.robot-task-info')]) {
      label.animate({opacity: [.68, 1]}, timing);
      label.animate({...beats, transform: spring.map(k => `translateY(${travel * .65 * k}px)`)}, 520 * pace);
    }
  }

  function pinTop() {
    return parseFloat(getComputedStyle(stage).top);
  }

  let viewportWidth = innerWidth, stopHeight = 0, pinned = false;
  function syncCategory() {
    if (document.fullscreenElement === recording || recording.webkitDisplayingFullscreen) return;
    const height = stops[0].getBoundingClientRect().height;
    const resized = viewportWidth !== innerWidth || stopHeight !== height;
    viewportWidth = innerWidth;
    stopHeight = height;
    if (resized && pinned && requested >= 0) {
      // Reflow changes the spacing of the stops. Keep the category the visitor chose.
      alignStop(requested);
      return;
    }
    const bounds = gallery.getBoundingClientRect(), top = pinTop();
    pinned = bounds.top <= top + 2 && bounds.bottom >= top + stage.offsetHeight - 2;
    const position = (top - bounds.top) / height;
    // A little travel past halfway prevents bouncing between categories on touchpads.
    if (requested >= 0 && Math.abs(position - requested) < .55) return;
    selectCategory(Math.max(0, Math.min(Math.round(position), skills.length - 1)));
  }

  function goToCategory(index, fromControl = false) {
    if (index < 0) return;
    if (index === skills.length) {
      const nextSection = $('#real-robot-success');
      nextSection.tabIndex = -1;
      nextSection.focus({preventScroll: true});
      nextSection.scrollIntoView({block: 'start', behavior: reduced ? 'instant' : 'smooth'});
      return;
    }
    // Before the gallery pins, let the page settle into place instead of jumping.
    if (fromControl && !pinned && !reduced) {
      stops[index].scrollIntoView({block: 'start', behavior: 'smooth'});
      return;
    }
    alignStop(index);
    selectCategory(index);
  }

  // Real scroll positions support swipes, the scrollbar, and links from the old task gallery.
  function followBookmark() {
    const index = stops.findIndex(stop => '#' + stop.id === location.hash);
    if (index >= 0) goToCategory(index);
    else syncCategory();
  }
  window.addEventListener('scroll', syncCategory, {passive: true});
  window.addEventListener('resize', syncCategory);
  window.addEventListener('hashchange', followBookmark);
  function returnFromFullscreen() {
    if (pinned && !document.fullscreenElement && !recording.webkitDisplayingFullscreen) goToCategory(category);
  }
  recording.addEventListener('fullscreenchange', returnFromFullscreen);
  recording.addEventListener('webkitendfullscreen', returnFromFullscreen);
  followBookmark();

  previousCategory.onclick = () => goToCategory(requested - 1, true);
  nextCategory.onclick = () => goToCategory(requested + 1, true);
  previousTask.onclick = () => stepTask(-1);
  nextTask.onclick = () => stepTask(1);

  // Keep scrolling through the gallery, but require a fresh gesture to leave either end.
  let lastWheel = 0, wheelDirection = 0, wheelDistance = 0, stepped = false;
  $('#hardware').addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || document.fullscreenElement || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const bounds = gallery.getBoundingClientRect();
    const top = pinTop();
    if (bounds.top > top + 2 || bounds.bottom < top + stage.offsetHeight - 2) return;
    const now = performance.now(), direction = Math.sign(event.deltaY);
    if (direction !== wheelDirection || now - lastWheel > 110) {
      wheelDirection = direction;
      wheelDistance = 0;
      stepped = false;
    }
    lastWheel = now;
    if (requested !== category || dissolve?.playState === 'running' || rebound?.playState === 'running') {
      event.preventDefault();
      wheelDistance = 0;
      stepped = true;
      return;
    }
    const next = category + direction;
    if (next < 0 || next >= skills.length) {
      if (stepped) event.preventDefault();
      return;
    }
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    // A small stroke starts a step. Sustained scrolling can advance again after the animation.
    wheelDistance += Math.abs(event.deltaY) * unit;
    if (wheelDistance >= (stepped ? 80 : 18)) {
      stepped = true;
      wheelDistance = 0;
      selectCategory(next, true);
    }
  }, {passive: false});

  deck.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !event.target.closest('.robot-poster')) return;
    touchStart = {id: event.pointerId, x: event.clientX, y: event.clientY};
    swiped = false;
  };
  deck.onpointermove = event => {
    if (!touchStart || event.pointerId !== touchStart.id || reduced || cards.length < 2) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    if (!swiped) {
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
      swiped = true;
      deck.setPointerCapture(event.pointerId);
      deck.classList.add('dragging');
    }
    const travel = Math.sign(dx) * Math.min(Math.abs(dx) * .5, deck.clientWidth * .12);
    deck.style.setProperty('--drag-x', travel + 'px');
  };
  deck.onpointercancel = endDrag;
  deck.onlostpointercapture = event => { if (event.target === deck) endDrag(); };
  deck.onpointerup = event => {
    if (!touchStart || event.pointerId !== touchStart.id) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    endDrag();
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      swiped = true;
      stepTask(-Math.sign(dx));
    }
  };
  deck.onclick = event => {
    const cover = event.target.closest('.robot-poster');
    if (!cover || requested !== category || (swiped && event.detail)) return;
    const index = cards.findIndex(card => card.cover === cover);
    if (index === selectedTasks[category]) playRecording(cards[index]);
    else selectTask(index);
  };
  stage.onkeydown = event => {
    if (event.target === recording || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': stepTask(-1); break;
      case 'ArrowRight': stepTask(1); break;
      case 'ArrowUp': if (requested === 0) return; goToCategory(requested - 1, true); break;
      case 'ArrowDown': goToCategory(requested + 1, true); break;
      default: return;
    }
    event.preventDefault();
  };

  // Leaving the gallery or opening another site dialog never starts another recording.
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && recording.isConnected && !document.fullscreenElement) recording.pause();
  }).observe(deck);
  cycleChecks.push(() => {
    if (recording.isConnected && (document.hidden || $('dialog[open]'))) recording.pause();
  });
})();
