// Browser Preset Pool (Factory Presets + User Saved Presets) + Single/User-Pool JSON Export & File Import

const STORAGE_KEY_PRESET_POOL = "dn2_evolver_preset_pool_v5";
const LEGACY_V3_STORAGE_KEY = "dn2_evolver_preset_pool_v3";
const LEGACY_V1_STORAGE_KEY = "dn2_evolver_archetypes_v1";
const FACTORY_PRESETS_URL = "./factory-presets.json";

class PresetPoolStore {
  constructor() {
    this.factoryPresets = Array.isArray(window.__EMBEDDED_FACTORY_PRESETS__)
      ? window.__EMBEDDED_FACTORY_PRESETS__
      : [];
    this.items = this._load();
  }

  async init() {
    if (Array.isArray(window.__EMBEDDED_FACTORY_PRESETS__)) {
      this.factoryPresets = window.__EMBEDDED_FACTORY_PRESETS__;
      this.items = this._load();
      return this.items;
    }

    try {
      const res = await fetch(FACTORY_PRESETS_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        this.factoryPresets = data;
        this.items = this._load();
      }
    } catch (err) {
      console.warn("Unable to load factory-presets.json:", err);
    }
    return this.items;
  }

  _normalizeEntry(item, fallbackOrigin = "user") {
    const isDefault = this.factoryPresets.some(d => d.id === item.id);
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

  _mergeWithFactory(storedItems) {
    const factoryById = new Map(
      this.factoryPresets.map(d => [
        d.id,
        this._normalizeEntry(d, "factory")
      ])
    );

    const freshFactory = this.factoryPresets.map(d => ({
      ...d,
      origin: "factory",
      xyTimbre: d.xyTimbre ? { ...d.xyTimbre } : { x: 0.5, y: 0.5 },
      xyEnv: d.xyEnv ? { ...d.xyEnv } : { x: 0.5, y: 0.5 },
      values: { ...(d.values || {}) }
    }));

    const userPresets = (storedItems || [])
      .filter(x => x && x.origin !== "factory" && !factoryById.has(x.id))
      .map(x => this._normalizeEntry(x, "user"));

    return [...freshFactory, ...userPresets];
  }

  _load() {
    try {
      for (const key of [STORAGE_KEY_PRESET_POOL, LEGACY_V3_STORAGE_KEY, LEGACY_V1_STORAGE_KEY]) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const merged = this._mergeWithFactory(parsed);
            this._saveItems(merged);
            return merged;
          }
        }
      }
    } catch {
      // Fallback to factory defaults
    }
    const initial = this._mergeWithFactory([]);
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
