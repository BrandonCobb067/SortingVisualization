'use strict';

const byId = id => document.getElementById(id);
const imageMode = document.body.dataset.mode === 'image';
const workspace = document.querySelector('.workspace');
const view = byId('view');
const ctx = view.getContext('2d');
const original = byId('original');
const size = byId('size');
const speed = byId('speed');
const algorithm = byId('algorithm');
const play = byId('play');
const step = byId('step');
const status = byId('status');
const speeds = [8, 30, 120, 600, 2400, 12000];
const descriptions = {
  insertion: 'Moves each item left into the sorted prefix. Worst case O(n²).',
  merge: 'Splits the list and merges sorted groups. O(n log n), with temporary storage.',
  heap: 'Builds a max heap, then moves the largest remaining item into place. O(n log n).',
  bubble: 'Swaps adjacent items that are out of order. Worst case O(n²).'
};

let seed, values, iterator, source;
let frame = null;
let lastTime = null;
let budget = 0;
let comparisons = 0;
let updates = 0;
let completed = false;
let active = [];
let uploadVersion = 0;
const dirty = new Set();

function setState(message) {
  status.textContent = message;
  play.textContent = frame !== null ? 'Pause' : iterator ? 'Resume' : 'Start sort';
  step.disabled = frame !== null || completed;
  play.disabled = completed;
}

function syncCounters() {
  byId('comparisons').textContent = comparisons.toLocaleString();
  byId('updates').textContent = updates.toLocaleString();
}

function updateLabels() {
  byId('size-value').textContent = imageMode ? size.value + ' × ' + size.value : size.value;
  byId('speed-value').textContent = Number(speed.value) === speeds.length ? 'Max' : speed.value + ' / 6';
  byId('method').textContent = algorithm.selectedOptions[0].textContent;
  byId('explanation').textContent = descriptions[algorithm.value];
}

function drawBars() {
  const width = view.width, height = view.height;
  const stride = width / values.length;
  const gap = Math.min(stride * .25, 5 * (devicePixelRatio || 1));
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#27354b';
  ctx.beginPath();
  for (let i = 1; i < 5; i++) {
    ctx.moveTo(0, height * i / 5);
    ctx.lineTo(width, height * i / 5);
  }
  ctx.stroke();
  const paint = ctx.createLinearGradient(0, height, 0, 0);
  paint.addColorStop(0, '#7770de');
  paint.addColorStop(1, '#78dff2');
  for (let i = 0; i < values.length; i++) {
    const barHeight = height * (.05 + .9 * (values[i] + 1) / values.length);
    ctx.fillStyle = completed ? '#a9f2cb' : active.includes(i) ? '#ffd495' : paint;
    ctx.fillRect(i * stride + gap / 2, height - barHeight, Math.max(1, stride - gap), barHeight);
  }
}

function drawTile(index) {
  const grid = Number(size.value);
  const width = view.width / grid, height = view.height / grid;
  const value = values[index];
  const x = index % grid * width, y = Math.floor(index / grid) * height;
  const sx = value % grid * width, sy = Math.floor(value / grid) * height;
  ctx.clearRect(x, y, width, height);
  ctx.drawImage(original, sx, sy, width, height, x, y, width, height);
  if (!completed && active.includes(index)) {
    ctx.fillStyle = '#b9f4ff55';
    ctx.fillRect(x, y, width, height);
  }
}

function paint(full = false) {
  if (imageMode) {
    if (full) values.forEach((_, i) => drawTile(i));
    else dirty.forEach(drawTile);
  } else {
    drawBars();
  }
  dirty.clear();
}

function pause() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  lastTime = null;
  budget = 0;
}

function reset() {
  pause();
  values = seed.slice();
  iterator = null;
  completed = false;
  active = [];
  comparisons = updates = 0;
  syncCounters();
  updateLabels();
  paint(true);
  setState('Ready to sort');
}

function shuffle() {
  const count = Number(size.value);
  seed = Sorting.shuffled(imageMode ? count * count : count);
  reset();
}

function advance(count) {
  iterator ||= Sorting.operations(values, algorithm.value);
  if (imageMode) active.forEach(i => dirty.add(i));
  for (let i = 0; i < count; i++) {
    const next = iterator.next();
    if (next.done) {
      iterator = null;
      completed = true;
      active = [];
      break;
    }
    const operation = next.value;
    active = operation.indices;
    if (operation.kind === 'compare') comparisons++;
    else {
      updates++;
      Sorting.apply(values, operation);
      if (imageMode) active.forEach(index => dirty.add(index));
    }
  }
  if (imageMode) active.forEach(i => dirty.add(i));
  paint();
  syncCounters();
}

function tick(time) {
  const elapsed = lastTime === null ? 16 : Math.min(50, time - lastTime);
  lastTime = time;
  budget += elapsed * speeds[Number(speed.value) - 1] / 1000;
  const count = Math.min(600, Math.floor(budget));
  budget -= count;
  if (count > 0) advance(count);
  if (completed) {
    pause();
    setState('Sort complete');
  } else {
    frame = requestAnimationFrame(tick);
  }
}

function renderSource() {
  const limit = 720;
  const scale = Math.min(1, limit / Math.max(source.width, source.height));
  const grid = Number(size.value);
  const width = Math.max(grid, Math.round(source.width * scale / grid) * grid);
  const height = Math.max(grid, Math.round(source.height * scale / grid) * grid);
  original.width = view.width = width;
  original.height = view.height = height;
  original.getContext('2d').drawImage(source, 0, 0, width, height);
}

function sampleImage() {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 480;
  const surface = canvas.getContext('2d');
  const sky = surface.createLinearGradient(0, 0, 0, 480);
  sky.addColorStop(0, '#302659');
  sky.addColorStop(.63, '#b371a5');
  sky.addColorStop(1, '#f5b48e');
  surface.fillStyle = sky;
  surface.fillRect(0, 0, 720, 480);
  surface.fillStyle = '#ffdba2';
  surface.beginPath();
  surface.arc(515, 145, 66, 0, Math.PI * 2);
  surface.fill();
  const layers = [
    ['#4a4a77', [310, 170, 285, 128, 302, 213, 318]],
    ['#2a526e', [342, 260, 330, 224, 362, 265, 345]],
    ['#153d51', [376, 339, 396, 301, 379, 328, 340]]
  ];
  for (const [color, heights] of layers) {
    surface.fillStyle = color;
    surface.beginPath();
    surface.moveTo(0, 480);
    heights.forEach((y, i) => surface.lineTo(i * 120, y));
    surface.lineTo(720, 480);
    surface.fill();
  }
  return canvas;
}

async function upload(file) {
  if (!file) return;
  const version = ++uploadVersion;
  pause();
  setState('Loading image…');
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    if (version !== uploadVersion) return;
    source = image;
    renderSource();
    shuffle();
  } catch {
    if (version === uploadVersion) setState('Could not open that image. Try PNG, JPEG, or WebP.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function resizeBars() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(view.clientWidth * ratio));
  const height = Math.max(1, Math.round(view.clientHeight * ratio));
  if (view.width !== width) view.width = width;
  if (view.height !== height) view.height = height;
  if (values) paint();
}

play.addEventListener('click', () => {
  if (frame !== null) {
    pause();
    setState('Paused');
  } else {
    frame = requestAnimationFrame(tick);
    setState('Sorting…');
  }
});
step.addEventListener('click', () => {
  advance(1);
  setState(completed ? 'Sort complete' : 'Paused after one operation');
});
byId('shuffle').addEventListener('click', shuffle);
byId('reset').addEventListener('click', reset);
algorithm.addEventListener('change', reset);
size.addEventListener('input', () => {
  if (imageMode) renderSource();
  shuffle();
});
speed.addEventListener('input', () => {
  budget = 0;
  updateLabels();
});

if (imageMode) {
  const photo = byId('photo');
  photo.addEventListener('change', () => {
    upload(photo.files[0]);
    photo.value = '';
  });
  byId('sample').addEventListener('click', () => {
    uploadVersion++;
    source = sampleImage();
    renderSource();
    shuffle();
  });
  document.addEventListener('dragover', event => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    document.body.classList.toggle('drag-over', workspace.contains(event.target));
  });
  document.addEventListener('dragleave', event => {
    if (!workspace.contains(event.relatedTarget)) document.body.classList.remove('drag-over');
  });
  document.addEventListener('drop', event => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    document.body.classList.remove('drag-over');
    if (workspace.contains(event.target)) upload(event.dataTransfer.files[0]);
  });
  source = sampleImage();
  renderSource();
} else {
  resizeBars();
  new ResizeObserver(resizeBars).observe(view);
}
shuffle();
