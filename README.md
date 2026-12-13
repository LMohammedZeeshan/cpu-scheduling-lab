# CPU Scheduling Lab

CPU Scheduling Lab is a browser exercise for operating systems students. It runs round robin and priority scheduling on one editable workload so you can compare their execution timelines and measure what changed for each process.

## Run the lab

Try the [live lab](https://lmohammedzeeshan.github.io/cpu-scheduling-lab/) or open `index.html` in a modern browser. The lab runs offline without a server, dependencies, or an account.

Start with the example workload. Switch priority scheduling to **Preemptive**, run the comparison again, then watch what happens when P2 arrives at tick 1. Try changing the round robin quantum from 3 ticks to 1 and compare P2's response time. The **Execution intervals** lists give the exact start and end tick for each CPU turn.

## Share a workload or give feedback

On the live lab, use **Copy workload link** to share the current processes, round robin quantum, and priority mode. The link stores the settings after the `#` in the URL, so another browser can reproduce the result. If the clipboard is unavailable, a link appears for manual copying. Use the live site when sharing a link with someone else.

If a timeline or result is unclear, [open an issue](https://github.com/LMohammedZeeshan/cpu-scheduling-lab/issues/new) with the workload link, what you expected, and what you saw.

## Scheduling rules

- Each process has one CPU burst. Lower priority numbers run first. Ties go to the earlier arrival, then to the earlier row in the workload.
- In preemptive priority mode, a newly arrived process interrupts the current process only if it has a higher priority.
- In round robin, processes arriving by the end of a time slice join the ready queue before the unfinished process goes back on the queue.
- The timelines include idle ticks. The model uses one CPU and assumes no context-switch overhead, I/O, or priority aging.

Waiting time is turnaround minus CPU burst. Response time is the delay from arrival to the first CPU turn. Turnaround is the delay from arrival to completion.

## Run the tests

With Node.js 18 or newer, run `node --test scheduler.test.cjs` in this directory. The tests cover quantum boundaries, both priority modes, ties, idle intervals, and invalid input. The simulator lives in `scheduler.js` and runs in both the browser and Node.js.

The lab grew out of an earlier [C scheduling exercise](https://github.com/LMohammedZeeshan/Priority-and-Round-Robin-Scheduling.). It is available under the [MIT License](LICENSE).
