'use strict';

(() => {
  const setups = {
    franka: 'Single-arm Franka FR3',
    'dual-franka': 'Dual-arm Franka FR3',
    arx: 'Dual-arm ARX X5',
    yam: 'Single-arm YAM'
  };
  const revision = '?v=franka-camera-1';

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

  const recording = document.createElement('video');
  recording.className = 'robot-recording';
  recording.playsInline = true;
  recording.defaultMuted = true;
  recording.muted = true;
  recording.controls = true;
  recording.preload = 'none';
  recording.tabIndex = 0;

  const selectedTasks = skills.map(() => 0);
  let category = -1, requested = -1;
  let cards = [];
  let dissolve;
  let touchStart, swiped = false;
  let deckInView = false, playWhenVisible = true;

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
    playWhenVisible = false;
    if (recording.parentElement !== card.element) {
      if (recording.previousElementSibling) recording.previousElementSibling.hidden = false;
      card.cover.hidden = true;
      // Keep focus and fullscreen when the browser supports state-preserving moves.
      if (recording.isConnected && card.element.moveBefore) card.element.moveBefore(recording, null);
      else card.element.append(recording);
      recording.setAttribute('aria-label', card.title + ' · ' + card.robot);
      recording.poster = card.poster;
      recording.style.filter = card.look;
      recording.loop = cards.length === 1;
      recording.src = card.src;
    }
    // Native controls also allow playback when the browser restricts autoplay.
    recording.play().catch(() => {});
  }

  function syncRecording() {
    const fullscreen = document.fullscreenElement === recording || recording.webkitDisplayingFullscreen;
    if ((!deckInView && !fullscreen) || document.hidden || $('dialog[open]') || category !== requested) {
      if (!recording.paused) {
        playWhenVisible = true;
        recording.pause();
      }
      return;
    }
    const card = cards[selectedTasks[category]];
    if (card && playWhenVisible) playRecording(card);
  }

  function selectTask(index) {
    if (category !== requested || !cards[index]) return;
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
      card.cover.setAttribute('aria-label', (slot === 'center' ? 'Play full recording: ' : 'Show video: ') + card.title);
    });
    const card = cards[index];
    $('#robot-task-title').textContent = card.title;
    $('#robot-task-meta').textContent = card.robot + ' · ' + card.time;
    $('#robot-task-index').textContent = 'Video ' + (index + 1) + ' / ' + cards.length;
    previousTask.disabled = nextTask.disabled = cards.length === 1;
    playWhenVisible = true;
    syncRecording();
  }

  function stepTask(direction) {
    if (cards.length > 1) selectTask(wrap(selectedTasks[category] + direction, cards.length));
  }
  recording.onended = () => {
    if (recording.ended && category === requested) stepTask(1);
  };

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

  async function selectCategory(index) {
    if (index === requested) return;
    requested = index;
    endDrag();
    syncRecording();
    if (category === index) return;

    const previous = deck.lastElementChild;
    const incoming = buildCards(index);
    const bounds = stage.getBoundingClientRect();
    const visible = bounds.bottom > 0 && bounds.top < innerHeight;
    if (previous && visible) {
      // Only the center poster needs to be ready before the crossfade.
      const center = incoming[selectedTasks[index]];
      center.image.fetchPriority = 'high';
      for (const {image} of incoming) image.loading = 'eager';
      await Promise.allSettled([dissolve?.finished, center.image.decode()]);
      if (requested !== index || previous !== deck.lastElementChild) return;
    }

    if (deck.contains(document.activeElement)) stage.focus({preventScroll: true});
    category = index;
    cards = incoming;
    categoryTitle.textContent = skills[index].title;
    $('#robot-category-index').textContent = 'Category ' + String(index + 1).padStart(2, '0') + ' / ' + skills.length;
    const layer = document.createElement('div');
    layer.className = 'robot-layer';
    layer.append(...cards.map(card => card.element));
    deck.append(layer);
    selectTask(selectedTasks[index]);
    if (!previous) return;
    previous.inert = true;
    function retire() {
      if (previous.contains(recording)) closeRecording();
      previous.remove();
    }
    if (!visible || reduced) return retire();

    const timing = {duration: 260, easing: 'cubic-bezier(.32,0,.24,1)'};
    dissolve = layer.animate({opacity: [0, 1]}, timing);
    dissolve.finished.then(retire, retire);
    for (const label of [categoryTitle, panel.querySelector('.robot-task-info')]) {
      label.animate({opacity: [.45, 1], transform: ['translateY(5px)', 'none']}, timing);
    }
  }

  function stepCategory(direction) {
    selectCategory(wrap(requested + direction, skills.length));
  }

  // Only explicit category bookmarks should reposition the page.
  function followBookmark() {
    const index = skills.findIndex(skill => location.hash === '#skill-' + skill.id);
    if (index < 0) return;
    selectCategory(index);
    gallery.scrollIntoView({block: 'start', behavior: 'instant'});
  }
  window.addEventListener('hashchange', followBookmark);
  followBookmark();
  if (category === -1) selectCategory(0);

  previousCategory.onclick = () => stepCategory(-1);
  nextCategory.onclick = () => stepCategory(1);
  previousTask.onclick = () => stepTask(-1);
  nextTask.onclick = () => stepTask(1);

  deck.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !event.target.closest('.robot-poster, .robot-recording')) return;
    // Leave the native control strip available for seeking and volume.
    if (event.target === recording && event.clientY >= recording.getBoundingClientRect().bottom - 54) return;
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
    if (index === selectedTasks[category]) {
      playRecording(cards[index]);
      recording.focus({preventScroll: true});
    } else selectTask(index);
  };
  stage.onkeydown = event => {
    if (event.target === recording || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const step = event.target.closest('.robot-category-controls') ? stepCategory : stepTask;
    step(event.key === 'ArrowLeft' ? -1 : 1);
    event.preventDefault();
  };

  new IntersectionObserver(([entry]) => {
    deckInView = entry.isIntersecting && entry.intersectionRatio >= .25;
    syncRecording();
  }, {threshold: .25}).observe(deck);
  cycleChecks.push(syncRecording);
})();
