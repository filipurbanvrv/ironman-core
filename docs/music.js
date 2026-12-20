// Hudba k tréninku generovaná přímo v prohlížeči (Web Audio) – bez souborů a bez autorských práv.
// Styl a tempo podle fáze: zahřátí ~108 BPM, aktivace ~116, hlavní blok ~132, zklidnění ~70 (klidné plochy).
(function () {
'use strict';
// akordy (A moll: Am – F – C – G), MIDI čísla
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const ROOTS = [45, 41, 48, 43];
const STYLE = {
  warmup:     { bpm: 108, kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', bass: 'x..x..x.x..x..x.', stab: '..x.....x.......', pad: .5,  lp: 1800 },
  activation: { bpm: 116, kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', bass: 'x.x.x.x.x.x.x.x.', stab: 'x.....x...x.....', pad: .45, lp: 2200 },
  main:       { bpm: 132, kick: 'x...x...x...x..x', hat: 'xxxxxxxxxxxxxxxx', clap: '....x.......x...', bass: 'x.xxx.xxx.xxx.xx', stab: '..x..x....x..x..', pad: .35, lp: 3000 },
  test:       { bpm: 120, kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '................', bass: 'x.......x.......', stab: '................', pad: .5,  lp: 1600 },
  cooldown:   { bpm: 70,  kick: '................', hat: '................', clap: '................', bass: 'x...............', stab: '........x.......', pad: 1,   lp: 1100 },
};
const midi = n => 440 * 2 ** ((n - 69) / 12);

let ctx = null, master = null, bus = null, noise = null, timer = 0;
let style = STYLE.warmup, step = 0, bar = 0, nextT = 0, playing = false, vol = 0.6, duck = () => false;

function init(ac) {
  if (ctx) return;
  ctx = ac;
  master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  bus = ctx.createGain(); bus.gain.value = 1;
  bus.connect(comp); comp.connect(master); master.connect(ctx.destination);
  const len = ctx.sampleRate; noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function kick(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); env(g, t, .002, .9, .28); o.connect(g); g.connect(bus); o.start(t); o.stop(t + .35); }
function nz(t, type, f, peak, dec) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; env(g, t, .001, peak, dec); s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random() * .5); s.stop(t + dec + .05); }
function tone(t, n, type, peak, a, dec, lp) { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = midi(n); fl.type = 'lowpass'; fl.frequency.value = lp; env(g, t, a, peak, dec); o.connect(fl); fl.connect(g); g.connect(bus); o.start(t); o.stop(t + a + dec + .05); }
function pad(t, chord, dur, peak) {
  for (const n of chord) for (const det of [-7, 7]) {
    const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * .35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .05);
  }
}
function schedule() {
  if (!playing) return;
  // ztlumení pod hlasovými pokyny (ducking)
  master.gain.setTargetAtTime((duck() ? .22 : 1) * vol * .5, ctx.currentTime, .12);
  const sp16 = 60 / style.bpm / 4;
  while (nextT < ctx.currentTime + .12) {
    const t = nextT, s = step % 16, c = bar % 4, S = style;
    if (S.kick[s] === 'x') kick(t);
    if (S.hat[s] === 'x') nz(t, 'highpass', 7500, s % 2 ? .12 : .2, .045);
    if (S.clap[s] === 'x') nz(t, 'bandpass', 1500, .35, .12);
    if (S.bass[s] === 'x') tone(t, ROOTS[c] - 12 + (s === 14 ? 7 : 0), 'sawtooth', .28, .005, sp16 * 1.6, 420);
    if (S.stab[s] === 'x') for (const n of CHORDS[c]) tone(t, n + 12, 'triangle', .07, .004, sp16 * 2.5, S.lp);
    if (s === 0) pad(t, CHORDS[c], sp16 * 16, .03 * S.pad);
    nextT += sp16; step++; if (step % 16 === 0) bar++;
  }
}

window.Music = {
  // ac = sdílený AudioContext (vytvořený po klepnutí), isDucked = funkce: právě mluví hlas?
  start(ac, isDucked) {
    try {
      init(ac); duck = isDucked || duck; if (playing) return;
      ctx.resume?.(); playing = true; nextT = ctx.currentTime + .05;
      master.gain.cancelScheduledValues(ctx.currentTime);
      clearInterval(timer); timer = setInterval(schedule, 25); schedule();
    } catch {}
  },
  stop() {
    playing = false; clearInterval(timer);
    try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, .15); } catch {}
  },
  setPart(part) { const s = STYLE[part] || STYLE.main; if (s !== style) { style = s; } },
  setVolume(v) { vol = Math.max(0, Math.min(1, v)); },
  get playing() { return playing; },
};
})();
