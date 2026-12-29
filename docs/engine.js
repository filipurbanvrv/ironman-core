var Engine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/engine/index.ts
  var index_exports = {};
  __export(index_exports, {
    DEFAULT_DAYS: () => DEFAULT_DAYS,
    Gym: () => gym_exports,
    KG_STEP: () => KG_STEP,
    adjustLoad: () => adjustLoad,
    adjustProgression: () => adjustProgression,
    alternatives: () => alternatives,
    buildPlan: () => buildPlan,
    generateWorkout: () => generateWorkout,
    isAvailable: () => isAvailable,
    loadText: () => loadText,
    phaseLayout: () => phaseLayout,
    rescheduleSession: () => rescheduleSession,
    swapExercise: () => swapExercise
  });

  // src/engine/loads.ts
  var KG_STEP = 0.5;
  var DEFAULT_MAX_KG = 4;
  var usesDumbbell = (ex, equipment) => !!ex.dumbbell && equipment.includes("db_light");
  function loadText(spec, kg) {
    if (kg <= 0) return "bez \u010Dinky";
    const n = String(kg).replace(".", ",");
    return spec.hands === 2 ? `2 \u010Dinky po ${n} kg` : `1 \u010Dinka ${n} kg`;
  }
  function currentLoad(ex, input) {
    const spec = ex.dumbbell, saved = input.loads?.[ex.id];
    const kg = Math.min(saved?.kg ?? spec.start[input.level], input.maxKg ?? DEFAULT_MAX_KG);
    return { kg, reps: spec.reps && (saved?.reps ?? spec.reps[0]) };
  }
  function adjustLoad(spec, cur, rating, opts = {}) {
    const kg = cur.kg, reps = spec.reps ? cur.reps ?? spec.reps[0] : void 0;
    if (opts.pain || rating === "hard") {
      if (kg > spec.min) return { kg: Math.max(spec.min, kg - KG_STEP), reps };
      return { kg, reps: spec.reps && Math.max(spec.reps[0] - 2, reps - 2) };
    }
    if (!rating || opts.hold) return { ...cur, kg, reps };
    const canAdd = kg + KG_STEP <= Math.min(spec.max, opts.maxKg ?? DEFAULT_MAX_KG);
    if (!spec.reps) {
      const easy = rating === "easy" ? (cur.easy ?? 0) + 1 : 0;
      return easy >= 2 && canAdd ? { kg: kg + KG_STEP } : { kg, easy: Math.min(easy, 2) };
    }
    const next = reps + (rating === "easy" ? 2 : 1);
    if (next <= spec.reps[1]) return { kg, reps: next };
    return canAdd ? { kg: kg + KG_STEP, reps: spec.reps[0] } : { kg, reps: spec.reps[1] };
  }

  // src/engine/generator.ts
  var SPLIT = {
    15: [3, 2, 8, 2],
    20: [4, 2, 11, 3],
    25: [5, 2, 14, 4],
    30: [6, 3, 16, 5],
    45: [8, 4, 26, 7],
    60: [10, 5, 36, 9]
  };
  var MAIN_COUNT = { 15: 4, 20: 4, 25: 5, 30: 6, 45: 8, 60: 10 };
  var dumbbellQuota = (min) => min >= 45 ? 3 : min >= 30 ? 2 : 1;
  var RECENT_PENALTY = [1.6, 1, 0.6, 0.3];
  var LEVEL_BASE = { beginner: 2, advanced: 3, expert: 4 };
  var PHASE_OFFSET = { base: 0, build: 0.5, peak: 0.5, taper: -0.5, recovery: -1 };
  var SWIM_SPECIFIC = /* @__PURE__ */ new Set([
    "band_freestyle_pull",
    "band_straight_arm_pulldown",
    "band_lat_pulldown",
    "prone_flutter",
    "long_lever_plank",
    "band_dead_bug",
    "band_woodchop",
    "prone_swimmer_arms",
    "hollow_hold",
    "db_dead_bug"
  ]);
  var SWIM_CORE = /* @__PURE__ */ new Set(["long_lever_plank", "band_dead_bug", "hollow_hold", "hollow_rock", "prone_flutter", "prone_swimmer_arms", "dead_bug", "body_saw", "ab_rollout_ball", "superman", "db_dead_bug"]);
  var isLeg = (ex) => ex.contraTags.includes("leg_load");
  var SLOT_FILTER = {
    swimcore: (ex) => SWIM_CORE.has(ex.id) && !isLeg(ex),
    core_back: (ex) => ex.category === "core_posterior" && !isLeg(ex) && !SWIM_CORE.has(ex.id),
    glute: (ex) => isLeg(ex)
  };
  var SWIM_CYCLE = ["arms:pull", "swimcore", "arms:push", "arms:pull", "swimcore", "arms:pull", "arms:push"];
  var STAB_CYCLE = ["core_rotation", "core_antiext", "core_back", "core_rotation", "core_antiext"];
  function mainSlots(n, legs) {
    const S = Math.round(n * 0.6), G = legs && n >= 5 ? 1 : 0, C = n - S - G;
    const sw = SWIM_CYCLE.slice(0, S), st = STAB_CYCLE.slice(0, C), out = [];
    while (sw.length || st.length) {
      if (sw.length) out.push(sw.shift());
      if (st.length) out.push(st.shift());
      if (G && out.length >= Math.floor(n / 2) && !out.includes("glute")) out.push("glute");
    }
    if (G && !out.includes("glute")) out.push("glute");
    return out;
  }
  var FALLBACK = {
    "arms:pull": ["swimcore", "arms:push", "core_rotation"],
    "arms:push": ["arms:pull", "core_antiext"],
    swimcore: ["core_antiext", "arms:pull"],
    core_antiext: ["core_rotation", "swimcore"],
    core_rotation: ["core_antiext", "core_back"],
    core_back: ["core_rotation", "core_antiext"],
    glute: ["core_back", "core_rotation"],
    core_posterior: ["core_back", "core_antiext"]
  };
  function dosing(phase, level, deload) {
    const lvl = level === "beginner" ? -5 : level === "expert" ? 5 : 0;
    let d;
    switch (phase) {
      case "base":
        d = { work: 40 + lvl, rest: 20, roundRest: 45, useReps: false, tempo: 3, format: "Okruh: pr\xE1ce na \u010Das, kr\xE1tk\xE9 pauzy (silov\xE1 vytrvalost, izometrie)" };
        break;
      case "build":
        d = { work: 40 + lvl, rest: 30, roundRest: 60, useReps: true, tempo: 4, format: "Supersety: tah + core, pomal\xE9 excentriky (3\u20134 s dol\u016F)" };
        break;
      case "peak":
        d = { work: 30 + lvl, rest: 15, roundRest: 45, useReps: false, tempo: 2.5, format: "Intervaly 30/15: simulace z\xE1b\u011Bru, vy\u0161\u0161\xED tempo" };
        break;
      case "taper":
        d = { work: 30, rest: 30, roundRest: 60, useReps: false, tempo: 3, format: "Udr\u017Eovac\xED okruh: n\xEDzk\xFD objem, kvalita pohybu" };
        break;
      case "recovery":
        d = { work: 30, rest: 30, roundRest: 60, useReps: false, tempo: 3, format: "Regenerace: lehk\xE1 stabilita a mobilita" };
        break;
    }
    if (deload) {
      d.rest = Math.round(d.rest * 1.5);
      d.format += " \u2013 odleh\u010Dovac\xED t\xFDden";
    }
    return d;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function isAvailable(ex, equipment, contra) {
    const have = /* @__PURE__ */ new Set(["mat", ...equipment]);
    const equipOk = ex.equipment.some((alt) => alt.every((e) => have.has(e)));
    const safe = !ex.contraTags.some((t) => contra.includes(t));
    return equipOk && safe;
  }
  function loadFor(ex, equipment, target) {
    if (!ex.optionalLoad || target < ex.difficulty + 1) return void 0;
    const pick = ex.optionalLoad.find((l) => equipment.includes(l));
    if (pick === "wrist_weight") return "0,5 kg na z\xE1p\u011Bst\xED";
    return void 0;
  }
  function repSeconds(ex, reps, tempo) {
    return Math.round(reps * (tempo ?? ex.secPerRep ?? 3));
  }
  function name(ex) {
    return ex.name.cs;
  }
  function makePicker(lib, input, target, rnd) {
    const used = /* @__PURE__ */ new Set();
    const recent = (id) => (input.recentIds ?? []).slice(0, RECENT_PENALTY.length).reduce((s, ids, i) => s + (ids.includes(id) ? RECENT_PENALTY[i] : 0), 0);
    const span = (ex) => usesDumbbell(ex, input.equipment) ? 1.5 : 0;
    const distance = (ex) => Math.max(0, ex.difficulty - target, target - ex.difficulty - span(ex));
    const pool = lib.filter((ex) => isAvailable(ex, input.equipment, input.contraTags));
    return {
      pick(slot, opts = {}) {
        const [cat, pattern] = slot.split(":");
        const maxDiff = opts.maxDiff ?? target + 0.5;
        const special = SLOT_FILTER[slot];
        const minDiff = special !== void 0 || cat === "arms" || cat.startsWith("core") ? target - 2 : 0;
        let cands = pool.filter((ex) => !used.has(ex.id) && (special ? special(ex) : ex.category === cat && (!pattern || ex.pattern === pattern) && (cat === "warmup" || cat === "stretch" || !isLeg(ex))));
        const inRange = cands.filter((ex) => ex.difficulty <= maxDiff && ex.difficulty + span(ex) >= minDiff);
        if (inRange.length) cands = inRange;
        else cands = cands.filter((ex) => ex.difficulty <= maxDiff + 1);
        if (!cands.length) return void 0;
        const scored = cands.map((ex) => ({
          ex,
          score: -distance(ex) * 0.7 + rnd() * 1.2 - recent(ex.id) + (opts.preferDumbbell && usesDumbbell(ex, input.equipment) && !ex.contraTags.includes("lumbar_flexion") ? 0.6 : 0) + (opts.preferSwim && SWIM_SPECIFIC.has(ex.id) ? 0.9 : 0)
        }));
        scored.sort((a, b) => b.score - a.score);
        const chosen = scored[0].ex;
        used.add(chosen.id);
        return chosen;
      },
      take(ids) {
        const order = [...ids].sort(() => rnd() - 0.5);
        const ex = order.map((id) => pool.find((e) => e.id === id)).find((e) => e && !used.has(e.id));
        if (ex) used.add(ex.id);
        return ex;
      }
    };
  }
  function timedPart(part, budgetSec, slots, picker, itemSec, transition, maxDiff, first, last, input) {
    const lastSec = last ? 45 : 0;
    const budget = budgetSec - lastSec;
    const chosen = [];
    let used = 0;
    const firsts = (Array.isArray(first) ? first : [first]).filter((e) => !!e);
    const queue = [...firsts, ...slots];
    for (const q of queue) {
      if (used >= budget - 20) break;
      const ex = typeof q === "string" ? picker.pick(q, { maxDiff }) : q;
      if (!ex) continue;
      const per = ex.perSide ? Math.max(20, Math.round(itemSec * 0.7)) : itemSec;
      const cost = (ex.perSide ? per * 2 : per) + transition;
      if (used + cost > budget + 25 && chosen.length) continue;
      chosen.push({ ex, per });
      used += cost;
    }
    const minSec = part === "cooldown" ? 20 : 15;
    const build = () => {
      const steps2 = [];
      for (const { ex, per } of chosen) {
        const kg = input && usesDumbbell(ex, input.equipment) ? currentLoad(ex, input).kg : void 0;
        const load = kg === void 0 ? {} : { kg, load: loadText(ex.dumbbell, kg) };
        for (const side of ex.perSide ? ["L", "P"] : [void 0]) {
          steps2.push({ kind: "work", part, exerciseId: ex.id, mode: "time", seconds: per, side, ...load, label: name(ex) + (side ? ` (${side})` : "") });
        }
        steps2.push({ kind: "transition", part, seconds: transition, label: "P\u0159echod" });
      }
      let diff2 = budget - steps2.reduce((s, x) => s + x.seconds, 0);
      const works = steps2.filter((x) => x.kind === "work");
      for (let guard = 0; diff2 !== 0 && guard < 200; guard++) {
        let moved = false;
        for (const w of works) {
          if (diff2 === 0) break;
          const step = Math.sign(diff2) * Math.min(5, Math.abs(diff2));
          if (w.seconds + step < minSec) continue;
          w.seconds += step;
          diff2 -= step;
          moved = true;
        }
        if (!moved) break;
      }
      return { steps: steps2, diff: diff2 };
    };
    let { steps, diff } = build();
    while (diff < 0 && chosen.length > 1) {
      chosen.pop();
      ({ steps, diff } = build());
    }
    if (last) steps.push({ kind: "work", part, exerciseId: last.id, mode: "time", seconds: lastSec + Math.max(0, diff), label: name(last) + " + klidn\xFD dech" });
    return steps;
  }
  function mainItem(ex, d, input, target) {
    const prog = 1 + 0.1 * input.progression;
    if (usesDumbbell(ex, input.equipment)) {
      const cur = currentLoad(ex, input);
      const reps = Math.max(5, Math.round(cur.reps * (input.deload ? 0.8 : 1)));
      const tempo = d.useReps ? Math.max(d.tempo, ex.secPerRep ?? 3) : ex.secPerRep;
      return { ex, mode: "reps", reps, seconds: repSeconds(ex, reps, tempo), kg: cur.kg, load: loadText(ex.dumbbell, cur.kg) };
    }
    const load = loadFor(ex, input.equipment, target);
    if (d.useReps && ex.mode === "reps" && ex.dose.reps) {
      const reps = Math.max(5, Math.round(ex.dose.reps * input.weekLoad * prog));
      return { ex, mode: "reps", reps, seconds: repSeconds(ex, reps, Math.max(d.tempo, ex.secPerRep ?? 3)), load };
    }
    const base = ex.perSide ? Math.round(d.work * 0.75) : d.work;
    const seconds = Math.round(base * input.weekLoad * prog / 5) * 5;
    return { ex, mode: "time", seconds: Math.max(20, seconds), load };
  }
  function mainBlock(budgetSec, items, d) {
    const unit = (it) => it.ex.perSide ? it.seconds * 2 + 5 : it.seconds;
    const roundDur = items.reduce((s, it) => s + unit(it) + d.rest, 0) - d.rest;
    let rounds = Math.max(1, Math.floor((budgetSec + d.roundRest) / (roundDur + d.roundRest)));
    let used = rounds * roundDur + (rounds - 1) * d.roundRest;
    const partial = [];
    let left = budgetSec - used - d.roundRest + d.rest;
    for (const it of items) if (left >= unit(it) + d.rest) {
      partial.push(it);
      left -= unit(it) + d.rest;
    }
    const steps = [];
    const totalRounds = rounds + (partial.length ? 1 : 0);
    const emit = (list, r) => {
      list.forEach((it, i) => {
        const sides = it.ex.perSide ? ["L", "P"] : [void 0];
        sides.forEach((side, si) => {
          steps.push({
            kind: "work",
            part: "main",
            exerciseId: it.ex.id,
            mode: it.mode,
            seconds: it.seconds,
            reps: it.reps,
            side,
            round: r,
            rounds: totalRounds,
            load: it.load,
            kg: it.kg,
            label: name(it.ex) + (side ? ` (${side})` : "") + (it.reps ? ` \u2013 ${it.reps}\xD7` : "")
          });
          if (si === 0 && sides.length === 2) steps.push({ kind: "transition", part: "main", seconds: 5, label: "Druh\xE1 strana" });
        });
        if (i < list.length - 1) steps.push({ kind: "rest", part: "main", seconds: d.rest, label: "Pauza" });
      });
    };
    for (let r = 1; r <= rounds; r++) {
      emit(items, r);
      if (r < totalRounds) steps.push({ kind: "rest", part: "main", seconds: d.roundRest, label: "Pauza mezi koly" });
    }
    if (partial.length) emit(partial, totalRounds);
    let diff = budgetSec - steps.reduce((s, st) => s + st.seconds, 0);
    const rests = steps.filter((s) => s.kind === "rest");
    for (let moved = true; diff < 0 && moved; ) {
      moved = false;
      for (const x of rests) if (diff < 0 && x.seconds > 10) {
        x.seconds--;
        diff++;
        moved = true;
      }
    }
    for (let k = 0; k < 2; k++) for (const it of items) {
      const same = steps.filter((s) => s.kind === "work" && s.mode === "time" && s.exerciseId === it.ex.id);
      if (same.length && diff >= same.length * 5) {
        same.forEach((s) => {
          s.seconds += 5;
        });
        diff -= same.length * 5;
      }
    }
    return { steps, left: Math.max(0, diff) };
  }
  var TESTS = [
    { id: "plank", cap: 180, label: "TEST: plank \u2013 max. v\xFDdr\u017E" },
    { id: "pushup", cap: 60, label: "TEST: kliky \u2013 max. opakov\xE1n\xED (60 s)" },
    { id: "side_plank", side: "L", cap: 120, label: "TEST: bo\u010Dn\xED plank L \u2013 max. v\xFDdr\u017E" },
    { id: "side_plank", side: "P", cap: 120, label: "TEST: bo\u010Dn\xED plank P \u2013 max. v\xFDdr\u017E" },
    { id: "hollow_hold", cap: 120, label: "TEST: hollow hold \u2013 max. v\xFDdr\u017E" }
  ];
  function generateWorkout(lib, input) {
    const easyLegs = !!input.afterHardLegs;
    input = withDayLimits(input);
    const split = SPLIT[input.durationMin] ?? scaleSplit(input.durationMin);
    const [wSec, aSec, mSec, cSec] = split.map((m) => m * 60);
    const rnd = mulberry32(input.seed);
    const target = targetOf(input);
    const picker = makePicker(lib, input, target, rnd);
    const d = dosing(input.phase, input.level, input.deload);
    const general = picker.take(["jumping_jacks", "swim_arm_swings", "arm_circles"]);
    const warm = timedPart("warmup", wSec, Array(8).fill("warmup"), picker, 35, 5, 2, general);
    const act = timedPart("activation", aSec, Array(4).fill("activation"), picker, 40, 10, Math.max(2, Math.ceil(target - 1)), void 0, void 0, input);
    let main, spare = 0;
    let format = d.format;
    if (input.test) {
      format = "Test: max. v\xFDkony (ka\u017Ed\xE9 4 t\xFDdny)";
      main = [];
      const byId = new Map(lib.map((e) => [e.id, e]));
      for (const t of TESTS) {
        const ex = byId.get(t.id);
        main.push({ kind: "work", part: "test", exerciseId: ex.id, mode: "max", seconds: Math.min(t.cap, 60), side: t.side, label: t.label });
        main.push({ kind: "rest", part: "test", seconds: 75, label: "Pauza" });
      }
      main.pop();
    } else {
      const count = MAIN_COUNT[input.durationMin] ?? Math.max(4, Math.round(input.durationMin / 6));
      const preferSwim = input.phase === "build" || input.phase === "peak";
      const chosen = [];
      const legsAllowed = !easyLegs && (input.phase === "base" || input.phase === "build");
      const slots = mainSlots(count, legsAllowed);
      for (let i = 0; chosen.length < count && i < slots.length * 3; i++) {
        const slot = slots[i % slots.length];
        const preferDumbbell = chosen.filter((e) => usesDumbbell(e, input.equipment)).length < dumbbellQuota(input.durationMin);
        let ex = picker.pick(slot, { preferSwim, preferDumbbell });
        for (const alt of FALLBACK[slot] ?? []) {
          if (ex) break;
          ex = picker.pick(alt, { preferSwim, preferDumbbell });
        }
        if (ex) chosen.push(ex);
      }
      const items = chosen.map((ex) => mainItem(ex, d, input, target));
      ({ steps: main, left: spare } = mainBlock(mSec, items, d));
    }
    const hip = picker.take(["hip_flexor_stretch"]);
    const extra = easyLegs ? [picker.take(["figure4"]), picker.take(["sphinx", "cat_cow"])] : [];
    const finalStretch = picker.take(["childs_pose"]);
    const cool = timedPart("cooldown", cSec + spare, Array(6).fill("stretch"), picker, 30, 5, 5, [hip, ...extra], finalStretch);
    if (easyLegs) format += " \xB7 den po kole/b\u011Bhu: bez z\xE1t\u011B\u017Ee nohou";
    const steps = [...warm, ...act, ...main, ...cool];
    return { durationMin: input.durationMin, phase: input.phase, deload: input.deload, format, steps, ...sums(steps) };
  }
  function sums(steps) {
    const parts = { warmup: 0, activation: 0, main: 0, cooldown: 0, test: 0 };
    steps.forEach((s) => {
      parts[s.part] += s.seconds;
    });
    return { parts, totalSec: steps.reduce((s, st) => s + st.seconds, 0) };
  }
  var withDayLimits = (input) => !input.afterHardLegs ? input : {
    ...input,
    contraTags: [.../* @__PURE__ */ new Set([...input.contraTags, "leg_load", "impact"])],
    progression: Math.min(input.progression, 0) - 1
  };
  var targetOf = (input) => LEVEL_BASE[input.level] + PHASE_OFFSET[input.phase] + 0.5 * input.progression - (input.deload ? 0.5 : 0);
  function alternatives(lib, rawInput, id, exclude) {
    const input = withDayLimits(rawInput), old = lib.find((e) => e.id === id), target = targetOf(input), skip = /* @__PURE__ */ new Set([...exclude, id]);
    const maxDiff = Math.max(old.difficulty, target) + 0.5;
    const pool = lib.filter((e) => !skip.has(e.id) && isAvailable(e, input.equipment, input.contraTags) && e.difficulty <= maxDiff && (!isLeg(e) || isLeg(old)));
    const same = pool.filter((e) => e.category === old.category && e.pattern === old.pattern);
    const list = same.length ? same : old.category.startsWith("core") ? pool.filter((e) => e.category.startsWith("core")) : [];
    const score = (e) => e.muscles.filter((m) => old.muscles.includes(m)).length * 0.5 - Math.abs(e.difficulty - old.difficulty) + (isLeg(e) === isLeg(old) ? 1 : 0);
    return list.sort((a, b) => score(b) - score(a) || (a.id < b.id ? -1 : 1));
  }
  function swapExercise(lib, rawInput, wo, at, newId) {
    const input = withDayLimits(rawInput), oldId = wo.steps[at].exerciseId, part = wo.steps[at].part, ex = lib.find((e) => e.id === newId);
    let start = at;
    while (start > 0 && wo.steps[start].side === "P") {
      const j = wo.steps[start - 1].kind === "transition" ? start - 2 : start - 1;
      if (j < 0 || wo.steps[j].exerciseId !== oldId) break;
      start = j;
    }
    const item = part === "main" ? mainItem(ex, dosing(input.phase, input.level, input.deload), input, targetOf(input)) : void 0;
    const kg = item ? item.kg : usesDumbbell(ex, input.equipment) ? currentLoad(ex, input).kg : void 0;
    const load = item ? item.load : kg === void 0 ? void 0 : loadText(ex.dumbbell, kg);
    const steps = wo.steps.slice(0, start);
    for (let i = start; i < wo.steps.length; i++) {
      const s = wo.steps[i];
      if (s.kind !== "work" || s.part !== part || s.exerciseId !== oldId) {
        steps.push(s);
        continue;
      }
      let total = s.seconds;
      if (s.side === "L") {
        const j = wo.steps[i + 1]?.kind === "transition" ? i + 2 : i + 1;
        if (wo.steps[j]?.exerciseId === oldId && wo.steps[j].side === "P") {
          for (let k = i + 1; k <= j; k++) total += wo.steps[k].seconds;
          i = j;
        }
      }
      const sides = ex.perSide ? ["L", "P"] : [void 0];
      sides.forEach((side, k) => {
        if (k && item) steps.push({ kind: "transition", part, seconds: 5, label: "Druh\xE1 strana" });
        steps.push({
          kind: "work",
          part,
          exerciseId: ex.id,
          mode: item?.mode ?? "time",
          seconds: item?.seconds ?? Math.max(15, Math.round(total / sides.length)),
          reps: item?.reps,
          side,
          round: s.round,
          rounds: s.rounds,
          load,
          kg,
          label: name(ex) + (side ? ` (${side})` : "") + (item?.reps ? ` \u2013 ${item.reps}\xD7` : "")
        });
      });
    }
    return { wo: { ...wo, steps, ...sums(steps) }, index: start };
  }
  function scaleSplit(min) {
    const w = Math.max(3, Math.round(min * 0.18));
    const a = Math.max(2, Math.round(min * 0.09));
    const c = Math.max(2, Math.round(min * 0.15));
    return [w, a, min - w - a - c, c];
  }
  function adjustProgression(current, last, prev) {
    let p = current;
    if (last.pain || last.rpe >= 9) p -= 1;
    else if (last.rpe <= 5 && prev && prev.rpe <= 5) p += 1;
    return Math.max(-2, Math.min(3, p));
  }

  // src/engine/planner.ts
  var DAY = 864e5;
  var iso = (d) => d.toISOString().slice(0, 10);
  var addDays = (d, n) => new Date(d.getTime() + n * DAY);
  function mondayOf(d) {
    const wd = (d.getUTCDay() + 6) % 7;
    return addDays(d, -wd);
  }
  function parse(s) {
    return /* @__PURE__ */ new Date(s + "T00:00:00Z");
  }
  var DEFAULT_DAYS = { 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5] };
  var PHASE_MIN = { base: 25, build: 30, peak: 25, taper: 20, recovery: 15 };
  var DELOAD_MIN = { 60: 45, 45: 30, 30: 20, 25: 20, 20: 15, 15: 15 };
  function phaseLayout(totalWeeks) {
    const taper = Math.max(0, Math.min(totalWeeks, totalWeeks >= 16 ? 3 : 2));
    const peak = Math.min(6, Math.max(2, Math.round(totalWeeks * 0.2)), Math.max(0, totalWeeks - taper));
    const rest = Math.max(0, totalWeeks - taper - peak);
    const build = Math.round(rest * 0.5);
    const base = rest - build;
    return { base, build, peak, taper };
  }
  function buildPlan(profile, today = /* @__PURE__ */ new Date()) {
    const start = mondayOf(addDays(today, (today.getUTCDay() + 6) % 7 >= 5 ? 7 : 0));
    const race = parse(profile.raceDate);
    const raceMonday = mondayOf(race);
    const totalWeeks = Math.round((raceMonday.getTime() - start.getTime()) / (7 * DAY)) + 1;
    const L = phaseLayout(totalWeeks);
    const days = profile.trainingDays ?? DEFAULT_DAYS[profile.sessionsPerWeek];
    const phases = [
      ...Array(L.base).fill("base"),
      ...Array(L.build).fill("build"),
      ...Array(L.peak).fill("peak"),
      ...Array(L.taper).fill("taper"),
      "recovery",
      "recovery"
    ];
    const weeks = [];
    let mesoWeek = 0;
    let lastTestWeek = -99;
    phases.forEach((phase, i) => {
      const monday = addDays(start, i * 7);
      const raceWeek = i === totalWeeks - 1;
      const trainable = phase !== "taper" && phase !== "recovery";
      const deload = trainable && mesoWeek === 3;
      const weekLoad = trainable && !deload ? 1 + 0.08 * mesoWeek : 1;
      mesoWeek = trainable ? (mesoWeek + 1) % 4 : 0;
      const testThisWeek = i === 0 || deload && i - lastTestWeek >= 3;
      if (testThisWeek) lastTestWeek = i;
      let duration = PHASE_MIN[phase];
      if (deload) duration = DELOAD_MIN[duration];
      const sessions = days.map((d) => addDays(monday, d)).filter((d) => !raceWeek || d.getTime() < addDays(race, -2).getTime()).filter((d) => d.getTime() >= parse(iso(today)).getTime()).slice(0, phase === "recovery" ? 2 : days.length).map((d, k, arr) => ({
        date: iso(d),
        weekIndex: i + 1,
        phase,
        deload,
        durationMin: raceWeek ? 15 : duration,
        // vstupní test na 1. tréninku, další testy na posledním tréninku odlehčovacího týdne
        type: testThisWeek && (i === 0 && k === 0 || i !== 0 && k === arr.length - 1) ? "test" : "training",
        status: "planned"
      }));
      weeks.push({ index: i + 1, start: iso(monday), phase, deload, weekLoad: +weekLoad.toFixed(2), raceWeek, sessions });
    });
    return weeks;
  }
  function rescheduleSession(week, date) {
    const taken = new Set(week.sessions.map((s2) => s2.date));
    const s = week.sessions.find((x) => x.date === date);
    if (!s) return week;
    const monday = parse(week.start);
    for (let d = 0; d < 7; d++) {
      const cand = iso(addDays(monday, d));
      const prevDay = iso(addDays(parse(cand), -1));
      const nextDay = iso(addDays(parse(cand), 1));
      if (cand > date && !taken.has(cand) && !taken.has(prevDay) && !taken.has(nextDay)) {
        return { ...week, sessions: week.sessions.map((x) => x === s ? { ...x, date: cand, status: "moved" } : x) };
      }
    }
    return { ...week, sessions: week.sessions.map((x) => x === s ? { ...x, status: "skipped" } : x) };
  }

  // src/engine/gym.ts
  var gym_exports = {};
  __export(gym_exports, {
    MAIN: () => MAIN,
    STATIONS: () => STATIONS,
    WEEKS: () => WEEKS,
    ZONES: () => ZONES,
    available: () => available,
    blockOf: () => blockOf,
    buildGym: () => buildGym,
    dayOf: () => dayOf,
    gymAlternatives: () => gymAlternatives,
    hasKg: () => hasKg,
    hasLevel: () => hasLevel,
    loadKey: () => loadKey,
    loadLabel: () => loadLabel,
    moveSeconds: () => moveSeconds,
    progress: () => progress,
    regym: () => regym,
    scale: () => scale,
    splitOf: () => splitOf,
    startKg: () => startKg,
    stepKg: () => stepKg,
    zoneOf: () => zoneOf
  });
  var ZONES = {
    cardio: ["Kardio", "Jdi do kardio z\xF3ny"],
    rack: ["Stojany a osy", "Jdi ke stojan\u016Fm s osou"],
    machines: ["Stroje", "Jdi ke stroj\u016Fm"],
    cables: ["Kladky", "Jdi ke kladk\xE1m"],
    free: ["Voln\xE9 \u010Dinky", "Jdi k \u010Dink\xE1m a lavi\u010Dk\xE1m"],
    mat: ["Podlo\u017Eka", "Jdi na podlo\u017Eku"],
    home: ["Doma", "P\u0159iprav si m\xEDsto"]
  };
  var STATIONS = {
    treadmill: ["cardio", "B\u011B\u017Eeck\xFD p\xE1s", 15],
    bike: ["cardio", "Rotoped", 20],
    elliptical: ["cardio", "Eliptick\xFD trena\u017E\xE9r", 10],
    rower: ["cardio", "Vesla\u0159sk\xFD trena\u017E\xE9r", 20],
    stairs: ["cardio", "Schody", 10],
    rack: ["rack", "Stojan s osou", 50],
    smith: ["rack", "Smith\u016Fv stroj", 40],
    bench: ["rack", "Bench press", 45],
    hipbench: ["rack", "Osa a lavi\u010Dka na hip thrust", 60],
    leg_press: ["machines", "Leg press", 35],
    leg_ext: ["machines", "P\u0159edkop\xE1v\xE1n\xED", 20],
    leg_curl: ["machines", "Zakop\xE1v\xE1n\xED", 20],
    hip_mach: ["machines", "Rozno\u017Eov\xE1n\xED a sno\u017Eov\xE1n\xED", 15],
    calf: ["machines", "Stroj na l\xFDtka", 20],
    chest_press: ["machines", "Tlak na hrudn\xEDk", 20],
    shoulder_press: ["machines", "Tlak nad hlavu", 20],
    pec_deck: ["machines", "Pec deck", 20],
    assist: ["machines", "Shyby s dopomoc\xED", 20],
    ab_machine: ["machines", "Stroj na b\u0159icho", 15],
    hyper: ["machines", "Lavice na hyperextenze", 15],
    lat: ["cables", "Stahov\xE1n\xED kladky", 20],
    row: ["cables", "Veslov\xE1n\xED na kladce", 15],
    cable: ["cables", "Nastaviteln\xE1 kladka", 25],
    db: ["free", "Jednoru\u010Dky", 15],
    dbbench: ["free", "Lavi\u010Dka a jednoru\u010Dky", 25],
    kb: ["free", "Kettlebelly", 15],
    box: ["free", "Bedna na v\xFDstupy", 20],
    loop: ["mat", "Kr\xE1tk\xE1 guma", 10],
    band: ["mat", "Dlouh\xE1 guma", 15],
    mat: ["mat", "Podlo\u017Eka", 10],
    trx: ["mat", "Z\xE1v\u011Bsn\xFD syst\xE9m", 15],
    floor: ["mat", "Voln\xE9 m\xEDsto", 5]
  };
  var WALK = { small: 20, medium: 40, large: 65 };
  var zoneOf = (ex, loc) => loc === "home" ? "home" : STATIONS[ex.st][0];
  var WEEKS = 6;
  var SPLIT2 = {
    2: [
      ["A", "Cel\xE9 t\u011Blo 1", ["squat", "hpull", "thrust", "vpush", "core", "abd", "tri", "calf"]],
      ["B", "Cel\xE9 t\u011Blo 2", ["hinge", "vpull", "lunge", "hpush", "rot", "ham", "rear", "bi"]]
    ],
    3: [
      ["A", "Nohy a h\xFD\u017Ed\u011B", ["thrust", "squat", "ham", "abd", "core", "quad", "calf", "add"]],
      ["B", "Horn\xED polovina", ["vpull", "hpush", "hpull", "vpush", "rot", "side", "tri", "bi"]],
      ["C", "Cel\xE9 t\u011Blo", ["hinge", "hpull", "lunge", "hpush", "kick", "core", "rear", "calf"]]
    ],
    4: [
      ["A", "Nohy: stehna", ["squat", "ham", "lunge", "abd", "core", "quad", "calf", "add"]],
      ["B", "Horn\xED: z\xE1da a prsa", ["hpull", "hpush", "vpull", "side", "rot", "tri", "chest", "rear"]],
      ["C", "Nohy: h\xFD\u017Ed\u011B", ["thrust", "hinge", "kick", "lunge", "core", "abd", "add", "calf"]],
      ["D", "Horn\xED: ramena a pa\u017Ee", ["vpush", "vpull", "rear", "hpull", "rot", "bi", "tri", "side"]]
    ]
  };
  SPLIT2[5] = [...SPLIT2[4], ["E", "Kondice a st\u0159ed t\u011Bla", ["hinge", "core", "lunge", "hpull", "rot", "thrust", "hpush"]]];
  var FOCUS = { balanced: [], glutes: ["kick", "thrust", "abd"], back: ["rear", "hpull", "vpull"], arms: ["side", "tri", "bi"], core: ["core", "rot"] };
  var MAIN = ["squat", "hinge", "thrust", "lunge", "hpush", "vpush", "hpull", "vpull"];
  var LOWER = ["squat", "hinge", "thrust", "lunge", "ham", "quad", "abd", "add", "kick", "calf"];
  var splitOf = (perWeek) => SPLIT2[perWeek] || SPLIT2[3];
  var dayOf = (perWeek, done) => {
    const s = SPLIT2[perWeek] || SPLIT2[3];
    return s[done % s.length];
  };
  var blockOf = (perWeek, done) => {
    const w = Math.floor(done / perWeek);
    return { week: w % WEEKS + 1, block: Math.floor(w / WEEKS) + 1, deload: w % WEEKS === WEEKS - 1 };
  };
  var DBS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
  var KBS = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32];
  var range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);
  var isDb = (k) => k === "db1" || k === "db2" || k === "dbs";
  var hasKg = (k) => isDb(k) || ["stack", "plates", "bar", "kb", "assist"].includes(k);
  var hasLevel = (k) => k === "loop" || k === "band";
  function scale(ex, loc, homeDb) {
    const k = ex.load;
    if (hasLevel(k)) return [1, 2, 3];
    if (isDb(k)) return loc === "home" ? [...homeDb].sort((a, b) => a - b) : DBS;
    if (k === "kb") return KBS;
    if (k === "bar") return range(20, 140, 2.5);
    if (k === "plates") return range(20, 260, 10);
    if (k === "stack") return ex.st === "cable" ? range(2.5, 80, 2.5) : range(5, 150, 5);
    if (k === "assist") return range(5, 80, 5);
    return [];
  }
  var nearest = (s, v) => s.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a, s[0]);
  var under = (s, v, up = false) => up ? s.find((x) => x >= v - 1e-9) ?? s.at(-1) : s.filter((x) => x <= v + 1e-9).at(-1) ?? s[0];
  var loadKey = (id, loc) => loc === "home" ? id + "@home" : id;
  function startKg(ex, i) {
    const s = scale(ex, i.loc, i.homeDb);
    if (!s.length) return 0;
    if (hasLevel(ex.load)) return ex.start[i.level];
    return under(s, ex.start[i.level] * Math.min(95, Math.max(45, i.bodyKg)) * 1.1, ex.load === "assist");
  }
  function stepKg(ex, loc, homeDb, kg, harder) {
    const s = scale(ex, loc, homeDb);
    if (!s.length) return 0;
    const d = ex.load === "assist" ? -harder : harder, i = s.indexOf(nearest(s, kg));
    return s[Math.max(0, Math.min(s.length - 1, i + d))];
  }
  var num = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
  var BAND = ["bez gumy", "lehk\xE1 guma", "st\u0159edn\xED guma", "siln\xE1 guma"];
  function loadLabel(ex, kg) {
    switch (ex.load) {
      case "bar":
        return { main: `${num(kg)} kg`, detail: kg <= 20 ? "pr\xE1zdn\xE1 osa 20 kg" : `osa 20 kg + ${num((kg - 20) / 2)} kg na ka\u017Edou stranu` };
      case "plates":
        return { main: `${num(kg)} kg`, detail: `na cihl\xE1ch ${num(kg)} kg, u kotou\u010D\u016F ${num(kg / 2)} kg na ka\u017Edou stranu` };
      case "stack":
        return { main: `${num(kg)} kg`, detail: "kol\xEDk do z\xE1va\u017E\xED, pus\u0165 cihly potichu" };
      case "assist":
        return { main: `${num(kg)} kg dopomoc`, detail: "v\xEDc kg = leh\u010D\xED shyb" };
      case "db2":
        return { main: `2\xD7 ${num(kg)} kg`, detail: "do ka\u017Ed\xE9 ruky jedna \u010Dinka" };
      case "db1":
        return { main: `1\xD7 ${num(kg)} kg`, detail: "jedna \u010Dinka ob\u011Bma rukama" };
      case "dbs":
        return { main: `1\xD7 ${num(kg)} kg`, detail: "jedna \u010Dinka, strany st\u0159\xEDdej" };
      case "kb":
        return { main: `${num(kg)} kg`, detail: "jeden kettlebell" };
      case "loop":
      case "band":
        return { main: BAND[kg] || BAND[1], detail: "" };
      case "wheel":
        return { main: "kole\u010Dko", detail: "" };
      case "time":
      case "cardio":
        return { main: "", detail: "" };
      default:
        return { main: "vlastn\xED v\xE1ha", detail: "" };
    }
  }
  function progress(ex, item, sets, loc, homeDb, opt = {}) {
    if (opt.hold) return opt.hold;
    const last = sets.at(-1), min = Math.min(...sets.map((s) => s.reps)), feel = sets.some((s) => s.feel === "hard") ? "hard" : sets.at(-1).feel || "ok";
    const kg = last.kg, clamp = (r) => Math.max(item.lo, Math.min(item.hi, r));
    if (feel === "hard" && min < item.lo) return { kg: stepKg(ex, loc, homeDb, kg, -1), reps: item.lo };
    if (feel === "hard") return { kg, reps: clamp(min) };
    if (min >= item.hi || feel === "easy" && min >= (item.reps ?? item.lo)) {
      const up = stepKg(ex, loc, homeDb, kg, 1);
      if (up !== kg) return { kg: up, reps: item.lo };
    }
    return { kg, reps: clamp(min + (feel === "easy" ? 2 : 1)) };
  }
  function available(ex, i) {
    if (!ex.loc.includes(i.loc === "home" ? "h" : "g") || ex.contra.some((c) => i.contra.includes(c))) return false;
    if (i.loc === "gym") return !i.missing.includes(ex.st) && !(ex.load === "wheel" && i.missing.includes("wheel"));
    if (isDb(ex.load)) return i.homeDb.length > 0;
    if (ex.load === "loop" || ex.load === "band" || ex.load === "wheel") return i.homeKit.includes(ex.load);
    return true;
  }
  var mix = (s) => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return ((h ^ h >>> 13) >>> 0) / 4294967296;
  };
  function dose(ex, i, wk) {
    const main = MAIN.includes(ex.pat), home = i.loc === "home";
    let [lo, hi, rest] = main ? { shape: [8, 12, 90], strength: [5, 8, 135], fit: [12, 15, 60] }[i.goal] : { shape: [12, 15, 60], strength: [8, 12, 75], fit: [12, 18, 40] }[i.goal];
    if (i.level === 0 && i.goal === "strength" && main) {
      lo = 8;
      hi = 10;
      rest = 105;
    }
    if (ex.load === "kb" && ex.id === "kb_swing") {
      lo = 12;
      hi = 20;
    }
    if (ex.pat === "core" || ex.pat === "rot") {
      lo = 8;
      hi = 12;
      rest = 45;
    }
    if (ex.load === "wheel") {
      lo = 5;
      hi = 10;
    }
    if (home || hasLevel(ex.load)) {
      lo = Math.max(lo, 10);
      hi = Math.max(hi, ex.pat === "core" || ex.pat === "rot" ? 12 : 20);
      rest = Math.min(rest, 60);
    }
    if (ex.load === "bw" && !["core", "rot"].includes(ex.pat)) {
      lo = Math.min(lo, 6);
      hi = 15;
    }
    let sets = main ? i.durationMin >= 45 ? 3 : 2 : i.durationMin >= 60 ? 3 : 2;
    if (main && i.level === 2 && i.durationMin >= 60) sets++;
    if (i.focus !== "balanced" && FOCUS[i.focus].includes(ex.pat) && i.durationMin >= 45) sets++;
    sets = Math.min(4, sets);
    if (wk.deload || i.easy) sets = Math.max(2, sets - 1);
    return { sets, lo, hi, rest, hold: ex.load === "time" ? [20, 30, 40][i.level] : void 0 };
  }
  var setSec = (reps, hold, ex) => (hold ?? (reps || 10) * (ex.alt ? 4 : 3.2)) * (ex.perSide ? 2 : 1) + (ex.perSide ? 4 : 0);
  function makeItem(ex, i, wk) {
    const d = dose(ex, i, wk), st = i.loads[loadKey(ex.id, i.loc)], s = scale(ex, i.loc, i.homeDb);
    let kg = st && s.length ? nearest(s, st.kg) : startKg(ex, i);
    if (s.length && !hasLevel(ex.load)) {
      const f = (wk.deload || i.easy ? 0.9 : 1) * (i.gapDays >= 28 ? 0.8 : i.gapDays >= 14 ? 0.9 : 1);
      if (f < 1 && st) {
        const low = ex.load === "assist" ? under(s, kg / f, true) : under(s, kg * f);
        if (Math.abs(low - kg) <= kg * 0.25) kg = low;
      }
    }
    const reps = d.hold ? void 0 : Math.max(d.lo, Math.min(d.hi, st?.reps ?? d.lo));
    return { ex: ex.id, pat: ex.pat, sets: d.sets, reps, hold: d.hold ? d.hold + Math.min(20, ((st?.reps || 0) > 0 ? st.reps - d.lo : 0) * 5) : void 0, kg, rest: d.rest, lo: d.lo, hi: d.hi, isNew: !st && hasKg(ex.load) };
  }
  function route(list, loc) {
    const z = /* @__PURE__ */ new Map();
    for (const x of list) {
      const k = zoneOf(x.ex, loc);
      z.set(k, Math.min(z.get(k) ?? 99, x.rank));
    }
    const late = (x) => ["core", "rot"].includes(x.ex.pat) ? 1 : 0;
    const zr = (k) => (k === "mat" ? 50 : 0) + z.get(k);
    return [...list].sort((a, b) => zr(zoneOf(a.ex, loc)) - zr(zoneOf(b.ex, loc)) || (loc === "home" ? late(a) - late(b) || homeOrder(a.ex) - homeOrder(b.ex) : late(a) - late(b)) || a.rank - b.rank);
  }
  var homeOrder = (ex) => ex.st === "mat" ? 1 : 0;
  var canPair = (a, b, loc) => {
    if (a.pat === b.pat || LOWER.includes(a.pat) && LOWER.includes(b.pat) || /pull|rear|bi/.test(a.pat) && /pull|rear|bi/.test(b.pat) || /push|tri|side|chest/.test(a.pat) && /push|tri|side|chest/.test(b.pat)) return false;
    if (loc === "home") return a.st === "mat" === (b.st === "mat");
    if (a.st === "cable" && b.st === "cable") return a.pulley === b.pulley;
    const own = ["db", "dbbench", "kb", "mat", "loop"];
    return own.includes(a.st) && own.includes(b.st) && zoneOf(a, loc) === zoneOf(b, loc);
  };
  function moveSeconds(prev, ex, i) {
    if (i.loc === "home") return prev?.st === ex.st && prev.load === ex.load ? 10 : 20;
    if (prev && prev.st === ex.st) return ex.st === "cable" && prev.pulley === ex.pulley ? 15 : 25;
    const w = WALK[i.walk], same = !!prev && zoneOf(prev, i.loc) === zoneOf(ex, i.loc);
    return Math.round((prev ? same ? w * 0.5 : w : w) + STATIONS[ex.st][2]);
  }
  function stepsFor(items, lib, i, prev) {
    const out = [];
    let ramped = false;
    for (let n = 0; n < items.length; n++) {
      const a = items[n], ea = lib.get(a.ex), b = a.pairWith ? items[n + 1] : void 0, eb = b && lib.get(b.ex);
      out.push({ kind: "move", part: "main", ex: a.ex, seconds: moveSeconds(prev, ea, i) + (eb ? 10 : 0), zone: zoneOf(ea, i.loc), from: prev && zoneOf(prev, i.loc), same: !!prev && zoneOf(prev, i.loc) === zoneOf(ea, i.loc) });
      const mk = (it, e, s) => ({ kind: "set", part: "main", ex: it.ex, seconds: Math.round(setSec(it.reps, it.hold, e)), set: s, sets: it.sets, reps: it.reps, hold: it.hold, kg: it.kg, pair: b ? it === a ? b.ex : a.ex : void 0 });
      const half = scale(ea, i.loc, i.homeDb);
      const heavy = MAIN.includes(a.pat) && ["bar", "plates", "stack", "kb"].includes(ea.load) && i.durationMin >= 45;
      if (heavy && (!ramped || ea.load === "bar") && half.length && a.kg > half[1]) {
        out.push({ kind: "set", part: "main", ex: a.ex, seconds: 26, set: 0, sets: a.sets, reps: 8, kg: under(half, a.kg * 0.55), ramp: true }, { kind: "rest", part: "main", ex: a.ex, seconds: 40 });
      }
      if (heavy) ramped = true;
      const rounds = Math.max(a.sets, b?.sets || 0);
      for (let s = 1; s <= rounds; s++) {
        if (s <= a.sets) out.push(mk(a, ea, s));
        if (b && s <= b.sets) {
          if (s <= a.sets) out.push({ kind: "rest", part: "main", ex: b.ex, seconds: 15, swap: true });
          out.push(mk(b, eb, s));
        }
        if (s < rounds) out.push({ kind: "rest", part: "main", ex: a.ex, seconds: Math.max(a.rest, b?.rest || 0) - (b ? 15 : 0) });
      }
      prev = eb || ea;
      if (b) n++;
    }
    return out;
  }
  var sum = (s) => s.reduce((a, x) => a + x.seconds, 0);
  function buildGym(all, i) {
    const lib = new Map(all.map((e) => [e.id, e])), [key, name2, pats] = dayOf(i.perWeek, i.day ?? i.done), wk = blockOf(i.perWeek, i.done);
    const seed = `${wk.block}|${key}|${i.loc}`, ok = all.filter((e) => available(e, i));
    const slots = [...pats];
    const add = FOCUS[i.focus].find((p) => !slots.slice(0, 4).includes(p) && ok.some((e) => e.pat === p));
    if (add) {
      const at = slots.indexOf(add);
      if (at >= 0) slots.splice(at, 1);
      slots.splice(2, 0, add);
    }
    const goodKg = (e) => !(i.loc === "gym" && i.level < 2 && e.load === "bar" && startKg(e, i) > e.start[i.level] * i.bodyKg * 1.25);
    const cands = (p) => ok.filter((e) => e.pat === p && e.diff <= i.level + 2 && goodKg(e)).map((e) => ({ e, c: mix(seed + e.id) * 1.1 + Math.abs(e.diff - (i.level + 1)) * 0.45 + (i.loc === "gym" && ["loop", "band"].includes(e.load) && p !== "abd" ? 0.8 : 0) })).sort((a, b) => a.c - b.c).slice(0, i.crowded ? 5 : 3);
    const warm = warmup(ok, i, key, slots, seed), cool = cooldown(ok, i, slots);
    const finisher = i.loc === "gym" && (i.goal === "fit" || key === "E" || i.durationMin >= 75) && i.durationMin >= 45 ? i.durationMin >= 60 ? 480 : 360 : 0;
    const budget = i.durationMin * 60 - sum(warm) - sum(cool) - finisher;
    const lastWarm = lib.get((i.loc === "home" ? warm.at(-1) : warm[0]).ex);
    const assemble = (list) => {
      const items = route(list, i.loc).map((x) => makeItem(x.ex, i, wk));
      if (i.supersets) {
        for (let n2 = 0; n2 + 1 < items.length; n2++) if (canPair(lib.get(items[n2].ex), lib.get(items[n2 + 1].ex), i.loc)) {
          items[n2].pairWith = items[n2 + 1].ex;
          n2++;
        }
      }
      return { items, steps: stepsFor(items, lib, i, lastWarm) };
    };
    const zoneCost = i.loc === "home" ? 0 : (i.crowded ? 2.4 : 0.55) * (i.walk === "large" ? 1.4 : i.walk === "small" ? 0.7 : 1);
    const search = (ps) => {
      let best = [], bc = Infinity;
      const cs = ps.map(cands), rec = (n2, cur, c) => {
        if (c >= bc) return;
        if (n2 === cs.length) {
          const zones = new Set(cur.map((x) => zoneOf(x.ex, i.loc)).filter((z) => z !== "mat"));
          const bars = cur.filter((x) => x.ex.load === "bar").length;
          const t = c + zones.size * zoneCost + Math.max(0, bars - 2) + (i.crowded ? bars * 0.4 : 0);
          if (t < bc) {
            bc = t;
            best = cur;
          }
          return;
        }
        for (const x of cs[n2]) if (!cur.some((y) => y.ex.id === x.e.id)) rec(n2 + 1, [...cur, { ex: x.e, rank: n2 }], c + x.c);
        if (!cs[n2].length) rec(n2 + 1, cur, c);
      };
      rec(0, [], 0);
      return best;
    };
    for (const p of [...slots.some((p2) => LOWER.includes(p2)) ? ["ham", "abd", "calf", "kick"] : [], "core", "rot", "rear", "hpull", "bi", "tri", "ham", "abd"]) if (!slots.includes(p)) slots.push(p);
    const usable = slots.filter((p) => cands(p).length);
    let n = Math.min(3, usable.length), pick = assemble(search(usable.slice(0, n)));
    while (n < usable.length && n < (i.durationMin >= 75 ? 9 : 8)) {
      const next = assemble(search(usable.slice(0, n + 1)));
      if (sum(next.steps) > budget + 60) break;
      pick = next;
      n++;
    }
    let guard = 12;
    const total = () => sum(pick.steps);
    while (total() > budget + 90 && guard--) {
      const it = [...pick.items].reverse().find((x) => x.sets > 2) || (pick.items.length > 2 ? null : void 0);
      if (it) it.sets--;
      else if (it === null) {
        const l = pick.items.pop();
        pick.items.forEach((x) => {
          if (x.pairWith === l.ex) delete x.pairWith;
        });
      } else break;
      pick.steps = stepsFor(pick.items, lib, i, lastWarm);
    }
    if (!wk.deload && !i.easy) for (const it of pick.items) {
      if (total() > budget - 150) break;
      if (it.sets >= 4) continue;
      it.sets++;
      const s = stepsFor(pick.items, lib, i, lastWarm);
      if (sum(s) > budget + 60) it.sets--;
      else pick.steps = s;
    }
    const steps = [...warm, ...pick.steps];
    if (finisher) {
      const last = lib.get(pick.items.at(-1).ex), c = pickCardio(ok, seed + "fin", lastCardio(warm));
      if (c) steps.push({ kind: "move", part: "finish", ex: c.id, seconds: moveSeconds(last, c, i), zone: zoneOf(c, i.loc), from: zoneOf(last, i.loc), same: false }, { kind: "timed", part: "finish", ex: c.id, seconds: finisher, note: "30 s svi\u017En\u011B, 60 s voln\u011B, opakuj. Svi\u017En\u011B = mluv\xED\u0161 jen po slovech." });
    }
    const end = lib.get(steps.at(-1).ex);
    if (i.loc === "gym" && cool.length && zoneOf(end, "gym") !== "mat") steps.push({ kind: "move", part: "cool", ex: cool[0].ex, seconds: moveSeconds(end, lib.get(cool[0].ex), i), zone: "mat", from: zoneOf(end, "gym"), same: false });
    steps.push(...cool);
    const routeZ = [];
    for (const s of steps) {
      if (lib.get(s.ex).st === "floor") continue;
      const z = zoneOf(lib.get(s.ex), i.loc);
      if (routeZ.at(-1) !== z) routeZ.push(z);
    }
    return { name: name2, key, ...wk, steps, items: pick.items, totalSec: sum(steps), moveSec: sum(steps.filter((s) => s.kind === "move")), route: routeZ, firstTime: pick.items.filter((x) => x.isNew).map((x) => x.ex) };
  }
  var lastCardio = (w) => w[0]?.ex;
  var pickCardio = (ok, seed, not) => ok.filter((e) => e.pat === "cardio" && e.diff === 1 && e.id !== not).sort((a, b) => mix(seed + a.id) - mix(seed + b.id))[0] || ok.find((e) => e.pat === "cardio" && e.id !== not) || ok.find((e) => e.pat === "cardio");
  function warmup(ok, i, key, slots, seed) {
    const legs = slots.slice(0, 3).filter((p) => LOWER.includes(p)).length >= 2, area = legs ? "legs" : "upper";
    const c = pickCardio(ok, seed + "w"), sec = i.loc === "home" ? 90 : i.durationMin <= 30 ? 180 : i.durationMin <= 45 ? 240 : 300, out = [];
    if (c && i.loc === "gym") out.push({ kind: "move", part: "warm", ex: c.id, seconds: 30, zone: "cardio", from: null, same: false });
    if (c) out.push({ kind: "timed", part: "warm", ex: c.id, seconds: sec, note: i.loc === "home" ? void 0 : "Voln\xE9 tempo, na konci p\u0159idej." });
    const mob = ok.filter((e) => e.pat === "warm" && (i.loc === "home" || e.st === "floor")).sort((a, b) => Number(b.area.includes(area)) - Number(a.area.includes(area)) || mix(seed + a.id) - mix(seed + b.id)).slice(0, i.durationMin <= 30 ? 2 : 3).sort((a, b) => homeOrder(a) - homeOrder(b));
    for (const e of mob) out.push({ kind: "timed", part: "warm", ex: e.id, seconds: 40 });
    return out;
  }
  function cooldown(ok, i, slots) {
    const low = slots.slice(0, 5).filter((p) => LOWER.includes(p)).length, a = low >= 3 ? "legs" : "upper", n = i.durationMin <= 30 ? 2 : i.durationMin <= 45 ? 3 : 4;
    const s = ok.filter((e) => e.pat === "stretch"), first = s.filter((e) => e.area.includes(a) && e.id !== "breathing_9090"), rest = s.filter((e) => !first.includes(e) && e.id !== "breathing_9090");
    const list = [...first, ...rest].slice(0, n - 1).sort((x, y) => homeOrder(x) - homeOrder(y));
    return [...list, ...s.filter((e) => e.id === "breathing_9090")].map((e) => ({ kind: "timed", part: "cool", ex: e.id, seconds: 40 }));
  }
  function gymAlternatives(all, i, id, used) {
    const old = all.find((e) => e.id === id), near = { quad: ["squat", "lunge"], ham: ["hinge"], add: ["squat", "lunge"], kick: ["thrust", "abd"], abd: ["kick"], thrust: ["kick", "hinge"], squat: ["lunge", "quad"], lunge: ["squat"], hinge: ["ham", "thrust"], chest: ["hpush"], hpush: ["chest"], vpush: ["side", "hpush"], side: ["vpush", "rear"], rear: ["hpull"], vpull: ["hpull"], hpull: ["vpull", "rear"], tri: ["hpush"], bi: ["hpull"], core: ["rot"], rot: ["core"] };
    return all.filter((e) => e.id !== id && !used.includes(e.id) && e.st !== old.st && e.diff <= i.level + 2 && available(e, i) && (e.pat === old.pat || (near[old.pat] || []).includes(e.pat))).map((e) => ({ ex: e, near: zoneOf(e, i.loc) === zoneOf(old, i.loc), kg: makeItem(e, i, blockOf(i.perWeek, i.done)).kg, s: (e.pat === old.pat ? 0 : 2) + (near[old.pat] || []).indexOf(e.pat) * 0.3 + (zoneOf(e, i.loc) === zoneOf(old, i.loc) ? 0 : 0.8) + Math.abs(e.diff - old.diff) * 0.3 })).sort((a, b) => a.s - b.s || (a.ex.id < b.ex.id ? -1 : 1)).slice(0, 4).map(({ ex, near: near2, kg }) => ({ ex, near: near2, kg }));
  }
  function regym(all, i, wo, id, act, doneSets = 0) {
    const lib = new Map(all.map((e) => [e.id, e])), at = wo.items.findIndex((x) => x.ex === id);
    if (at < 0) return null;
    const items = wo.items.map((x) => ({ ...x })), wk = blockOf(i.perWeek, i.done);
    const p = items.findIndex((x) => x.pairWith === id);
    if (p >= 0) delete items[p].pairWith;
    delete items[at].pairWith;
    let from = Math.min(at, p >= 0 ? p : at);
    if (act.swap) {
      const it = makeItem(lib.get(act.swap), i, wk);
      it.sets = Math.max(1, items[at].sets - doneSets);
      items[at] = it;
    } else if (act.later) {
      if (at >= items.length - 1) return null;
      const [x] = items.splice(at, 1);
      if (doneSets) {
        x.from = (x.from || 0) + doneSets;
        x.sets = Math.max(1, x.sets - doneSets);
      }
      items.splice(at + 1, 0, x);
      if (items[at].pairWith === x.ex) delete items[at].pairWith;
      if (at + 2 < items.length && items[at].pairWith === items[at + 2]?.ex) delete items[at].pairWith;
    } else if (act.now) {
      const q = items.findIndex((x2) => x2.ex === act.now);
      if (q < 0 || q === at) return null;
      for (const x2 of items) if (x2.pairWith === act.now) delete x2.pairWith;
      const cur = items[at], [x] = items.splice(q, 1), pos = items.indexOf(cur);
      delete x.pairWith;
      if (q < from) from--;
      if (doneSets) {
        cur.from = (cur.from || 0) + doneSets;
        cur.sets = Math.max(1, cur.sets - doneSets);
      }
      items.splice(Math.min(from, pos), 0, x);
    }
    const first = wo.steps.findLastIndex((s) => s.kind === "move" && s.part === "main" && s.ex === (p >= 0 ? wo.items[p].ex : id));
    const tail = wo.steps.findIndex((s, k) => k > first && s.part !== "main"), prevStep = wo.steps[first - 1];
    const head = wo.steps.slice(0, first), rest = tail < 0 ? [] : wo.steps.slice(tail);
    const steps = [...head, ...stepsFor(items.slice(from), lib, i, prevStep ? lib.get(prevStep.ex) : null), ...rest];
    const routeZ = [];
    for (const s of steps) {
      if (lib.get(s.ex).st === "floor") continue;
      const z = zoneOf(lib.get(s.ex), i.loc);
      if (routeZ.at(-1) !== z) routeZ.push(z);
    }
    return { wo: { ...wo, steps, items, totalSec: sum(steps), moveSec: sum(steps.filter((s) => s.kind === "move")), route: routeZ }, index: first };
  }
  return __toCommonJS(index_exports);
})();
