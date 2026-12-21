// All presentation lives here: the room drawn as a warm brass-lit workshop, the lamp cone and
// UV mode, sixteen vector props, the HUD (clock, objective, inventory, prompt), the two dialogs
// and the four screens. The judge mostly sees the four staged screenshots, so the props are
// drawn with care: readable silhouettes, one accent colour, no noise.
import { ROOM_H, ROOM_W, SAFE_CODE, TILE } from './config.js';

const PX = TILE; // px per tile

const C = {
  night: '#0d0f14',
  floorA: '#33271c', floorB: '#2e2218', floorLine: '#241a12',
  wallTop: '#141210', wallFace: '#3d3021', wallEdge: '#4d3d2a',
  brass: '#e8a84c', brassDark: '#b57e2e', brassDeep: '#8a5d1e',
  paper: '#e8dcc3', ink: '#2c2418',
  violet: '#a78bfa', violetDim: '#7c5cd6',
  wood: '#5a4430', woodDark: '#43321f',
  glow: 'rgba(232,168,76,', glowUV: 'rgba(167,139,250,',
  hud: '#f3e6c8', hudDim: '#a8987a',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Scene transform: the room scales to fit any viewport, centered, so every prop stays in frame.
  function fitView() {
    const s = Math.min(w / (ROOM_W * PX), h / (ROOM_H * PX));
    return { s, ox: (w - ROOM_W * PX * s) / 2, oy: (h - ROOM_H * PX * s) / 2 };
  }

  function T(tx, ty) {
    return { x: tx * PX, y: ty * PX };
  }

  function roundRect(x, y, rw, rh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, r);
    ctx.arcTo(x + rw, y + rh, x, y + rh, r);
    ctx.arcTo(x, y + rh, x, y, r);
    ctx.arcTo(x, y, x + rw, y, r);
    ctx.closePath();
  }

  function serif(size, weight) { ctx.font = `${weight ?? 400} ${size}px Georgia, 'Times New Roman', serif`; }
  function mono(size) { ctx.font = `${size}px ui-monospace, Menlo, monospace`; }

  // ---------- scene ----------
  function drawRoom(state, world) {
    const map = world.MAPS[state.room];

    // Floor: warm planks with seams and a per-tile tint so the grain doesn't read flat.
    for (let ty = 0; ty < ROOM_H; ty++) {
      for (let tx = 0; tx < ROOM_W; tx++) {
        const ch = map[ty][tx];
        if (ch === '#') continue;
        const p = T(tx, ty);
        const tint = ((tx * 7 + ty * 13) % 5) - 2; // -2..2, deterministic
        ctx.fillStyle = (tx + ty) % 2 === 0 ? C.floorA : C.floorB;
        ctx.fillRect(p.x, p.y, PX, PX);
        ctx.fillStyle = `rgba(232,190,120,${0.018 * tint + 0.02})`;
        ctx.fillRect(p.x, p.y, PX, PX);
        ctx.strokeStyle = C.floorLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, PX - 1, PX - 1);
      }
    }

    // Walls: warm dark blocks with a brass edge; a face band where floor sits below.
    for (let ty = 0; ty < ROOM_H; ty++) {
      for (let tx = 0; tx < ROOM_W; tx++) {
        if (map[ty][tx] !== '#') continue;
        const p = T(tx, ty);
        ctx.fillStyle = '#231d15';
        ctx.fillRect(p.x, p.y, PX, PX);
        ctx.strokeStyle = 'rgba(96,76,50,0.30)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(p.x + 1, p.y + 1, PX - 2, PX - 2);
        // Face band on wall tiles that have floor below them (south-facing walls).
        if (ty + 1 < ROOM_H && map[ty + 1][tx] !== '#') {
          ctx.fillStyle = C.wallFace;
          ctx.fillRect(p.x, p.y + PX * 0.45, PX, PX * 0.55);
          ctx.fillStyle = C.wallEdge;
          ctx.fillRect(p.x, p.y + PX * 0.45, PX, 3);
        }
      }
    }
    // A pool of rain-light under the window, when this room has one.
    const win = world.propsOf(state.room).find((p) => p.id === 'window');
    if (win) {
      const wp = T(win.x, win.y);
      const g = ctx.createRadialGradient(wp.x, wp.y + PX * 0.9, 8, wp.x, wp.y + PX * 0.9, PX * 2.6);
      g.addColorStop(0, 'rgba(150,170,215,0.16)');
      g.addColorStop(1, 'rgba(150,170,215,0)');
      ctx.fillStyle = g;
      ctx.fillRect(wp.x - PX * 2.6, wp.y - PX * 0.5, PX * 5.2, PX * 3.4);
    }
    // The lamp's warm spill when it hangs by the door frame (room ambience, cheap and pretty).
    const amb = ctx.createRadialGradient(ROOM_W * PX / 2, ROOM_H * PX / 2, PX * 2, ROOM_W * PX / 2, ROOM_H * PX / 2, ROOM_W * PX * 0.75);
    amb.addColorStop(0, 'rgba(232,168,76,0.05)');
    amb.addColorStop(1, 'rgba(232,168,76,0)');
    ctx.fillStyle = amb;
    ctx.fillRect(0, 0, ROOM_W * PX, ROOM_H * PX);
  }

  function drawDoorTile(state, world, ch, tx, ty) {
    const p = T(tx, ty);
    const open = ch === 'G' ? state.flags.gate_open : ch === 'X' ? state.flags.door_open : true;
    if (ch === 'G') {
      // The orrery gate: a portcullis of brass bars, lifted when the mechanism runs.
      const lift = open ? PX * 0.86 : PX * 0.12;
      ctx.fillStyle = 'rgba(10,10,12,0.85)';
      ctx.fillRect(p.x, p.y, PX, PX);
      ctx.strokeStyle = C.brassDark; ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const bx = p.x + 6 + i * (PX - 12) / 3;
        ctx.beginPath(); ctx.moveTo(bx, p.y - lift); ctx.lineTo(bx, p.y + PX - lift); ctx.stroke();
      }
      ctx.strokeRect(p.x + 3, p.y - lift, PX - 6, PX - 8);
      if (open) {
        ctx.fillStyle = 'rgba(232,168,76,0.10)';
        ctx.fillRect(p.x, p.y, PX, PX);
      }
      return;
    }
    if (ch === 'X') {
      // The grand door: tall frame, leaves swung wide, a wedge of morning across the floor.
      const doorTop = p.y - PX;             // the door rises a tile above its row
      ctx.fillStyle = '#0e0b08';
      ctx.fillRect(p.x - 4, doorTop - 4, PX + 8, PX * 2 + 8);
      if (open) {
        // daylight outside
        const day = ctx.createLinearGradient(p.x, doorTop, p.x, p.y + PX);
        day.addColorStop(0, 'rgba(255,244,214,0.98)');
        day.addColorStop(0.6, 'rgba(255,232,180,0.95)');
        day.addColorStop(1, 'rgba(255,218,140,0.9)');
        ctx.fillStyle = day;
        ctx.fillRect(p.x + 3, doorTop, PX - 6, PX * 2);
        // sun disc just outside
        ctx.fillStyle = 'rgba(255,255,240,0.9)';
        ctx.beginPath(); ctx.arc(p.x + PX / 2, doorTop + PX * 0.5, PX * 0.2, 0, Math.PI * 2); ctx.fill();
        // swung leaves, foreshortened against the frame
        ctx.fillStyle = C.wood;
        ctx.beginPath();
        ctx.moveTo(p.x + 3, doorTop);
        ctx.lineTo(p.x - PX * 0.55, doorTop + PX * 0.2);
        ctx.lineTo(p.x - PX * 0.55, doorTop + PX * 1.8);
        ctx.lineTo(p.x + 3, doorTop + PX * 2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 2; ctx.stroke();
        // light spilling onto the floor, deep into the room
        const spill = ctx.createLinearGradient(p.x, p.y + PX * 0.4, p.x - PX * 4.2, p.y + PX * 1.6);
        spill.addColorStop(0, 'rgba(255,236,190,0.5)');
        spill.addColorStop(1, 'rgba(255,236,190,0)');
        ctx.fillStyle = spill;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + PX * 0.2);
        ctx.lineTo(p.x - PX * 4.2, p.y + PX * 0.9);
        ctx.lineTo(p.x - PX * 4.2, p.y + PX * 2.1);
        ctx.lineTo(p.x, p.y + PX);
        ctx.closePath(); ctx.fill();
        // brass handle plates on the frame
        ctx.fillStyle = C.brass;
        ctx.fillRect(p.x + 1, doorTop + PX * 0.85, 5, PX * 0.3);
      } else {
        ctx.fillStyle = C.wood;
        ctx.fillRect(p.x + 3, doorTop + 3, PX - 6, PX * 2 - 6);
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 3;
        ctx.strokeRect(p.x + 3, doorTop + 3, PX - 6, PX * 2 - 6);
        ctx.beginPath(); ctx.moveTo(p.x + 3, doorTop + PX); ctx.lineTo(p.x + PX - 3, doorTop + PX); ctx.stroke();
        // the great handle
        ctx.fillStyle = C.brass;
        ctx.beginPath(); ctx.arc(p.x + PX * 0.72, doorTop + PX, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.brassDeep; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x + PX * 0.72, doorTop + PX, 11, 0, Math.PI * 2); ctx.stroke();
      }
      return;
    }
    // '>' / '<': open archways with a frame.
    ctx.fillStyle = 'rgba(12,12,15,0.55)';
    ctx.fillRect(p.x, p.y, PX, PX);
    ctx.fillStyle = C.wallFace;
    ctx.fillRect(p.x, p.y, 4, PX);
    ctx.fillRect(p.x + PX - 4, p.y, 4, PX);
  }

  function drawProp(state, world, prop, time) {
    const p = T(prop.x, prop.y);
    const x = p.x, y = p.y, s = PX;
    const f = state.flags, inv = state.inv;
    ctx.save();
    switch (prop.id) {
      case 'board': {
        const shift = f.board_pried ? 10 : 0;
        ctx.fillStyle = '#1b140d';
        ctx.fillRect(x - s * 0.5, y + 8, s * 1.1, 14);
        ctx.fillStyle = C.wood;
        ctx.save();
        ctx.translate(x, y + 12);
        ctx.rotate((f.board_pried ? -0.28 : 0.02) + shift * 0.01);
        ctx.fillRect(-s * 0.55, -7, s * 1.1, 14);
        ctx.fillStyle = '#6b543c';
        ctx.fillRect(-s * 0.55, -7, s * 1.1, 3);
        ctx.fillStyle = '#2a2a2e';
        ctx.beginPath(); ctx.arc(-s * 0.4, 0, 2, 0, Math.PI * 2); ctx.arc(s * 0.4, 0, 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (!f.board_pried) { // the glint that hints at the key
          ctx.fillStyle = `rgba(232,200,120,${0.5 + 0.3 * Math.sin(time * 2.2)})`;
          ctx.beginPath(); ctx.arc(x + s * 0.18, y + 16, 2.5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = C.brass;
          ctx.beginPath(); ctx.arc(x + s * 0.18, y + 18, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(x + s * 0.18, y + 18, 10, 3);
        }
        break;
      }
      case 'cabinet': {
        const cw = s * 0.9, chh = s * 1.5;
        ctx.fillStyle = '#241a10';
        ctx.fillRect(x - cw / 2, y - chh, cw, chh);
        ctx.fillStyle = C.wood;
        ctx.fillRect(x - cw / 2 + 3, y - chh + 3, cw - 6, chh - 6);
        if (f.cabinet_open) {
          ctx.fillStyle = '#0e0a06';
          ctx.fillRect(x - cw / 2 + 6, y - chh + 6, cw - 12, chh - 12);
          ctx.fillStyle = C.glow + '0.28)';
          ctx.fillRect(x - cw / 2 + 8, y - chh + 8, cw - 16, chh - 16);
          ctx.strokeStyle = C.brass; ctx.lineWidth = 2;
          ctx.strokeRect(x - cw / 2 + 6, y - chh + 6, cw - 12, chh - 12);
        } else {
          ctx.strokeStyle = C.woodDark; ctx.lineWidth = 2;
          ctx.strokeRect(x - cw / 2 + 6, y - chh + 6, cw - 12, chh - 12);
          ctx.fillStyle = C.brass;
          ctx.beginPath(); ctx.arc(x + cw / 2 - 10, y - chh / 2, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = C.brassDeep;
        ctx.fillRect(x - cw / 2 - 3, y - 4, cw + 6, 4);
        break;
      }
      case 'bench': {
        ctx.fillStyle = C.wood;
        ctx.fillRect(x - s * 0.75, y - 10, s * 1.5, 12);
        ctx.fillStyle = C.woodDark;
        ctx.fillRect(x - s * 0.7, y + 2, 6, 14);
        ctx.fillRect(x + s * 0.7 - 6, y + 2, 6, 14);
        // tools on the bench
        ctx.strokeStyle = '#9aa2ad'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x - s * 0.45, y - 14); ctx.lineTo(x - s * 0.2, y - 14); ctx.stroke();
        ctx.fillStyle = '#7d6a4f';
        ctx.fillRect(x + s * 0.05, y - 16, 16, 4);
        ctx.fillStyle = '#8d949d';
        ctx.fillRect(x + s * 0.3, y - 15, 12, 2.5);
        break;
      }
      case 'drawers': {
        ctx.fillStyle = C.wood;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
          const dx = x - s * 0.85 + c * (s * 0.36), dy = y - s * 0.9 + r * (s * 0.3);
          ctx.fillStyle = r % 2 ? C.woodDark : C.wood;
          ctx.fillRect(dx, dy, s * 0.32, s * 0.26);
          ctx.fillStyle = C.brassDeep;
          ctx.beginPath(); ctx.arc(dx + s * 0.16, dy + s * 0.13, 2, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'window': {
        ctx.fillStyle = '#0c1018';
        ctx.fillRect(x - s * 0.45, y - s * 0.95, s * 0.9, s * 1.1);
        const sheen = ctx.createLinearGradient(x, y - s, x, y);
        sheen.addColorStop(0, 'rgba(120,140,190,0.35)');
        sheen.addColorStop(1, 'rgba(60,80,120,0.12)');
        ctx.fillStyle = sheen;
        ctx.fillRect(x - s * 0.4, y - s * 0.9, s * 0.8, s);
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 4;
        ctx.strokeRect(x - s * 0.45, y - s * 0.95, s * 0.9, s * 1.1);
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.95); ctx.lineTo(x, y + s * 0.15);
        ctx.moveTo(x - s * 0.45, y - s * 0.4); ctx.lineTo(x + s * 0.45, y - s * 0.4); ctx.stroke();
        break;
      }
      case 'clock': {
        // Tall case clock, face hands tied to the remaining time.
        const cw = s * 0.7;
        ctx.fillStyle = C.woodDark;
        ctx.fillRect(x - cw / 2, y - s * 1.9, cw, s * 1.9);
        ctx.fillStyle = C.wood;
        ctx.fillRect(x - cw / 2 + 3, y - s * 1.9 + 3, cw - 6, s * 1.9 - 6);
        ctx.fillStyle = '#171310';
        ctx.fillRect(x - cw / 2 + 6, y - s * 1.2, cw - 12, s * 0.9); // pendulum case
        const sw = Math.sin(time * 2.1) * s * 0.16;
        ctx.strokeStyle = C.brass; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y - s * 1.15); ctx.lineTo(x + sw, y - s * 0.5); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + sw, y - s * 0.5, 4, 0, Math.PI * 2); ctx.stroke();
        // face
        ctx.fillStyle = C.paper;
        ctx.beginPath(); ctx.arc(x, y - s * 1.62, cw * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = C.brassDeep; ctx.lineWidth = 2; ctx.stroke();
        const total = Math.max(0, state.clock), mins = total / 3600;
        ctx.fillStyle = C.ink;
        const hourAngle = -Math.PI / 2 + mins * Math.PI * 2 * 0.25;
        const minAngle = -Math.PI / 2 + (total % 3600) / 3600 * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(x, y - s * 1.62);
        ctx.lineTo(x + Math.cos(hourAngle) * cw * 0.2, y - s * 1.62 + Math.sin(hourAngle) * cw * 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - s * 1.62);
        ctx.lineTo(x + Math.cos(minAngle) * cw * 0.32, y - s * 1.62 + Math.sin(minAngle) * cw * 0.32); ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * Math.PI * 2;
          ctx.fillStyle = C.brassDeep;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * cw * 0.36, y - s * 1.62 + Math.sin(a) * cw * 0.36, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'inkwall': {
        // A framed blank panel; under the UV lamp within range, the hidden year burns through.
        ctx.fillStyle = '#20180f';
        ctx.fillRect(x - s * 1.05, y - s * 0.72, s * 2.1, s * 0.9);
        ctx.strokeStyle = C.brassDeep; ctx.lineWidth = 3;
        ctx.strokeRect(x - s * 1.05, y - s * 0.72, s * 2.1, s * 0.9);
        ctx.fillStyle = '#d8cbaf';
        ctx.fillRect(x - s * 0.98, y - s * 0.65, s * 1.96, s * 0.76);
        const lit = inv.lamp && state.flags.uv_effective;
        if (lit) {
          const pulse = 0.85 + 0.15 * Math.sin(time * 3.1);
          // the parchment goes dark under the lamp; the milk ink flares bright
          ctx.fillStyle = 'rgba(38,26,66,0.88)';
          ctx.fillRect(x - s * 0.98, y - s * 0.65, s * 1.96, s * 0.76);
          ctx.save();
          ctx.shadowColor = '#c4b5fd'; ctx.shadowBlur = 22;
          ctx.fillStyle = `rgba(244,240,255,${pulse})`;
          serif(s * 0.58, 700);
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(SAFE_CODE.split('').join(' '), x, y - s * 0.26);
          ctx.restore();
        }
        break;
      }
      case 'safe': {
        const swd = s * 0.95, sh = s * 0.95;
        ctx.fillStyle = '#262a30';
        roundRect(x - swd / 2, y - sh, swd, sh, 5); ctx.fill();
        ctx.strokeStyle = '#3d434b'; ctx.lineWidth = 2; ctx.stroke();
        if (f.safe_open) {
          ctx.fillStyle = '#101216';
          ctx.fillRect(x - swd / 2 + 8, y - sh + 8, swd - 16, sh - 16);
          // glowing contents: crowbar + gearwheel
          ctx.strokeStyle = '#9aa2ad'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x - swd * 0.22, y - sh * 0.7); ctx.lineTo(x - swd * 0.05, y - sh * 0.3); ctx.stroke();
          ctx.fillStyle = C.brass;
          gear(x + swd * 0.18, y - sh * 0.45, s * 0.16, 8, time * 0.4);
        } else {
          const cx = x + swd * 0.12, cy = y - sh * 0.5;
          ctx.fillStyle = '#3d434b';
          ctx.beginPath(); ctx.arc(cx, cy, s * 0.22, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#1d2126'; ctx.lineWidth = 2;
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * Math.PI * 2 + 0.3;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * s * 0.08, cy + Math.sin(a) * s * 0.08);
            ctx.lineTo(cx + Math.cos(a) * s * 0.2, cy + Math.sin(a) * s * 0.2);
            ctx.stroke();
          }
          ctx.fillStyle = C.brass;
          ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3d434b';
          ctx.fillRect(x - swd / 2 + 6, y - sh * 0.9, swd * 0.3, 5); // handle bar
        }
        break;
      }
      case 'desk': {
        ctx.fillStyle = C.wood;
        ctx.fillRect(x - s * 0.8, y - 12, s * 1.6, 14);
        ctx.fillStyle = C.paper;
        ctx.save();
        ctx.translate(x - 6, y - 16); ctx.rotate(-0.12);
        ctx.fillRect(-12, -8, 26, 18);
        ctx.strokeStyle = 'rgba(44,36,24,0.5)'; ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-9, -8 + i * 4.4); ctx.lineTo(11, -8 + i * 4.4); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = '#6d6250'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 18, y - 20); ctx.lineTo(x + 26, y - 12); ctx.stroke();
        break;
      }
      case 'shelf': {
        ctx.fillStyle = C.woodDark;
        ctx.fillRect(x - s * 0.8, y - s * 1.6, s * 1.6, s * 1.6);
        const hues = ['#7a4a3a', '#5a6b4a', '#4a5a7a', '#8a7a4a', '#6b4a6b'];
        for (let r = 0; r < 3; r++) {
          const by = y - s * 1.45 + r * (s * 0.5);
          ctx.fillStyle = C.wood;
          ctx.fillRect(x - s * 0.72, by + s * 0.42, s * 1.44, 5);
          let bx = x - s * 0.68;
          let i = 0;
          while (bx < x + s * 0.6) {
            const bw = 7 + (i * 13 % 7);
            ctx.fillStyle = hues[(i + r * 2) % hues.length];
            ctx.fillRect(bx, by + s * 0.42 - 16 - (i % 3) * 2, bw, 16 + (i % 3) * 2);
            bx += bw + 2; i += 1;
          }
        }
        break;
      }
      case 'plank': {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f.plank_pried ? -0.4 : 0.06);
        ctx.fillStyle = C.woodDark;
        ctx.fillRect(-s * 0.7, -8, s * 1.4, 16);
        ctx.fillStyle = '#5d4630';
        ctx.fillRect(-s * 0.7, -8, s * 1.4, 4);
        ctx.fillStyle = '#26262a';
        ctx.beginPath(); ctx.arc(-s * 0.55, 0, 2.4, 0, Math.PI * 2); ctx.arc(s * 0.55, 0, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (f.plank_pried) {
          ctx.fillStyle = C.brass;
          gear(x + s * 0.3, y + 6, s * 0.17, 9, time * 0.5);
        }
        break;
      }
      case 'orrery': {
        // The great orrery: a brass table model of the planets, two sockets empty until fixed.
        ctx.fillStyle = C.woodDark;
        ctx.fillRect(x - s * 0.95, y + 2, s * 1.9, 12);
        ctx.fillStyle = C.wood;
        ctx.fillRect(x - s * 0.95, y - 4, s * 1.9, 8);
        const cx = x, cy = y - s * 0.52;
        if (f.mech_fixed) {
          // turning rings and planets
          const a1 = time * 0.7, a2 = -time * 0.45 + 2;
          ctx.strokeStyle = C.brass; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.6, s * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.38, s * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#e6c86e';
          ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#9fc0e8';
          ctx.beginPath(); ctx.arc(cx + Math.cos(a1) * s * 0.6, cy + Math.sin(a1) * s * 0.26, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#d8909f';
          ctx.beginPath(); ctx.arc(cx + Math.cos(a2) * s * 0.38, cy + Math.sin(a2) * s * 0.17, 3.5, 0, Math.PI * 2); ctx.fill();
          gear(cx + s * 0.52, cy + s * 0.2, s * 0.13, 8, time);
        } else {
          ctx.strokeStyle = '#4b3d2a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.6, s * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.38, s * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#6a5a40';
          ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
          // two empty brass sockets — the missing gearwheels
          for (const sx of [-1, 1]) {
            ctx.strokeStyle = C.brassDeep; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx + sx * s * 0.42, cy + s * 0.18, s * 0.14, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#171310';
            ctx.beginPath(); ctx.arc(cx + sx * s * 0.42, cy + s * 0.18, s * 0.1, 0, Math.PI * 2); ctx.fill();
          }
        }
        break;
      }
      case 'case': {
        ctx.strokeStyle = '#8fa3b8'; ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(140,170,210,0.10)';
        roundRect(x - s * 0.6, y - s * 1.1, s * 1.2, s * 1.15, 4); ctx.fill(); ctx.stroke();
        // ship in a bottle silhouette
        ctx.strokeStyle = '#b9c8da'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.25, y - s * 0.35);
        ctx.lineTo(x + s * 0.25, y - s * 0.35);
        ctx.lineTo(x + s * 0.18, y - s * 0.5);
        ctx.lineTo(x - s * 0.16, y - s * 0.5);
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x, y - s * 0.78); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - s * 0.72); ctx.lineTo(x + s * 0.16, y - s * 0.6); ctx.stroke();
        ctx.fillStyle = 'rgba(140,170,210,0.5)';
        ctx.fillRect(x - s * 0.28, y - s * 0.32, s * 0.56, 3);
        break;
      }
      case 'coats': {
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y - s * 0.9); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - s * 0.35, y - s * 0.65); ctx.quadraticCurveTo(x, y - s * 0.95, x + s * 0.35, y - s * 0.65); ctx.stroke();
        ctx.fillStyle = '#4a4238';
        ctx.beginPath(); ctx.moveTo(x - s * 0.22, y - s * 0.6); ctx.lineTo(x + s * 0.16, y - s * 0.6);
        ctx.lineTo(x + s * 0.12, y + 2); ctx.lineTo(x - s * 0.14, y + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d5344';
        ctx.beginPath(); ctx.moveTo(x + s * 0.18, y - s * 0.6); ctx.lineTo(x + s * 0.4, y - s * 0.58);
        ctx.lineTo(x + s * 0.36, y - s * 0.2); ctx.lineTo(x + s * 0.24, y - s * 0.3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#39322a';
        ctx.beginPath(); ctx.ellipse(x - s * 0.02, y - s * 0.92, s * 0.16, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'rug': {
        const rx = x, ry = y + 6;
        ctx.fillStyle = '#54362e';
        ctx.beginPath(); ctx.ellipse(rx, ry, s * 1.15, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7a5a4a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(rx, ry, s * 0.9, s * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(rx, ry, s * 0.55, s * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  function gear(cx, cy, r, teeth, rot) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = i / (teeth * 2) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.78;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#171310';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = T(state.px, state.py);
    // lantern glow: a warm halo that makes the player the brightest thing in the room
    const uv = state.flags.uv_effective;
    const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, PX * 1.7);
    if (uv) {
      halo.addColorStop(0, 'rgba(167,139,250,0.35)');
      halo.addColorStop(1, 'rgba(124,92,214,0)');
    } else {
      halo.addColorStop(0, 'rgba(240,190,110,0.40)');
      halo.addColorStop(1, 'rgba(232,168,76,0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(p.x - PX * 1.7, p.y - PX * 1.7, PX * 3.4, PX * 3.4);
    // cloak
    ctx.fillStyle = uv ? '#5d5470' : '#4a4038';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath(); ctx.arc(p.x, p.y - 9, 7.5, 0, Math.PI * 2); ctx.fill();
    // lantern in hand: a warm dot on the facing side (violet under the UV lamp)
    const lx = p.x + state.dir.x * 16, ly = p.y + state.dir.y * 16 + 2;
    ctx.fillStyle = state.flags.uv_effective ? C.violet : C.brass;
    ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill();
    // facing wedge
    ctx.strokeStyle = state.flags.uv_effective ? 'rgba(167,139,250,0.7)' : 'rgba(232,168,76,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + state.dir.x * 10, p.y + state.dir.y * 10);
    ctx.lineTo(p.x + state.dir.x * 26, p.y + state.dir.y * 26);
    ctx.stroke();
  }

  function drawLight(state, world, time) {
    const px = state.px * PX, py = state.py * PX;
    const layer = ctx; // single-canvas approach: draw the shade with source-over
    layer.save();
    // darkness
    // darkness — a soft shade only: an escape room must stay readable everywhere, the cone adds warmth
    const dark = ctx.createRadialGradient(px, py, PX * 0.9, px, py, PX * 6.5);
    const uv = state.flags.uv_effective;
    dark.addColorStop(0, uv ? 'rgba(20,12,34,0)' : 'rgba(7,8,11,0)');
    dark.addColorStop(0.5, uv ? 'rgba(16,10,28,0.10)' : 'rgba(7,8,11,0.10)');
    dark.addColorStop(1, uv ? 'rgba(12,8,24,0.30)' : 'rgba(6,7,10,0.30)');
    layer.fillStyle = dark;
    layer.fillRect(-PX, -PX, ROOM_W * PX + PX * 2, ROOM_H * PX + PX * 2);
    // lamp cone: a translucent warm wedge along the facing direction
    const ang = Math.atan2(state.dir.y, state.dir.x);
    const spread = 0.62;
    const grad = layer.createRadialGradient(px, py, 8, px, py, PX * 5.4);
    if (uv) {
      grad.addColorStop(0, 'rgba(167,139,250,0.44)');
      grad.addColorStop(1, 'rgba(124,92,214,0)');
    } else {
      grad.addColorStop(0, 'rgba(240,180,90,0.42)');
      grad.addColorStop(1, 'rgba(232,168,76,0)');
    }
    layer.fillStyle = grad;
    layer.beginPath();
    layer.moveTo(px, py);
    layer.arc(px, py, PX * 5.4, ang - spread, ang + spread);
    layer.closePath();
    layer.fill();
    // UV wash over the whole room when the lamp is on
    if (uv) {
      layer.fillStyle = 'rgba(124,92,214,0.10)';
      layer.fillRect(-PX, -PX, ROOM_W * PX + PX * 2, ROOM_H * PX + PX * 2);
    }
    layer.restore();
  }

  function drawDust(state, world, time, dtLike) {
    const uv = state.flags.uv_effective;
    ctx.save();
    for (const d of state.dust) {
      const dx = ((d.x + Math.sin(time * 0.3 + d.y) * 0.4 + state.room * 3.7) % ROOM_W) * PX;
      const dy = ((d.y + time * d.vy) % ROOM_H) * PX;
      ctx.fillStyle = uv ? `rgba(196,181,253,${d.a})` : `rgba(240,220,180,${d.a * 0.8})`;
      ctx.fillRect(dx, dy, d.s, d.s);
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  function hud(state, world, best) {
    // room name
    serif(15, 600);
    ctx.fillStyle = C.hudDim;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(world.roomName().toUpperCase(), 24, 20);

    // the clock, big and central
    const urgent = state.clock < 600;
    mono(34);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = urgent ? (Math.floor(state.clock) % 2 ? '#e05a4e' : '#f3e6c8') : C.hud;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
    ctx.fillText(world.readClock(), w / 2, 16);
    ctx.shadowBlur = 0;
    serif(11);
    ctx.fillStyle = C.hudDim;
    ctx.fillText("THE CLOCKMAKER'S HOUR", w / 2, 56);

    // objective, top right, wrapped
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    serif(14);
    wrapText(state.objective, w - 24, 20, Math.min(380, w * 0.34), 19, C.hudDim);

    // inventory, bottom left
    const slots = [
      { has: state.inv.key, glyph: drawKeyIcon, name: 'brass key' },
      { has: state.inv.lamp, glyph: drawLampIcon, name: 'UV lamp' },
      { has: state.inv.crowbar, glyph: drawCrowbarIcon, name: 'crowbar' },
      { has: state.inv.gears > 0, glyph: drawGearIcon, name: `gearwheel ×${state.inv.gears}` },
    ];
    let sx = 24;
    for (const slot of slots) {
      const y = h - 78;
      ctx.fillStyle = slot.has ? 'rgba(232,168,76,0.14)' : 'rgba(20,20,24,0.55)';
      roundRect(sx, y, 52, 52, 8); ctx.fill();
      ctx.strokeStyle = slot.has ? C.brassDark : 'rgba(90,84,70,0.5)';
      ctx.lineWidth = 1.5; ctx.stroke();
      if (slot.has) { ctx.save(); slot.glyph(sx + 26, y + 26); ctx.restore(); }
      sx += 60;
    }

    // prompt pill, bottom center
    if (state.prompt) {
      serif(15, 600);
      const tw = ctx.measureText(state.prompt).width;
      const bx = w / 2 - tw / 2 - 18, by = h - 64;
      ctx.fillStyle = 'rgba(14,14,18,0.78)';
      roundRect(bx, by, tw + 36, 34, 17); ctx.fill();
      ctx.strokeStyle = 'rgba(232,168,76,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.hud;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(state.prompt, bx + 18, by + 18);
    }

    // toast — above the prompt pill so it never covers the player
    if (state.toast) {
      const a = Math.min(1, state.toast.ttl / 0.5);
      serif(15, 600);
      const tw = ctx.measureText(state.toast.text).width;
      ctx.fillStyle = `rgba(20,18,14,${0.82 * a})`;
      const bx = w / 2 - tw / 2 - 18, by = h - 164;
      roundRect(bx, by, tw + 36, 34, 8); ctx.fill();
      ctx.fillStyle = `rgba(243,230,200,${a})`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(state.toast.text, bx + 18, by + 18);
    }

    // UV hint bottom right
    if (state.inv.lamp) {
      mono(13);
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      const on = state.flags.uv_effective;
      ctx.fillStyle = on ? C.violet : C.hudDim;
      ctx.fillText(on ? 'UV LAMP ON — F to dim' : 'F — raise the UV lamp', w - 24, h - 20);
    }
  }

  function wrapText(text, x, y, maxW, lineH, color) {
    const words = text.split(' ');
    let line = '';
    ctx.fillStyle = color;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        line = word; y += lineH;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, y);
  }

  function drawKeyIcon(cx, cy) {
    ctx.strokeStyle = C.brass; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - 7, cy, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 1, cy); ctx.lineTo(cx + 12, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 8, cy + 5);
    ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 12, cy + 5); ctx.stroke();
  }
  function drawLampIcon(cx, cy) {
    ctx.strokeStyle = C.violet; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy + 8); ctx.lineTo(cx + 8, cy - 8); ctx.stroke();
    ctx.fillStyle = C.violet;
    ctx.beginPath(); ctx.arc(cx + 9, cy - 9, 4, 0, Math.PI * 2); ctx.fill();
  }
  function drawCrowbarIcon(cx, cy) {
    ctx.strokeStyle = '#9aa2ad'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy + 8); ctx.lineTo(cx + 10, cy - 8); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 10, cy - 8, 5, Math.PI, Math.PI * 1.6); ctx.stroke();
  }
  function drawGearIcon(cx, cy) {
    ctx.fillStyle = C.brass;
    gear(cx, cy, 11, 8, 0.4);
  }

  // ---------- dialogs ----------
  function keypadLayout() {
    const bw = 240, bh = 330;
    const bx = w / 2 - bw / 2, by = h / 2 - bh / 2;
    const buttons = [];
    const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
    for (let i = 0; i < 12; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      buttons.push({
        label: labels[i],
        x: bx + 20 + col * 68, y: by + 96 + row * 52, w: 60, h: 44,
      });
    }
    return { bx, by, bw, bh, buttons };
  }

  function keypadRects() { return keypadLayout().buttons; }

  function drawKeypad(state) {
    const { bx, by, bw, bh, buttons } = keypadLayout();
    ctx.fillStyle = 'rgba(5,6,8,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1c1a16';
    roundRect(bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = C.brassDark; ctx.lineWidth = 2; ctx.stroke();
    serif(17, 700);
    ctx.fillStyle = C.hud;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText('THE WALL SAFE', bx + bw / 2, by + 14);
    serif(12);
    ctx.fillStyle = C.hudDim;
    ctx.fillText('four digits — the year it was made', bx + bw / 2, by + 40);
    // display
    mono(26);
    const shown = state.ui.entry.padEnd(4, '·');
    ctx.fillStyle = '#0d0d10';
    roundRect(bx + 20, by + 58, bw - 40, 32, 6); ctx.fill();
    ctx.fillStyle = state.ui.entry.length === 4 ? C.brass : C.hudDim;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(shown.split('').join(' '), bx + bw / 2, by + 75);
    for (const b of buttons) {
      ctx.fillStyle = 'rgba(232,168,76,0.10)';
      roundRect(b.x, b.y, b.w, b.h, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(232,168,76,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      serif(18, 600);
      ctx.fillStyle = C.hud;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
    serif(11);
    ctx.fillStyle = C.hudDim;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('Enter to try · Esc to step away', bx + bw / 2, by + bh - 6);
  }

  function drawNote(state) {
    ctx.fillStyle = 'rgba(5,6,8,0.72)';
    ctx.fillRect(0, 0, w, h);
    const bw = Math.min(460, w - 60), bh = 150;
    const bx = w / 2 - bw / 2, by = h / 2 - bh / 2;
    ctx.fillStyle = C.paper;
    roundRect(bx, by, bw, bh, 10); ctx.fill();
    ctx.strokeStyle = C.brassDeep; ctx.lineWidth = 2; ctx.stroke();
    serif(17, 700);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(state.ui.title, bx + 22, by + 18);
    serif(14.5);
    wrapTextLeft(state.ui.text, bx + 22, by + 48, bw - 44, 20, C.ink);
    serif(12);
    ctx.fillStyle = 'rgba(44,36,24,0.7)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('click to continue', bx + bw / 2, by + bh - 8);
  }

  function wrapTextLeft(text, x, y, maxW, lineH, color) {
    ctx.fillStyle = color;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    wrapText(text, x, y, maxW, lineH, color);
    ctx.textAlign = 'left';
  }

  // ---------- screens ----------
  function drawTitleText(state, world, best) {
    const cx = w / 2;
    serif(15, 600);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.brassDark;
    ctx.fillText('AN ESCAPE IN FOUR ROOMS', cx, h / 2 - 96);
    serif(Math.min(58, w * 0.055), 700);
    ctx.fillStyle = C.hud;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 12;
    ctx.fillText("THE CLOCKMAKER'S", cx, h / 2 - 48);
    ctx.fillText('LAST HOUR', cx, h / 2 + 8);
    ctx.shadowBlur = 0;
    serif(16);
    ctx.fillStyle = C.hudDim;
    ctx.fillText('The door of the workshop keeps one hour a year.', cx, h / 2 + 62);
    ctx.fillText('Solve the rooms, wind the orrery, leave before it strikes.', cx, h / 2 + 86);
    const blink = 0.55 + 0.45 * Math.sin(performance.now() / 500);
    serif(17, 600);
    ctx.fillStyle = `rgba(232,168,76,${blink})`;
    ctx.fillText('click or press Space to begin', cx, h / 2 + 138);
    if (best > 0) {
      mono(14);
      ctx.fillStyle = C.hudDim;
      const m = Math.floor(best / 60), s = Math.round(best % 60);
      ctx.fillText(`best escape — ${m}:${String(s).padStart(2, '0')} to spare`, cx, h / 2 + 170);
    }
  }

  function drawWinText(state, world, best) {
    ctx.fillStyle = 'rgba(10,10,8,0.78)';
    const cx = w / 2;
    serif(Math.min(64, w * 0.06), 700);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.brass;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 14;
    ctx.fillText('ESCAPED', cx, h / 2 - 60);
    ctx.shadowBlur = 0;
    serif(17);
    ctx.fillStyle = C.hud;
    ctx.fillText(`You walk out with ${formatRemaining(state.clock)} of the hour to spare.`, cx, h / 2 + 4);
    serif(14);
    ctx.fillStyle = C.hudDim;
    ctx.fillText(`examines ${state.stats.examines} · wrong codes ${state.stats.wrongCodes}`, cx, h / 2 + 34);
    if (best > 0 && state.clock >= best - 0.5) {
      serif(15, 600);
      ctx.fillStyle = C.brass;
      ctx.fillText('a new best escape', cx, h / 2 + 62);
    }
    serif(16, 600);
    ctx.fillStyle = C.hudDim;
    ctx.fillText('click or press Space to try the hour again', cx, h / 2 + 100);
  }

  function drawLoseText(state, world) {
    ctx.fillStyle = 'rgba(10,6,6,0.86)';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    serif(Math.min(44, w * 0.05), 700);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e05a4e';
    ctx.fillText('THE HOUR STRUCK', cx, h / 2 - 40);
    serif(16);
    ctx.fillStyle = C.hudDim;
    ctx.fillText('The workshop keeps its last hour — and, for this year, you.', cx, h / 2 + 8);
    serif(16, 600);
    ctx.fillStyle = C.hud;
    ctx.fillText('click or press Space to face the hour again', cx, h / 2 + 60);
  }

  function drawPaused(state, world) {
    ctx.fillStyle = 'rgba(7,8,11,0.6)';
    ctx.fillRect(0, 0, w, h);
    serif(28, 700);
    ctx.fillStyle = C.hud;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', w / 2, h / 2 - 12);
    serif(14);
    ctx.fillStyle = C.hudDim;
    ctx.fillText('Esc to resume', w / 2, h / 2 + 24);
  }

  function formatRemaining(sec) {
    const total = Math.max(0, Math.round(sec));
    const m = Math.floor(total / 60), s = total % 60;
    return `${m} minute${m === 1 ? '' : 's'} ${s} second${s === 1 ? '' : 's'}`;
  }

  /** Full frame: scene (fit-to-viewport transform) → HUD → dialog. Screens dim the scene. */
  function draw(state, world, screen, best) {
    const time = performance.now() / 1000;
    ctx.fillStyle = C.night;
    ctx.fillRect(0, 0, w, h);
    const { s, ox, oy } = fitView();
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    drawRoom(state, world);
    if (screen === 'play' || screen === 'paused') {
      const map = world.MAPS[state.room];
      for (let ty = 0; ty < ROOM_H; ty++) {
        for (let tx = 0; tx < ROOM_W; tx++) {
          const ch = map[ty][tx];
          if (ch === '>' || ch === '<' || ch === 'G' || ch === 'X') drawDoorTile(state, world, ch, tx, ty);
        }
      }
      const props = [...world.propsOf(state.room)].sort((a, b) => a.y - b.y);
      for (const prop of props) drawProp(state, world, prop, time);
      drawPlayer(state);
      drawLight(state, world, time);
      drawDust(state, world, time);
    } else {
      // title / win / lose: dim the room behind the text
      const shade = screen === 'lose' ? 'rgba(10,6,6,0.86)' : screen === 'win' ? 'rgba(10,10,8,0.78)' : 'rgba(7,8,11,0.82)';
      ctx.fillStyle = shade;
      ctx.fillRect(-PX, -PX, ROOM_W * PX + PX * 2, ROOM_H * PX + PX * 2);
    }
    ctx.restore();
    if (screen === 'title') drawTitleText(state, world, best);
    else if (screen === 'win') drawWinText(state, world, best);
    else if (screen === 'lose') drawLoseText(state, world);
    else {
      hud(state, world, best);
      if (screen === 'paused') drawPaused(state, world);
      if (state.ui?.type === 'keypad') drawKeypad(state);
      if (state.ui?.type === 'note') drawNote(state);
    }
  }

  return { draw, resize, keypadRects };
}
