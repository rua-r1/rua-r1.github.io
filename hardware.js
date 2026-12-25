'use strict';

// The paper's four rows are demonstrations, separate from the scored trials.
(() => {
  const robots = [
    ['Single-arm Franka FR3', [
      ['tic-tac-toe', 'Play tic-tac-toe', '2:37'],
      ['block-order', 'Restore the block order', '4:44'],
      ['bottle', 'Stand a bottle upright', '1:25']
    ]],
    ['Dual-arm Franka FR3', [
      ['stack-blocks', 'Stack three blocks in order', '4:52'],
      ['rubiks-cube', 'Solve a Rubik’s Cube', '3:24'],
      ['block-in-cup', 'Take the yellow block out of a cup', '4:41']
    ]],
    ['Bimanual ARX X5', [
      ['hang-mug', 'Hang a mug', '1:09'],
      ['chinese-chess', 'Checkmate in Chinese chess', '2:27'],
      ['uncap-pen', 'Uncap a pen', '1:33']
    ]],
    ['Single-arm YAM', [
      ['tower', 'Build a six-layer tower', '5:10'],
      ['sort-blocks', 'Sort blocks by color', '3:14'],
      ['insert-peg', 'Insert a peg', '1:22']
    ]]
  ];
  const grid = $('#demo-photos');
  const films = new Map();
  robots.forEach(([robot, tasks], row) => {
    const group = document.createElement('figure');
    group.innerHTML = `<figcaption>${robot}</figcaption>`;
    tasks.forEach(([id, task, time], col) => {
      const poster = `media/hardware/trials/demo_r${row+1}_c${col+1}.jpg`;
      const src = `media/hardware/clips/${id}.mp4`;
      films.set(src, { id, robot, task, time, poster, src });
      if (grid) group.insertAdjacentHTML('beforeend', `
        <a class="trial-film" href="${src}">
          <img width="1200" height="900" loading="lazy" src="${poster}" alt="">
          <small>${task}</small>
        </a>`);
    });
    grid?.append(group);
  });

  // Keep the viewing order consistent with the cards on each page.
  const cards = $$('.trial-film');
  const playlist = cards.map(card => films.get(card.getAttribute('href')));
  const toggle = $('.preview-toggle');
  const visible = new Set();
  const preview = document.createElement('video');
  preview.muted = true;
  preview.playsInline = true;
  preview.setAttribute('aria-hidden', 'true');
  let enabled = !reduced && !navigator.connection?.saveData;
  let current = -1;

  // A single video element plays short excerpts. Full recordings load only on request.
  function sync(preferred) {
    const ready = enabled && !document.hidden && !$('dialog[open]') && visible.size;
    if (!ready) {
      preview.pause();
      preview.remove();
      current = -1;
      return;
    }
    if (!visible.has(preferred)) {
      if (visible.has(current)) return;
      preferred = cards.findIndex((_, i) => visible.has(i));
    }
    if (preferred === current) return;
    current = preferred;
    const frame = cards[current].querySelector('.film-frame');
    preview.classList.remove('playing');
    preview.src = 'media/hardware/previews/' + playlist[current].id + '.mp4';
    frame.prepend(preview);
    preview.play().catch(error => {
      if (error.name === 'NotAllowedError') setEnabled(false);
    });
  }
  preview.onplaying = () => preview.classList.add('playing');
  preview.onended = () => {
    const active = cards.map((_, i) => i).filter(i => visible.has(i));
    const next = active[active.indexOf(current) + 1] ?? active[0];
    current = -1;
    sync(next);
  };
  preview.onerror = () => setEnabled(false);
  function setEnabled(value) {
    enabled = value;
    toggle.innerHTML = enabled ? icon('pause') + 'Pause previews' : icon('play') + 'Play previews';
    sync();
  }
  toggle.hidden = false;
  toggle.onclick = () => setEnabled(!enabled);
  setEnabled(enabled);
  cycleChecks.push(sync);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const i = cards.indexOf(entry.target);
      if (entry.intersectionRatio >= .5) visible.add(i);
      else visible.delete(i);
    }
    sync();
  }, { threshold: .5, rootMargin: '-64px 0px 0px' });

  cards.forEach((card, i) => {
    const { task, robot, time } = playlist[i];
    card.setAttribute('aria-label', `Watch ${task} · ${robot} · ${time}`);
    card.setAttribute('aria-haspopup', 'dialog');
    const frame = document.createElement('span');
    frame.className = 'film-frame';
    card.prepend(frame);
    frame.append(card.querySelector('img'));
    frame.insertAdjacentHTML('beforeend', `<span class="film-play">${icon('play')} ${time}</span>
      <span class="film-speed">4× preview</span>`);
    card.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openViewer(playlist, i, 'hardware', card);
    };
    card.onpointerenter = event => { if (event.pointerType === 'mouse') sync(i); };
    card.onfocus = () => { if (card.matches(':focus-visible')) sync(i); };
    observer.observe(card);
  });
})();
