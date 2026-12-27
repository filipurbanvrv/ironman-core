// Kontrola rozsahu kloubů v celém průběhu animace (vzorkováno).
global.window = {}; global.matchMedia = () => ({ matches: false });
require('../docs/figures.js');
const { SPEC, framesOf, poseAt } = window.Figures._debug;
const norm = x => { x = ((x + 180) % 360 + 360) % 360 - 180; return x === -180 ? 180 : x; };
const LIM = {
  side: { knee: [-165, 8], elbow: [-8, 160], hip: [-40, 165], sh: [-70, 200], neck: [-60, 55] },
  front: { knee: [-25, 25], elbow: [-165, 165], hip: [-35, 70], sh: [-55, 190], neck: [-45, 45] },
};
const out = {};
for (const id of Object.keys(SPEC)) {
  const spec = SPEC[id], view = spec.v || 'side', L = LIM[view], fr = framesOf(id);
  const d = spec.d || 900, hold = spec.hold ?? 300;
  const n = spec.wrap ? fr.length : Math.max(1, 2 * fr.length - 2);
  const total = n * (d + hold);
  const viol = {};
  for (let ms = 0; ms < total; ms += total / 240) {
    const p = poseAt(spec, fr, ms);
    const oop = spec.oop || []; const chk = (name, v, lim) => { if (oop.some(o => name.startsWith(o))) return; if (v < lim[0] - .5 || v > lim[1] + .5) { const k = name; if (!viol[k] || Math.abs(v) > Math.abs(viol[k].v)) viol[k] = { v: Math.round(v), ms: Math.round(ms) }; } };
    for (const i of [1, 2]) {
      const sgn = view === 'front' && i === 2 ? -1 : 1;
      chk('knee' + i, sgn * norm(p['s' + i] - p['l' + i]), L.knee);
      chk('elbow' + i, sgn * norm(p['f' + i] - p['a' + i]), L.elbow);
      chk('hip' + i, sgn * norm(p['l' + i] - (p.t + 180)), L.hip);
      let sh = sgn * norm(p['a' + i] - (p.t + 180)); if (sh < -100) sh += 360;
      chk('shoulder' + i, sh, L.sh);
    }
    chk('neck', p.h || 0, L.neck);
  }
  if (Object.keys(viol).length) out[id] = viol;
}
for (const [id, v] of Object.entries(out)) console.log(id.padEnd(26), Object.entries(v).map(([k, x]) => `${k}=${x.v}@${x.ms}`).join('  '));
console.log('cviků s problémem:', Object.keys(out).length, '/', Object.keys(SPEC).length);
