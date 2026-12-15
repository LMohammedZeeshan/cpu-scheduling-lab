'use strict';

const { simulate, encodeScenario, decodeScenario, LIMITS } = window.SchedulingLab;
const example = [
  { id: 'P1', arrival: 0, burst: 8, priority: 3 },
  { id: 'P2', arrival: 1, burst: 4, priority: 1 },
  { id: 'P3', arrival: 2, burst: 2, priority: 2 },
  { id: 'P4', arrival: 5, burst: 3, priority: 1 },
];
const colors = ['#75d8c2', '#b9a9f5', '#ffbd7f', '#7bc8ff', '#f991b9', '#d4df8d', '#92aadf', '#e193ff', '#f8de93', '#8de5a8', '#ff9e97', '#a3d5df'];
const fields = [
  { name: 'arrival', label: 'arrival', min: 0, max: LIMITS.arrival },
  { name: 'burst', label: 'burst', min: 1, max: LIMITS.burst },
  { name: 'priority', label: 'priority', min: 1, max: LIMITS.priority },
];

const workload = document.querySelector('#workload');
const rows = document.querySelector('#processes');
const addButton = document.querySelector('#add-process');
const quantumInput = document.querySelector('#quantum');
const modeInput = document.querySelector('#priority-mode');
const error = document.querySelector('#form-error');
const announcement = document.querySelector('#announcement');
const shareStatus = document.querySelector('#share-status');
const shareFallback = document.querySelector('#share-fallback');
const shareUrl = document.querySelector('#share-url');
let nextId = 1;

function makeElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function createProcessRow(process) {
  const row = makeElement('tr');
  row.dataset.processId = process.id;
  const name = makeElement('th', process.id);
  name.scope = 'row';
  row.append(name);

  for (const field of fields) {
    const cell = makeElement('td');
    const input = makeElement('input');
    input.type = 'number';
    input.required = true;
    input.min = field.min;
    input.max = field.max;
    input.step = 1;
    input.value = process[field.name];
    input.name = field.name;
    input.setAttribute('aria-label', `${process.id} ${field.label}`);
    cell.append(input);
    row.append(cell);
  }

  const action = makeElement('td');
  const remove = makeElement('button', '×', 'remove-button');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Remove ${process.id}`);
  remove.addEventListener('click', () => {
    const nextRow = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    updateRowControls();
    const nextRemove = nextRow?.querySelector('button:enabled');
    (nextRemove || addButton).focus();
  });
  action.append(remove);
  row.append(action);
  return row;
}

function updateRowControls() {
  const count = rows.children.length;
  addButton.disabled = count >= LIMITS.processes;
  for (const button of rows.querySelectorAll('button')) button.disabled = count === 1;
}

function resetExample() {
  const url = new URL(window.location.href);
  const params = new URLSearchParams(url.hash.slice(1));
  if (params.has('scenario')) {
    params.delete('scenario');
    url.hash = params.toString();
    window.history.replaceState(null, '', url.href);
  }
  loadExample();
}

function loadExample() {
  loadWorkload({ processes: example, quantum: 3, mode: 'priority' });
}

function loadWorkload({ processes, quantum, mode }) {
  nextId = 1;
  rows.replaceChildren(...processes.map(createProcessRow));
  quantumInput.value = quantum;
  modeInput.value = mode;
  updateRowControls();
  runComparison();
}

function runComparison() {
  for (const input of workload.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
  error.hidden = true;
  shareFallback.hidden = true;
  shareStatus.textContent = '';
  announcement.textContent = '';

  for (const input of workload.querySelectorAll('input')) {
    if (!input.validity.valid) {
      const label = input.getAttribute('aria-label') || 'Time quantum';
      error.textContent = `${label} must be a whole number from ${input.min} to ${input.max}.`;
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
  }

  const processes = Array.from(rows.children, row => {
    const process = { id: row.dataset.processId };
    for (const field of fields) process[field.name] = row.querySelector(`[name="${field.name}"]`).valueAsNumber;
    return process;
  });
  const quantum = quantumInput.valueAsNumber;
  const mode = modeInput.value;
  const rr = simulate(processes, 'round-robin', quantum);
  const priority = simulate(processes, mode);
  const duration = Math.max(rr.finish, priority.finish);
  const palette = new Map(processes.map((job, index) => [job.id, colors[index]]));

  document.querySelector('#rr-setting').textContent = `Quantum ${quantum} ${quantum === 1 ? 'tick' : 'ticks'}`;
  document.querySelector('#priority-setting').textContent = modeInput.selectedOptions[0].textContent;
  renderSchedule(document.querySelector('#rr-result'), rr, duration, palette);
  renderSchedule(document.querySelector('#priority-result'), priority, duration, palette);
  renderMetrics(rr, priority, palette);
  announcement.textContent = `Comparison updated for ${processes.length} ${processes.length === 1 ? 'process' : 'processes'}.`;
  return { processes, quantum, mode };
}

function renderSchedule(container, result, duration, palette) {
  const chart = makeElement('div', undefined, 'timeline');
  chart.setAttribute('aria-hidden', 'true');
  const track = makeElement('div', undefined, 'track');
  const axis = makeElement('div', undefined, 'axis');
  const intervalList = makeElement('ol', undefined, 'interval-list');

  for (const interval of result.timeline) {
    const { processId, start, end } = interval;
    const name = processId === null ? 'Idle' : processId;
    const width = ((end - start) / duration) * 100;
    const segment = makeElement('span', width >= 6 ? name : undefined, 'segment');
    segment.style.left = `${(start / duration) * 100}%`;
    segment.style.width = `${width}%`;
    if (processId === null) segment.classList.add('idle');
    else segment.style.backgroundColor = palette.get(processId);
    segment.title = `${name}, tick ${start} to ${end}`;
    track.append(segment);
    intervalList.append(makeElement('li', `${start}–${end} · ${name}`));
  }

  const divisions = Math.min(duration, 5);
  for (let index = 0; index <= divisions; index++) {
    const tick = Math.round((index * duration) / divisions);
    const label = makeElement('span', tick);
    label.style.left = `${(tick / duration) * 100}%`;
    axis.append(label);
  }
  chart.append(track, axis);

  const intervals = makeElement('details', undefined, 'intervals');
  intervals.append(makeElement('summary', 'Execution intervals'), intervalList);

  const summary = makeElement('dl', undefined, 'stats');
  const metrics = [
    ['Avg. wait', result.summary.waiting.toFixed(2)],
    ['Avg. response', result.summary.response.toFixed(2)],
    ['Avg. turnaround', result.summary.turnaround.toFixed(2)],
    ['CPU busy', `${Math.round(result.summary.utilization * 100)}%`],
  ];
  for (const [label, value] of metrics) {
    const group = makeElement('div');
    group.append(makeElement('dt', label), makeElement('dd', value));
    summary.append(group);
  }

  container.replaceChildren(chart, intervals, summary);
}

function renderMetrics(rr, priority, palette) {
  const metrics = rr.processes.map((job, index) => {
    const row = makeElement('tr');
    const name = makeElement('th', undefined, 'process-name');
    name.scope = 'row';
    const swatch = makeElement('span', undefined, 'swatch');
    swatch.style.backgroundColor = palette.get(job.id);
    swatch.setAttribute('aria-hidden', 'true');
    name.append(swatch, job.id);
    row.append(name);
    for (const record of [job, priority.processes[index]]) {
      row.append(...['waiting', 'response', 'turnaround'].map(key => makeElement('td', record[key])));
    }
    return row;
  });
  document.querySelector('#metrics').replaceChildren(...metrics);
}

document.querySelector('#load-example').addEventListener('click', resetExample);
document.querySelector('#share-workload').addEventListener('click', async () => {
  const scenario = runComparison();
  if (!scenario) return;
  const url = new URL(window.location.href);
  const params = new URLSearchParams(url.hash.slice(1));
  params.set('scenario', encodeScenario(scenario));
  url.hash = params.toString();
  try {
    await navigator.clipboard.writeText(url.href);
    shareFallback.hidden = true;
    shareStatus.textContent = 'Workload link copied.';
  } catch {
    shareUrl.value = url.href;
    shareFallback.hidden = false;
    shareStatus.textContent = 'Select and copy the workload link below.';
    shareUrl.focus();
    shareUrl.select();
  }
});
addButton.addEventListener('click', () => {
  while (rows.querySelector(`[data-process-id="P${nextId}"]`)) nextId++;
  const row = createProcessRow({ id: `P${nextId++}`, arrival: 0, burst: 1, priority: 1 });
  rows.append(row);
  updateRowControls();
  row.querySelector('input').focus();
});
workload.addEventListener('submit', event => {
  event.preventDefault();
  runComparison();
});
function restoreWorkload() {
  const sharedScenario = new URLSearchParams(window.location.hash.slice(1)).get('scenario');
  if (sharedScenario === null) {
    loadExample();
    return;
  }
  try {
    loadWorkload(decodeScenario(sharedScenario));
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof RangeError)) throw error;
    loadExample();
    shareStatus.textContent = 'This workload link could not be loaded. The example is shown instead.';
  }
}

window.addEventListener('hashchange', restoreWorkload);
restoreWorkload();
