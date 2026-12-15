# DN2 Patch Breeder

![DN2 Patch Breeder Interface](assets/screenshot.png)

**Live App:** [mctower2.github.io/DN2-Patch-Breeder](https://mctower2.github.io/DN2-Patch-Breeder/src/index.html)

A zero-dependency, unidirectional **Web MIDI** evolutionary synthesizer patch generator for **Elektron Digitone II**, inspired by Sean Luke's *Edisyn*.

Instead of drowning you in menus, **DN2 Patch Breeder** focuses on fast, tactile sound exploration: mutate a parent patch into 16 playable variations, audition them instantly with zero-latency hold-to-play pads, steer evolution with perceptual X/Y pads, and breed your favorites together.

---

## Key Features

- **16-Child Evolutionary Grid:** Generate 16 variations around a Parent patch, promote a single favorite child, or linearly blend multiple selected patches (`Parent` + `Children`) into a hybrid next generation.
- **Perceptual X/Y Steering:** Shape mutations intuitively using two 2D X/Y pads (*Timbre*: Dark/Bright & Clean/Dirty; *Time*: Short/Long & Static/Evolving) paired with a global **Mutation** amount slider.
- **Zero-Latency Event-Driven Gate Playback:** Hold `Preview`, `Preview Next Parent`, or any tile (`Play on Click`) to trigger notes (`pointerdown` → `Note On`, release → `Note Off`) with root note, octave (`C4` = MIDI 60 / Digitone II `C5`), and chord voicing selection.
- **Granular Parameter & Machine Locks:** Lock individual parameters or entire sections (`Pitch/Ratio`, dynamic `SYN Page 1–4`, `FLTR Page 1–2`, `AMP`, `FX Track`, `FX Send`, `LFO 1–3`), or enable **Lock Machine** when working with custom firmwares.
- **Init & Randomize Actions:** Reset all parameters to machine defaults while preserving the active Synth Machine (`Init`), or randomize across full parameter ranges (`Randomize All`), backed by a **10-level Undo/Redo** stack.
- **Preset Pool & Offline Bundle:** Save patches locally (`localStorage`), organize Factory vs. User presets, import/export `.json` patches or `.zip` user banks, or build a single-file offline bundle.

---

## Quick Start

- **Offline Single-File Download:** [Click here to download the offline tool](https://github.com/mctower2/DN2-Patch-Breeder/releases/latest/download/DN2_patch_breeder_offline.html) (`DN2_patch_breeder_offline.html`, attached to the GitHub Release) and open it directly in a supported browser.

### 1. Browser Requirements
Use a desktop browser with **Web MIDI API** support over HTTPS or `localhost`:
- Google Chrome, Microsoft Edge, Brave, or Opera.

### 2. Elektron Digitone II Setup
1. Connect Digitone II via USB (or DIN MIDI).
2. On the Digitone II, navigate to **SETTINGS > MIDI CONFIG > PORT CONFIG**:
   - **INPUT FROM:** `USB` (or `MIDI` / `USB+MIDI`)
   - **RECEIVE NOTES:** `ON`
   - **RECEIVE CC/NRPN:** `ON` (required for Synth Machine switching, LFO 3, and 14-bit NRPN parameters)
3. Navigate to **SETTINGS > MIDI CONFIG > CHANNELS**:
   - **AUTO CHANNEL:** `10` (matches the app's default `CH 10`, or select a specific track `1–16`).

### 3. Running the App
- **Local Web Server (Modular Mode):**
  ```bash
  python3 -m http.server 8000
  ```
  Then open `http://localhost:8000/src/index.html` (or `http://localhost:8000/`).

- **Standalone Offline Build:**
  ```bash
  python3 scripts/build_offline.py
  ```
  Generates `DN2_patch_breeder_offline.html` in the repository root, which can be opened directly in a supported browser without a local server.

---

## Workflow

1. **Parent Patch (Top Bar):** Your starting point. Hold it down (with *Play on Click* enabled) or press **Preview** to audition. Click `+` (or right-click) to include the Parent in multi-patch breeding.
2. **16 Children Grid:**
   - **Click & Hold** any tile (`1–16`) to inspect it, transmit its parameters to the Digitone II, and hold the preview note until release.
   - **Select (`+` or Right-Click)** one or more tiles (`S1`, `S2`, ...) for the next generation.
3. **Generate:**
   - **0 selected:** Keeps the current Parent and generates 16 fresh variations around it.
   - **1 selected:** Promotes that Child to the new Parent and generates 16 variations from it.
   - **2+ selected:** Computes an equal-weight linear blend of all selected patches into a new hybrid Parent and generates 16 variations.
4. **Init & Undo/Redo:** Use **Init** next to **Undo / Redo** to reset parameters to their defaults while keeping the active Synth Machine intact.
5. **Custom Firmware Compatibility:** Select **Custom CC** in the `MACHINE` dropdown to suppress machine-change NRPNs (`1:106`) and customize SYN CC slots (`0–127`).

---

## Repository Structure

```text
dn2-patch-breeder/
├── assets/
│   └── screenshot.png        # Application UI preview
├── scripts/
│   └── build_offline.py      # Bundles src/ modules into a single offline HTML file
├── src/
│   ├── index.html            # Main UI layout and modals
│   ├── style.css             # Dark-mode widescreen styling and vector indicators
│   ├── dn2-map.js            # Digitone II CC & NRPN parameter schema
│   ├── midi-engine.js        # Unidirectional Web MIDI CC/NRPN & event-driven gate handler
│   ├── genetics.js           # Evolutionary mutation, X/Y perceptual bias, blending & guardrails
│   ├── presets.js            # Browser localStorage Preset Pool, Factory presets & JSON/ZIP I/O
│   └── app.js                # State controller, 10-level Undo/Redo snapshots & inspector UI
├── index.html                # Entry redirect for GitHub Pages
├── DOCUMENTATION.md          # Technical architecture, MIDI specification & algorithm details
├── CHANGELOG.md              # Release history (v0.8.0 – v1.0.0)
├── LICENSE                   # MIT License
└── .gitignore                # Git ignore rules
```

---

## Documentation & License

- See [DOCUMENTATION.md](DOCUMENTATION.md) for the technical architecture, MIDI CC/NRPN mapping rules, and evolutionary algorithm details.
- See [CHANGELOG.md](CHANGELOG.md) for the full release history.
- Released under the [MIT License](LICENSE).
