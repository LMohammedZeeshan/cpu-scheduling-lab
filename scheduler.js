(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SchedulingLab = factory();
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const LIMITS = Object.freeze({ processes: 12, arrival: 100, burst: 100, priority: 9, quantum: 100 });
  const ALGORITHMS = ['round-robin', 'priority', 'preemptive-priority'];

  function simulate(processes, algorithm, quantum = 3) {
    if (!ALGORITHMS.includes(algorithm)) throw new RangeError('Choose a supported scheduling algorithm.');
    if (!Array.isArray(processes) || processes.length < 1 || processes.length > LIMITS.processes) {
      throw new RangeError(`Enter between 1 and ${LIMITS.processes} processes.`);
    }
    if (algorithm === 'round-robin') checkInteger(quantum, 1, LIMITS.quantum, 'Time quantum');

    const seen = new Set();
    const jobs = processes.map((process, order) => {
      const { id, arrival, burst, priority } = process;
      if (typeof id !== 'string' || !id.trim() || seen.has(id)) {
        throw new RangeError('Each process must have a unique, nonempty ID.');
      }
      seen.add(id);
      checkInteger(arrival, 0, LIMITS.arrival, `${id} arrival`);
      checkInteger(burst, 1, LIMITS.burst, `${id} burst`);
      checkInteger(priority, 1, LIMITS.priority, `${id} priority`);
      return { id, arrival, burst, priority, order, remaining: burst, firstRun: null, finish: null };
    });

    const pending = jobs.slice().sort(byArrival);
    const ready = [];
    const timeline = [];
    let time = 0;
    let next = 0;
    const roundRobin = algorithm === 'round-robin';
    const preemptive = algorithm === 'preemptive-priority';

    function admitArrivals() {
      while (next < pending.length && pending[next].arrival <= time) {
        ready.push(pending[next++]);
      }
    }

    admitArrivals();
    while (ready.length || next < pending.length) {
      if (!ready.length) {
        const arrival = pending[next].arrival;
        timeline.push({ processId: null, start: time, end: arrival });
        time = arrival;
        admitArrivals();
      }

      if (!roundRobin) ready.sort((a, b) => a.priority - b.priority || byArrival(a, b));
      const job = ready.shift();
      if (job.firstRun === null) job.firstRun = time;

      let runFor = job.remaining;
      if (roundRobin) runFor = Math.min(runFor, quantum);
      if (preemptive && next < pending.length) runFor = Math.min(runFor, pending[next].arrival - time);

      const end = time + runFor;
      const previous = timeline.at(-1);
      if (preemptive && previous?.processId === job.id) {
        previous.end = end;
      } else {
        timeline.push({ processId: job.id, start: time, end });
      }

      time = end;
      job.remaining -= runFor;
      admitArrivals();
      if (job.remaining) ready.push(job);
      else job.finish = time;
    }

    const results = jobs.map(job => ({
      id: job.id,
      finish: job.finish,
      turnaround: job.finish - job.arrival,
      waiting: job.finish - job.arrival - job.burst,
      response: job.firstRun - job.arrival,
    }));
    const average = key => results.reduce((sum, job) => sum + job[key], 0) / results.length;
    const busy = jobs.reduce((sum, job) => sum + job.burst, 0);
    return {
      timeline,
      processes: results,
      finish: time,
      summary: {
        waiting: average('waiting'),
        response: average('response'),
        turnaround: average('turnaround'),
        utilization: busy / time,
      },
    };
  }

  function byArrival(a, b) {
    return a.arrival - b.arrival || a.order - b.order;
  }

  function checkInteger(value, min, max, label) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(`${label} must be a whole number from ${min} to ${max}.`);
    }
  }

  return { simulate, LIMITS };
});
