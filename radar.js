'use strict';

(() => {
  // Table 2. Scores follow the benchmark order in names. Native-interface indices are zero-based.
  const models = [
    {id: 'bare', name: 'Qwen3.8 (27B)', note: 'Bare-EEF',
      color: '#536172', dash: '4.95 3.3', marker: 'M-2.6 2.6l5.2-5.2m0 5.2l-5.2-5.2',
      scores: [1.6, 0.6, 5.4, 8.8, 0.1, 8.2, 0.0, 3.1, 4.5], native: [1,3,5,6,7,8]},
    {id: 'base', name: 'Qwen3.8 (27B)', note: 'RUA-Harness',
      color: '#47803c', dash: '1.65 2.72', marker: 'M0-2.6l2.3 1.3v2.6L0 2.6l-2.3-1.3v-2.6z',
      scores: [13.0, 15.0, 25.4, 26.1, 3.0, 18.2, 40.0, 25.7, 10.5]},
    {id: 'pear', name: 'PEAR (27B)', note: 'RL (340)',
      color: '#8a6a05', dash: '9.9 3.3 1.65 3.3', marker: 'M-2.6 0h5.2M0-2.6v5.2',
      scores: [74.4, 67.6, 37.3, 12.9, 5.5, 17.6, 11.8, 5.1, 8.0], native: [1,3,5,6,7,8]},
    {id: 'fast', name: 'Fast-RUA (27B)', note: 'SFT (2.8k) + RL (30)',
      color: '#b63f69', dash: '4.13 3.3', marker: 'M0 2.6l2.6-5.2h-5.2z',
      scores: [88.0, 83.2, 50.8, 44.6, 16.3, 30.4, 20.5, 14.8, 7.5], native: [0,1,3,4,5,6,7,8]},
    {id: 'lento', name: 'Lento 1.0 (27B)', note: 'SFT (6.6k)',
      color: '#b9510f', dash: 'none', marker: 'M0-2.6l2.6 5.2h-5.2z',
      scores: [85.4, 81.3, 63.3, 64.0, 9.5, 36.4, 33.2, 9.2, 9.5], native: [4,5,6,7,8]},
    {id: 'astra', name: 'GPT-6 Astra', note: 'RUA-Harness',
      color: '#00786b', dash: '9.9 3.63', marker: 'M0-3.7L3.7 0 0 3.7-3.7 0z',
      scores: [94.0, 92.9, 77.9, 78.0, 39.5, 92.0, 80.5, 54.3, 63.0]},
    {id: 'stage1', name: 'RUA-R1 (Stage 1)', note: 'RL (65)',
      color: '#2863b5', dash: '6.6 3.47', marker: 'M-2.6-2.6h5.2v5.2h-5.2z',
      scores: [78.5, 73.2, 65.0, 47.0, 12.2, 68.2, 63.6, 37.9, 24.0]},
    {id: 'ours', name: 'RUA-R1 (Stage 2)', note: 'RL (200)',
      color: '#681379', dash: 'none', marker: 'M-2.9 0a2.9 2.9 0 1 0 5.8 0a2.9 2.9 0 1 0-5.8 0z',
      scores: [89.0, 83.8, 66.7, 60.2, 13.7, 69.6, 64.5, 42.0, 26.5]}
  ];
  const axes = Object.entries(names).map(([key, name], index) => ({
    name: key === 'robouniverse' ? name + ' (OOD)' : name,
    unit: key === 'robopaint' ? '' : '%',
    max: Math.max(...models.map(model => model.scores[index]))
  }));
  for (const model of models) {
    model.average = model.scores.reduce((sum, score) => sum + score, 0) / axes.length;
  }

  const chart = document.getElementById('model-results');
  const plot = chart.querySelector('.radar-plot');
  const legend = chart.querySelector('.radar-models');
  const column = chart.querySelector('.radar-column');
  const defaults = ['ours', 'stage1', 'astra', 'lento'];
  let visible = new Set(defaults);
  let selectedAxis = null;
  const compact = matchMedia('(max-width:560px)');
  const hover = matchMedia('(hover:hover) and (pointer:fine)');
  const center = [273.6, 223.2], radius = 165;

  function point(index, distance) {
    const angle = index * 2 * Math.PI / axes.length;
    return [center[0] + distance * Math.sin(angle), center[1] - distance * Math.cos(angle)];
  }
  function ring(fraction) {
    return axes.map((axis, i) => point(i, fraction * radius).join(',')).join(' ');
  }
  function scoreText(model, index) {
    return model.scores[index].toFixed(1) + axes[index].unit;
  }
  function drawModel(model) {
    const positions = axes.map((axis, i) => point(i, radius * model.scores[i] / axis.max));
    const dots = positions.map(([x, y], i) => {
      const native = model.native?.includes(i) ? ' · native interface and perception stack' : '';
      return `<g data-axis="${i}"><title>${model.name} · ${model.note} · ${axes[i].name} · ${scoreText(model, i)}${native}</title>
        <circle cx="${x}" cy="${y}" r="5" fill="transparent"/>
        <use href="#radar-marker-${model.id}" x="${x}" y="${y}"/></g>`;
    }).join('');
    return `<g class="radar-series" data-model="${model.id}" style="color:${model.color}">
      <polygon points="${positions.map(p => p.join(',')).join(' ')}" stroke="currentColor"
        stroke-width="${model.id === 'ours' ? 2.25 : 1.65}" stroke-dasharray="${model.dash}"/>${dots}</g>`;
  }

  const defs = models.map(model => `<path id="radar-marker-${model.id}" d="${model.marker}"
    fill="${model.id === 'ours' ? 'currentColor' : 'white'}" stroke="currentColor" stroke-width="1.25"/>`).join('');
  const grid = [1.1, 1, .75, .5, .25].map((level, index) =>
    `<polygon points="${ring(level)}" fill="${index % 2 ? '#f6f7f9' : '#fdfdfe'}"
      stroke="${index ? '#d7d9e0' : '#e5e6eb'}" stroke-width=".75"/>`).join('');
  const spokes = axes.map((axis, i) => {
    const [x, y] = point(i, radius);
    return `<line x1="${center[0]}" y1="${center[1]}" x2="${x}" y2="${y}" stroke="#d7d9e0" stroke-width=".6"/>`;
  }).join('');
  plot.innerHTML = `<title id="radar-title">Simulation scores scaled to the best result on each benchmark</title>
    <defs>${defs}</defs>${grid}${spokes}${models.map(drawModel).join('')}
    <text x="269" y="235" class="radar-zero">0</text><g class="radar-labels"></g>`;

  function drawLabels() {
    // On a phone, keep the side labels inside the narrower view box.
    const mobilePositions = [
      [274,17,'middle'], [422,53,'middle'], [500,169,'end'], [500,346,'end'],
      [352,417,'middle'], [196,417,'middle'], [47,346,'start'], [47,169,'start'], [47,53,'start']
    ];
    plot.setAttribute('viewBox', compact.matches ? '38 -7 471.2 460.4' : '0 0 547.2 446.4');
    plot.querySelector('.radar-labels').innerHTML = axes.map((axis, i) => {
      const [px, py] = point(i, 202);
      const align = i === 0 ? 'middle' : i <= 4 ? 'start' : 'end';
      const [x, y, anchor] = compact.matches ? mobilePositions[i] : [px, py - 5.8, align];
      return `<g role="button" tabindex="0" data-axis="${i}" aria-pressed="${i === selectedAxis}"
        aria-label="${axis.name}, highest score ${axis.max.toFixed(1)}${axis.unit}" text-anchor="${anchor}">
        <text x="${x}" y="${y}">${axis.name}</text>
        <text x="${x}" y="${y + 15.5}" class="radar-max">${axis.max.toFixed(1)}</text></g>`;
    }).join('');
  }
  drawLabels();
  compact.addEventListener('change', drawLabels);

  const ranked = [...models].sort((a, b) => b.average - a.average);
  legend.innerHTML = ranked.map(model => {
    const note = model.id === 'astra' ? '<sup title="Closed-source model evaluated with RUA-Harness">†</sup>' : '';
    return `<button type="button" data-model="${model.id}" style="--tone:${model.color}" aria-controls="simulation-radar">
      <span class="radar-check" aria-hidden="true"></span>
      <svg class="radar-key" viewBox="0 0 38 16" aria-hidden="true">
        <path d="M1 8h36" stroke="currentColor" stroke-width="${model.id === 'ours' ? 2.25 : 1.65}" stroke-dasharray="${model.dash}"/>
        <use href="#radar-marker-${model.id}" x="19" y="8"/></svg>
      <span class="radar-name">${model.name}${note}<small>${model.note}</small></span><b class="radar-score"></b></button>`;
  }).join('');

  function emphasize(id) {
    const active = visible.has(id);
    for (const line of plot.querySelectorAll('.radar-series')) {
      line.classList.toggle('dim', active && line.dataset.model !== id);
    }
    for (const button of legend.children) {
      button.classList.toggle('traced', active && button.dataset.model === id);
    }
  }
  function update() {
    column.textContent = selectedAxis === null ? 'Avg.' : axes[selectedAxis].name;
    for (const label of plot.querySelectorAll('[role="button"]')) {
      label.setAttribute('aria-pressed', String(Number(label.dataset.axis) === selectedAxis));
    }
    for (const line of plot.querySelectorAll('.radar-series')) {
      line.style.display = visible.has(line.dataset.model) ? '' : 'none';
    }
    ranked.forEach((model, i) => {
      const button = legend.children[i];
      button.setAttribute('aria-pressed', String(visible.has(model.id)));
      const value = selectedAxis === null ? model.average.toFixed(1) : scoreText(model, selectedAxis);
      const native = model.native?.includes(selectedAxis);
      button.querySelector('.radar-score').innerHTML = value +
        (native ? '<sup title="Evaluated with the model’s native interface and perception stack">*</sup>' : '');
      button.setAttribute('aria-label', [model.name, model.note, column.textContent, value,
        ...(native ? ['native interface and perception stack'] : [])].join(', '));
    });
    chart.querySelector('.radar-empty').hidden = visible.size > 0;
  }
  legend.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.model;
    if (visible.has(id)) visible.delete(id);
    else visible.add(id);
    update();
    emphasize(hover.matches || button.matches(':focus-visible') ? id : null);
  });
  function selectAxis(event) {
    const target = event.target.closest('[data-axis]');
    if (!target) return;
    if (event.type === 'keydown') {
      if (event.repeat || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
    }
    const index = Number(target.dataset.axis);
    selectedAxis = index === selectedAxis ? null : index;
    update();
  }
  plot.addEventListener('click', selectAxis);
  plot.addEventListener('keydown', selectAxis);
  chart.addEventListener('pointerover', event => {
    if (hover.matches && event.pointerType !== 'touch') emphasize(event.target.closest('[data-model]')?.dataset.model);
  });
  chart.addEventListener('pointerleave', () => emphasize(null));
  legend.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) emphasize(event.target.dataset.model);
  });
  legend.addEventListener('focusout', () => emphasize(null));
  chart.querySelector('.radar-reset').addEventListener('click', () => {
    visible = new Set(defaults);
    selectedAxis = null;
    emphasize(null);
    update();
  });
  update();
})();
