// Animované postavy cviků (SVG). Úhly ve stupních: 0 = doprava, 90 = nahoru, -90 = dolů.
// Pohled 'side' (z boku, hlava vpravo u planku/lehu na břiše, vlevo u lehu na zádech) nebo 'front'.
// Každý snímek = úhly segmentů + kotva (kloub, který je na daném místě). Mezi snímky se interpoluje.
(function () {
'use strict';
const LEN = { T: 42, UA: 20, FA: 18, TH: 28, SH: 28, NECK: 11, HR: 7, FOOT: 6 };
const R = Math.PI / 180;
const dir = a => [Math.cos(a * R), Math.sin(a * R)];
const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

// --- šablony póz ---
const A = (a, f = a) => ({ a1: a, f1: f, a2: a, f2: f });
const L = (l, s = l) => ({ l1: l, s1: s, l2: l, s2: s });
const STAND = { t: 90, ...A(-90), ...L(-90), anc: 'foot1', at: [100, 0] };
const PLANK = { t: 12, ...A(-90, 0), ...L(192), anc: 'elb1', at: [132, 2] };
const HPLANK = { t: 23, ...A(-90), ...L(203), anc: 'hand1', at: [138, 0] };
const QUAD = { t: 14, ...A(-90), l1: -90, s1: 180, l2: -90, s2: 180, anc: 'knee1', at: [78, 2] };
const SUP = { t: 180, ...A(90), ...L(0), anc: 'hip', at: [112, 5] };
const PRONE = { t: 0, ...A(180), ...L(180), anc: 'hip', at: [88, 5] };
const KNEEL = { t: 90, ...A(-90), l1: -90, s1: 180, l2: -90, s2: 180, anc: 'knee1', at: [105, 2] };
const HINGE = { t: 42, ...A(-90), l1: -78, s1: -96, l2: -78, s2: -96, anc: 'foot1', at: [92, 0] };
const FSTAND = { t: 90, a1: -80, f1: -85, a2: -100, f2: -95, l1: -86, s1: -90, l2: -94, s2: -90, anc: 'hip', at: [100, 56] };
const PIKE = { t: -36, ...A(-36), ...L(-122), anc: 'hip', at: [95, 47] };
const PUSH_DOWN = { t: 8, ...A(200, -16), ...L(188), anc: 'hand1', at: [138, 0] };
const CHILD = { t: -14, h: -10, ...A(-4, 0), l1: -40, s1: 180, l2: -40, s2: 180, anc: 'hip', at: [78, 22] };
const P = (base, o = {}) => ({ ...base, ...o });

// --- definice všech cviků: v = pohled, k = snímky, d = ms na přechod, hold = ms výdrže, props, hi = zvýraznění ---
const SPEC = {
  // ZAHŘÁTÍ
  arm_circles: { k: [P(STAND, A(-90)), P(STAND, A(0)), P(STAND, A(90)), P(STAND, A(180)), P(STAND, A(270))], d: 380, hold: 0, wrap: true },
  windmills: { v: 'front', k: [P(FSTAND, { l1: -62, l2: -118, a1: 0, f1: 0, a2: 180, f2: 180, at: [100, 50] }), P(FSTAND, { t: 28, l1: -62, l2: -118, a1: -75, f1: -80, a2: 105, f2: 105, at: [100, 50] }), P(FSTAND, { l1: -62, l2: -118, a1: 0, f1: 0, a2: 180, f2: 180, at: [100, 50] }), P(FSTAND, { t: 152, l1: -62, l2: -118, a2: -105, f2: -100, a1: 75, f1: 75, at: [100, 50] })], d: 700 },
  tspine_rot_kneel: { k: [P(QUAD, { a1: -110, f1: -30, h: -15 }), P(QUAD, { a1: 85, f1: 160, h: 25, t: 18 })], d: 900, hold: 400 },
  cat_cow: { k: [P(QUAD, { b: 9, h: -45 }), P(QUAD, { b: -7, h: 30 })], d: 1300, hold: 300 },
  worlds_greatest: { k: [P({ t: 35, l1: -12, s1: -90, l2: -150, s2: -155, a1: -75, f1: -95, a2: -62, f2: -85, anc: 'foot1', at: [140, 0] }), P({ t: 40, l1: -12, s1: -90, l2: -150, s2: -155, a1: 95, f1: 95, a2: -62, f2: -85, h: 30, anc: 'foot1', at: [140, 0] })], d: 1100, hold: 500 },
  jumping_jacks: { v: 'front', k: [P(FSTAND, { at: [100, 55] }), P(FSTAND, { a1: 70, f1: 85, a2: 110, f2: 95, l1: -68, s1: -68, l2: -112, s2: -112, at: [100, 58] })], d: 330, hold: 0 },
  inchworm: { k: [P(PIKE), P(HPLANK, { at: [167, 0] })], d: 1200, hold: 400 },
  swim_arm_swings: { k: [P(HINGE, { a1: 42, f1: 42, a2: -130, f2: -140 }), P(HINGE, { a1: -60, f1: -70, a2: 110, f2: 80 }), P(HINGE, { a1: -130, f1: -140, a2: 42, f2: 42 }), P(HINGE, { a1: 110, f1: 80, a2: -60, f2: -70 }), P(HINGE, { a1: 42, f1: 42, a2: -130, f2: -140 })], d: 450, hold: 0, wrap: true },
  band_dislocates: { k: [P(STAND, A(-60)), P(STAND, A(90)), P(STAND, A(215))], d: 900, hold: 200, props: { bandHands: true } },

  // AKTIVACE
  band_pull_apart: { v: 'front', k: [P(FSTAND, { a1: -10, f1: -10, a2: 190, f2: 190, al: 0.35 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 })], d: 800, hold: 300, props: { band: 'hands' } },
  ytwl_prone: { v: 'front', cap: 'pohled shora, leh na břiše', k: [P(FSTAND, { a1: 60, f1: 60, a2: 120, f2: 120 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 }), P(FSTAND, { a1: -25, f1: 40, a2: 205, f2: 140 }), P(FSTAND, { a1: -70, f1: 20, a2: 250, f2: 160 })], d: 900, hold: 600 },
  scap_pushup: { k: [P(HPLANK, { t: 21, b: -2 }), P(HPLANK, { t: 25, b: 5 })], d: 800, hold: 200 },
  band_er: { v: 'front', k: [P(FSTAND, { f1: -20, fl: 0.35 }), P(FSTAND, { f1: 5, fl: 1 })], d: 900, hold: 300, props: { band: ['hand1', [30, 70]] } },
  band_ir: { v: 'front', k: [P(FSTAND, { f1: 0, fl: 1 }), P(FSTAND, { f1: 175, fl: 0.8 })], d: 900, hold: 300, props: { band: ['hand1', [175, 70]] } },
  wall_slides: { v: 'front', k: [P(FSTAND, { a1: 10, f1: 88, a2: 170, f2: 92 }), P(FSTAND, { a1: 62, f1: 75, a2: 118, f2: 105 })], d: 1200, hold: 300, props: { wallBack: true } },
  sidelying_er: { cap: 'leh na boku', k: [P(SUP, { t: 180, a2: 175, f2: 100, a1: 0, f1: -80, l1: 0, s1: -20, l2: 0, s2: -20, at: [112, 8] }), P(SUP, { t: 180, a2: 175, f2: 100, a1: 0, f1: 85, l1: 0, s1: -20, l2: 0, s2: -20, at: [112, 8] })], d: 900, hold: 300, props: { db: true } },
  breathing_9090: { k: [P(SUP, { ...A(-2, 0), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(-2, 0), l1: 90, s1: 0, l2: 90, s2: 0, b: 4 })], d: 2200, hold: 600, props: { wall: 158 } },
  band_face_pull: { k: [P(STAND, A(0)), P(STAND, A(170, 60))], d: 900, hold: 400, props: { band: ['hand1', [190, 100]] } },

  // CORE – ANTI-EXTENZE
  plank: { k: [P(PLANK), P(PLANK, { b: 1.5 })], d: 1500, hold: 500 },
  knee_plank: { k: [P(PLANK, { t: 20, l1: 200, s1: 160, l2: 200, s2: 160 }), P(PLANK, { t: 20, l1: 200, s1: 160, l2: 200, s2: 160, b: 1.5 })], d: 1500, hold: 500 },
  dead_bug: { k: [P(SUP, { l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { a1: 172, f1: 172, l1: 90, s1: 0, l2: 12, s2: 6 }), P(SUP, { l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { a2: 172, f2: 172, l2: 90, s2: 0, l1: 12, s1: 6 })], d: 900, hold: 300, wrap: true },
  band_dead_bug: { k: [P(SUP, { ...A(100), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(100), l1: 90, s1: 0, l2: 12, s2: 6 }), P(SUP, { ...A(100), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(100), l2: 90, s2: 0, l1: 12, s1: 6 })], d: 900, hold: 300, wrap: true, props: { band: ['hand1', [22, 40]] } },
  hollow_hold: { k: [P(SUP, { t: 166, b: 3, ...A(172), ...L(14), at: [112, 3] }), P(SUP, { t: 168, b: 3.5, ...A(174), ...L(12), at: [112, 3] })], d: 1500, hold: 400 },
  hollow_rock: { k: [P(SUP, { t: 155, b: 3, ...A(165), ...L(6), at: [110, 3] }), P(SUP, { t: 172, b: 3, ...A(180), ...L(24), at: [114, 3] })], d: 600, hold: 0 },
  long_lever_plank: { k: [P(PLANK, { t: 10, a1: -55, a2: -55, ...L(190), at: [150, 2] }), P(PLANK, { t: 10, a1: -55, a2: -55, ...L(190), at: [150, 2], b: 1.5 })], d: 1500, hold: 500 },
  body_saw: { k: [P(PLANK, { at: [140, 2] }), P(PLANK, { t: 9, a1: -45, a2: -45, ...L(189), at: [140, 2] })], d: 1100, hold: 200, props: { towel: true } },
  ab_rollout_ball: { k: [P(KNEEL, { t: 58, l1: -100, l2: -100, ...A(-35), at: [62, 2] }), P(KNEEL, { t: 18, l1: -150, l2: -150, ...A(8), at: [62, 2] })], d: 1300, hold: 300, props: { ball: true } },

  // CORE – ROTACE
  pallof_press: { cap: 'guma ukotvená z boku', k: [P(STAND, { l1: -84, l2: -96, a1: -80, f1: 60, a2: -80, f2: 60 }), P(STAND, { l1: -84, l2: -96, ...A(0) })], d: 900, hold: 700 },
  side_plank: { k: [P({ t: 15, a2: -90, f2: 0, a1: 90, f1: 90, ...L(195), anc: 'elb2', at: [140, 2] }), P({ t: 15, b: 1.5, a2: -90, f2: 0, a1: 95, f1: 95, ...L(195), anc: 'elb2', at: [140, 2] })], d: 1500, hold: 500 },
  side_plank_rotation: { k: [P({ t: 15, a2: -90, f2: 0, a1: 90, f1: 90, ...L(195), anc: 'elb2', at: [140, 2] }), P({ t: 20, h: -30, a2: -90, f2: 0, a1: -110, f1: -165, ...L(200), anc: 'elb2', at: [140, 2] })], d: 1000, hold: 300 },
  bird_dog: { k: [P(QUAD), P(QUAD, { a1: 14, f1: 14, l2: 192, s2: 192 }), P(QUAD), P(QUAD, { a2: 14, f2: 14, l1: 192, s1: 192 })], d: 900, hold: 500, wrap: true },
  russian_twist: { cap: 'rotace trupu ze strany na stranu', k: [P({ t: 125, a1: -10, f1: 10, a2: 10, f2: 30, l1: 42, s1: -32, l2: 42, s2: -32, anc: 'hip', at: [105, 4] }), P({ t: 132, a1: 25, f1: 40, a2: -15, f2: 0, l1: 42, s1: -32, l2: 42, s2: -32, anc: 'hip', at: [105, 4] })], d: 600, hold: 100, props: { db: true } },
  plank_shoulder_taps: { k: [P(HPLANK), P(HPLANK, { a1: -125, f1: 60, anc: 'hand2' }), P(HPLANK), P(HPLANK, { a2: -125, f2: 60 })], d: 450, hold: 150, wrap: true },
  band_woodchop: { v: 'front', k: [P(FSTAND, { l1: -78, l2: -102, a1: 50, f1: 50, a2: 42, f2: 42, t: 86 }), P(FSTAND, { l1: -74, s1: -95, l2: -106, s2: -85, a1: -128, f1: -128, a2: -135, f2: -135, t: 96, at: [100, 53] })], d: 900, hold: 300, props: { band: ['hand1', [185, 135]] } },
  bear_plank_taps: { k: [P(QUAD, { at: [78, 7] }), P(QUAD, { at: [78, 7], a1: -125, f1: 60 }), P(QUAD, { at: [78, 7] }), P(QUAD, { at: [78, 7], a2: -125, f2: 60 })], d: 500, hold: 150, wrap: true },

  // ZADNÍ ŘETĚZEC
  superman: { k: [P(PRONE, { ...A(0) }), P(PRONE, { t: 8, b: -4, h: 10, ...A(10), ...L(172) })], d: 900, hold: 900 },
  prone_flutter: { k: [P(PRONE, { t: 6, b: -3, a1: 14, f1: 14, a2: -2, f2: -2, l1: 170, s1: 170, l2: 186, s2: 186 }), P(PRONE, { t: 6, b: -3, a1: -2, f1: -2, a2: 14, f2: 14, l1: 186, s1: 186, l2: 170, s2: 170 })], d: 260, hold: 0 },
  glute_bridge: { k: [P(SUP, { ...A(0), l1: 50, s1: -70, l2: 50, s2: -70, at: [110, 5] }), P(SUP, { t: 200, ...A(-2, 0), l1: 15, s1: -90, l2: 15, s2: -90, anc: 'foot1', at: [138, 0] })], d: 900, hold: 600 },
  single_leg_bridge: { k: [P(SUP, { ...A(0), l2: 50, s2: -70, l1: 70, s1: 20, at: [110, 5] }), P(SUP, { t: 200, ...A(-2, 0), l2: 15, s2: -90, l1: 18, s1: 18, anc: 'foot2', at: [138, 0] })], d: 900, hold: 600 },
  back_extension_prone: { k: [P(PRONE, { a1: 150, f1: -20, a2: 150, f2: -20 }), P(PRONE, { t: 14, b: -3, h: 8, a1: 160, f1: -10, a2: 160, f2: -10 })], d: 900, hold: 500 },
  prone_swimmer_arms: { v: 'front', cap: 'pohled shora, leh na břiše', k: [P(FSTAND, { a1: 60, f1: 60, a2: 120, f2: 120 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 }), P(FSTAND, { a1: -70, f1: -75, a2: -110, f2: -105 })], d: 1000, hold: 300 },
  band_pull_through: { k: [P(HINGE, { t: 18, l1: -72, s1: -100, l2: -72, s2: -100, ...A(-105), at: [100, 0] }), P(STAND, { at: [100, 0], ...A(-70) })], d: 900, hold: 300, props: { band: ['hand1', [25, 8]] } },

  // PAŽE A ZÁBĚR
  band_straight_arm_pulldown: { k: [P(STAND, { t: 78, ...A(38) }), P(STAND, { t: 78, ...A(-100) })], d: 1000, hold: 300, props: { band: ['hand1', [190, 128]] } },
  band_freestyle_pull: { k: [P(HINGE, { a1: 42, f1: 42 }), P(HINGE, { a1: 22, f1: -62 }), P(HINGE, { a1: -80, f1: -100 }), P(HINGE, { a1: -150, f1: -160 }), P(HINGE, { a1: 100, f1: 70 })], d: 450, hold: 100, wrap: true, props: { band: ['hand1', [192, 92]] } },
  triceps_kickback: { k: [P(HINGE, { t: 30, a1: 200, f1: -90, a2: -90, f2: -90 }), P(HINGE, { t: 30, a1: 200, f1: 198, a2: -90, f2: -90 })], d: 700, hold: 400, props: { db: true } },
  reverse_fly: { v: 'front', cap: 'v předklonu, pohled zepředu', k: [P(FSTAND, { a1: -82, f1: -78, a2: -98, f2: -102 }), P(FSTAND, { a1: -2, f1: 6, a2: 182, f2: 174 })], d: 900, hold: 400, props: { db: true } },
  pushup: { k: [P(HPLANK), P(PUSH_DOWN)], d: 900, hold: 150 },
  knee_pushup: { k: [P(HPLANK, { t: 32, l1: 212, s1: 160, l2: 212, s2: 160 }), P(PUSH_DOWN, { t: 16, l1: 196, s1: 150, l2: 196, s2: 150 })], d: 900, hold: 150 },
  pushup_plus: { k: [P(HPLANK), P(PUSH_DOWN), P(HPLANK), P(HPLANK, { t: 26, b: 5 })], d: 800, hold: 200, wrap: true },
  pike_pushup: { k: [P(PIKE, { t: -50, ...A(-50), ...L(-118), at: [95, 54] }), P(PIKE, { t: -62, a1: -128, f1: -40, a2: -128, f2: -40, ...L(-112), anc: 'hand1', at: [141, 0] })], d: 1000, hold: 200 },
  close_grip_pushup: { k: [P(HPLANK), P(PUSH_DOWN, { a1: 205, a2: 205 })], d: 900, hold: 150 },
  band_bent_row: { k: [P(HINGE, { t: 38 }), P(HINGE, { t: 38, a1: 205, f1: -55, a2: 205, f2: -55 })], d: 800, hold: 400, props: { band: ['hand1', [96, 0]] } },
  band_lat_pulldown: { k: [P(KNEEL, { ...A(82) }), P(KNEEL, { ...A(-115, 72) })], d: 900, hold: 300, props: { band: ['hand1', [118, 146]] } },
  australian_row: { k: [P({ t: 160, ...A(90), ...L(-20), anc: 'hand1', at: [80, 70] }), P({ t: 170, a1: -15, f1: 90, a2: -15, f2: 90, ...L(-10), anc: 'hand1', at: [80, 70] })], d: 900, hold: 300, props: { bar: true } },
  pullup: { v: 'front', k: [P(FSTAND, { a1: 72, f1: 72, a2: 108, f2: 108, anc: 'hand1', at: [122, 138] }), P(FSTAND, { a1: -25, f1: 95, a2: 205, f2: 85, anc: 'hand1', at: [122, 138] })], d: 1000, hold: 300, props: { bar: true } },

  // PROTAŽENÍ
  lat_stretch: { k: [P(CHILD), P(CHILD, { b: 2, ...A(2, 4) })], d: 2000, hold: 600 },
  doorway_pec: { k: [P(STAND, { a1: 180, f1: 90, a2: -90, f2: -90, l1: -80, s1: -90 }), P(STAND, { t: 84, a1: 188, f1: 92, a2: -90, f2: -90, l1: -72, s1: -92 })], d: 1600, hold: 600, props: { wall: 72 } },
  cross_body: { v: 'front', k: [P(FSTAND, { a1: 172, f1: 172, a2: -55, f2: 35 }), P(FSTAND, { a1: 176, f1: 176, a2: -50, f2: 40 })], d: 1600, hold: 600 },
  triceps_stretch: { v: 'front', k: [P(FSTAND, { a1: 98, f1: -100, a2: 58, f2: 8 }), P(FSTAND, { a1: 104, f1: -96, a2: 62, f2: 12, t: 94 })], d: 1600, hold: 600 },
  childs_pose: { k: [P(CHILD), P(CHILD, { b: 2.5 })], d: 2200, hold: 600 },
  thread_needle: { k: [P(QUAD, { a1: 80, f1: 80, h: 15 }), P(QUAD, { t: 0, h: -25, a1: -125, f1: -172, a2: -80, f2: -95, at: [78, 2] })], d: 1300, hold: 600 },
  hip_flexor_stretch: { k: [P({ t: 90, ...A(-90), l1: -5, s1: -90, l2: -115, s2: 180, anc: 'knee2', at: [80, 2] }), P({ t: 92, ...A(-90), l1: -18, s1: -84, l2: -100, s2: 178, anc: 'knee2', at: [80, 2] })], d: 1600, hold: 600 },
  figure4: { k: [P(SUP, { ...A(30, 20), l2: 50, s2: -70, l1: 72, s1: 0 }), P(SUP, { ...A(40, 30), l2: 82, s2: -10, l1: 100, s1: 20 })], d: 1600, hold: 600 },
  sphinx: { k: [P(PRONE, { t: 20, b: -3, h: 10, ...A(-90, 0), anc: 'elb1', at: [124, 2] }), P(PRONE, { t: 22, b: -4, h: 12, ...A(-90, 0), anc: 'elb1', at: [124, 2] })], d: 2000, hold: 600 },
};

// Zvýraznění pracujících partií podle kategorie (lze přepsat polem hi ve SPEC).
const HI = {
  core_antiext: ['torso'], core_rotation: ['torso'], core_posterior: ['torso', 'thigh'],
  arms: ['arm'], activation: ['upper'], warmup: [], stretch: [],
};

// --- kinematika ---
function joints(p, view) {
  const o = Object.assign({ h: 0, b: 0, al: 1, fl: 1 }, p);
  const H = [0, 0];
  const S = add(H, dir(o.t), LEN.T);
  const head = add(S, dir(o.t + o.h), LEN.NECK);
  const front = view === 'front';
  const pp = dir(o.t - 90);
  const S1 = front ? add(S, pp, 9) : S, S2 = front ? add(S, pp, -9) : S;
  const H1 = front ? add(H, pp, 6) : H, H2 = front ? add(H, pp, -6) : H;
  const E1 = add(S1, dir(o.a1), LEN.UA * o.al), W1 = add(E1, dir(o.f1), LEN.FA * o.fl * o.al);
  const E2 = add(S2, dir(o.a2), LEN.UA * o.al), W2 = add(E2, dir(o.f2), LEN.FA * o.al);
  const K1 = add(H1, dir(o.l1), LEN.TH), F1 = add(K1, dir(o.s1), LEN.SH);
  const K2 = add(H2, dir(o.l2), LEN.TH), F2 = add(K2, dir(o.s2), LEN.SH);
  const T1 = front ? add(F1, [1, 0], 4) : add(F1, dir(o.s1 + 90), LEN.FOOT);
  const T2 = front ? add(F2, [-1, 0], 4) : add(F2, dir(o.s2 + 90), LEN.FOOT);
  return { hip: H, sho: S, head, S1, S2, H1, H2, elb1: E1, hand1: W1, elb2: E2, hand2: W2, knee1: K1, foot1: F1, knee2: K2, foot2: F2, toe1: T1, toe2: T2, o };
}
function shift(j, dx, dy) {
  const r = { o: j.o };
  for (const k in j) if (k !== 'o') r[k] = [j[k][0] + dx, j[k][1] + dy];
  return r;
}
// Vyřeší polohu kyčle pro snímek s kotvou.
function resolve(spec) {
  const view = spec.v || 'side';
  return spec.k.map(p => {
    const j = joints(p, view);
    const ref = j[p.anc || 'hip'], at = p.at || [100, 50];
    return { ...p, hx: at[0] - ref[0], hy: at[1] - ref[1] };
  });
}
const KEYS = ['t', 'h', 'b', 'al', 'fl', 'a1', 'f1', 'a2', 'f2', 'l1', 's1', 'l2', 's2', 'hx', 'hy'];
const DEF = { h: 0, b: 0, al: 1, fl: 1 };
function lerp(p, q, u) {
  const r = {};
  for (const k of KEYS) { const a = p[k] ?? DEF[k], b = q[k] ?? DEF[k]; r[k] = a + (b - a) * u; }
  return r;
}
const ease = u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;

// --- vykreslení ---
const NS = 'http://www.w3.org/2000/svg';
const Y = y => 142 - y;
const pt = p => `${p[0].toFixed(1)},${Y(p[1]).toFixed(1)}`;

function build(svg, spec, cat) {
  svg.setAttribute('viewBox', '0 0 200 150');
  svg.innerHTML = `
    <line x1="4" y1="${Y(-1)}" x2="196" y2="${Y(-1)}" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/>
    <g class="fg-props"></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polyline class="fg-legF" stroke-width="7"/><polyline class="fg-armF" stroke-width="6"/>
      <path class="fg-torso" stroke-width="12"/>
      <polyline class="fg-legN" stroke-width="7.5"/><polyline class="fg-armN" stroke-width="6.5"/>
    </g>
    <circle class="fg-head" r="${LEN.HR}"/><circle class="fg-eye" r="1.6"/>
    ${spec.cap ? `<text x="100" y="12" text-anchor="middle" font-size="9" fill="currentColor" fill-opacity=".6">${spec.cap}</text>` : ''}`;
  const hi = spec.hi || HI[cat] || [];
  const el = n => svg.querySelector('.fg-' + n);
  const C = { body: 'var(--fig-body,#e8f1f5)', far: 'var(--fig-far,#8fb0c0)', hot: 'var(--fig-hot,#ff5a3c)', hotFar: 'var(--fig-hot-far,#c9503a)' };
  const front = spec.v === 'front';
  el('torso').setAttribute('stroke', hi.includes('torso') ? C.hot : C.body);
  el('head').setAttribute('fill', C.body);
  el('eye').setAttribute('fill', 'var(--bg,#07222f)');
  const armHot = hi.includes('arm') || hi.includes('upper');
  el('armN').setAttribute('stroke', armHot ? C.hot : C.body);
  el('armF').setAttribute('stroke', armHot ? (front ? C.hot : C.hotFar) : (front ? C.body : C.far));
  el('legN').setAttribute('stroke', hi.includes('thigh') ? C.hot : C.body);
  el('legF').setAttribute('stroke', hi.includes('thigh') ? (front ? C.hot : C.hotFar) : (front ? C.body : C.far));
  return el;
}

function draw(el, spec, pose) {
  const view = spec.v || 'side';
  const j = shift(joints(pose, view), pose.hx, pose.hy);
  const o = j.o;
  // trup jako křivka (b = prohnutí)
  const mid = [(j.hip[0] + j.sho[0]) / 2, (j.hip[1] + j.sho[1]) / 2];
  const c = add(mid, dir(o.t + 90), o.b * 2);
  el('torso').setAttribute('d', view === 'front'
    ? `M${pt(j.H1)} L${pt(j.H2)} M${pt(j.hip)} Q${pt(c)} ${pt(j.sho)} M${pt(j.S1)} L${pt(j.S2)}`
    : `M${pt(j.hip)} Q${pt(c)} ${pt(j.sho)}`);
  el('armN').setAttribute('points', [j.S1, j.elb1, j.hand1].map(pt).join(' '));
  el('armF').setAttribute('points', [j.S2, j.elb2, j.hand2].map(pt).join(' '));
  el('legN').setAttribute('points', [j.H1, j.knee1, j.foot1, j.toe1].map(pt).join(' '));
  el('legF').setAttribute('points', [j.H2, j.knee2, j.foot2, j.toe2].map(pt).join(' '));
  const hc = add(j.sho, dir(o.t + o.h), LEN.HR + 2);
  el('head').setAttribute('cx', hc[0].toFixed(1)); el('head').setAttribute('cy', Y(hc[1]).toFixed(1));
  const eye = view === 'front' ? [-99, -99] : add(hc, dir(o.t + o.h - 90), 3.5);
  el('eye').setAttribute('cx', eye[0].toFixed(1)); el('eye').setAttribute('cy', Y(eye[1]).toFixed(1));
  // pomůcky
  const pr = spec.props || {};
  let s = '';
  const A = 'stroke="var(--fig-prop,#ffc145)" stroke-width="2" fill="none"';
  if (pr.band === 'hands') s += `<line x1="${pt(j.hand1).split(',')[0]}" y1="${pt(j.hand1).split(',')[1]}" x2="${pt(j.hand2).split(',')[0]}" y2="${pt(j.hand2).split(',')[1]}" ${A}/>`;
  else if (Array.isArray(pr.band)) { const a = j[pr.band[0]], b = pr.band[1]; s += `<polyline points="${pt(a)} ${pt(b)}" ${A} stroke-dasharray="4 3"/><rect x="${b[0] - 3}" y="${Y(b[1]) - 3}" width="6" height="6" fill="var(--fig-prop,#ffc145)"/>`; }
  if (pr.bandHands) s += `<circle cx="${pt(j.hand1).split(',')[0]}" cy="${pt(j.hand1).split(',')[1]}" r="4" ${A}/>`;
  if (pr.db) for (const h of [j.hand1, j.hand2]) s += `<rect x="${h[0] - 4}" y="${Y(h[1]) - 2.5}" width="8" height="5" rx="1.5" fill="var(--fig-prop,#ffc145)"/>`;
  if (pr.ball) s += `<circle cx="${j.hand1[0] + 2}" cy="${Y(10)}" r="10" ${A}/>`;
  if (pr.bar) s += `<line x1="${j.hand1[0] - 30}" y1="${Y(j.hand1[1])}" x2="${j.hand1[0] + 30}" y2="${Y(j.hand1[1])}" stroke="var(--fig-prop,#ffc145)" stroke-width="3"/>`;
  if (pr.wall) s += `<line x1="${pr.wall}" y1="${Y(0)}" x2="${pr.wall}" y2="${Y(120)}" stroke="currentColor" stroke-opacity=".35" stroke-width="3"/>`;
  if (pr.wallBack) s += `<rect x="60" y="${Y(122)}" width="80" height="122" fill="currentColor" fill-opacity=".06"/>`;
  if (pr.towel) s += `<rect x="${j.foot1[0] - 8}" y="${Y(0) - 3}" width="16" height="4" rx="1" fill="var(--fig-prop,#ffc145)"/>`;
  el('props').innerHTML = s;
}

// Časová osa: snímky 0→1→…→n (wrap = poslední navazuje na první, jinak tam a zpět).
function poseAt(spec, frames, ms) {
  const d = spec.d || 900, hold = spec.hold ?? 300, seg = d + hold;
  const seq = spec.wrap ? frames.map((_, i) => i) : [...frames.keys(), ...[...frames.keys()].reverse().slice(1, -1)];
  const n = seq.length, total = n * seg;
  const tm = Math.max(0, ms) % total, i = Math.floor(tm / seg), r = tm - i * seg;
  const a = frames[seq[i]], b = frames[seq[(i + 1) % n]];
  return r < hold ? a : lerp(a, b, ease((r - hold) / d));
}

const cache = new Map();
function framesOf(id) { if (!cache.has(id)) cache.set(id, resolve(SPEC[id])); return cache.get(id); }

// Veřejné API
window.Figures = {
  has: id => !!SPEC[id],
  // statický obrázek (první snímek nebo zadaný)
  still(svg, id, cat, idx = 0) {
    const spec = SPEC[id]; if (!spec) return;
    const el = build(svg, spec, cat); const fr = framesOf(id);
    draw(el, spec, lerp(fr[Math.min(idx, fr.length - 1)], fr[Math.min(idx, fr.length - 1)], 0));
  },
  // animace; vrací funkci pro zastavení
  animate(svg, id, cat) {
    const spec = SPEC[id]; if (!spec) return () => {};
    const el = build(svg, spec, cat); const fr = framesOf(id);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0; const t0 = performance.now();
    const loop = now => { draw(el, spec, poseAt(spec, fr, now - t0)); raf = requestAnimationFrame(loop); };
    if (reduce) draw(el, spec, lerp(fr[0], fr[0], 0)); else raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  },
  ids: () => Object.keys(SPEC),
};
})();
