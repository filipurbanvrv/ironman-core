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
const PUSH_DOWN = { t: 8, ...A(168, -90), ...L(188), anc: 'hand1', at: [138, 0] };
const CHILD = { t: -5, h: -30, ...A(-3, 0), l1: -23, s1: 180, l2: -23, s2: 180, anc: 'hip', at: [70, 14] };
const P = (base, o = {}) => ({ ...base, ...o });

// --- definice všech cviků: v = pohled, k = snímky, d = ms na přechod, hold = ms výdrže, props, hi = zvýraznění ---
const SPEC = {
  // ZAHŘÁTÍ
  arm_circles: { k: [P(STAND, A(-90)), P(STAND, A(0)), P(STAND, A(90)), P(STAND, A(180)), P(STAND, A(270))], d: 380, hold: 0, wrap: true },
  windmills: { cap: 'široký stoj, předklon s rotací: ruka k opačné noze', k: [P(STAND, { l1: -84, s1: -92, l2: -96, s2: -88, a1: 0, f1: 0, a2: 180, f2: 180 }), P(STAND, { t: -2, h: 40, l1: -84, s1: -92, l2: -96, s2: -88, a1: -95, f1: -95, a2: 85, f2: 85 }), P(STAND, { l1: -84, s1: -92, l2: -96, s2: -88, a1: 0, f1: 0, a2: 180, f2: 180 }), P(STAND, { t: -2, h: 40, l1: -84, s1: -92, l2: -96, s2: -88, a2: -95, f2: -95, a1: 85, f1: 85 })], d: 800, hold: 300 },
  tspine_rot_kneel: { k: [P(QUAD, { a1: -110, f1: -30, h: -15 }), P(QUAD, { a1: 85, f1: 160, h: 25, t: 18 })], d: 900, hold: 400 },
  cat_cow: { k: [P(QUAD, { b: 9, h: -45 }), P(QUAD, { b: -7, h: 30 })], d: 1300, hold: 300 },
  worlds_greatest: { k: [P({ t: 35, l1: -12, s1: -90, l2: -150, s2: -155, a1: -75, f1: -95, a2: -62, f2: -85, anc: 'foot1', at: [140, 0] }), P({ t: 40, l1: -12, s1: -90, l2: -150, s2: -155, a1: 95, f1: 95, a2: -62, f2: -85, h: 30, anc: 'foot1', at: [140, 0] })], d: 1100, hold: 500 },
  jumping_jacks: { v: 'front', k: [P(FSTAND, { at: [100, 55] }), P(FSTAND, { a1: 70, f1: 85, a2: 110, f2: 95, l1: -68, s1: -68, l2: -112, s2: -112, at: [100, 58] })], d: 330, hold: 0 },
  inchworm: { cap: 'předklon → rukama dojdi do vzporu → zpět', k: [P(STAND, { at: [55, 0] }), P({ t: -48, h: 30, l1: -62, s1: -118, l2: -62, s2: -118, ...A(-26), anc: 'foot1', at: [55, 0] }), P(PIKE, { anc: 'foot1', at: [55, 0] }), P(HPLANK, { anc: 'foot1', at: [55, 0] })], d: 900, hold: 250 },
  swim_arm_swings: { k: [P(HINGE, { a1: 42, f1: 42, a2: -130, f2: -140 }), P(HINGE, { a1: -60, f1: -70, a2: 110, f2: 80 }), P(HINGE, { a1: -130, f1: -140, a2: 42, f2: 42 }), P(HINGE, { a1: 110, f1: 80, a2: -60, f2: -70 }), P(HINGE, { a1: 42, f1: 42, a2: -130, f2: -140 })], d: 450, hold: 0, wrap: true },
  band_dislocates: { cap: 'široký úchop gumy, paže propnuté', k: [P(STAND, A(-60)), P(STAND, A(90)), P(STAND, A(215))], d: 900, hold: 200 },

  // AKTIVACE
  band_pull_apart: { v: 'front', k: [P(FSTAND, { a1: -10, f1: -10, a2: 190, f2: 190, al: 0.35 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 })], d: 800, hold: 300, props: { band: 'hands' } },
  ytwl_prone: { v: 'front', top: true, cap: 'pohled shora, leh na břiše: Y – T – W – L', k: [P(FSTAND, { a1: 60, f1: 60, a2: 120, f2: 120 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 }), P(FSTAND, { a1: -35, f1: 45, a2: 215, f2: 135 }), P(FSTAND, { a1: 0, f1: 90, a2: 180, f2: 90 })], d: 900, hold: 700 },
  scap_pushup: { k: [P(HPLANK, { t: 21, b: -2 }), P(HPLANK, { t: 25, b: 5 })], d: 800, hold: 200 },
  band_er: { v: 'front', k: [P(FSTAND, { f1: -20, fl: 0.35 }), P(FSTAND, { f1: 5, fl: 1 })], d: 900, hold: 300, props: { band: ['hand1', [30, 70]] } },
  band_ir: { v: 'front', k: [P(FSTAND, { f1: 0, fl: 1 }), P(FSTAND, { f1: 175, fl: 0.8 })], d: 900, hold: 300, props: { band: ['hand1', [175, 70]] } },
  wall_slides: { v: 'front', k: [P(FSTAND, { a1: 10, f1: 88, a2: 170, f2: 92 }), P(FSTAND, { a1: 62, f1: 75, a2: 118, f2: 105 })], d: 1200, hold: 300, props: { wallBack: true } },
  sidelying_er: { v: 'front', cap: 'leh na boku, loket u těla', k: [P(FSTAND, { t: 180, a1: 0, f1: -90, a2: 175, f2: 140, l1: -4, s1: 4, l2: -4, s2: 4, anc: 'hip', at: [112, 15] }), P(FSTAND, { t: 180, a1: 0, f1: 90, a2: 175, f2: 140, l1: -4, s1: 4, l2: -4, s2: 4, anc: 'hip', at: [112, 15] })], d: 900, hold: 300, props: { db: 1 } },
  breathing_9090: { cap: 'chodidla na zdi, kolena a kyčle 90°', k: [P(SUP, { ...A(-2, 0), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(-2, 0), l1: 90, s1: 0, l2: 90, s2: 0, b: 3 })], d: 2200, hold: 600, props: { wall: 146 } },
  band_face_pull: { k: [P(STAND, A(0)), P(STAND, A(160, 20))], d: 900, hold: 400, props: { band: ['hand1', [190, 106]] } },

  // CORE – ANTI-EXTENZE
  plank: { k: [P(PLANK), P(PLANK, { b: 1.5 })], d: 1500, hold: 500 },
  knee_plank: { k: [P(PLANK, { t: 20, l1: 200, s1: 160, l2: 200, s2: 160 }), P(PLANK, { t: 20, l1: 200, s1: 160, l2: 200, s2: 160, b: 1.5 })], d: 1500, hold: 500 },
  dead_bug: { k: [P(SUP, { l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { a1: 172, f1: 172, l1: 90, s1: 0, l2: 12, s2: 6 }), P(SUP, { l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { a2: 172, f2: 172, l2: 90, s2: 0, l1: 12, s1: 6 })], d: 900, hold: 300, wrap: true },
  band_dead_bug: { k: [P(SUP, { ...A(100), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(100), l1: 90, s1: 0, l2: 12, s2: 6 }), P(SUP, { ...A(100), l1: 90, s1: 0, l2: 90, s2: 0 }), P(SUP, { ...A(100), l2: 90, s2: 0, l1: 12, s1: 6 })], d: 900, hold: 300, wrap: true, props: { band: ['hand1', [22, 40]] } },
  hollow_hold: { k: [P(SUP, { t: 166, b: 2, ...A(172), ...L(14), at: [112, 9] }), P(SUP, { t: 168, b: 2.4, ...A(174), ...L(12), at: [112, 9] })], d: 1500, hold: 400 },
  hollow_rock: { k: [P(SUP, { t: 156, b: 2, ...A(166), ...L(6), at: [110, 9] }), P(SUP, { t: 172, b: 2, ...A(180), ...L(24), at: [114, 9] })], d: 600, hold: 0 },
  long_lever_plank: { k: [P(PLANK, { t: 10, a1: -55, a2: -55, ...L(190), at: [150, 2] }), P(PLANK, { t: 10, a1: -55, a2: -55, ...L(190), at: [150, 2], b: 1.5 })], d: 1500, hold: 500 },
  body_saw: { k: [P(PLANK, { at: [140, 2] }), P(PLANK, { t: 9, a1: -45, a2: -45, ...L(189), at: [140, 2] })], d: 1100, hold: 200, props: { towel: true } },
  ab_rollout_ball: { k: [P(KNEEL, { t: 40, l1: -100, l2: -100, ...A(-55), at: [62, 2] }), P(KNEEL, { t: 15, l1: -150, l2: -150, ...A(-5), at: [62, 2] })], d: 1300, hold: 300, props: { ball: true } },

  // CORE – ROTACE
  pallof_press: { cap: 'guma ukotvená z boku', k: [P(STAND, { l1: -84, l2: -96, a1: -80, f1: 60, a2: -80, f2: 60 }), P(STAND, { l1: -84, l2: -96, ...A(0) })], d: 900, hold: 700 },
  side_plank: { k: [P({ t: 15, a2: -90, f2: 0, a1: 90, f1: 90, ...L(195), anc: 'elb2', at: [140, 2] }), P({ t: 15, b: 1.5, a2: -90, f2: 0, a1: 95, f1: 95, ...L(195), anc: 'elb2', at: [140, 2] })], d: 1500, hold: 500 },
  side_plank_rotation: { k: [P({ t: 15, a2: -90, f2: 0, a1: 90, f1: 90, ...L(195), anc: 'elb2', at: [140, 2] }), P({ t: 15, h: -25, a2: -90, f2: 0, a1: -100, f1: -170, ...L(195), anc: 'elb2', at: [140, 2] })], d: 1000, hold: 300 },
  bird_dog: { k: [P(QUAD), P(QUAD, { a1: 14, f1: 14, l2: 192, s2: 192 }), P(QUAD), P(QUAD, { a2: 14, f2: 14, l1: 192, s1: 192, anc: 'knee2' })], d: 900, hold: 500, wrap: true },
  russian_twist: { cap: 'rotace trupu ze strany na stranu', k: [P({ t: 125, a1: -10, f1: 10, a2: 10, f2: 30, l1: 42, s1: -32, l2: 42, s2: -32, anc: 'hip', at: [105, 4] }), P({ t: 132, a1: 25, f1: 40, a2: -15, f2: 0, l1: 42, s1: -32, l2: 42, s2: -32, anc: 'hip', at: [105, 4] })], d: 600, hold: 100, props: { db: true } },
  plank_shoulder_taps: { k: [P(HPLANK), P(HPLANK, { a1: -125, f1: 60, anc: 'hand2' }), P(HPLANK), P(HPLANK, { a2: -125, f2: 60 })], d: 450, hold: 150, wrap: true },
  band_woodchop: { v: 'front', k: [P(FSTAND, { l1: -78, l2: -102, a1: 50, f1: 50, a2: 42, f2: 42, t: 86 }), P(FSTAND, { l1: -74, s1: -95, l2: -106, s2: -85, a1: -128, f1: -128, a2: -135, f2: -135, t: 96, at: [100, 53] })], d: 900, hold: 300, props: { band: ['hand1', [185, 135]] } },
  bear_plank_taps: { k: [P(QUAD, { at: [78, 7] }), P(QUAD, { at: [78, 7], a1: -125, f1: 60 }), P(QUAD, { at: [78, 7] }), P(QUAD, { at: [78, 7], a2: -125, f2: 60 })], d: 500, hold: 150, wrap: true },

  // ZADNÍ ŘETĚZEC
  superman: { k: [P(PRONE, { ...A(0) }), P(PRONE, { t: 8, b: -4, h: 10, ...A(10), ...L(172) })], d: 900, hold: 900 },
  prone_flutter: { k: [P(PRONE, { t: 6, b: -3, a1: 14, f1: 14, a2: -2, f2: -2, l1: 170, s1: 170, l2: 186, s2: 186 }), P(PRONE, { t: 6, b: -3, a1: -2, f1: -2, a2: 14, f2: 14, l1: 186, s1: 186, l2: 170, s2: 170 })], d: 260, hold: 0 },
  glute_bridge: { k: [P(SUP, { ...A(0), l1: 50, s1: -70, l2: 50, s2: -70, at: [110, 5] }), P(SUP, { t: 200, ...A(-2, 0), l1: 15, s1: -90, l2: 15, s2: -90, anc: 'foot1', at: [138, 0] })], d: 900, hold: 600 },
  single_leg_bridge: { k: [P(SUP, { ...A(0), l2: 50, s2: -70, l1: 70, s1: 20, at: [110, 5] }), P(SUP, { t: 200, ...A(-2, 0), l2: 15, s2: -90, l1: 18, s1: 18, anc: 'foot2', at: [138, 0] })], d: 900, hold: 600 },
  back_extension_prone: { cap: 'ruce podél těla', k: [P(PRONE), P(PRONE, { t: 14, b: -3, h: 8 })], d: 900, hold: 500 },
  prone_swimmer_arms: { v: 'front', top: true, cap: 'pohled shora, leh na břiše', k: [P(FSTAND, { a1: 60, f1: 60, a2: 120, f2: 120 }), P(FSTAND, { a1: 0, f1: 0, a2: 180, f2: 180 }), P(FSTAND, { a1: -70, f1: -75, a2: -110, f2: -105 })], d: 1000, hold: 300 },
  band_pull_through: { k: [P(HINGE, { t: 18, l1: -72, s1: -100, l2: -72, s2: -100, ...A(-105), at: [100, 0] }), P(STAND, { at: [100, 0], ...A(-70) })], d: 900, hold: 300, props: { band: ['hand1', [25, 8]] } },

  // PAŽE A ZÁBĚR
  band_straight_arm_pulldown: { k: [P(STAND, { t: 78, ...A(38) }), P(STAND, { t: 78, ...A(-100) })], d: 1000, hold: 300, props: { band: ['hand1', [190, 128]] } },
  band_freestyle_pull: { k: [P(HINGE, { a1: 42, f1: 42 }), P(HINGE, { a1: 22, f1: -62 }), P(HINGE, { a1: -80, f1: -100 }), P(HINGE, { a1: -150, f1: -160 }), P(HINGE, { a1: 100, f1: 70 })], d: 450, hold: 100, wrap: true, props: { band: ['hand1', [192, 92]] } },
  triceps_kickback: { k: [P(HINGE, { t: 30, a1: 200, f1: -90, a2: -90, f2: -90 }), P(HINGE, { t: 30, a1: 200, f1: 198, a2: -90, f2: -90 })], d: 700, hold: 400, props: { db: true } },
  reverse_fly: { cap: 'předklon, paže rozpažit do stran (k divákovi)', k: [P(HINGE, { t: 12, h: -10, l1: -76, s1: -98, l2: -76, s2: -98, ...A(-90), at: [88, 0] }), P(HINGE, { t: 12, h: -10, l1: -76, s1: -98, l2: -76, s2: -98, ...A(-80), al: .28, at: [88, 0] })], d: 900, hold: 400, props: { db: true } },
  pushup: { k: [P(HPLANK), P(PUSH_DOWN)], d: 900, hold: 150 },
  knee_pushup: { k: [P(HPLANK, { t: 31, l1: 211, s1: 160, l2: 211, s2: 160 }), P(PUSH_DOWN, { t: 10, l1: 190, s1: 150, l2: 190, s2: 150 })], d: 900, hold: 150 },
  pushup_plus: { k: [P(HPLANK), P(PUSH_DOWN), P(HPLANK), P(HPLANK, { t: 26, b: 5 })], d: 800, hold: 200, wrap: true },
  pike_pushup: { k: [P({ t: -50, ...A(-50), ...L(-100), anc: 'hand1', at: [140, 0] }), P({ t: -65, ...A(200, -60), ...L(-100), anc: 'hand1', at: [140, 0] })], d: 1000, hold: 200 },
  close_grip_pushup: { k: [P(HPLANK), P(PUSH_DOWN, { ...A(174, -90) })], d: 900, hold: 150 },
  band_bent_row: { k: [P(HINGE, { t: 38 }), P(HINGE, { t: 38, a1: 205, f1: -55, a2: 205, f2: -55 })], d: 800, hold: 400, props: { band: ['hand1', [96, 0]] } },
  band_lat_pulldown: { k: [P(KNEEL, { ...A(82) }), P(KNEEL, { ...A(-115, 72) })], d: 900, hold: 300, props: { band: ['hand1', [118, 146]] } },
  australian_row: { cap: 'paty na zemi, tělo rovné', k: [P({ t: 160, ...A(90), ...L(-20), anc: 'foot1', at: [170, 0] }), P({ t: 140, ...A(208, 87), ...L(-40), anc: 'foot1', at: [170, 0] })], d: 900, hold: 300, props: { bar: [78, 71.6] } },
  pullup: { v: 'front', k: [P(FSTAND, { a1: 72, f1: 72, a2: 108, f2: 108, anc: 'hand1', at: [122, 150] }), P(FSTAND, { a1: -25, f1: 95, a2: 205, f2: 85, anc: 'hand1', at: [122, 150] })], d: 1000, hold: 300, props: { bar: true } },

  // PROTAŽENÍ
  lat_stretch: { cap: 'dětská pozice, ruce šikmo do strany', k: [P(CHILD), P(CHILD, { b: 1.5, ...A(-1, 2) })], d: 2000, hold: 600 },
  doorway_pec: { k: [P(STAND, { a1: 180, f1: 90, a2: -90, f2: -90, l1: -80, s1: -90 }), P(STAND, { t: 84, a1: 188, f1: 92, a2: -90, f2: -90, l1: -72, s1: -92 })], d: 1600, hold: 600, props: { wall: 72 } },
  cross_body: { v: 'front', k: [P(FSTAND, { a1: 172, f1: 172, a2: -55, f2: 35 }), P(FSTAND, { a1: 176, f1: 176, a2: -50, f2: 40 })], d: 1600, hold: 600 },
  triceps_stretch: { v: 'front', k: [P(FSTAND, { a1: 98, f1: -100, a2: 58, f2: 8 }), P(FSTAND, { a1: 104, f1: -96, a2: 62, f2: 12, t: 94 })], d: 1600, hold: 600 },
  childs_pose: { k: [P(CHILD), P(CHILD, { b: 2 })], d: 2200, hold: 600 },
  thread_needle: { k: [P(QUAD, { a1: 80, f1: 80, h: 15 }), P(QUAD, { t: 0, h: -25, a1: -125, f1: -172, a2: -80, f2: -95, at: [78, 2] })], d: 1300, hold: 600 },
  hip_flexor_stretch: { k: [P({ t: 90, ...A(-90), l1: -5, s1: -90, l2: -115, s2: 180, anc: 'knee2', at: [80, 2] }), P({ t: 92, ...A(-90), l1: -18, s1: -84, l2: -100, s2: 178, anc: 'knee2', at: [80, 2] })], d: 1600, hold: 600 },
  figure4: { k: [P(SUP, { ...A(30, 20), l2: 50, s2: -70, l1: 72, s1: 0 }), P(SUP, { ...A(40, 30), l2: 82, s2: -10, l1: 100, s1: 20 })], d: 1600, hold: 600 },
  sphinx: { k: [P(PRONE, { t: 20, b: -3, h: 10, ...A(-90, 0), anc: 'elb1', at: [124, 2] }), P(PRONE, { t: 22, b: -4, h: 12, ...A(-90, 0), anc: 'elb1', at: [124, 2] })], d: 2000, hold: 600 },
};


// --- kinematika ---
function joints(p, view) {
  const o = Object.assign({ h: 0, b: 0, al: 1, fl: 1 }, p);
  const H = [0, 0];
  const S = add(H, dir(o.t), LEN.T * (o.tl ?? 1));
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
const KEYS = ['t', 'h', 'b', 'al', 'fl', 'tl', 'a1', 'f1', 'a2', 'f2', 'l1', 's1', 'l2', 's2', 'hx', 'hy'];
const DEF = { h: 0, b: 0, al: 1, fl: 1, tl: 1 };
function lerp(p, q, u) {
  const r = {};
  for (const k of KEYS) { const a = p[k] ?? DEF[k], b = q[k] ?? DEF[k]; r[k] = a + (b - a) * u; }
  return r;
}
const ease = u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;

// --- vykreslení: realistická postava (tvarované končetiny, oblečení, stín, zvýraznění svalů) ---
const NS = 'http://www.w3.org/2000/svg';
const Y = y => 142 - y;
const S2 = p => [p[0], Y(p[1])];                         // do souřadnic obrazovky
const f1 = n => n.toFixed(1);
const pt = p => `${f1(p[0])},${f1(Y(p[1]))}`;
const COL = {
  skin: '#e2a983', skinFar: '#b97f5c', skinLine: '#8a5a3d',
  shirt: '#1f8fa8', shirtFar: '#166a7e', shorts: '#1c2833', shortsFar: '#121b23',
  shoe: '#eef2f4', shoeFar: '#b8c2c8', sole: '#55606a', hair: '#3b2a1f',
  hot: 'var(--fig-hot,#ff5a3c)', prop: 'var(--fig-prop,#ffc145)',
};
// Zvýraznění pracujících partií podle kategorie (lze přepsat polem hi ve SPEC).
const HI = {
  core_antiext: ['abs'], core_rotation: ['abs', 'obl'], core_posterior: ['back', 'glute'],
  arms: ['lat', 'tri', 'delt'], activation: ['delt', 'upback'], warmup: [], stretch: [],
};

// zaoblená zužující se končetina mezi body A a B (obrazovkové souřadnice)
function limb(A, B, rA, rB, fill, stroke) {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const a1 = [A[0] + nx * rA, A[1] + ny * rA], a2 = [A[0] - nx * rA, A[1] - ny * rA];
  const b1 = [B[0] + nx * rB, B[1] + ny * rB], b2 = [B[0] - nx * rB, B[1] - ny * rB];
  return `<path d="M${f1(a1[0])},${f1(a1[1])} L${f1(b1[0])},${f1(b1[1])} A${f1(rB)},${f1(rB)} 0 0 0 ${f1(b2[0])},${f1(b2[1])} L${f1(a2[0])},${f1(a2[1])} A${f1(rA)},${f1(rA)} 0 0 0 ${f1(a1[0])},${f1(a1[1])}Z" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width=".6"` : ''}/>`;
}
const mix = (A, B, u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
// hladký uzavřený obrys (Chaikin)
function smooth(pts, it = 2) {
  for (let k = 0; k < it; k++) {
    const o = [];
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; o.push(mix(p, q, .25), mix(p, q, .75)); }
    pts = o;
  }
  return 'M' + pts.map(p => `${f1(p[0])},${f1(p[1])}`).join(' L') + 'Z';
}
// trup: profil šířek podél osy kyčel→rameno (u = 0..1); front = strana hrudníku
const PROF_SIDE = [[0, 7, 9.5], [.18, 6.5, 8.5], [.4, 7, 6.5], [.65, 8.5, 7], [.85, 9, 7.5], [1, 6, 6.5]];
const PROF_FRONT = [[0, 11, 11], [.2, 10.5, 10.5], [.45, 9.2, 9.2], [.75, 12.5, 12.5], [.92, 13.5, 13.5], [1, 11, 11]];
function torsoPts(j, o, front, u0 = 0, u1 = 1) {
  const H = j.hip, S = j.sho;
  const mid = mix(H, S, .5), c = add(mid, dir(o.t + 90), o.b * 2);
  const bez = u => [(1 - u) ** 2 * H[0] + 2 * (1 - u) * u * c[0] + u * u * S[0], (1 - u) ** 2 * H[1] + 2 * (1 - u) * u * c[1] + u * u * S[1]];
  const tan = u => { const d = [2 * (1 - u) * (c[0] - H[0]) + 2 * u * (S[0] - c[0]), 2 * (1 - u) * (c[1] - H[1]) + 2 * u * (S[1] - c[1])]; const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; };
  const prof = front ? PROF_FRONT : PROF_SIDE;
  const at = u => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < u) i++; const [ua, fa, ba] = prof[i], [ub, fb, bb] = prof[i + 1]; const k = (u - ua) / (ub - ua); return [fa + (fb - fa) * k, ba + (bb - ba) * k]; };
  const fr = [], bk = [];
  for (let i = 0; i <= 10; i++) {
    const u = u0 + (u1 - u0) * i / 10, p = bez(u), t = tan(u), w = at(u);
    const n = [t[1], -t[0]];                     // normála k přední straně (směr t-90)
    fr.push(S2(add(p, n, w[0]))); bk.push(S2(add(p, n, -w[1])));
  }
  return [...fr, ...bk.reverse()];
}

function build(svg, spec, cat) {
  svg.setAttribute('viewBox', '0 -12 200 162');
  const uid = 'f' + Math.random().toString(36).slice(2, 8);
  svg.innerHTML = `<defs>
      <radialGradient id="${uid}sh"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <filter id="${uid}gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
      <linearGradient id="${uid}lt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    ${spec.top ? `<rect x="62" y="-6" width="76" height="152" rx="4" fill="#24485a"/>` : `<rect x="10" y="${Y(0) - 1}" width="180" height="5" rx="2.5" fill="#24485a"/>`}
    <ellipse class="fg-shadow" fill="url(#${uid}sh)"/>
    <g class="fg-props"></g><g class="fg-body"></g>
    ${spec.cap ? `<text x="100" y="11" text-anchor="middle" font-size="8.5" fill="currentColor" fill-opacity=".65">${spec.cap}</text>` : ''}`;
  const el = n => svg.querySelector('.fg-' + n);
  el.uid = uid;
  el.hi = spec.hi || HI[cat] || [];
  return el;
}

function draw(el, spec, pose) {
  const view = spec.v || 'side', front = view === 'front';
  const j = shift(joints(pose, view), pose.hx, pose.hy);
  const o = j.o, hi = el.hi, uid = el.uid;
  // stín na podložce
  const xs = ['hip', 'sho', 'head', 'hand1', 'hand2', 'foot1', 'foot2', 'knee1', 'knee2'].map(k => j[k][0]);
  const minY = Math.min(...['hip', 'sho', 'foot1', 'foot2', 'hand1', 'hand2'].map(k => j[k][1]));
  const sh = el('shadow');
  if (spec.top) sh.setAttribute('opacity', '0'); else
  { sh.setAttribute('cx', f1((Math.min(...xs) + Math.max(...xs)) / 2)); sh.setAttribute('cy', f1(Y(0) + 1));
  sh.setAttribute('rx', f1((Math.max(...xs) - Math.min(...xs)) / 2 + 10)); sh.setAttribute('ry', '4');
  sh.setAttribute('opacity', f1(Math.max(.35, 1 - minY / 60))); }

  const P = k => S2(j[k]);
  const out = [];
  // --- končetina se svaly a oblečením ---
  const leg = (H, K, F, T, far) => {
    const skin = far ? COL.skinFar : COL.skin, shorts = far ? COL.shortsFar : COL.shorts;
    out.push(limb(S2(K), S2(F), 4.6, 3.2, skin, COL.skinLine));               // lýtko
    out.push(limb(mix(S2(K), S2(F), .15), mix(S2(K), S2(F), .55), 4.9, 4.2, skin)); // lýtkový sval
    out.push(limb(S2(H), S2(K), 6.8, 4.8, skin, COL.skinLine));               // stehno
    out.push(limb(S2(H), mix(S2(H), S2(K), .42), 7.4, 6.2, shorts));          // šortky
    // bota
    const Fs = S2(F), Ts = S2(T);
    if (front) out.push(`<ellipse cx="${f1(Ts[0])}" cy="${f1(Ts[1] - 1)}" rx="5.5" ry="3" fill="${far ? COL.shoeFar : COL.shoe}"/>`);
    else {
      const d = [Ts[0] - Fs[0], Ts[1] - Fs[1]], L = Math.hypot(...d) || 1, u = [d[0] / L, d[1] / L], n = [-u[1], u[0]];
      const heel = [Fs[0] - u[0] * 3, Fs[1] - u[1] * 3], toe = [Fs[0] + u[0] * 8.5, Fs[1] + u[1] * 8.5];
      const pts = [add(heel, n, 2.8), add(toe, n, 1.6), add(toe, n, -2.2), add(heel, n, -3.2)].map(p => `${f1(p[0])},${f1(p[1])}`).join(' ');
      out.push(`<polygon points="${pts}" fill="${far ? COL.shoeFar : COL.shoe}" stroke="${COL.sole}" stroke-width="1" stroke-linejoin="round"/>`);
    }
  };
  const arm = (Sh, E, W, far) => {
    const skin = far ? COL.skinFar : COL.skin, shirt = far ? COL.shirtFar : COL.shirt;
    out.push(limb(S2(E), S2(W), 3.6, 2.6, skin, COL.skinLine));               // předloktí
    out.push(limb(S2(Sh), S2(E), 4.6, 3.6, skin, COL.skinLine));              // paže
    out.push(limb(mix(S2(Sh), S2(E), .1), mix(S2(Sh), S2(E), .6), 5, 4.3, skin)); // biceps/triceps
    out.push(limb(S2(Sh), mix(S2(Sh), S2(E), .38), 5.6, 4.6, shirt));         // rukáv
    const Ws = S2(W), Es = S2(E), d = [Ws[0] - Es[0], Ws[1] - Es[1]], L = Math.hypot(...d) || 1;
    out.push(`<ellipse cx="${f1(Ws[0] + d[0] / L * 2.5)}" cy="${f1(Ws[1] + d[1] / L * 2.5)}" rx="3.4" ry="2.6" transform="rotate(${f1(Math.atan2(d[1], d[0]) * 180 / Math.PI)} ${f1(Ws[0] + d[0] / L * 2.5)} ${f1(Ws[1] + d[1] / L * 2.5)})" fill="${skin}" stroke="${COL.skinLine}" stroke-width=".6"/>`);
  };
  const glow = (A, B, rA, rB) => out.push(`<g filter="url(#${uid}gl)" opacity=".75">${limb(A, B, rA, rB, COL.hot)}</g>`);

  // pořadí: vzdálené končetiny → trup → hlava → blízké končetiny
  if (!front) { arm(j.S2, j.elb2, j.hand2, true); leg(j.H2, j.knee2, j.foot2, j.toe2, true); }
  if (!front && (hi.includes('tri') || hi.includes('delt'))) { /* vzdálená paže se zvýrazní níž */ }
  // trup
  const tp = torsoPts(j, o, front);
  out.push(`<path d="${smooth(tp)}" fill="${COL.shirt}" stroke="#0f4f5e" stroke-width=".7"/>`);
  out.push(`<path d="${smooth(torsoPts(j, o, front, 0, .26))}" fill="${COL.shorts}"/>`);
  out.push(`<path d="${smooth(tp)}" fill="url(#${uid}lt)"/>`);
  // zvýraznění svalů na trupu
  const zone = (u0, u1, side, scale = 1) => {
    const z = torsoPts(j, o, front, u0, u1);
    const n = z.length / 2;
    let pts = z;
    if (!front && side) {                                 // jen přední (abs) nebo zadní (záda) polovina
      const fr = z.slice(0, n), bk = z.slice(n).reverse();
      const midl = fr.map((p, i) => mix(p, bk[i], .5));
      pts = side === 'front' ? [...fr, ...midl.reverse()] : [...midl, ...bk.reverse()];
    } else if (front && scale < 1) {
      const fr = z.slice(0, n), bk = z.slice(n).reverse();
      pts = [...fr.map((p, i) => mix(p, bk[i], (1 - scale) / 2)), ...bk.map((p, i) => mix(p, fr[i], (1 - scale) / 2)).reverse()];
    }
    out.push(`<path d="${smooth(pts)}" fill="${COL.hot}" opacity=".7" filter="url(#${uid}gl)"/>`);
  };
  if (hi.includes('abs')) zone(.22, .72, 'front', .55);
  if (hi.includes('obl')) zone(.2, .6, front ? null : 'front', .95);
  if (hi.includes('back')) zone(.15, .8, 'back', .5);
  if (hi.includes('glute')) zone(0, .22, 'back', .9);
  if (hi.includes('lat')) zone(.45, .85, 'back', .9);
  if (hi.includes('upback')) zone(.7, .98, 'back', .7);
  // krk a hlava
  const hc = add(j.sho, dir(o.t + o.h), LEN.HR + 2.5);
  out.push(limb(S2(j.sho), S2(add(j.sho, dir(o.t + o.h), 6)), 3.4, 3, COL.skin));
  const Hs = S2(hc), ang = -(o.t + o.h - 90);
  if (front) {
    out.push(`<ellipse cx="${f1(Hs[0])}" cy="${f1(Hs[1])}" rx="6.6" ry="8" transform="rotate(${f1(ang)} ${f1(Hs[0])} ${f1(Hs[1])})" fill="${COL.skin}" stroke="${COL.skinLine}" stroke-width=".6"/>`);
    const top = S2(add(hc, dir(o.t + o.h), 3));
    if (spec.top) out.push(`<ellipse cx="${f1(Hs[0])}" cy="${f1(Hs[1])}" rx="6.8" ry="8.2" transform="rotate(${f1(ang)} ${f1(Hs[0])} ${f1(Hs[1])})" fill="${COL.hair}"/>`);
    else out.push(`<ellipse cx="${f1(top[0])}" cy="${f1(top[1])}" rx="6.8" ry="5" transform="rotate(${f1(ang)} ${f1(top[0])} ${f1(top[1])})" fill="${COL.hair}"/>`);
  } else {
    const face = dir(o.t + o.h - 90);
    out.push(`<ellipse cx="${f1(Hs[0])}" cy="${f1(Hs[1])}" rx="7.6" ry="8.2" transform="rotate(${f1(ang)} ${f1(Hs[0])} ${f1(Hs[1])})" fill="${COL.skin}" stroke="${COL.skinLine}" stroke-width=".6"/>`);
    const back = S2(add(add(hc, face, -2.2), dir(o.t + o.h), 2));
    out.push(`<ellipse cx="${f1(back[0])}" cy="${f1(back[1])}" rx="6.8" ry="6.4" transform="rotate(${f1(ang)} ${f1(back[0])} ${f1(back[1])})" fill="${COL.hair}"/>`);
    const nose = S2(add(add(hc, face, 7.6), dir(o.t + o.h), -0.5)), eye = S2(add(add(hc, face, 4.6), dir(o.t + o.h), 1.6));
    out.push(`<circle cx="${f1(nose[0])}" cy="${f1(nose[1])}" r="1.6" fill="${COL.skin}"/><circle cx="${f1(eye[0])}" cy="${f1(eye[1])}" r=".95" fill="#2a1b12"/>`);
    const ear = S2(add(hc, face, -0.5));
    out.push(`<ellipse cx="${f1(ear[0])}" cy="${f1(ear[1])}" rx="1.6" ry="2.3" fill="${COL.skinFar}"/>`);
  }
  // blízké / přední končetiny
  if (front) { leg(j.H2, j.knee2, j.foot2, j.toe2, false); leg(j.H1, j.knee1, j.foot1, j.toe1, false); }
  else leg(j.H1, j.knee1, j.foot1, j.toe1, false);
  if (front) { arm(j.S2, j.elb2, j.hand2, false); arm(j.S1, j.elb1, j.hand1, false); }
  else arm(j.S1, j.elb1, j.hand1, false);
  // zvýraznění na pažích / nohou
  for (const [S, E] of front ? [[j.S1, j.elb1], [j.S2, j.elb2]] : [[j.S1, j.elb1]]) {
    if (hi.includes('tri')) glow(mix(S2(S), S2(E), .2), mix(S2(S), S2(E), .85), 3.6, 2.8);
    if (hi.includes('delt')) glow(S2(S), mix(S2(S), S2(E), .3), 5, 4);
  }
  if (hi.includes('glute') || hi.includes('ham')) for (const [H, K] of front ? [[j.H1, j.knee1], [j.H2, j.knee2]] : [[j.H1, j.knee1]]) glow(mix(S2(H), S2(K), .45), mix(S2(H), S2(K), .9), 4.8, 3.6);
  el('body').innerHTML = out.join('');

  // pomůcky
  const pr = spec.props || {};
  let s = '';
  const A = `stroke="${COL.prop}" stroke-width="2" fill="none" stroke-linecap="round"`;
  if (pr.band === 'hands') s += `<polyline points="${pt(j.hand1)} ${pt(j.hand2)}" ${A}/>`;
  else if (Array.isArray(pr.band)) { const a = j[pr.band[0]], b = pr.band[1]; s += `<polyline points="${pt(a)} ${pt(b)}" ${A}/><rect x="${b[0] - 3}" y="${Y(b[1]) - 3}" width="6" height="6" rx="1" fill="#5d6b74"/>`; }
  if (pr.bandHands) s += `<circle cx="${f1(j.hand1[0])}" cy="${f1(Y(j.hand1[1]))}" r="5" ${A}/>`;
  if (pr.ball) s += `<circle cx="${f1(j.hand1[0])}" cy="${Y(12)}" r="12" fill="#3e7fd0" stroke="#2a5d9e" stroke-width="1"/><path d="M${f1(j.hand1[0] - 7)},${Y(16)} q8,-6 16,0" stroke="#fff" stroke-opacity=".35" fill="none"/>`;
  if (pr.bar) { const c = Array.isArray(pr.bar) ? pr.bar : [(j.hand1[0] + j.hand2[0]) / 2, j.hand1[1]]; s += `<line x1="${f1(c[0] - 34)}" y1="${f1(Y(c[1]))}" x2="${f1(c[0] + 34)}" y2="${f1(Y(c[1]))}" stroke="#9aa7ae" stroke-width="3.2" stroke-linecap="round"/>`; }
  if (pr.wall) s += `<rect x="${pr.wall - 3}" y="${Y(122)}" width="6" height="122" fill="#40606f"/>`;
  if (pr.wallBack) s += `<rect x="56" y="${Y(124)}" width="88" height="124" fill="#163a4a"/>`;
  if (pr.towel) s += `<rect x="${f1(j.foot1[0] - 9)}" y="${Y(0) - 3}" width="18" height="4" rx="1" fill="#e9e1cf"/>`;
  el('props').innerHTML = s;
  // činky kreslíme přes ruce
  if (pr.db) el('body').insertAdjacentHTML('beforeend', (pr.db === 1 ? [j.hand1] : [j.hand1, j.hand2]).map(h => `<g transform="translate(${f1(h[0])},${f1(Y(h[1]))})"><rect x="-6" y="-1.2" width="12" height="2.4" fill="#8d979d"/><rect x="-7.5" y="-3.4" width="3" height="6.8" rx="1" fill="#30373c"/><rect x="4.5" y="-3.4" width="3" height="6.8" rx="1" fill="#30373c"/></g>`).join(''));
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
  frames: id => SPEC[id] ? SPEC[id].k.length : 0,
};
})();
