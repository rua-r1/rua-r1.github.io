// A traveling bend changes the two lobes and rolls the ribbon around its centerline.
(() => {
  const loop = document.querySelector('.footer-loop');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!loop || !ctx) return;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 1440;
  canvas.height = 304;
  ctx.setTransform(2, 0, 0, 2, 720, 152);
  ctx.lineCap = 'round';

  const { sin, cos, PI } = Math;
  function gradient(radius, colors) {
    const g = ctx.createLinearGradient(-radius, 0, radius, 0);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const tails = gradient(340, ['#bc8cff00', '#bd92ff', '#9072ea00', '#929cff', '#a896ff00']);
  const back = gradient(116, ['#bb85ff', '#8b67eb', '#4a3484', '#7065de', '#a798ff']);
  const front = gradient(116, ['#b179ff', '#f2c1ff', '#aa90ff', '#93d5ff', '#aa91ff']);

  function draw(t) {
    const p = t * 2 * PI / 9;
    ctx.clearRect(-360, -76, 720, 152);

    ctx.strokeStyle = tails;
    ctx.globalAlpha = .46;
    ctx.setLineDash([.35, 5]);
    ctx.lineWidth = 1.45;
    for (const side of [-1, 1]) {
      const endX = 113 * side + 5 * sin(p);
      const endY = 12 * side * cos(p) - 5 * sin(2 * p);
      for (let j = -7; j <= 7; j++) {
        ctx.lineDashOffset = 10.7 * t * side + j * .3;
        ctx.beginPath();
        ctx.moveTo(350 * side, j * 7 + 15 * sin(p));
        ctx.bezierCurveTo(250 * side, 53 * side + 24 * sin(p - 1) - 3 * j,
          184 * side, -39 * side + 24 * sin(p - 2) + 6 * j, endX, endY);
        ctx.stroke();
      }
    }

    // Draw the far half first. Both passes share the positions and tangents at the ends.
    for (let pass = 0; pass < 2; pass++) {
      const points = [];
      for (let i = 0; i <= 90; i++) {
        const a = (pass + .5 + i / 90) * PI;
        const s = sin(a), c = cos(a);
        const x = 113 * s + 17 * c * c * cos(p) + 5 * sin(2 * a - p);
        const y = (42 + 8 * s * sin(p)) * sin(2 * a) + 12 * s * cos(p) + 5 * sin(4 * a - 2 * p);
        const roll = 3 * a - 2 * p;
        const width = 9 + 6.5 * cos(roll);
        const angle = Math.atan2(84 * cos(2 * a), 113 * c) + .45 * sin(roll);
        points.push([x, y, -width * sin(angle), width * cos(angle)]);
      }
      ctx.strokeStyle = pass ? front : back;
      for (let j = -10; j <= 10; j++) {
        const lane = j / 10;
        const light = .5 + .5 * cos(4 * lane + p);
        ctx.globalAlpha = .38 + .54 * light;
        ctx.lineWidth = .9 + light;
        ctx.setLineDash([.43, 3.73]);
        ctx.lineDashOffset = j * .65 - t * 20.8;
        ctx.beginPath();
        for (const [x, y, dx, dy] of points) ctx.lineTo(x + lane * dx, y + lane * dy);
        ctx.stroke();
        if (j % 7 === 0) {
          ctx.lineWidth = .55;
          ctx.setLineDash([]);
          ctx.stroke();
        }
      }
    }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, frame = 0, last = 0, elapsed = 0;
  function tick(now) {
    if (now - last >= 1000 / 30 - 1) {
      if (last) elapsed += (now - last) / 1000;
      last = now;
      draw(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (reduced.matches) canvas.remove();
    else if (visible && !document.hidden) {
      draw(elapsed);
      if (!canvas.isConnected) loop.prepend(canvas);
      frame = requestAnimationFrame(tick);
    }
  }
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    sync();
  }).observe(loop);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();
