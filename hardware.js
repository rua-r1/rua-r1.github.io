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

  const grid = $('#demo-photos');
  const playlist = [];
  for (const { id, title, films } of skills) {
    const group = document.createElement('figure');
    group.id = 'skill-' + id;
    group.innerHTML = `
      <figcaption>
        <span id="label-${id}">${title}</span>
        <span class="film-controls">
          <button class="round" aria-label="Previous video in ${title}" aria-controls="films-${id}" disabled>${icon('left')}</button>
          <span class="film-range" aria-live="polite"></span>
          <button class="round" aria-label="Next video in ${title}" aria-controls="films-${id}">${icon('right')}</button>
        </span>
      </figcaption>
      <div class="film-row" id="films-${id}" role="group" aria-labelledby="label-${id}"></div>`;
    const strip = group.querySelector('.film-row');
    for (const [key, robot, task, time, photo] of films) {
      const src = `media/hardware/clips/${key}.mp4`;
      const poster = `media/hardware/trials/${photo || key}.jpg${revision}`;
      const preview = `media/hardware/previews/${key}.mp4${revision}`;
      // Only the original ARX recordings with separate stills need an exposure boost.
      const look = robot === 'arx' && photo ? 'brightness(1.15)' : '';
      playlist.push({ robot: setups[robot], task, time, poster, preview, src: src + revision, look });
      strip.append(document.createElement('a'));
    }
    grid.append(group);
    setupRow(group, strip);
  }

  function setupRow(group, strip) {
    const controls = group.querySelector('.film-controls');
    if (strip.childElementCount === 1) {
      controls.remove();
      return;
    }
    const [back, next] = controls.querySelectorAll('button');
    const range = group.querySelector('.film-range');
    const items = Array.from(strip.children);
    let step, count, first;

    function update() {
      const start = Math.max(0, Math.min(items.length - count, Math.round(strip.scrollLeft / step)));
      if (start === first) return;
      first = start;
      back.disabled = first === 0;
      next.disabled = first + count === items.length;
      const shown = count === 1 ? first + 1 : `${first + 1}–${first + count}`;
      range.textContent = `${shown} / ${items.length}`;
      items.forEach((item, i) => item.classList.toggle('in-frame', i >= first && i < first + count));
    }

    new ResizeObserver(() => {
      step = items[1].offsetLeft - items[0].offsetLeft;
      count = Math.round(strip.clientWidth / step);
      controls.hidden = count >= items.length;
      first = null;
      update();
    }).observe(strip);
    strip.onscroll = update;
    function go(i) {
      strip.scrollTo({ left: i * step, behavior: reduced ? 'instant' : 'smooth' });
    }
    back.onclick = () => go(first - 1);
    next.onclick = () => go(first + 1);
    strip.onkeydown = event => {
      if (event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const i = items.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1);
      items[i]?.focus({ preventScroll: true });
      if (i < first || i >= first + count) go(i < first ? i : i - count + 1);
    };

    // Touch and trackpads scroll natively. Capture a mouse drag only after it moves past a click.
    strip.onpointerdown = start => {
      if (controls.hidden || start.pointerType !== 'mouse' || start.button !== 0) return;
      const left = strip.scrollLeft, initial = first;
      strip.onpointermove = move => {
        if (!(move.buttons & 1)) return;
        const dx = start.clientX - move.clientX;
        if (!strip.hasPointerCapture(start.pointerId)) {
          if (Math.abs(dx) < 6) return;
          strip.setPointerCapture(start.pointerId);
          strip.classList.add('dragging');
        }
        strip.scrollLeft = left + dx;
      };
      strip.onlostpointercapture = event => {
        if (event.pointerId !== start.pointerId) return;
        strip.onlostpointercapture = null;
        const delta = strip.scrollLeft - left;
        strip.classList.remove('dragging');
        const distance = Math.max(1, Math.round(Math.abs(delta) / step));
        go(Math.abs(delta) < 40 ? initial : initial + Math.sign(delta) * distance);
      };
    };
    strip.onpointerup = strip.onpointercancel = () => { strip.onpointermove = null; };
  }

  const cards = $$('.film-row a');
  const speedNote = $('.preview-speed');
  const visible = new Set();
  let enabled = !reduced && !navigator.connection?.saveData;

  // Only a short 4x excerpt plays on the page. Full movies load on request at 1x.
  const videos = cards.map((card, i) => {
    const { robot, task, time, poster, look } = playlist[i];
    card.className = 'trial-film';
    card.draggable = false;
    card.setAttribute('aria-label', `Watch ${task} · ${robot} · ${time}`);
    card.innerHTML = `
      <span class="film-frame">
        <img loading="lazy" src="${poster}" alt="">
        <video muted loop playsinline preload="none" aria-hidden="true"></video>
        <span class="film-play">${icon('play')}${time}</span>
      </span>
      <strong>${task}</strong>
      <small>${robot}</small>`;
    const video = card.querySelector('video');
    video.muted = true;
    video.style.filter = look;
    video.onplaying = () => {
      video.classList.add('playing');
      speedNote.hidden = false;
    };
    card.href = playlist[i].src;
    card.setAttribute('aria-haspopup', 'dialog');
    card.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trialSpeed.value = '1';
      openViewer(playlist, i, 'hardware', card);
    };
    return video;
  });
  const frames = cards.map(card => card.querySelector('.film-frame'));

  // Play the recordings in view and pause the rest, so only visible ones decode.
  function sync() {
    const live = enabled && !document.hidden && !$('dialog[open]');
    videos.forEach((video, i) => {
      if (live && visible.has(i)) {
        if (!video.getAttribute('src')) video.src = playlist[i].preview;
        if (video.paused) video.play().catch(error => {
          if (error.name === 'NotAllowedError' && enabled) {
            enabled = false;
            speedNote.hidden = true;
            sync();
          }
        });
      } else if (!video.paused) video.pause();
    });
  }
  cycleChecks.push(sync);
  $('#intro')?.addEventListener('close', sync);

  const inView = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const i = frames.indexOf(entry.target);
      if (entry.intersectionRatio >= .25) visible.add(i);
      else visible.delete(i);
    }
    sync();
  }, { threshold: .25, rootMargin: '-64px 0px 0px' });
  // A recording far from the viewport gives back its decoder and buffer, and shows its poster again.
  const nearby = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = videos[frames.indexOf(entry.target)];
      if (entry.isIntersecting || !video.getAttribute('src')) continue;
      video.classList.remove('playing');
      video.removeAttribute('src');
      video.load();
    }
  }, { rootMargin: '150% 0px' });
  for (const frame of frames) {
    inView.observe(frame);
    nearby.observe(frame);
  }

  function relight() {
    const film = playlist.find(item => item.src === player.getAttribute('src'));
    player.style.filter = film && player.readyState > 1 ? film.look : '';
  }
  for (const type of ['loadstart', 'loadeddata', 'emptied']) player.addEventListener(type, relight);
})();
