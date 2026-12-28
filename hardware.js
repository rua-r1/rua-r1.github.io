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
  let category = -1;
  let cards = [];
  let transition;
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
    if (panel.inert || !cards[index]) return;
    closeRecording();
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
    taskControls.hidden = cards.length === 1;
  }

  function stepTask(direction) {
    if (cards.length > 1) selectTask(wrap(selectedTasks[category] + direction, cards.length));
  }

  function renderCategory() {
    panel.inert = false;
    categoryTitle.textContent = skills[category].title;
    cards = skills[category].films.map(([key, robot, title, time, photo]) => {
      const element = document.createElement('div');
      element.className = 'robot-card';
      const cover = document.createElement('button');
      cover.type = 'button';
      cover.className = 'robot-poster';
      const poster = 'media/hardware/trials/' + (photo || key) + '.jpg' + revision;
      cover.innerHTML = '<img alt="" loading="lazy" draggable="false"><span class="robot-play" aria-hidden="true">' + icon('play') + '</span>';
      cover.querySelector('img').src = poster;
      element.append(cover);
      return {
        element, cover, title, time, robot: setups[robot], poster,
        src: 'media/hardware/clips/' + key + '.mp4' + revision,
        look: robot === 'arx' && photo ? 'brightness(1.15)' : ''
      };
    });
    deck.replaceChildren(...cards.map(card => card.element));
    selectTask(selectedTasks[category]);
  }

  function selectCategory(index) {
    if (index === category) return;
    endDrag();
    const previous = category;
    category = index;
    transition?.cancel();
    if (deck.contains(document.activeElement)) stage.focus({preventScroll: true});
    closeRecording();
    $('#robot-category-index').textContent = 'Category ' + (index + 1) + ' / ' + skills.length;
    previousCategory.disabled = index === 0;
    nextCategory.setAttribute('aria-label', index === skills.length - 1 ? 'Continue to zero-shot task success' : 'Next category');
    const bounds = stage.getBoundingClientRect();
    if (previous < 0 || reduced || bounds.bottom <= 0 || bounds.top >= innerHeight) {
      renderCategory();
      return;
    }
    const dy = index > previous ? 16 : -16;
    panel.inert = true;
    const outgoing = panel.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateY(' + -dy + 'px)'}],
      {duration: 130, easing: 'ease-in', fill: 'forwards'});
    transition = outgoing;
    outgoing.onfinish = () => {
      if (transition !== outgoing) return;
      outgoing.cancel();
      renderCategory();
      transition = panel.animate([{opacity: 0, transform: 'translateY(' + dy + 'px)'}, {opacity: 1, transform: 'none'}],
        {duration: 240, easing: 'ease-out'});
    };
  }

  function pinTop() {
    return parseFloat(getComputedStyle(stage).top);
  }

  let viewportWidth = innerWidth, viewportHeight = innerHeight, pinned = false;
  function syncCategory() {
    if (document.fullscreenElement === recording || recording.webkitDisplayingFullscreen) return;
    const resized = viewportWidth !== innerWidth || viewportHeight !== innerHeight;
    viewportWidth = innerWidth;
    viewportHeight = innerHeight;
    if (resized && pinned && category >= 0) {
      // Reflow changes the spacing of the stops. Keep the category the visitor chose.
      stops[category].scrollIntoView({block: 'start', behavior: 'instant'});
      return;
    }
    const bounds = gallery.getBoundingClientRect(), top = pinTop();
    pinned = bounds.top <= top + 2 && bounds.bottom >= top + stage.offsetHeight - 2;
    const index = Math.round((top - bounds.top) / stops[0].getBoundingClientRect().height);
    selectCategory(Math.max(0, Math.min(index, skills.length - 1)));
  }

  function goToCategory(index) {
    if (index < 0) return;
    if (index === skills.length) {
      const nextSection = $('#real-robot-success');
      nextSection.tabIndex = -1;
      nextSection.focus({preventScroll: true});
      nextSection.scrollIntoView({block: 'start', behavior: 'instant'});
      return;
    }
    stops[index].scrollIntoView({block: 'start', behavior: 'instant'});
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

  previousCategory.onclick = () => goToCategory(category - 1);
  nextCategory.onclick = () => goToCategory(category + 1);
  previousTask.onclick = () => stepTask(-1);
  nextTask.onclick = () => stepTask(1);

  // Snap one vertical wheel gesture while the stage is pinned. A fresh gesture at either end exits normally.
  let lastWheel = 0, wheelDirection = 0, wheelDistance = 0, stepped = false;
  $('#hardware').addEventListener('wheel', event => {
    if (event.ctrlKey || event.shiftKey || document.fullscreenElement || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const bounds = gallery.getBoundingClientRect();
    const top = pinTop();
    if (bounds.top > top + 2 || bounds.bottom < top + stage.offsetHeight - 2) return;
    const now = performance.now(), direction = Math.sign(event.deltaY);
    if (direction !== wheelDirection || now - lastWheel > 160) {
      wheelDirection = direction;
      wheelDistance = 0;
      stepped = false;
    }
    lastWheel = now;
    const next = category + direction;
    if (!stepped && (next < 0 || next >= skills.length)) return;
    event.preventDefault();
    if (stepped) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    wheelDistance += Math.abs(event.deltaY) * unit;
    if (wheelDistance >= 24) {
      stepped = true;
      goToCategory(next);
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
    if (!cover || panel.inert || (swiped && event.detail)) return;
    const index = cards.findIndex(card => card.cover === cover);
    if (index === selectedTasks[category]) playRecording(cards[index]);
    else selectTask(index);
  };
  stage.onkeydown = event => {
    if (event.target === recording || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    switch (event.key) {
      case 'ArrowLeft': stepTask(-1); break;
      case 'ArrowRight': stepTask(1); break;
      case 'ArrowUp': if (category === 0) return; goToCategory(category - 1); break;
      case 'ArrowDown': goToCategory(category + 1); break;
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
