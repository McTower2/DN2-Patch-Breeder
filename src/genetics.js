// Genetics, Directional X/Y Bias, Linear Child Blending & 16-Child Cloud Generator (V10)

function createBasePatchValues(paramDefs) {
  const vals = {};
  for (const p of paramDefs) {
    const min = p.ccMin ?? 0;
    const max = p.ccMax ?? 127;
    const def = p.default ?? Math.round((min + max) / 2);
    vals[p.id] = Math.max(min, Math.min(max, Math.round(def)));
  }
  return vals;
}

function getLfoNumber(paramDef) {
  if (paramDef.lfoIndex === 1 || paramDef.lfoIndex === 2 || paramDef.lfoIndex === 3) {
    return paramDef.lfoIndex;
  }
  const m = (paramDef.name || "").match(/^LFO\s*([123])\b/i);
  if (m) return parseInt(m[1], 10);
  if (paramDef.cc >= 102 && paramDef.cc <= 109) return 1;
  if (paramDef.cc >= 111 && paramDef.cc <= 118) return 2;
  if (paramDef.nrpnMsb === 1 && paramDef.nrpnLsb >= 58 && paramDef.nrpnLsb <= 72) return 3;
  return null;
}

function getSynthPageNumber(paramDef) {
  if (paramDef.group !== "synth") return null;
  const m = (paramDef.name || "").match(/(?:Page\s*|^\D+\s+)([1-4])\s*:/i);
  if (m) return parseInt(m[1], 10);
  const cc = paramDef.cc;
  if (cc >= 40 && cc <= 47) return 1;
  if (cc >= 48 && cc <= 55) return 2;
  if (cc >= 56 && cc <= 63) return 3;
  if (cc >= 70 && cc <= 77) return 4;
  return 1;
}

function getFilterPageNumber(paramDef) {
  if (paramDef.group !== "filter") return null;
  // Filter Page 1: Envelope & Core Filter (Attack, Decay, Sustain, Release, Frequency, Resonance, Type, Env. Depth)
  // Filter Page 2: Secondary Filter Shaping (Env. Delay, Key Tracking, Base, Width, Env. Reset)
  const page1Ids = new Set(["cc_20", "cc_21", "cc_22", "cc_23", "cc_16", "cc_17", "cc_18", "cc_24"]);
  if (page1Ids.has(paramDef.id)) return 1;
  return 2;
}

function isFxSendParam(paramDef) {
  if (paramDef.group !== "fx") return false;
  const lower = (paramDef.name || "").toLowerCase();
  return lower.includes("send") || paramDef.cc === 29 || paramDef.cc === 30 || paramDef.cc === 31;
}

function isParamLocked(paramDef, lockFlags) {
  if (lockFlags.manualLockedIds && lockFlags.manualLockedIds.has(paramDef.id)) {
    return true;
  }
  const lower = (paramDef.name || "").toLowerCase();
  if (lockFlags.lockPitch && (
    lower.includes("tune") ||
    lower.includes("ratio") ||
    lower.includes("octave") ||
    lower.includes("lin offset") ||
    lower.includes("key tracking")
  )) {
    return true;
  }
  if (paramDef.group === "synth") {
    const synPage = getSynthPageNumber(paramDef);
    if (lockFlags.lockSynPage1 && synPage === 1) return true;
    if (lockFlags.lockSynPage2 && synPage === 2) return true;
    if (lockFlags.lockSynPage3 && synPage === 3) return true;
    if (lockFlags.lockSynPage4 && synPage === 4) return true;
  }
  if (paramDef.group === "filter") {
    const fltrPage = getFilterPageNumber(paramDef);
    if (lockFlags.lockFltrPage1 && fltrPage === 1) return true;
    if (lockFlags.lockFltrPage2 && fltrPage === 2) return true;
  }
  if (lockFlags.lockAmp && paramDef.group === "amp") {
    return true;
  }
  if (paramDef.group === "fx") {
    const isSend = isFxSendParam(paramDef);
    if (lockFlags.lockFxSend && isSend) return true;
    if (lockFlags.lockFxTrack && !isSend) return true;
  }
  if (paramDef.group === "lfo") {
    const lfoNum = getLfoNumber(paramDef);
    if (lockFlags.lockLfo1 && lfoNum === 1) return true;
    if (lockFlags.lockLfo2 && lfoNum === 2) return true;
    if (lockFlags.lockLfo3 && lfoNum === 3) return true;
  }
  return false;
}

// Section 3: Parameters excluded from edge compression and continuous linear bias
function isExcludedFromEdgeAndLinearBias(paramDef) {
  const name = (paramDef.name || "").toLowerCase();
  const group = paramDef.group || "";

  // Discrete / binary / routing / stepped selector parameters
  if (
    name.includes("waveform") ||
    name.includes("harmonics") ||
    name.includes("algorithm") ||
    name.includes("osc mod") ||
    name.includes("noise type") ||
    name.includes("main octave") ||
    name.includes("drum transient") ||
    name.includes("noise grain") ||
    name.includes("trig") ||
    name.includes("reset") ||
    name.includes("routing")
  ) {
    return true;
  }

  // Ratio selectors (FM Tone Ratio C/A/B, FM Drum Ratio A/B) — note: Ratio Offset is handled non-linearly
  if (name.includes("ratio") && !name.includes("offset")) {
    return true;
  }

  // Also exclude discrete switch/enum params with very small range (<= 7)
  const min = paramDef.ccMin ?? 0;
  const max = paramDef.ccMax ?? 127;
  if (group !== "custom_cc" && (max - min) <= 7) {
    return true;
  }

  return false;
}

// Non-linear & specialized probabilistic targets for V10
function applySpecializedParameterLogic(rawVal, currentVal, paramDef, xyTimbre, xyEnv, effMut, rng) {
  const name = (paramDef.name || "").toLowerCase();
  const group = paramDef.group || "";
  const min = paramDef.ccMin ?? 0;
  const max = paramDef.ccMax ?? 127;
  const span = Math.max(1, max - min);

  const darkBright = (xyTimbre.x - 0.5) * 2; // -1 (dark) .. +1 (bright)
  const cleanDirty = (xyTimbre.y - 0.5) * 2; // -1 (clean) .. +1 (dirty)
  const shortLong = (xyEnv.x - 0.5) * 2;     // -1 (short) .. +1 (long)
  const staticEvol = (xyEnv.y - 0.5) * 2;    // -1 (static) .. +1 (evolving)

  let val = rawVal;

  // 1. FM Tone 1: Harmonics (cc_44, [37..89], center ~63):
  // Center is darker, extremes (37 or 89) brighten. Not a simple linear dark->bright ramp.
  if (name.startsWith("fm tone") && name.includes("harmonics")) {
    const center = 63;
    const halfSpan = 26;
    if (Math.abs(darkBright) > 0.08 && effMut > 0.05) {
      const prob = Math.abs(darkBright) * (0.35 + effMut * 0.45);
      if (rng() < prob) {
        if (darkBright < 0) {
          // Pull probabilistically toward center (63)
          const target = center + (rng() + rng() - 1) * (halfSpan * 0.35);
          val = val + (target - val) * (0.45 + effMut * 0.35);
        } else {
          // Push probabilistically toward either low (37..48) or high (78..89) extreme
          const sign = (val >= center ? (rng() < 0.7 ? 1 : -1) : (rng() < 0.7 ? -1 : 1));
          const target = center + sign * halfSpan * (0.55 + rng() * 0.45);
          val = val + (target - val) * (0.45 + effMut * 0.35);
        }
      }
    }
    return val;
  }

  // 2. FM Tone 1: Ratio C / Ratio A (stepped ratios, excluded from continuous linear bias):
  // Low = dark, around ~40% of range = bright, > ~70% = harsh/very bright (happens occasionally).
  // Ratio B (cc_43) is left untouched by bias (handled freely).
  if (name.startsWith("fm tone") && (name.includes("ratio c") || name.includes("ratio a"))) {
    if (Math.abs(darkBright) > 0.08 && effMut > 0.05) {
      const prob = Math.abs(darkBright) * (0.30 + effMut * 0.45);
      if (rng() < prob) {
        let targetNorm;
        if (darkBright < 0) {
          // Dark: favor lower ratios (0.0 .. 0.30)
          targetNorm = rng() * 0.32;
        } else {
          // Bright: sweet spot around ~0.35..0.55, with occasional (>0.70) harsh spikes
          if (rng() < 0.22 * darkBright) {
            targetNorm = 0.70 + rng() * 0.30;
          } else {
            targetNorm = 0.30 + rng() * 0.30;
          }
        }
        const target = min + targetNorm * span;
        val = val + (target - val) * (0.4 + effMut * 0.4);
      }
    }
    return val;
  }

  // 3. FM Tone 4: Ratio Offsets (cc_70..cc_73, center 64):
  // Center (64) = clean, extremes (0 or 127) = dirty.
  if (name.startsWith("fm tone") && name.includes("ratio") && name.includes("offset")) {
    const center = 64;
    if (Math.abs(cleanDirty) > 0.08 && effMut > 0.05) {
      const prob = Math.abs(cleanDirty) * (0.35 + effMut * 0.45);
      if (rng() < prob) {
        if (cleanDirty < 0) {
          // Clean: gently pull toward center 64
          const target = center + (rng() + rng() - 1) * 14;
          val = val + (target - val) * (0.45 + effMut * 0.35);
        } else {
          // Dirty: push probabilistically toward extremes (away from 64)
          const sign = (val >= center ? (rng() < 0.75 ? 1 : -1) : (rng() < 0.75 ? -1 : 1));
          const target = center + sign * (24 + rng() * 39);
          val = val + (target - val) * (0.4 + effMut * 0.4);
        }
      }
    }
    return val;
  }

  // 4. Filter: Env. Depth (cc_24, 0..127, center 64):
  // 64 is neutral; <64 is dark, >64 is bright; distance from 64 also contributes to evolving vs static.
  if (group === "filter" && name.includes("env. depth")) {
    const center = 64;
    if (effMut > 0.03) {
      // Dark/Bright shifts center offset around 64; Static/Evolving scales excursion from 64
      const desiredOffset = darkBright * 38;
      const evolScale = Math.max(0.15, 1 + staticEvol * 0.65);
      const target = center + desiredOffset * evolScale;
      const pull = (0.25 + effMut * 0.45) * Math.max(Math.abs(darkBright), Math.abs(staticEvol) * 0.6);
      if (pull > 0.02) {
        val = val + (target - val) * Math.min(0.75, pull);
      }
    }
    return val;
  }

  // 5. LFO 1/2/3 Depth (cc_109, cc_118, nrpn_1_72, 0..127, center 64):
  // 64 is static/neutral; moving away from 64 (towards 0 or 127) increases modulation/evolution.
  if (group === "lfo" && name.includes("depth")) {
    const center = 64;
    if (Math.abs(staticEvol) > 0.06 && effMut > 0.03) {
      if (staticEvol < 0) {
        // Static: pull probabilistically toward neutral 64
        const target = center + (rng() + rng() - 1) * (18 * (1 + staticEvol * 0.6));
        const pull = Math.abs(staticEvol) * (0.35 + effMut * 0.45);
        val = val + (target - val) * Math.min(0.8, pull);
      } else {
        // Evolving: push away from 64 (preserving current polarity if already offset, else random polarity)
        const curOffset = currentVal - center;
        const sign = Math.abs(curOffset) > 4
          ? (curOffset > 0 ? 1 : -1)
          : (rng() < 0.5 ? -1 : 1);
        const mag = 16 + rng() * 47 * staticEvol;
        const target = center + sign * mag;
        const pull = staticEvol * (0.30 + effMut * 0.45);
        val = val + (target - val) * Math.min(0.75, pull);
      }
    }
    return val;
  }

// 6. TIME (short / long) soft probabilistic bias on Amp Envelope:
  // Keeps high variance; only gently nudges toward reference ranges when triggered.
  if (group === "amp" && name.includes("attack")) {
    if (shortLong < -0.2 && effMut > 0.05) {
      const prob = Math.min(0.45, Math.abs(shortLong) * (0.20 + effMut * 0.25));
      if (rng() < prob) {
        const target = rng() * 6; // soft reference around 0..5
        const pull = 0.18 + effMut * 0.14;
        val = val + (target - val) * pull;
      }
    } else if (shortLong > 0.2 && effMut > 0.05) {
      const prob = Math.min(0.45, shortLong * (0.20 + effMut * 0.25));
      if (rng() < prob) {
        const target = Math.max(val, 40 + rng() * 55); // soft reference 40+ without flattening variance
        const pull = 0.16 + effMut * 0.14;
        val = val + (target - val) * pull;
      }
    }
    return val;
  }

  if (group === "amp" && name.includes("decay")) {
    if (shortLong < -0.2 && effMut > 0.05) {
      const prob = Math.min(0.35, Math.abs(shortLong) * (0.15 + effMut * 0.20));
      if (rng() < prob) {
        const target = 5 + rng() * 59; // soft reference 5..64
        const pull = 0.15 + effMut * 0.12;
        val = val + (target - val) * pull;
      }
    }
    return val;
  }

  if (group === "amp" && name.includes("sustain")) {
    if (shortLong < -0.2 && effMut > 0.05) {
      const prob = Math.min(0.40, Math.abs(shortLong) * (0.18 + effMut * 0.22));
      if (rng() < prob) {
        val = rng() < 0.45 ? 0 : val * (0.65 + rng() * 0.25);
      }
    } else if (shortLong > 0.2 && effMut > 0.05) {
      const prob = Math.min(0.35, shortLong * (0.15 + effMut * 0.20));
      if (rng() < prob) {
        const target = 75 + rng() * 52;
        const pull = 0.15 + effMut * 0.12;
        val = val + (target - val) * pull;
      }
    }
    return val;
  }



  // 7. PRESENCE: Amp Pan (cc_89, 0..127, center 64):
  // Strongly oriented toward center (64) with slight probabilistic spread.
  if (group === "amp" && name.includes("pan")) {
    const center = 64;
    const pull = 0.65 + (1 - effMut) * 0.25;
    val = val + (center - val) * Math.min(0.92, pull);
    return val;
  }

  // 8. PRESENCE: Amp Volume (cc_90, 0..127):
  // Oriented around 110 with probabilistic variability.
  if (group === "amp" && name.includes("volume")) {
    const target = 110 + (rng() + rng() - 1) * (10 + effMut * 12);
    const pull = 0.45 + effMut * 0.25;
    val = val + (target - val) * pull;
    return val;
  }

  return val;
}

function computeDirectionalBias(paramDef, xyTimbre, xyEnv) {
  if (isExcludedFromEdgeAndLinearBias(paramDef)) {
    return 0;
  }

  const darkBrightBias = (xyTimbre.x - 0.5) * 2;
  const cleanDirtyBias = (xyTimbre.y - 0.5) * 2;
  const shortLongBias = (xyEnv.x - 0.5) * 2;
  const staticEvolBias = (xyEnv.y - 0.5) * 2;

  const name = (paramDef.name || "").toLowerCase();
  const group = paramDef.group || "";
  let bias = 0;

  // --- TIMBRE: dark / bright ---
  // Maintained: Filter Frequency, Filter Width (increasing toward bright), Wavetone Osc Waveform (hand-guided below)
  if (group === "filter" && (name.includes("frequency") || name.includes("width"))) {
    bias += darkBrightBias * 0.36;
  }
  // FM Drum Operator C Wave / Operator AB Wave (0 = dark, rising = bright)
  if (name.startsWith("fm drum") && (name.includes("operator c wave") || name.includes("operator ab wave"))) {
    bias += darkBrightBias * 0.34;
  }
  // FM Drum Mod A / Mod B level (rising = bright)
  if (name.startsWith("fm drum") && (name.includes("mod a") || name.includes("mod b"))) {
    bias += darkBrightBias * 0.34;
  }
  // FM Tone A Level / B Level (FM amount, rising = bright)
  if (name.startsWith("fm tone") && (name.includes("a level") || name.includes("b level"))) {
    bias += darkBrightBias * 0.36;
  }

  // --- TIMBRE: clean / dirty ---
  // Maintained: Filter Resonance, FM Feedback, FM Drum Wave Fold, FX OVD, BR, SRR
  if (
    (group === "filter" && name.includes("resonance")) ||
    name.includes("feedback") ||
    name.includes("wave fold") ||
    name.includes("overdrive") ||
    name.includes("bit reduction") ||
    name.includes("sample-rate redux")
  ) {
    bias += cleanDirtyBias * 0.40;
  }
  // Added: Swarmer Noise Modulation and Swarm Detune (rising = dirty)
  if (name.startsWith("swarmer") && (name.includes("noise modulation") || name.includes("swarm detune"))) {
    bias += cleanDirtyBias * 0.38;
  }

  // --- TIME: short / long ---
  // Amp: Hold, Decay, Release (Sustain handled probabilistically in applySpecializedParameterLogic)
  if (group === "amp" && (name.includes("hold") || name.includes("decay") || name.includes("release"))) {
    bias += shortLongBias * 0.42;
  }
  // Filter: Decay, Release (Filter Sustain REMOVED from TIME axis — treated as timbral factor)
  if (group === "filter" && (name.includes("decay") || name.includes("release"))) {
    bias += shortLongBias * 0.38;
  }
  // Added: FM Tone Env Attack (A Env Attack, B Env Attack)
  if (name.startsWith("fm tone") && name.includes("env attack")) {
    bias += shortLongBias * 0.36;
  }
  // Maintained: Wavetone Noise Hold Time / Noise Decay
  if (name.startsWith("wavetone") && (name.includes("noise hold") || name.includes("noise decay"))) {
    bias += shortLongBias * 0.38;
  }
  // Maintained: FM Drum Body Hold/Decay, Noise Hold/Decay, Decay A/B
  if (name.startsWith("fm drum") && (name.includes("hold") || name.includes("decay"))) {
    bias += shortLongBias * 0.38;
  }

  // --- TIME: static / evolving ---
  // Maintained: FX Sends contribute to evolution (and spatial tail)
  if (
    name.includes("reverb send") ||
    name.includes("delay send") ||
    name.includes("chorus send")
  ) {
    bias += staticEvolBias * 0.28 + shortLongBias * 0.14;
  }

  return Math.max(-0.65, Math.min(0.65, bias));
}

// Soft guardrail scaled by mutation amount:
// Applies gentle edge cushioning ONLY to continuous non-excluded parameters.
function applyMutationEdgeGuardrail(val, paramDef, effMut) {
  const min = paramDef.ccMin ?? 0;
  const max = paramDef.ccMax ?? 127;
  const span = Math.max(1, max - min);

  if (isExcludedFromEdgeAndLinearBias(paramDef)) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }

  let norm = (val - min) / span;

  // Soft probabilistic-friendly edge cushioning (never a hard wall)
  const edgeStrength = Math.pow(effMut, 1.3) * 0.16;
  if (edgeStrength > 0.005) {
    if (norm < 0.14) {
      const pull = ((0.14 - norm) / 0.14) * edgeStrength * 0.30;
      norm = Math.min(1, norm + pull);
    } else if (norm > 0.88) {
      const pull = ((norm - 0.88) / 0.12) * edgeStrength * 0.22;
      norm = Math.max(0, norm - pull);
    }
  }

  return Math.max(min, Math.min(max, Math.round(min + norm * span)));
}

// V10 Presence Ensemble Rule:
// - Wavetone level: at least one of the 3 levels (Osc1 Level, Osc2 Level, Noise Level) should be audible/high
// - FM Drum level: at least one of the levels (Body Level, Transient Level, Noise Level) should be audible/high
// - No other presence floors (amp env and FM Tone level removed from presence)
function enforcePresenceEnsemble(patch, paramDefs, lockFlags, effMut, rng) {
  if (effMut < 0.08) return;

  // Wavetone 3 levels: cc_43 (Osc1 Level), cc_47 (Osc2 Level), cc_59 (Noise Level)
  const wtLevelIds = ["cc_43", "cc_47", "cc_59"];
  const wtLevels = paramDefs.filter(
    (p) => p.group === "synth" && p.name.startsWith("Wavetone") && wtLevelIds.includes(p.id)
  );
  if (wtLevels.length === 3) {
    const maxVal = Math.max(...wtLevels.map((p) => patch[p.id] ?? 0));
    if (maxVal < 82) {
      const unlocked = wtLevels.filter((p) => !isParamLocked(p, lockFlags));
      if (unlocked.length > 0) {
        const chosen = unlocked[Math.floor(rng() * unlocked.length)];
        const target = Math.round(88 + rng() * 34); // 88..122
        patch[chosen.id] = Math.max(patch[chosen.id] ?? 0, target);
      }
    }
  }

  // FM Drum 3 levels: cc_59 (Body Level), cc_73 (Transient Level), cc_77 (Noise Level)
  const fmdLevelIds = ["cc_59", "cc_73", "cc_77"];
  const fmdLevels = paramDefs.filter(
    (p) => p.group === "synth" && p.name.startsWith("FM Drum") && fmdLevelIds.includes(p.id)
  );
  if (fmdLevels.length === 3) {
    const maxVal = Math.max(...fmdLevels.map((p) => patch[p.id] ?? 0));
    if (maxVal < 82) {
      const unlocked = fmdLevels.filter((p) => !isParamLocked(p, lockFlags));
      if (unlocked.length > 0) {
        const chosen = unlocked[Math.floor(rng() * unlocked.length)];
        const target = Math.round(88 + rng() * 34); // 88..122
        patch[chosen.id] = Math.max(patch[chosen.id] ?? 0, target);
      }
    }
  }
}

// Equal linear interpolation across selected child patches (or exact copy when 1 child is selected)
function blendChildrenLinear(selectedPatches, paramDefs) {
  if (!selectedPatches || selectedPatches.length === 0) {
    return createBasePatchValues(paramDefs);
  }
  if (selectedPatches.length === 1) {
    return { ...selectedPatches[0] };
  }

  const count = selectedPatches.length;
  const merged = {};
  for (const p of paramDefs) {
    const min = p.ccMin ?? 0;
    const max = p.ccMax ?? 127;
    const fallback = p.default ?? min;
    let sum = 0;
    for (const patch of selectedPatches) {
      sum += (patch[p.id] ?? fallback);
    }
    merged[p.id] = Math.max(min, Math.min(max, Math.round(sum / count)));
  }
  return merged;
}

// Randomizes all unlocked parameters across their full valid range
function randomizeAllParams(basePatch, paramDefs, lockFlags = {}, rng = Math.random) {
  const out = {};
  for (const p of paramDefs) {
    const min = p.ccMin ?? 0;
    const max = p.ccMax ?? 127;
    const currentVal = basePatch[p.id] ?? p.default ?? Math.round((min + max) / 2);
    if (isParamLocked(p, lockFlags)) {
      out[p.id] = Math.max(min, Math.min(max, Math.round(currentVal)));
    } else {
      const randVal = min + rng() * (max - min);
      out[p.id] = Math.max(min, Math.min(max, Math.round(randVal)));
    }
  }
  return out;
}

function generateCloud16(seedPatch, paramDefs, options = {}) {
  const {
    mutationAmount = 0.45,
    xyTimbre = { x: 0.5, y: 0.5 },
    xyEnv = { x: 0.5, y: 0.5 },
    lockFlags = {},
    rng = Math.random
  } = options;

  const cloud = [];
  const effMut = Math.max(0, Math.min(1, mutationAmount));
  const darkBright = (xyTimbre.x - 0.5) * 2;

  for (let i = 0; i < 16; i++) {
    const nextPatch = {};

    for (const p of paramDefs) {
      const min = p.ccMin ?? 0;
      const max = p.ccMax ?? 127;
      const span = Math.max(1, max - min);
      const currentVal = seedPatch[p.id] ?? p.default ?? Math.round((min + max) / 2);

      if (isParamLocked(p, lockFlags)) {
        nextPatch[p.id] = Math.max(min, Math.min(max, Math.round(currentVal)));
        continue;
      }

      const bias = computeDirectionalBias(p, xyTimbre, xyEnv);
      const gauss = (rng() + rng() - 1);
      let deltaNorm = gauss * effMut * 0.65 + bias * Math.max(0.12, effMut) * 0.7;

      // Probabilistic nudge for Wavetone Osc Waveform (without continuous linear ramp or edge compression)
      const lower = (p.name || "").toLowerCase();
      if (lower.startsWith("wavetone") && lower.includes("waveform") && Math.abs(darkBright) > 0.08) {
        if (rng() < Math.abs(darkBright) * (0.35 + effMut * 0.4)) {
          deltaNorm += darkBright * (0.25 + rng() * 0.25);
        }
      }

      let rawVal = currentVal + deltaNorm * span;
      rawVal = applySpecializedParameterLogic(rawVal, currentVal, p, xyTimbre, xyEnv, effMut, rng);
      const guardedVal = applyMutationEdgeGuardrail(rawVal, p, effMut);
      nextPatch[p.id] = guardedVal;
    }

    enforcePresenceEnsemble(nextPatch, paramDefs, lockFlags, effMut, rng);
    cloud.push(nextPatch);
  }

  return cloud;
}

// Computes internal parameter-space vectors (filter, amp, fx) for subtle visual coloring
function computeChildVectors(childPatch, parentPatch, paramDefs) {
  const groups = {
    filter: { sumDiff: 0, sumVal: 0, count: 0 },
    amp: { sumDiff: 0, sumVal: 0, count: 0 },
    fx: { sumDiff: 0, sumVal: 0, count: 0 }
  };

  for (const p of paramDefs) {
    const g = p.group;
    if (!groups[g]) continue;
    const min = p.ccMin ?? 0;
    const max = p.ccMax ?? 127;
    const span = Math.max(1, max - min);
    const cVal = ((childPatch?.[p.id] ?? p.default ?? min) - min) / span;
    const pVal = ((parentPatch?.[p.id] ?? p.default ?? min) - min) / span;
    groups[g].sumDiff += Math.abs(cVal - pVal);
    groups[g].sumVal += cVal;
    groups[g].count += 1;
  }

  const normVec = (obj) => {
    if (!obj.count) return 0.25;
    const dist = obj.sumDiff / obj.count;
    const avg = obj.sumVal / obj.count;
    return Math.max(0, Math.min(1, dist * 1.4 + avg * 0.35));
  };

  return {
    filterVec: normVec(groups.filter),
    ampVec: normVec(groups.amp),
    fxVec: normVec(groups.fx)
  };
}
