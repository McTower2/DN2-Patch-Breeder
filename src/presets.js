// Browser Preset Pool (Factory Presets + User Saved Presets) + Single/User-Pool JSON Export & File Import

const STORAGE_KEY_PRESET_POOL = "dn2_evolver_preset_pool_v5";
const LEGACY_V3_STORAGE_KEY = "dn2_evolver_preset_pool_v3";
const LEGACY_V1_STORAGE_KEY = "dn2_evolver_archetypes_v1";

const DEFAULT_FACTORY_PRESETS = [
  {
    id: "preset_neutral_fm_voice",
    name: "Neutral FM Voice",
    origin: "factory",
    machine: "fm_tone",
    xyTimbre: { x: 0.5, y: 0.5 },
    xyEnv: { x: 0.5, y: 0.5 },
    savedAt: "Factory",
    values: {
      cc_40: 1, cc_41: 3, cc_42: 7, cc_43: 0, cc_44: 52, cc_45: 14, cc_46: 24, cc_47: 68,
      cc_16: 76, cc_17: 22, cc_18: 0, cc_20: 2, cc_21: 42, cc_22: 54, cc_23: 36, cc_24: 48,
      cc_84: 4, cc_86: 44, cc_87: 84, cc_88: 34, cc_90: 108,
      cc_81: 0, cc_78: 0, cc_29: 0, cc_30: 0, cc_31: 12
    }
  },
  {
    id: "preset_dark_techno_kick",
    name: "Dark Techno Kick",
    origin: "factory",
    machine: "fm_drum",
    filter: "lowpass_4",
    xyTimbre: { x: 0.22, y: 0.78 },
    xyEnv: { x: 0.15, y: 0.20 },
    savedAt: "Factory",
    values: {
      cc_40: 52, cc_41: 42, cc_42: 96, cc_43: 0, cc_44: 10, cc_45: 20, cc_46: 48, cc_47: 34,
      cc_48: 2, cc_49: 28, cc_50: 40, cc_51: 72, cc_57: 44, cc_59: 127,
      cc_16: 44, cc_17: 36, cc_21: 26, cc_22: 0, cc_23: 18, cc_24: 92,
      cc_84: 0, cc_86: 34, cc_87: 60, cc_88: 20, cc_90: 115,
      cc_81: 42, cc_78: 12, cc_30: 0, cc_31: 8
    }
  },
  {
    id: "preset_fm_sub_grit_bass",
    name: "FM Sub / Grit Bass",
    origin: "factory",
    machine: "fm_tone",
    filter: "lowpass_4",
    xyTimbre: { x: 0.28, y: 0.55 },
    xyEnv: { x: 0.32, y: 0.25 },
    savedAt: "Factory",
    values: {
      cc_40: 1, cc_41: 3, cc_42: 3, cc_44: 60, cc_45: 8, cc_46: 26, cc_47: 45,
      cc_48: 0, cc_49: 38, cc_50: 70, cc_51: 84,
      cc_16: 54, cc_17: 28, cc_21: 36, cc_22: 20, cc_23: 24, cc_24: 86,
      cc_84: 1, cc_86: 42, cc_87: 90, cc_88: 24, cc_90: 112,
      cc_81: 28, cc_78: 0, cc_30: 0, cc_31: 0
    }
  },
  {
    id: "preset_acid_squelch_lead",
    name: "Acid Squelch Lead",
    origin: "factory",
    machine: "wavetone",
    filter: "multi_mode",
    xyTimbre: { x: 0.82, y: 0.85 },
    xyEnv: { x: 0.35, y: 0.65 },
    savedAt: "Factory",
    values: {
      cc_40: 64, cc_41: 48, cc_42: 88, cc_43: 110, cc_44: 76, cc_45: 64, cc_46: 74, cc_47: 70,
      cc_50: 3, cc_55: 22,
      cc_16: 88, cc_17: 92, cc_18: 0, cc_21: 30, cc_22: 18, cc_23: 22, cc_24: 104,
      cc_84: 0, cc_86: 30, cc_87: 72, cc_88: 18, cc_90: 108,
      cc_81: 54, cc_78: 18, cc_30: 28, cc_31: 16
    }
  },
  {
    id: "preset_lush_swarm_chord",
    name: "Lush Swarm Chord",
    origin: "factory",
    machine: "swarmer",
    filter: "multi_mode",
    xyTimbre: { x: 0.72, y: 0.25 },
    xyEnv: { x: 0.82, y: 0.78 },
    savedAt: "Factory",
    values: {
      cc_40: 64, cc_41: 80, cc_42: 74, cc_43: 118, cc_44: 2, cc_45: 72, cc_46: 48, cc_47: 24,
      cc_16: 84, cc_17: 18, cc_20: 28, cc_21: 68, cc_22: 86, cc_23: 74, cc_24: 74,
      cc_84: 24, cc_86: 72, cc_87: 104, cc_88: 78, cc_90: 104,
      cc_81: 8, cc_78: 0, cc_30: 38, cc_31: 52, cc_29: 40
    }
  },
  {
    id: "preset_metallic_perc",
    name: "Metallic FM/Noise Perc",
    origin: "factory",
    machine: "wavetone",
    filter: "comb_plus",
    xyTimbre: { x: 0.78, y: 0.72 },
    xyEnv: { x: 0.14, y: 0.45 },
    savedAt: "Factory",
    values: {
      cc_40: 76, cc_41: 92, cc_42: 95, cc_43: 65, cc_44: 94, cc_45: 108, cc_46: 85, cc_47: 85,
      cc_50: 1, cc_56: 0, cc_57: 10, cc_58: 22, cc_59: 110, cc_62: 1,
      cc_16: 78, cc_17: 68, cc_21: 18, cc_22: 0, cc_23: 14, cc_24: 84,
      cc_84: 0, cc_86: 18, cc_87: 40, cc_88: 12, cc_90: 105,
      cc_79: 36, cc_30: 24, cc_31: 22
    }
  }
];

class PresetPoolStore {
  constructor() {
    this.items = this._load();
  }

  _normalizeEntry(item, fallbackOrigin = "user") {
    const isDefault = DEFAULT_FACTORY_PRESETS.some(d => d.id === item.id);
    const origin = item.origin === "factory" || isDefault ? "factory" : fallbackOrigin;
    return {
      id: item.id || ("preset_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
      name: String(item.name || "Custom Patch").trim(),
      origin,
      machine: item.machine || "fm_tone",
      filter: item.filter || "multi_mode",
      xyTimbre: item.xyTimbre ? { x: item.xyTimbre.x ?? 0.5, y: item.xyTimbre.y ?? 0.5 } : { x: 0.5, y: 0.5 },
      xyEnv: item.xyEnv ? { x: item.xyEnv.x ?? 0.5, y: item.xyEnv.y ?? 0.5 } : { x: 0.5, y: 0.5 },
      savedAt: item.savedAt || (origin === "factory" ? "Factory" : new Date().toLocaleString()),
      values: { ...item.values }
    };
  }

  _load() {
    try {
      for (const key of [STORAGE_KEY_PRESET_POOL, LEGACY_V3_STORAGE_KEY, LEGACY_V1_STORAGE_KEY]) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalized = parsed.map(x => this._normalizeEntry(x, "user"));
            const existingIds = new Set(normalized.map(x => x.id));
            const missingDefaults = DEFAULT_FACTORY_PRESETS
              .filter(d => !existingIds.has(d.id))
              .map(d => ({ ...d, xyTimbre: { ...d.xyTimbre }, xyEnv: { ...d.xyEnv }, values: { ...d.values } }));
            const merged = missingDefaults.length > 0 ? [...missingDefaults, ...normalized] : normalized;
            this._saveItems(merged);
            return merged;
          }
        }
      }
    } catch {
      // Fallback to factory defaults
    }
    const initial = DEFAULT_FACTORY_PRESETS.map(d => ({ ...d, values: { ...d.values } }));
    this._saveItems(initial);
    return initial;
  }

  _saveItems(list = this.items) {
    try {
      localStorage.setItem(STORAGE_KEY_PRESET_POOL, JSON.stringify(list));
    } catch (err) {
      console.warn("Unable to save preset pool to localStorage:", err);
    }
  }

  getAll() {
    return this.items;
  }

  getUserPresets() {
    return this.items.filter(item => item.origin !== "factory");
  }

  getById(id) {
    return this.items.find(item => item.id === id) || null;
  }

  saveMainPatch({ name, machine, filter, xyTimbre, xyEnv, values }) {
    const entry = {
      id: "user_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      name: (name || "User Patch").trim(),
      origin: "user",
      machine,
      filter,
      xyTimbre: { x: xyTimbre?.x ?? 0.5, y: xyTimbre?.y ?? 0.5 },
      xyEnv: { x: xyEnv?.x ?? 0.5, y: xyEnv?.y ?? 0.5 },
      savedAt: new Date().toLocaleString(),
      values: { ...values }
    };
    this.items.unshift(entry);
    this._saveItems();
    return entry;
  }

  renamePreset(id, newName) {
    const clean = String(newName || "").trim();
    if (!clean) return false;
    const found = this.items.find(item => item.id === id);
    if (!found) return false;
    found.name = clean;
    this._saveItems();
    return true;
  }

  deletePreset(id) {
    const before = this.items.length;
    this.items = this.items.filter(item => item.id !== id);
    if (this.items.length !== before) {
      this._saveItems();
      return true;
    }
    return false;
  }

  exportSingleJSON(preset) {
    const payload = {
      app: "DN2 Patch Evolver",
      version: 5,
      scope: "single_main_patch",
      regeneratesChildrenOnLoad: true,
      exportedAt: new Date().toISOString(),
      preset: {
        name: preset.name,
        origin: "user",
        machine: preset.machine,
        filter: preset.filter,
        xyTimbre: preset.xyTimbre || { x: 0.5, y: 0.5 },
        xyEnv: preset.xyEnv || { x: 0.5, y: 0.5 },
        values: preset.values || {}
      }
    };
    return JSON.stringify(payload, null, 2);
  }

  exportAllUserPresetsJSON() {
    const userItems = this.getUserPresets().map(p => ({
      name: p.name,
      origin: "user",
      machine: p.machine,
      filter: p.filter,
      xyTimbre: p.xyTimbre || { x: 0.5, y: 0.5 },
      xyEnv: p.xyEnv || { x: 0.5, y: 0.5 },
      savedAt: p.savedAt,
      values: p.values || {}
    }));
    return JSON.stringify({
      app: "DN2 Patch Evolver",
      version: 5,
      scope: "user_presets_only",
      excludesFactoryPresets: true,
      regeneratesChildrenOnLoad: true,
      exportedAt: new Date().toISOString(),
      presets: userItems
    }, null, 2);
  }


  _crc32(bytes) {
    if (!PresetPoolStore._crcTable) {
      const table = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
          c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c >>> 0;
      }
      PresetPoolStore._crcTable = table;
    }
    let crc = 0xffffffff;
    const table = PresetPoolStore._crcTable;
    for (let i = 0; i < bytes.length; i++) {
      crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  _dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    return { dosDate, dosTime };
  }

  exportPresetsZipBlob(presetsList) {
    const encoder = new TextEncoder();
    const usedNames = new Set();
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;
    const { dosDate, dosTime } = this._dosDateTime();

    for (const preset of presetsList) {
      let baseSlug = String(preset.name || "dn2-patch")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "dn2-patch";
      let fileName = `${baseSlug}.json`;
      let counter = 2;
      while (usedNames.has(fileName)) {
        fileName = `${baseSlug}-${counter++}.json`;
      }
      usedNames.add(fileName);

      const nameBytes = encoder.encode(fileName);
      const dataBytes = encoder.encode(this.exportSingleJSON(preset));
      const crc = this._crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(localHeader.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      ldv.setUint16(8, 0, true);      // STORE (no compression)
      ldv.setUint16(10, dosTime, true);
      ldv.setUint16(12, dosDate, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, size, true);
      ldv.setUint32(22, size, true);
      ldv.setUint16(26, nameBytes.length, true);
      ldv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localChunks.push(localHeader, dataBytes);

      // Central directory header (46 bytes + name)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(centralHeader.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint16(12, dosTime, true);
      cdv.setUint16(14, dosDate, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralChunks.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const c of centralChunks) centralSize += c.length;

    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(4, 0, true);
    edv.setUint16(6, 0, true);
    edv.setUint16(8, centralChunks.length, true);
    edv.setUint16(10, centralChunks.length, true);
    edv.setUint32(12, centralSize, true);
    edv.setUint32(16, centralOffset, true);
    edv.setUint16(20, 0, true);

    return new Blob([...localChunks, ...centralChunks, eocd], { type: "application/zip" });
  }

  async importFromZipBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);
    const decoder = new TextDecoder("utf-8");
    const imported = [];
    let pos = 0;

    while (pos + 30 <= bytes.length) {
      const sig = dv.getUint32(pos, true);
      if (sig !== 0x04034b50) break;
      const compression = dv.getUint16(pos + 8, true);
      const compSize = dv.getUint32(pos + 18, true);
      const nameLen = dv.getUint16(pos + 26, true);
      const extraLen = dv.getUint16(pos + 28, true);
      const nameStart = pos + 30;
      const dataStart = nameStart + nameLen + extraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > bytes.length) break;

      const entryName = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
      if (!entryName.endsWith("/") && entryName.toLowerCase().endsWith(".json")) {
        const compBytes = bytes.subarray(dataStart, dataEnd);
        let jsonText = "";
        if (compression === 0) {
          jsonText = decoder.decode(compBytes);
        } else if (compression === 8 && typeof DecompressionStream !== "undefined") {
          const ds = new DecompressionStream("deflate-raw");
          const writer = ds.writable.getWriter();
          writer.write(compBytes);
          writer.close();
          const decompBuf = await new Response(ds.readable).arrayBuffer();
          jsonText = decoder.decode(decompBuf);
        }
        if (jsonText) {
          imported.push(...this.importFromJSONText(jsonText));
        }
      }
      pos = dataEnd;
    }
    return imported;
  }

  importFromJSONText(jsonText) {
    const data = JSON.parse(jsonText);
    const rawList = data.preset
      ? [data.preset]
      : (Array.isArray(data)
        ? data
        : (Array.isArray(data.presets)
          ? data.presets
          : (Array.isArray(data.archetypes) ? data.archetypes : null)));

    if (!rawList) {
      throw new Error("Unrecognized JSON structure.");
    }

    const imported = [];
    for (const raw of rawList) {
      if (!raw || !raw.values || typeof raw.values !== "object") continue;
      const entry = this._normalizeEntry({
        ...raw,
        id: "user_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        origin: "user",
        savedAt: new Date().toLocaleString()
      }, "user");
      imported.push(entry);
    }

    if (imported.length > 0) {
      this.items = [...imported, ...this.items];
      this._saveItems();
    }
    return imported;
  }
}
