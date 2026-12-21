// Procedural sound (no audio files): the clock's tick, paper-dry footsteps, chimes for picks
// and unlocks, a buzz for refusals, a gear train whirr and a door groan. Everything is
// synthesised on demand from oscillators and filtered noise; M mutes the whole thing.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let stepPhase = 0;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function env(node, t0, attack, hold, release, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
    node.connect(g);
    g.connect(master);
    return g;
  }

  function tone(freq, type, peak, attack, hold, release, slideTo) {
    if (!ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + attack + hold + release);
    env(osc, t0, attack, hold, release, peak);
    osc.start(t0);
    osc.stop(t0 + attack + hold + release + 0.05);
  }

  function noise(peak, attack, hold, release, filterFreq, filterType) {
    if (!ensure()) return;
    const t0 = ctx.currentTime;
    const dur = attack + hold + release;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType ?? 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    src.connect(filter);
    env(filter, t0, attack, hold, release, peak);
    src.start(t0);
  }

  /** The tick of the case clock: a woody tock, quiet enough to live under everything. */
  function tick() {
    tone(880, 'square', 0.045, 0.004, 0.012, 0.03, 660);
    noise(0.02, 0.002, 0.01, 0.03, 2400);
  }

  function footstep() {
    noise(0.05, 0.004, 0.012, 0.05, 300, 'lowpass');
  }

  function pickup() {
    tone(660, 'sine', 0.14, 0.008, 0.06, 0.22);
    setTimeout(() => tone(990, 'sine', 0.11, 0.008, 0.05, 0.25), 90);
  }

  function unlock() {
    noise(0.16, 0.004, 0.05, 0.12, 900);
    setTimeout(() => tone(220, 'triangle', 0.16, 0.01, 0.08, 0.2, 180), 60);
  }

  function pry() {
    noise(0.2, 0.01, 0.12, 0.2, 500, 'lowpass');
    setTimeout(() => noise(0.12, 0.006, 0.06, 0.14, 1400), 140);
  }

  function dial() {
    tone(1200, 'square', 0.05, 0.003, 0.008, 0.04);
  }

  function error() {
    tone(180, 'sawtooth', 0.12, 0.01, 0.14, 0.18, 140);
  }

  function reveal() {
    tone(520, 'sine', 0.1, 0.02, 0.2, 0.5, 780);
    setTimeout(() => tone(1040, 'sine', 0.07, 0.02, 0.15, 0.4), 160);
  }

  function gears() {
    noise(0.16, 0.06, 0.5, 0.5, 700, 'bandpass');
    setTimeout(() => tone(330, 'triangle', 0.1, 0.02, 0.3, 0.3, 392), 200);
    setTimeout(() => noise(0.1, 0.02, 0.2, 0.3, 1100), 420);
  }

  function door() {
    tone(90, 'sawtooth', 0.12, 0.04, 0.5, 0.5, 60);
    noise(0.06, 0.05, 0.3, 0.4, 260, 'lowpass');
  }

  function note() {
    tone(440, 'sine', 0.07, 0.01, 0.05, 0.12);
  }

  function win() {
    const bells = [523, 659, 784, 1046];
    bells.forEach((f, i) => setTimeout(() => tone(f, 'sine', 0.12, 0.01, 0.18, 0.5), i * 150));
  }

  function lose() {
    tone(220, 'triangle', 0.14, 0.02, 0.4, 0.8, 110);
    setTimeout(() => tone(110, 'sine', 0.12, 0.02, 0.5, 0.9, 82), 300);
  }

  /** Called every step; carries footsteps tied to movement, rate-limited. */
  function tickFootsteps(moving, dt) {
    if (!moving) { stepPhase = 0; return; }
    stepPhase += dt;
    if (stepPhase >= 0.28) { stepPhase = 0; footstep(); }
  }

  return {
    resume,
    toggleMute() {
      if (!ensure()) return muted;
      muted = !muted;
      master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    play(name) {
      if (!ctx || muted) return;
      switch (name) {
        case 'tick': tick(); break;
        case 'pickup': pickup(); break;
        case 'unlock': unlock(); break;
        case 'pry': pry(); break;
        case 'dial': dial(); break;
        case 'error': error(); break;
        case 'reveal': reveal(); break;
        case 'gears': gears(); break;
        case 'door': door(); break;
        case 'note': note(); break;
        case 'win': win(); break;
        case 'lose': lose(); break;
        default: break;
      }
    },
    tickFootsteps,
  };
}
