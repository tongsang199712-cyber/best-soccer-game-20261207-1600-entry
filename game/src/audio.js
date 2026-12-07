// All sound is synthesised with WebAudio — no audio files, no network.
// Kick thump, pass tick, whistle, goal horn and a crowd that swells when
// the ball crosses the line. Created lazily on the first user gesture so
// browsers allow it; silent when AudioContext is unavailable.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick(power = 1) { tone(140, 0.09, 'sine', 0.5 * power, 55); noise(0.06, 0.25 * power, 900); },
    pass() { tone(320, 0.06, 'triangle', 0.3, 240); },
    bounce() { tone(95, 0.05, 'sine', 0.18, 70); },
    tackle() { noise(0.12, 0.3, 500); },
    whistle(long = false) {
      tone(2350, long ? 0.55 : 0.22, 'square', 0.12);
      tone(2480, long ? 0.55 : 0.22, 'square', 0.08);
      if (long) { tone(2350, 0.3, 'square', 0.12); tone(2480, 0.3, 'square', 0.08); }
    },
    goal() {
      // A little three-note horn, then the crowd roars.
      tone(392, 0.28, 'sawtooth', 0.16);
      setTimeout(() => tone(523, 0.28, 'sawtooth', 0.16), 160);
      setTimeout(() => tone(659, 0.55, 'sawtooth', 0.18), 320);
      noise(1.6, 0.5, 1100);
      setTimeout(() => noise(1.2, 0.35, 900), 350);
    },
    cheer() { noise(0.9, 0.35, 1000); },
  };
}
