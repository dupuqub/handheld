// loop.js: the clock of the engine. The game advances in steps, not frames:
// STEPS_PER_SECOND fixed steps, driven by requestAnimationFrame.
// - At most one step per browser frame. A 60 Hz screen shows each step for 2 frames,
//   a 120 Hz one for 4; the frames in between draw nothing.
// - A machine too slow for 30 frames a second runs the game in slow motion: no step is
//   ever skipped or run twice in one frame, so the order of events never changes.
// - Stopped (pause, Dev Mode, hidden page) means no steps at all. Starting again owes no
//   time: there is no burst of steps to catch up.
// The same pattern as dupuqub/varpg (src/main.js), there at 60 steps a second.

export const STEPS_PER_SECOND = 30;
export const STEP_MS = 1000 / STEPS_PER_SECOND;
// A frame may come a little early (screen jitter): this much early still counts, so a
// 60 Hz screen steps on every second frame instead of sometimes on the third.
const EARLY_MS = 4;

// step(): advance the game by one step. draw(): paint the latest state (after a step).
// requestFrame / cancelFrame: injectable for tests (Node has no requestAnimationFrame).
export function createLoop({ step, draw, requestFrame = requestAnimationFrame, cancelFrame = cancelAnimationFrame }) {
  let running = false;
  let frameId = null;
  let last = null;        // timestamp of the previous frame
  let owed = 0;           // time not yet turned into steps, in ms
  const meter = { steps: 0, stepsPerSecond: 0, since: null };

  function frame(timestamp) {
    frameId = requestFrame(frame);
    if (last === null) last = timestamp;
    owed += timestamp - last;
    last = timestamp;
    if (owed < STEP_MS - EARLY_MS) return;
    // Keep the leftover, but never more than one step of it. A frame that came early
    // leaves a small debt (negative), so early frames never make the game faster.
    owed = Math.min(owed - STEP_MS, STEP_MS);
    step();
    draw();
    // Steps really run in the last full second (shown by the engine's debug line).
    if (meter.since === null) meter.since = timestamp;
    meter.steps += 1;
    if (timestamp - meter.since >= 1000) {
      meter.stepsPerSecond = Math.round(meter.steps * 1000 / (timestamp - meter.since));
      meter.steps = 0;
      meter.since = timestamp;
    }
  }

  return {
    meter,
    get running() { return running; },
    start() {
      if (running) return;
      running = true;
      last = null;
      owed = STEP_MS;   // the first frame steps at once
      meter.steps = 0;
      meter.since = null;
      frameId = requestFrame(frame);
    },
    stop() {
      running = false;
      if (frameId !== null) cancelFrame(frameId);
      frameId = null;
    },
  };
}
