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
    let partial = [];
    let left = budgetSec - used - d.roundRest;
    for (const it of items) {
      if (left >= unit(it) + d.rest) {
        partial.push(it);
        left -= unit(it) + d.rest;
      } else break;
    }
    if (partial.length < 2) partial = [];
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
    const sum = steps.reduce((s, st) => s + st.seconds, 0);
    const rests = steps.filter((s) => s.kind === "rest");
    let diff = budgetSec - sum;
    if (rests.length && diff !== 0) {
      const each = Math.trunc(diff / rests.length);
      rests.forEach((r) => {
        r.seconds = Math.max(10, r.seconds + each);
      });
      diff = budgetSec - steps.reduce((s, st) => s + st.seconds, 0);
      rests[rests.length - 1].seconds = Math.max(10, rests[rests.length - 1].seconds + diff);
    }
    return steps;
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
    let main;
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
      main = mainBlock(mSec, items, d);
    }
    const hip = picker.take(["hip_flexor_stretch"]);
    const extra = easyLegs ? [picker.take(["figure4"]), picker.take(["sphinx", "cat_cow"])] : [];
    const finalStretch = picker.take(["childs_pose"]);
    const cool = timedPart("cooldown", cSec, Array(6).fill("stretch"), picker, 30, 5, 5, [hip, ...extra], finalStretch);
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
  return __toCommonJS(index_exports);
})();
