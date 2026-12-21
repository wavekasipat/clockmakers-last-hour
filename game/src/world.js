// The four rooms of the clockmaker's workshop: author-drawn ASCII maps, prop anchors, the
// player circle, collision, door transitions and the countdown. Rules live here; presentation
// lives in render.js. A '>' on the east wall leads to the next room, 'G' is the orrery gate
// (opens only when the mechanism runs again) and 'X' is the grand door that ends the game.
import { CLOCK_SECONDS, INTERACT_RANGE, ROOM_H, ROOM_W, SAFE_CODE, TILE, UV_RANGE, WALK_SPEED } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_WIN = 1 << 0;
export const EVENT_LOSE = 1 << 1;
export const EVENT_SFX = 1 << 2; // state.sfx holds the name of a sound to play once

const MAPS = [
  // 0 — The Workshop: loose floorboard, locked cabinet, benches and drawers.
  [
    '####################',
    '#........##........#',
    '#........##........#',
    '#...#..........#...#',
    '#...#..........#...#',
    '#..................#',
    '#..................>',
    '#..................#',
    '#.....#......#.....#',
    '#.....#......#.....#',
    '#........##........#',
    '#........##........#',
    '####################',
  ],
  // 1 — The Study: wall clock, blank wall (invisible ink), the safe, desk, shelves.
  [
    '####################',
    '#..#................#',
    '#..#.........#......#',
    '#..#.........#......#',
    '#...................#',
    '#...................#',
    '<...................>',
    '#...................#',
    '#......#............#',
    '#......#.......#....#',
    '#..............#....#',
    '#...................#',
    '####################',
  ],
  // 2 — The Gear Hall: the broken orrery, a crooked plank, display case, the gate.
  [
    '####################',
    '#.........#........#',
    '#.........#........#',
    '#..................#',
    '#..................#',
    '#..................#',
    '<..................G',
    '#..................#',
    '#....#........#....#',
    '#....#........#....#',
    '#.........##.......#',
    '#.........##.......#',
    '####################',
  ],
  // 3 — The Exit Hall: coats, the rug, and the grand door with its great brass handle.
  [
    '####################',
    '#........#.........#',
    '#........#.........#',
    '#..................#',
    '#.....#............#',
    '#.....#............#',
    '<..................X',
    '#..................#',
    '#..............#...#',
    '#..............#...#',
    '#....##............#',
    '#....##............#',
    '####################',
  ],
];

const ROOM_NAMES = ['The Workshop', 'The Study', 'The Gear Hall', 'The Exit Hall'];

/** Prop catalogue: kind drives the renderer and the interaction handler in puzzles.js. */
const PROPS = [
  { room: 0, id: 'board', x: 9.5, y: 10.5, r: 0.9, label: 'a loose floorboard' },
  { room: 0, id: 'cabinet', x: 17.2, y: 3.6, r: 0.9, label: 'a locked cabinet' },
  { room: 0, id: 'bench', x: 3.4, y: 4.2, r: 0.9, label: 'the workbench' },
  { room: 0, id: 'drawers', x: 10.5, y: 1.4, r: 0.9, label: 'a wall of small drawers' },
  { room: 0, id: 'window', x: 2.6, y: 1.2, r: 0.9, label: 'the window' },
  { room: 1, id: 'clock', x: 7.2, y: 2.6, r: 0.9, label: 'the tall case clock' },
  { room: 1, id: 'inkwall', x: 14.5, y: 2.8, r: 1.2, label: 'a blank stretch of wall' },
  { room: 1, id: 'safe', x: 18.1, y: 5.6, r: 0.9, label: 'the wall safe' },
  { room: 1, id: 'desk', x: 9.2, y: 8.8, r: 0.9, label: 'the desk' },
  { room: 1, id: 'shelf', x: 2.6, y: 3.4, r: 0.9, label: 'the bookshelf' },
  { room: 2, id: 'plank', x: 6.5, y: 10.6, r: 0.9, label: 'a crooked floor plank' },
  { room: 2, id: 'orrery', x: 10.6, y: 4.4, r: 1.1, label: 'the great orrery' },
  { room: 2, id: 'case', x: 16.4, y: 9.6, r: 0.9, label: 'the display case' },
  { room: 3, id: 'coats', x: 9.6, y: 1.4, r: 0.9, label: 'the coat stand' },
  { room: 3, id: 'rug', x: 10.2, y: 8.2, r: 0.9, label: 'the woven rug' },
  { room: 3, id: 'window', x: 4.5, y: 1.2, r: 0.9, label: 'the tall window' },
  { room: 3, id: 'granddoor', x: 18.0, y: 6.5, r: 1.3, label: 'the grand door' },
];

export function createWorld(random) {
  const state = {
    random,
    screenName: '',
    room: 0,
    px: 4.5, py: 6.5,      // player centre, tile units
    dir: { x: 1, y: 0 },
    clock: CLOCK_SECONDS,
    inv: { key: false, lamp: false, crowbar: false, gears: 0 },
    flags: {
      board_pried: false, key_taken: false, cabinet_open: false,
      uv_on: false, code_seen: false, safe_open: false,
      plank_pried: false, gear_b: false, mech_fixed: false,
      gate_open: false, door_open: false, escaped: false, timeout: false,
    },
    ui: null,             // {type:'note',title,text} | {type:'keypad',entry:''} | null
    prompt: null,         // interaction prompt shown by the HUD
    objective: 'The floorboard by the bench looks loose. Escape the workshop.',
    toast: null,          // {text, ttl}
    sfx: null,            // sound name consumed by main.js each step
    dust: Array.from({ length: 90 }, () => ({
      x: random.range(0, ROOM_W), y: random.range(0, ROOM_H),
      vx: random.range(-0.05, 0.05), vy: random.range(-0.02, 0.05),
      s: random.range(0.6, 1.8), a: random.range(0.08, 0.3),
    })),
    stats: { examines: 0, wrongCodes: 0 },
    best: 0,
  };
  let event = EVENT_NONE;
  let tickAccumulator = 0;

  function toast(text) {
    state.toast = { text, ttl: 3.4 };
  }

  function sfx(name) { state.sfx = name; }

  /** True when a tile can be walked. 'G' and 'X' behave as walls until their flags open them. */
  function walkable(room, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= ROOM_W || ty >= ROOM_H) return false;
    const ch = MAPS[room][ty][tx];
    if (ch === '#') return false;
    if (ch === 'G') return state.flags.gate_open;
    if (ch === 'X') return state.flags.door_open;
    return true;
  }

  /** Circle-vs-grid collision, axis separated so sliding along walls feels right. */
  function move(dx, dy) {
    const r = 0.3;
    const tryAxis = (ax, amount) => {
      if (!amount) return;
      const nx = state.px + (ax === 0 ? amount : 0);
      const ny = state.py + (ax === 1 ? amount : 0);
      const minX = Math.floor(nx - r), maxX = Math.floor(nx + r);
      const minY = Math.floor(ny - r), maxY = Math.floor(ny + r);
      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (!walkable(state.room, tx, ty)) {
            // Walking onto a door tile is allowed only through its open face; walls block.
            const ch = MAPS[state.room][ty] && MAPS[state.room][ty][tx];
            const isDoor = ch === '>' || ch === '<' || ch === 'G' || ch === 'X';
            if (!isDoor) return;
          }
        }
      }
      state.px = nx; state.py = ny;
    };
    tryAxis(0, dx);
    tryAxis(1, dy);
  }

  /** Door transitions: stepping past the room edge through a door moves to the next room. */
  function checkDoors() {
    const tx = Math.floor(state.px), ty = Math.floor(state.py);
    const ch = MAPS[state.room][ty] && MAPS[state.room][ty][tx];
    if (ch === '>' ) {
      if (state.room < 3) { state.room += 1; state.px = 1.2; state.py = ty + 0.5; sfx('door'); noteRoom(); }
    } else if (ch === '<') {
      if (state.room > 0) { state.room -= 1; state.px = ROOM_W - 1.2; state.py = ty + 0.5; sfx('door'); noteRoom(); }
    } else if (ch === 'X' && state.flags.door_open) {
      state.flags.escaped = true;
      event |= EVENT_WIN;
    }
  }

  function noteRoom() {
    toast(ROOM_NAMES[state.room]);
  }

  /** The prop the player can interact with right now, or null. */
  function interactTarget() {
    let best = null, bestD = INTERACT_RANGE + 0.35;
    for (const p of PROPS) {
      if (p.room !== state.room) continue;
      const d = Math.hypot(p.x - state.px, p.y - state.py);
      if (d < Math.min(bestD, p.r + INTERACT_RANGE)) { best = p; bestD = d; }
    }
    return best;
  }

  function refreshPrompt() {
    if (state.ui) { state.prompt = null; return; }
    const p = interactTarget();
    state.prompt = p ? describeAction(p) : null;
  }

    /** The prompt verb depends on what has been solved already. */
  function describeAction(p) {
    const f = state.flags, inv = state.inv;
    switch (p.id) {
      case 'board': return f.board_pried ? null : 'E — pry the loose floorboard';
      case 'cabinet': return f.cabinet_open ? null : (inv.key ? 'E — unlock the cabinet' : 'E — try the cabinet');
      case 'inkwall': return !inv.lamp ? 'E — a blank wall' : (f.uv_effective ? (f.code_seen ? null : 'E — read the glowing marks') : 'E — the wall (a lamp might help)');
      case 'safe': return f.safe_open ? null : 'E — the wall safe';
      case 'plank': return f.plank_pried ? null : (inv.crowbar ? 'E — pry the plank' : 'E — a plank, nailed fast');
      case 'orrery': return f.mech_fixed ? null : (inv.gears >= 2 ? 'E — fit the gearwheels' : 'E — the stopped orrery');
      case 'granddoor': return f.door_open ? null : 'E — turn the great handle';
      case 'clock': return null; // the dial is read at a glance; no prompt needed
      default: return `E — examine ${p.label}`;
    }
  }

  /** Run the interaction with the current target; dialogs open, puzzles resolve. */
  function interact() {
    if (state.ui) return;
    const p = interactTarget();
    if (!p) return;
    const f = state.flags, inv = state.inv;
    switch (p.id) {
      case 'board':
        if (!f.board_pried) {
          f.board_pried = true;
          inv.key = true;
          state.objective = 'Something glints under the board — a small brass key.';
          sfx('pry'); toast('Under the board: a brass key.');
        }
        break;
      case 'cabinet':
        if (!f.cabinet_open && inv.key) {
          f.cabinet_open = true; inv.lamp = true;
          state.objective = 'An ultraviolet lamp. Under its light, hidden ink shows itself.';
          sfx('unlock'); toast('The cabinet opens: an ultraviolet lamp.');
        } else if (!f.cabinet_open) {
          sfx('error'); toast('Locked tight. It wants a small key.');
        }
        break;
      case 'inkwall':
        if (inv.lamp && state.flags.uv_effective && !f.code_seen) {
          f.code_seen = true;
          state.objective = `The safe code is ${SAFE_CODE} — the wall safe in the study.`;
          sfx('reveal'); toast(`Invisible ink: "${SAFE_CODE}".`);
        } else if (inv.lamp && !state.flags.uv_on) {
          toast('Blank. The desk letter said the maker wrote in milk — press F.');
        } else {
          sfx('note'); toast('A blank stretch of wall.');
        }
        break;
      case 'safe':
        if (!f.safe_open) {
          state.ui = { type: 'keypad', entry: '' };
        }
        break;
      case 'plank':
        if (!f.plank_pried && inv.crowbar) {
          f.plank_pried = true; f.gear_b = true; inv.gears += 1;
          state.objective = 'A second gearwheel! The great orrery is missing two.';
          sfx('pry'); toast('Beneath the plank: a second gearwheel.');
        } else if (!f.plank_pried) {
          sfx('error'); toast('Nailed fast. Something to pry with would help.');
        }
        break;
      case 'orrery':
        if (!f.mech_fixed && inv.gears >= 2) {
          f.mech_fixed = true; f.gate_open = true; inv.gears = 0;
          state.objective = 'The orrery turns — the gate to the exit hall is open.';
          sfx('gears'); toast('The orrery wakes. Somewhere, a gate lifts.');
        } else if (!f.mech_fixed) {
          sfx('note'); state.ui = { type: 'note', title: 'The Orrery', text: 'A model of the planets, stopped. Two gearwheels are missing from its train.' };
        }
        break;
      case 'granddoor':
        if (!f.door_open) {
          f.door_open = true;
          state.objective = 'Morning light. Walk out.';
          sfx('gears'); toast('The great handle turns. The door swings wide.');
        }
        break;
      case 'window': toast('Rain writes on the glass.'); sfx('note'); break;
      case 'bench': toast('Files, pliers, a half-cut gear — the day stopped mid-thought.'); sfx('note'); break;
      case 'drawers': toast('Springs, screws, one drawer full of keys that fit nothing here.'); sfx('note'); break;
      case 'clock': toast(`The case clock reads ${readClock()} — the same hour the door will keep.`); sfx('note'); break;
      case 'desk': toast('A letter, unfinished: "the milk trick, for the year we opened —"'); sfx('note'); break;
      case 'shelf': toast('Horology, vol. I–IX. Volume IV hides a hollow.'); sfx('note'); break;
      case 'case': toast('Model ships in bottles, each one a few minutes off true time.'); sfx('note'); break;
      case 'coats': toast('Coats for weather that never came. One pocket holds chalk.'); sfx('note'); break;
      case 'rug': toast('Woven in the pattern of the orrery — planets, gears, an open door.'); sfx('note'); break;
      default: break;
    }
    state.stats.examines += 1;
  }

  function readClock() {
    const total = Math.max(0, Math.round(state.clock));
    const m = Math.floor(total / 60), s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /** Keypad input: digits build the entry, Enter/OK checks, C clears, Backspace erases. */
  function keypadKey(key) {
    const ui = state.ui;
    if (!ui || ui.type !== 'keypad') return;
    if (key === 'Escape') { state.ui = null; return; }
    if (key === 'Backspace') { ui.entry = ui.entry.slice(0, -1); sfx('dial'); return; }
    if (key === 'C') { ui.entry = ''; sfx('dial'); return; }
    if (key === 'Enter' || key === 'OK') {
      if (ui.entry === SAFE_CODE) {
        state.flags.safe_open = true;
        state.inv.crowbar = true; state.inv.gears += 1;
        state.ui = null;
        state.objective = 'A crowbar and a gearwheel. The gear hall has a use for both.';
        sfx('unlock'); toast('The safe swings open: a crowbar, a gearwheel.');
      } else {
        state.stats.wrongCodes += 1;
        ui.entry = '';
        sfx('error'); toast('The dial resists.');
      }
      return;
    }
    if (/^[0-9]$/.test(key) && ui.entry.length < 4) { ui.entry += key; sfx('dial'); }
  }

  function step(dt, moveDir, actions, clicks) {
    event = EVENT_NONE;
    state.sfx = null;
    if (state.toast) { state.toast.ttl -= dt; if (state.toast.ttl <= 0) state.toast = null; }

    // The clockmaker's hour runs only while the escape is live.
    tickAccumulator += dt;
    state.clock -= dt;
    if (Math.floor(state.clock) !== Math.floor(state.clock + dt)) sfx('tick');
    if (state.clock <= 0 && !state.flags.escaped) {
      state.clock = 0;
      state.flags.timeout = true;
      event |= EVENT_LOSE;
      return event;
    }

    if (moveDir && (moveDir.x || moveDir.y) && !state.ui) {
      state.dir = moveDir;
      move(moveDir.x * WALK_SPEED * dt, moveDir.y * WALK_SPEED * dt);
      checkDoors();
    }
    // The UV lamp's light exists only while it is raised (F) and owned.
    state.flags.uv_effective = state.inv.lamp && state.flags.uv_on;
    refreshPrompt();
    return event;
  }

  /** F raises or lowers the UV lamp once it is owned. */
  function toggleUv() {
    if (!state.inv.lamp) { sfx('error'); toast('No lamp to raise yet.'); return; }
    state.flags.uv_on = !state.flags.uv_on;
    sfx('note');
    toast(state.flags.uv_on ? 'The UV lamp hums on.' : 'The UV lamp dims off.');
  }

  return {
    state,
    reset() {
      const fresh = createWorld(state.random);
      Object.assign(state, fresh.state, { best: state.best, random: state.random });
    },
    step,
    interact,
    interactTarget,
    keypadKey,
    toggleUv,
    readClock,
    roomName: () => ROOM_NAMES[state.room],
    consumeEvent() { const e = event; event = EVENT_NONE; return e; },
    takeSfx() { const s = state.sfx; state.sfx = null; return s; },
    uvInRange() {
      const ink = PROPS.find((p) => p.id === 'inkwall');
      return Math.hypot(ink.x - state.px, ink.y - state.py) <= UV_RANGE;
    },
    propsOf(room) { return PROPS.filter((p) => p.room === room); },
    MAPS,
  };
}
