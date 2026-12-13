const test = require('node:test');
const assert = require('node:assert/strict');
const { simulate, encodeScenario, decodeScenario } = require('./scheduler.js');

const job = (id, arrival, burst, priority = 1) => ({ id, arrival, burst, priority });
const intervals = result => result.timeline.map(({ processId, start, end }) => [processId, start, end]);

test('round robin admits arrivals before requeueing an expired quantum', () => {
  const result = simulate([job('A', 2, 5), job('B', 4, 2), job('C', 6, 1)], 'round-robin', 2);
  assert.deepEqual(intervals(result), [
    [null, 0, 2], ['A', 2, 4], ['B', 4, 6], ['A', 6, 8], ['C', 8, 9], ['A', 9, 10],
  ]);
  assert.deepEqual(result.processes, [
    { id: 'A', finish: 10, turnaround: 8, waiting: 3, response: 0 },
    { id: 'B', finish: 6, turnaround: 2, waiting: 0, response: 0 },
    { id: 'C', finish: 9, turnaround: 3, waiting: 2, response: 2 },
  ]);
  assert.equal(result.summary.utilization, 0.8);
});

test('preemptive priority interrupts for a higher priority while non-preemptive priority waits', () => {
  const workload = [job('A', 0, 5, 3), job('B', 1, 2), job('C', 2, 2)];
  assert.deepEqual(intervals(simulate(workload, 'priority')), [['A', 0, 5], ['B', 5, 7], ['C', 7, 9]]);
  assert.deepEqual(intervals(simulate(workload, 'preemptive-priority')), [
    ['A', 0, 1], ['B', 1, 3], ['C', 3, 5], ['A', 5, 9],
  ]);
});

test('arrival and input order break ties between jobs of equal priority', () => {
  const workload = [job('C', 2, 1), job('A', 1, 2), job('B', 1, 1)];
  for (const algorithm of ['round-robin', 'priority', 'preemptive-priority']) {
    assert.deepEqual(intervals(simulate(workload, algorithm, 3)), [
      [null, 0, 1], ['A', 1, 3], ['B', 3, 4], ['C', 4, 5],
    ]);
  }
});

test('schedules account for every tick, including idle gaps and a lone process', () => {
  const workload = [job('A', 0, 1), job('B', 10, 3, 2)];
  for (const algorithm of ['round-robin', 'priority', 'preemptive-priority']) {
    const output = simulate(workload, algorithm, 1);
    let end = 0;
    const cpuTicks = { A: 0, B: 0 };
    for (const piece of output.timeline) {
      assert.equal(piece.start, end);
      assert.ok(piece.end > piece.start);
      if (piece.processId !== null) cpuTicks[piece.processId] += piece.end - piece.start;
      end = piece.end;
    }
    assert.equal(output.finish, 13);
    assert.deepEqual(cpuTicks, { A: 1, B: 3 });
    assert.equal(output.summary.waiting, 0);
  }
});

test('rejects invalid workloads and a zero-length quantum', () => {
  assert.throws(() => simulate([], 'priority'), /between 1 and/);
  assert.throws(() => simulate([job('A', 0, 0)], 'priority'), /A burst/);
  assert.throws(() => simulate([job('A', 0, 1), job('A', 1, 1)], 'priority'), /unique/);
  assert.throws(() => simulate([job('A', 0, 1)], 'round-robin', 0), /Time quantum/);
});

test('a workload link preserves process IDs, queue order, and scheduler settings', () => {
  const scenario = { processes: [job('P4', 2, 5, 1), job('P1', 2, 2, 1)], quantum: 4, mode: 'preemptive-priority' };
  const link = new URL('https://example.com/lab/');
  link.hash = new URLSearchParams({ scenario: encodeScenario(scenario) }).toString();
  const restored = decodeScenario(new URLSearchParams(link.hash.slice(1)).get('scenario'));
  assert.deepEqual(restored, scenario);
  assert.deepEqual(simulate(restored.processes, restored.mode), simulate(scenario.processes, scenario.mode));
});

test('malformed, oversized, or out-of-range workloads fail before restoring the editor', () => {
  const valid = { version: 1, processes: [job('P1', 0, 1)], quantum: 1, mode: 'priority' };
  assert.throws(() => decodeScenario('broken'), SyntaxError);
  assert.throws(() => decodeScenario('a'.repeat(2049)), /Invalid workload link/);
  assert.throws(() => decodeScenario(JSON.stringify({ ...valid, version: 2 })), /Unsupported workload link/);
  assert.throws(() => decodeScenario(JSON.stringify({ ...valid, mode: 'round-robin' })), /Invalid priority mode/);
  assert.throws(() => decodeScenario(JSON.stringify({ ...valid, quantum: 0 })), /Time quantum/);
  assert.throws(() => decodeScenario(JSON.stringify({ ...valid, processes: [job('P1', 0, 101)] })), /P1 burst/);
  assert.throws(() => decodeScenario(JSON.stringify({ ...valid, processes: [job('unsafe-id', 0, 1)] })), /Invalid process label/);
});
