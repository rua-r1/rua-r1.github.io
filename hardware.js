'use strict';

(() => {
  const setups = {
    franka: { name: 'Single-arm Franka FR3', gain: 1.3 },
    'dual-franka': { name: 'Dual-arm Franka FR3', gain: 1.3 },
    arx: { name: 'Dual-arm ARX X5', wide: true, gain: 1.15 },
    yam: { name: 'Single-arm YAM', wide: true, gain: 1 }
  };

  // The project page highlights two examples per skill. Tasks lists every recording once.
  const skills = [
    {
      id: 'precision', title: 'Precise placement',
      rows: [
        [
          ['insert-peg', 'yam', 'Insert a peg', '1:22', 'demo_r4_c3'],
          ['hang-mug', 'arx', 'Hang a mug on a hook', '1:09', 'demo_r3_c1'],
          ['nest-cups', 'yam', 'Nest two measuring cups', '1:13'],
          ['bottle', 'franka', 'Stand a bottle upright', '1:25', 'demo_r1_c3']
        ]
      ]
    },
    {
      id: 'coordination', title: 'Two-arm coordination',
      rows: [
        [
          ['rubiks-cube', 'dual-franka', 'Solve a Rubik’s Cube', '3:24', 'demo_r2_c2'],
          ['uncap-pen', 'arx', 'Uncap a pen', '1:33', 'demo_r3_c3'],
          ['drawer-block', 'arx', 'Put a block in a drawer', '1:54']
        ],
        [
          ['block-in-cup', 'dual-franka', 'Take a block out of a cup', '4:41', 'demo_r2_c3'],
          ['pour-blocks', 'dual-franka', 'Pour blocks from one cup to another', '2:36'],
          ['flip-cup', 'arx', 'Turn a paper cup upright', '1:41']
        ]
      ]
    },
    {
      id: 'sorting', title: 'Memory and sorting',
      rows: [
        [
          ['block-order', 'franka', 'Restore the block order', '4:44', 'demo_r1_c2'],
          ['sort-blocks', 'yam', 'Sort blocks by color', '3:14', 'demo_r4_c2'],
          ['yellow-objects', 'franka', 'Move yellow objects onto a plate', '1:05']
        ]
      ]
    },
    {
      id: 'stacking', title: 'Stacking across robots',
      rows: [
        [
          ['stack-blocks', 'dual-franka', 'Stack three blocks in order', '4:52', 'demo_r2_c1'],
          ['arx-stack', 'arx', 'Stack blocks with two arms', '0:43'],
          ['tower', 'yam', 'Build a six-layer tower', '5:10', 'demo_r4_c1']
        ]
      ]
    },
    {
      id: 'whiteboard', title: 'Writing and math',
      rows: [
        [
          ['write-rua', 'franka', 'Write “RUA-R1”', '1:39'],
          ['circle', 'franka', 'Draw a circle', '0:59']
        ],
        [
          ['square-root', 'franka', 'Solve a square root equation', '0:49'],
          ['quadratic', 'franka', 'Solve x² − 2x − 2 = 0', '1:42'],
          ['parabola', 'franka', 'Plot y = x² − 1', '2:55']
        ]
      ]
    },
    {
      id: 'interaction', title: 'Games and gestures',
      rows: [
        [
          ['hand-signals', 'dual-franka', 'Follow hand signals', '1:51'],
          ['tic-tac-toe', 'franka', 'Play tic-tac-toe', '2:37', 'demo_r1_c1'],
          ['chinese-chess', 'arx', 'Checkmate in Chinese chess', '2:27', 'demo_r3_c2']
        ]
      ]
    }
  ];

  const grid = $('#demo-photos');
  const films = new Map();
  for (const { id, title, rows } of skills) {
    const group = document.createElement('figure');
    group.id = 'skill-' + id;
    group.innerHTML = `<figcaption>${title}</figcaption>`;
    for (const row of rows) {
      const strip = document.createElement('div');
      strip.className = 'film-row';
      for (const [key, robot, task, time, photo] of row) {
        const setup = setups[robot];
        const src = `media/hardware/clips/${key}.mp4`;
        const poster = `media/hardware/trials/${photo || key}.jpg`;
        const preview = `media/hardware/previews/${key}.mp4?v=skills-1`;
        const wide = setup.wide || key === 'yellow-objects';
        // The newer widescreen web copies already include exposure correction.
        const gain = wide && !photo ? 1 : setup.gain;
        const look = gain === 1 ? '' : `brightness(${gain})`;
        films.set(src, { robot: setup.name, task, time, poster, preview, src, wide, look, photo });
        if (grid) strip.insertAdjacentHTML('beforeend', `<a href="${src}"></a>`);
      }
      if (grid) group.append(strip);
    }
    if (grid) {
      grid.append(group);
      $('.robot-jumps').insertAdjacentHTML('beforeend', `<a href="#${group.id}">${title}</a>`);
    }
  }

  function linkPlayer(link, items, i) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trialSpeed.value = '1';
      openViewer(items, i, 'hardware', link);
    };
  }

  // This one recording illustrates the timed task. The accompanying chart reports three trials.
  const run = $('#sorting-run');
  if (run) linkPlayer(run, [films.get(run.getAttribute('href'))], 0);

  const cards = $$('.film-row a');
  const playlist = cards.map(card => films.get(card.getAttribute('href')));
  const speedNote = $('.preview-speed');
  const visible = new Set();
  let enabled = !reduced && !navigator.connection?.saveData;

  // Only a short 4x excerpt plays on the page. Full movies load on request at 1x.
  const videos = cards.map((card, i) => {
    const { robot, task, time, poster, wide, look, photo } = playlist[i];
    card.className = 'trial-film' + (wide ? ' wide' : '');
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
    if (!photo) card.querySelector('img').style.filter = look;
    video.onplaying = () => {
      video.classList.add('playing');
      speedNote.hidden = false;
    };
    linkPlayer(card, playlist, i);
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

  // The viewer shows each full recording in its native aspect ratio.
  function relight() {
    const film = films.get(player.getAttribute('src'));
    player.style.filter = film && (player.readyState > 1 || !film.photo) ? film.look : '';
    player.style.aspectRatio = film ? (film.wide ? '16/9' : '4/3') : '';
  }
  for (const type of ['loadstart', 'loadeddata', 'emptied']) player.addEventListener(type, relight);
})();
