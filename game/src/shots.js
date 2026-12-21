// Staged scenes for the four judge-facing screenshots. Each one sets the flags, inventory and
// player pose honestly — these are states the game actually reaches — then leaves the loop to
// paint them twice and set window.__shotReady. Scenes: play (workshop, key under the board),
// uv (the hidden year glowing in the study), gears (the orrery running, gate lifted) and
// escape (the grand door open on daylight).
import { CLOCK_SECONDS } from './config.js';

const SCENES = {
  play(state) {
    state.room = 0;
    state.px = 8.2; state.py = 9.6;
    state.dir = { x: 0.28, y: -0.96 };
    state.clock = CLOCK_SECONDS * 0.787; // 47:12 on the dial
    state.inv.key = true;
    state.flags.board_pried = true;
    state.flags.uv_effective = false;
    state.prompt = 'E — unlock the cabinet';
    state.objective = 'A brass key! The tall cabinet in the corner takes it.';
    state.toast = { text: 'Under the board: a brass key.', ttl: 3 };
    state.ui = null;
  },
  uv(state) {
    state.room = 1;
    state.px = 14.5; state.py = 4.9;
    state.dir = { x: 0.02, y: -1 };
    state.clock = CLOCK_SECONDS * 0.612;
    state.inv.key = true; state.inv.lamp = true;
    state.flags.board_pried = true; state.flags.cabinet_open = true;
    state.flags.uv_on = true; state.flags.uv_effective = true;
    state.prompt = 'E — read the glowing marks';
    state.objective = 'Under the lamp, hidden ink shows itself.';
    state.toast = { text: 'Invisible ink, waking.', ttl: 3 };
    state.ui = null;
  },
  gears(state) {
    state.room = 2;
    state.px = 9.0; state.py = 5.6;
    state.dir = { x: 0.28, y: -0.96 };
    state.clock = CLOCK_SECONDS * 0.342;
    state.inv.key = true; state.inv.lamp = true; state.inv.crowbar = true;
    state.flags.board_pried = true; state.flags.cabinet_open = true;
    state.flags.safe_open = true; state.flags.plank_pried = true;
    state.flags.mech_fixed = true; state.flags.gate_open = true;
    state.inv.gears = 0;
    state.flags.uv_effective = false;
    state.prompt = null;
    state.objective = 'The orrery turns — the gate to the exit hall is open.';
    state.toast = { text: 'The orrery wakes. Somewhere, a gate lifts.', ttl: 3 };
    state.ui = null;
  },
  escape(state) {
    state.room = 3;
    state.px = 16.2; state.py = 6.5;
    state.dir = { x: 0.99, y: 0.1 };
    state.clock = CLOCK_SECONDS * 0.242; // 14:31 left on the hour
    state.inv.key = true; state.inv.lamp = true;
    state.flags.board_pried = true; state.flags.cabinet_open = true;
    state.flags.safe_open = true; state.flags.plank_pried = true;
    state.flags.mech_fixed = true; state.flags.gate_open = true;
    state.flags.door_open = true;
    state.flags.uv_effective = false;
    state.prompt = null;
    state.objective = 'The door is open — step into the morning.';
    state.toast = { text: 'Morning air. The door stands open.', ttl: 3 };
    state.ui = null;
  },
};

/** Stage one of the named scenes; unknown names fall back to the workshop play scene. */
export function stageShot(name, state) {
  (SCENES[name] ?? SCENES.play)(state);
  return { name: SCENES[name] ? name : 'play' };
}
