global.window = {}; global.matchMedia = () => ({ matches: false });
require('../docs/figures.js');
const { SPEC, framesOf, poseAt, joints, shift } = window.Figures._debug;
const bad = {};
for (const id of Object.keys(SPEC)) {
  const spec = SPEC[id]; if (spec.top) continue;
  const fr = framesOf(id), d = spec.d || 900, hold = spec.hold ?? 300;
  const n = spec.wrap ? fr.length : Math.max(1, 2 * fr.length - 2), total = n * (d + hold);
  for (let ms = 0; ms < total; ms += total / 200) {
    const p = poseAt(spec, fr, ms), j = shift(joints(p, spec.v || 'side'), p.hx, p.hy);
    // hlava = střed + poloměr; trup kontrolujeme na kyčli a rameni (tloušťka ~6)
    const pts = { hand1: j.hand1[1] - 2, hand2: j.hand2[1] - 2, elb1: j.elb1[1] - 3, elb2: j.elb2[1] - 3, knee1: j.knee1[1] - 4, knee2: j.knee2[1] - 4, foot1: j.foot1[1] - 2, foot2: j.foot2[1] - 2, hip: j.hip[1] - 6, sho: j.sho[1] - 6 };
    const hc = [j.sho[0] + Math.cos((p.t + p.h) * Math.PI / 180) * 16.5, j.sho[1] + Math.sin((p.t + p.h) * Math.PI / 180) * 16.5];
    pts.head = hc[1] - 8;
    for (const [k, y] of Object.entries(pts)) if (y < -4) { const key = id + ' ' + k; if (!bad[key] || y < bad[key].y) bad[key] = { y: +y.toFixed(1), ms: Math.round(ms) }; }
  }
}
for (const [k, v] of Object.entries(bad)) console.log(k.padEnd(36), 'y=' + v.y, '@' + v.ms);
console.log('problémů:', Object.keys(bad).length);
